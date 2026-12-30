/* The scripted checks against the shop: the criteria axe cannot decide, measured on real pages
   and states. Stage 3 records what the checks say; the baseline and the gate are stage 4.

   Every outcome goes into reports/shop-scripted.json and is printed as one line (SCRIPTED-SHOP)
   so the documentation quotes a real run. */

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  errorAnnouncement,
  keyboardCheckout,
  reflow,
  resizeText,
  statusAfterAction,
  textSpacing,
} from "../../src/checks/journeys.ts";
import {
  runScriptedCheck,
  type CheckOutcome,
  type ScriptedCheckName,
} from "../../src/checks/scripted.ts";
import { addProductToCart, openCheckoutAtCart, signedInShopper } from "../../src/shop/walk.ts";

interface Recorded {
  id: string;
  state: string;
  check: string;
  passed: boolean;
  detail: string;
  offenders: string[];
}

const recorded: Recorded[] = [];

function record(id: string, state: string, outcome: CheckOutcome): CheckOutcome {
  recorded.push({
    id,
    state,
    check: outcome.check,
    passed: outcome.passed,
    detail: outcome.detail,
    offenders: outcome.offenders,
  });
  return outcome;
}

test.afterAll(() => {
  mkdirSync("reports", { recursive: true });
  writeFileSync("reports/shop-scripted.json", JSON.stringify(recorded, null, 2));
  console.log(
    `SCRIPTED-SHOP ${JSON.stringify(
      recorded.map((r) => ({ id: r.id, state: r.state, check: r.check, passed: r.passed })),
    )}`,
  );
});

async function homeReady(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator('[data-test="product-name"]').first()).toBeVisible();
  await expect(page.locator('[data-test^="category-"]').first()).toBeVisible();
}

test("S-01 home page: element and page checks", async ({ page, request }) => {
  await signedInShopper(page.context(), request);
  await homeReady(page);
  const root = page.locator("body");
  const checks: ScriptedCheckName[] = [
    "reading-order",
    "input-purpose",
    "heading-text",
    "non-text-contrast",
    "keyboard-reachable",
    "focus-order",
    "focus-visible",
    "focus-not-obscured",
    "no-keyboard-trap",
  ];
  const outcomes = new Map<string, CheckOutcome>();
  for (const check of checks) {
    outcomes.set(check, record("S-01", "home", await runScriptedCheck(check, page, root)));
  }
  // Measured on 2026-12-29: only the control boundaries fail (select sort and the search input at
  // 1.30:1, the clear button at 1.63:1); nothing else on the home page does.
  for (const [check, outcome] of outcomes) {
    expect(outcome.passed, `home ${check}: ${outcome.detail}`).toBe(check !== "non-text-contrast");
  }
  expect(outcomes.get("non-text-contrast")?.offenders).toHaveLength(3);
});

test("S-02 sign-in error: the message is tied to a field or announced", async ({ page }) => {
  await page.goto("/auth/login");
  await expect(page.locator('[data-test="login-submit"]')).toBeVisible();
  await page.locator('[data-test="email"]').fill("nobody@example.test");
  await page.locator('[data-test="password"]').fill("Wrong-Pass1!");
  await page.locator('[data-test="login-submit"]').click();
  await expect(page.locator('[data-test="login-error"]')).toBeVisible();
  const outcome = record(
    "S-02",
    "sign-in-error",
    await errorAnnouncement(page, page.locator("body")),
  );
  // The login error sits in a div with aria-live="assertive", so it is announced.
  expect(outcome.passed, outcome.detail).toBe(true);
});

test("S-03 registration errors: tied to fields or announced, and input purpose", async ({
  page,
}) => {
  await page.goto("/auth/register");
  await expect(page.locator('[data-test="register-submit"]')).toBeVisible();
  await page.locator('[data-test="register-submit"]').click();
  await expect(page.locator('[data-test="first-name-error"]')).toBeVisible();
  const announced = record(
    "S-03",
    "register-errors",
    await errorAnnouncement(page, page.locator("body")),
  );
  const purpose = record(
    "S-03",
    "register-errors",
    await runScriptedCheck("input-purpose", page, page.locator("body")),
  );
  // Measured: 0 of 11 error messages are tied to their field or announced, and 9 registration
  // fields carry no autocomplete token.
  expect(announced.passed).toBe(false);
  expect(announced.offenders).toHaveLength(11);
  expect(purpose.passed).toBe(false);
  expect(purpose.offenders).toHaveLength(9);
});

