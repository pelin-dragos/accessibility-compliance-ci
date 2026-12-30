/* The journey scan: walk the shop state by state, scan each with axe, merge the findings.

   The test asserts what the report must satisfy, not what the shop must report: in stage 3 the
   numbers are a measurement, the baseline and the gate arrive in stage 4. The report is written
   to reports/shop-scan.json (git-ignored) and the summary is printed on one line (SHOP-SCAN). */

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { fingerprint, mergeStates } from "../../src/shop/findings.ts";
import { walkShop } from "../../src/shop/walk.ts";

test("the fingerprint is stable and separates rule from target", () => {
  expect(fingerprint("list", "ul > li")).toBe(fingerprint("list", "ul > li"));
  expect(fingerprint("list", "ul > li")).not.toBe(fingerprint("list", "ol > li"));
  expect(fingerprint("list", "ul > li")).not.toBe(fingerprint("image-alt", "ul > li"));
});

test("the journey reaches every state and the merged findings hold together", async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);

  mkdirSync("reports/evidence", { recursive: true });
  const states = await walkShop(page, request, { evidenceDir: "reports/evidence" });
  const merged = mergeStates(states);

  mkdirSync("reports", { recursive: true });
  writeFileSync(
    "reports/shop-scan.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        summary: merged.summary,
        states,
        findings: merged.findings,
      },
      null,
      2,
    ),
  );
  console.log(
    `SHOP-SCAN ${JSON.stringify({ ...merged.summary, findingsByRule: merged.summary.findingsByRule })}`,
  );

  // The journey model covers fifteen states and every one of them was scanned.
  expect(states.map((state) => state.id)).toEqual([
    "home",
    "menu-open",
    "search-results",
    "search-empty",
    "product",
    "cart",
    "checkout-address",
    "checkout-payment",
    "payment-success",
    "confirmation",
    "sign-in",
    "sign-in-error",
    "register",
    "register-errors",
    "contact",
  ]);
  for (const state of states) {
    expect(state.url, `${state.id} has a URL`).toMatch(/^http:\/\/localhost:4200/);
  }

  // Every finding maps to at least one WCAG criterion, has at least one target and one state,
  // and its fingerprint is unique in the list.
  const prints = merged.findings.map((finding) => finding.fingerprint);
  expect(new Set(prints).size).toBe(prints.length);
  for (const finding of merged.findings) {
    expect(finding.criteria.length, `${finding.rule} maps to a criterion`).toBeGreaterThan(0);
    expect(finding.targets.length).toBeGreaterThan(0);
    expect(finding.states.length).toBeGreaterThan(0);
    expect(finding.occurrences).toBeGreaterThanOrEqual(finding.states.length);
  }

  // The per-rule table adds up to the finding count, and the occurrences to the raw count.
  const byRule = Object.values(merged.summary.findingsByRule).reduce((sum, n) => sum + n, 0);
  expect(byRule).toBe(merged.findings.length);
  const occurrences = merged.findings.reduce((sum, finding) => sum + finding.occurrences, 0);
  expect(occurrences).toBe(merged.summary.rawOccurrences);
  expect(merged.summary.states).toBe(15);
});
