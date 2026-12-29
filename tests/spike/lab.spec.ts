/* The planted side of the spike (stage 1): does the rule set catch what it should,
   and does it stay quiet on the conformant control next to it? */

import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { ruleIds, scan } from "../../src/axe.ts";

const fixture = (name: string): string =>
  pathToFileURL(join(import.meta.dirname, "..", "..", "fixtures", "spike", name)).href;

test("the planted violations are caught by the rules named for them", async ({ page }) => {
  await page.goto(fixture("violated.html"));

  const findings = await scan(page);
  await test.info().attach("violated.json", {
    body: JSON.stringify(findings, null, 2),
    contentType: "application/json",
  });

  // image-alt, label, button-name and color-contrast are planted in the page;
  // html-has-lang comes from the missing lang attribute.
  expect(ruleIds(findings)).toEqual([
    "button-name",
    "color-contrast",
    "html-has-lang",
    "image-alt",
    "label",
  ]);
  for (const finding of findings) {
    expect(finding.criteria.length, `${finding.rule} maps to a WCAG criterion`).toBeGreaterThan(0);
  }
});

test("the conformant control reports nothing", async ({ page }) => {
  await page.goto(fixture("conformant.html"));

  const findings = await scan(page);
  await test.info().attach("conformant.json", {
    body: JSON.stringify(findings, null, 2),
    contentType: "application/json",
  });

  expect(findings).toEqual([]);
});