test("S-04 contact form: input purpose", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator('[data-test="contact-submit"]')).toBeVisible();
  const purpose = record(
    "S-04",
    "contact",
    await runScriptedCheck("input-purpose", page, page.locator("body")),
  );
  // Measured: first name, last name and e-mail on the contact form carry no autocomplete token.
  expect(purpose.passed).toBe(false);
  expect(purpose.offenders).toHaveLength(3);
});

test("S-05 add to cart: the status message is announced", async ({ page, request }) => {
  const shopper = await signedInShopper(page.context(), request);
  await page.goto(`/product/${shopper.product.id}`);
  await expect(page.locator('[data-test="add-to-cart"]')).toBeVisible();
  const outcome = await statusAfterAction(page, async () => {
    const stored = page.waitForResponse(
      (response) =>
        /\/carts\/[^/]+$/.test(new URL(response.url()).pathname) &&
        response.request().method() === "POST" &&
        response.ok(),
    );
    await page.locator('[data-test="add-to-cart"]').click();
    await stored;
  });
  record("S-05", "product", outcome);
  // Adding to the cart announces a status message (the header cart quantity or a live region).
  expect(outcome.passed, outcome.detail).toBe(true);
});

test("S-06 keyboard-only checkout completes", async ({ page, request }) => {
  test.setTimeout(120_000);
  const shopper = await signedInShopper(page.context(), request);
  await addProductToCart(page, shopper.product);
  await openCheckoutAtCart(page);
  const { outcome, steps } = await keyboardCheckout(page);
  console.log(`KEYBOARD-STEPS ${JSON.stringify(steps)}`);
  record("S-06", "checkout", outcome);
  // The whole purchase completes with Tab and Enter (measured: six steps, 11/1/6/1/1/17 presses).
  expect(outcome.passed, outcome.detail).toBe(true);
  expect(steps.filter((step) => !step.ok)).toEqual([]);
});

test("S-07 reflow at 320 px on home, product, cart and sign-in", async ({ page, request }) => {
  test.setTimeout(120_000);
  const shopper = await signedInShopper(page.context(), request);
  await addProductToCart(page, shopper.product);
  const home = record("S-07", "home", await reflow(page, "/"));
  const product = record("S-07", "product", await reflow(page, `/product/${shopper.product.id}`));
  const cart = record("S-07", "cart", await reflow(page, "/checkout"));
  const signIn = record("S-07", "sign-in", await reflow(page, "/auth/login"));
  // Measured: home, product and sign-in fit 320 CSS px on every machine. The cart table depends
  // on the installed fonts: with the Linux fonts (the CI runner) it needs 430 px against 320 and
  // is a known finding in the baseline, scoped to linux; with the Windows fonts the page fits at
  // 320. The evidence is in docs/stage-6-ci.md.
  for (const outcome of [home, product, signIn]) {
    expect(outcome.passed, `${outcome.detail} [${outcome.offenders.join("; ")}]`).toBe(true);
  }
  const linux = process.platform === "linux";
  expect(cart.passed, `${cart.detail} [${cart.offenders.join("; ")}]`).toBe(!linux);
  expect(cart.offenders).toEqual(linux ? ["table"] : []);
});

test("S-08 text spacing and resized text on home and the address step", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const shopper = await signedInShopper(page.context(), request);
  await homeReady(page);
  const homeSpacing = record("S-08", "home", await textSpacing(page));
  await page.reload();
  await homeReady(page);
  const homeResize = record("S-08", "home", await resizeText(page));

  await addProductToCart(page, shopper.product);
  await openCheckoutAtCart(page);
  await page.locator('[data-test="proceed-1"]').click();
  await expect(page.locator('[data-test="proceed-2"]')).toBeVisible();
  await page.locator('[data-test="proceed-2"]').click();
  await expect(page.locator('[data-test="street"]')).toHaveValue("1 Test Street");
  const checkoutSpacing = record("S-08", "checkout-address", await textSpacing(page));
  await page.reload();
  await expect(page.locator('[data-test="proceed-1"]')).toBeVisible();
  await page.locator('[data-test="proceed-1"]').click();
  await expect(page.locator('[data-test="proceed-2"]')).toBeVisible();
  await page.locator('[data-test="proceed-2"]').click();
  await expect(page.locator('[data-test="street"]')).toHaveValue("1 Test Street");
  const checkoutResize = record("S-08", "checkout-address", await resizeText(page));
  // Measured after the visually-hidden boxes were excluded: nothing is clipped by the WCAG text
  // spacing overrides or by the zoom-2 heuristic on either page.
  for (const outcome of [homeSpacing, homeResize, checkoutSpacing, checkoutResize]) {
    expect(outcome.passed, `${outcome.check}: ${outcome.detail}`).toBe(true);
  }
});
