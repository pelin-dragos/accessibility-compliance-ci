/* The committed baseline against the live shop: the gate must pass at the date the baseline was
   written, and every current finding must be one the baseline knows.

   This is the integration half of stage 4; the pure logic is in gate.spec.ts, the planted
   pull-request proof in gate-planted.spec.ts. "Today" is fixed on purpose: the baseline's waivers
   expire on a real date, and a test that used the system clock would go red on the expiry day
   without anything having changed in the shop. The expiry itself is exercised by the CLI with
   --today and by the unit tests. */

import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { errorAnnouncement, reflow } from "../../src/checks/journeys.ts";
import { runScriptedCheck, type CheckOutcome } from "../../src/checks/scripted.ts";
import { axeFindings, scriptedFindings, type ScriptedRecord } from "../../src/gate/findings.ts";
import { evaluateGate, type Baseline } from "../../src/gate/gate.ts";
import { UI_URL } from "../../src/shop/api.ts";
import { mergeStates } from "../../src/shop/findings.ts";
import {
  addProductToCart,
  openCheckoutAtCart,
  signedInShopper,
  walkShop,
} from "../../src/shop/walk.ts";

const BASELINE_DATE = "2026-12-30";

test("the committed baseline passes against the live shop", async ({ page, request, browser }) => {
  test.setTimeout(300_000);

  // 1. The axe side: the same fifteen-state walk as the engine.
  const states = await walkShop(page, request);
  const merged = mergeStates(states);
  const records: ScriptedRecord[] = [];
  const add = (state: string, outcome: CheckOutcome): void => {
    records.push({
      id: "gate",
      state,
      check: outcome.check,
      passed: outcome.passed,
      detail: outcome.detail,
      offenders: outcome.offenders,
    });
  };

  // 2. The scripted side: the states that carry the accepted failures. The context is already
  // signed in from the walk above.
  await page.goto("/");
  await expect(page.locator('[data-test="product-name"]').first()).toBeVisible();
  await expect(page.locator('[data-test^="category-"]').first()).toBeVisible();
  add("home", await runScriptedCheck("non-text-contrast", page, page.locator("body")));

  const anonymous = await browser.newContext();
  const visitor = await anonymous.newPage();
  try {
    await visitor.goto(`${UI_URL}/auth/register`);
    await expect(visitor.locator('[data-test="register-submit"]')).toBeVisible();
    await visitor.locator('[data-test="register-submit"]').click();
    await expect(visitor.locator('[data-test="first-name-error"]')).toBeVisible();
    add("register-errors", await errorAnnouncement(visitor, visitor.locator("body")));
    add(
      "register-errors",
      await runScriptedCheck("input-purpose", visitor, visitor.locator("body")),
    );
    await visitor.goto(`${UI_URL}/contact`);
    await expect(visitor.locator('[data-test="contact-submit"]')).toBeVisible();
    add("contact", await runScriptedCheck("input-purpose", visitor, visitor.locator("body")));
  } finally {
    await anonymous.close();
  }

  // A control that should never fail, to prove the walk above really ran a scripted check that
  // can pass as well as fail.
  const reflowHome = await reflow(page, "/");
  expect(reflowHome.passed, reflowHome.detail).toBe(true);

  // The cart at 320 px: passes with the Windows fonts, overflows with the Linux ones (the CI
  // runner), which is the one finding in the baseline scoped to a platform. Measured here so
  // that the Linux run carries its key into the gate.
  const shopper = await signedInShopper(page.context(), request);
  await addProductToCart(page, shopper.product);
  await openCheckoutAtCart(page);
  add("cart", await reflow(page, "/checkout"));

  const current = [...axeFindings(merged.findings), ...scriptedFindings(records)];
  const baseline = JSON.parse(readFileSync("a11y/baseline.json", "utf8")) as Baseline;
  const platform = process.platform;
  const applicable = baseline.entries.filter(
    (entry) => entry.platform === undefined || entry.platform === platform,
  );
  const result = evaluateGate(current, baseline, BASELINE_DATE, platform);

  console.log(
    `GATE-SHOP ${JSON.stringify({
      asOf: result.asOf,
      platform: result.platform,
      passed: result.passed,
      current: current.length,
      accepted: result.acceptedWaivers.length,
      otherPlatform: result.otherPlatformEntries.length,
      new: result.newFindings.length,
      expired: result.expiredWaivers.length,
      stale: result.staleWaivers.length,
      unwaived: result.unwaivedDefects.length,
    })}`,
  );

  expect(result.newFindings, "no finding outside the baseline").toEqual([]);
  expect(result.expiredWaivers, "no expired waiver at the baseline date").toEqual([]);
  expect(result.staleWaivers, "every waiver still has its finding").toEqual([]);
  expect(result.unwaivedDefects, "every defect has a waiver").toEqual([]);
  expect(result.passed).toBe(true);

  // Nothing in the baseline is forgotten and nothing in the shop is unaccounted for: the two key
  // sets are the same, once the entries scoped to another platform are set aside.
  const currentKeys = new Set(current.map((finding) => finding.key));
  const baselineKeys = new Set(applicable.map((entry) => entry.key));
  expect([...baselineKeys].filter((key) => !currentKeys.has(key))).toEqual([]);
  expect(baselineKeys.size).toBe(currentKeys.size);
  expect(result.acceptedWaivers).toHaveLength(baselineKeys.size);
});
