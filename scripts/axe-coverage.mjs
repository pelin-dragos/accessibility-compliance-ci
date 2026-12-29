/* How much of WCAG 2.2 A/AA axe-core actually covers.

   Runs axe inside a browser, asks it for its own rule list, and counts the success criteria
   that at least one rule (carrying the matching A or AA tag) maps to. Prints the criteria axe
   has no rule for, so the unit of the "automated coverage" metric is measured, not quoted
   from a vendor page.

   Usage: node scripts/axe-coverage.mjs */

import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

/* The 55 success criteria of WCAG 2.2 at levels A and AA: the 30 level A of WCAG 2.1 minus
   4.1.1 (removed in 2.2), and the 20 level AA of WCAG 2.1 plus the six new AA criteria
   (2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8). Written out so a gap is visible instead of
   hidden behind arithmetic. axe tags them without dots: 2.4.11 is "wcag2411". */
const CRITERIA_AA = [
  // level A
  "1.1.1",
  "1.2.1",
  "1.2.2",
  "1.2.3",
  "1.3.1",
  "1.3.2",
  "1.3.3",
  "1.4.1",
  "1.4.2",
  "2.1.1",
  "2.1.2",
  "2.1.4",
  "2.2.1",
  "2.2.2",
  "2.3.1",
  "2.4.1",
  "2.4.2",
  "2.4.3",
  "2.4.4",
  "2.5.1",
  "2.5.2",
  "2.5.3",
  "2.5.4",
  "3.1.1",
  "3.2.1",
  "3.2.2",
  "3.3.1",
  "3.3.2",
  "4.1.2",
  // level AA
  "1.2.4",
  "1.2.5",
  "1.3.4",
  "1.3.5",
  "1.4.3",
  "1.4.4",
  "1.4.5",
  "1.4.10",
  "1.4.11",
  "1.4.12",
  "1.4.13",
  "2.4.5",
  "2.4.6",
  "2.4.7",
  "2.4.11",
  "2.5.7",
  "2.5.8",
  "3.1.2",
  "3.2.3",
  "3.2.4",
  "3.2.6",
  "3.3.3",
  "3.3.4",
  "3.3.7",
  "3.3.8",
  "4.1.3",
].map((criterion) => `wcag${criterion.replaceAll(".", "")}`);

const LEVEL_TAGS = new Set(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(
  "<!doctype html><html lang='en'><head><title>axe coverage</title></head><body><main><h1>axe coverage</h1></main></body></html>",
);
await page.addScriptTag({ path: axePath });
const rules = await page.evaluate(() => {
  return globalThis.axe.getRules().map((rule) => ({ id: rule.ruleId, tags: rule.tags }));
});
await browser.close();

const declared = new Set(CRITERIA_AA);
const covered = new Set();
const coveredBy = new Map();
for (const rule of rules) {
  const levels = rule.tags.filter((tag) => LEVEL_TAGS.has(tag));
  if (levels.length === 0) continue;
  for (const tag of rule.tags) {
    if (/^wcag\d+$/.test(tag) && declared.has(tag)) {
      covered.add(tag);
      if (!coveredBy.has(tag)) coveredBy.set(tag, []);
      coveredBy.get(tag).push(rule.id);
    }
  }
}
const missing = [...declared].filter((c) => !covered.has(c)).sort();

console.log(`axe-core rules read: ${String(rules.length)}`);
console.log(`WCAG 2.2 A/AA criteria declared: ${String(declared.size)}`);
console.log(`Criteria with at least one axe rule: ${String(covered.size)}`);
console.log(`Criteria with no axe rule (${String(missing.length)}): ${missing.join(", ")}`);
console.log(
  JSON.stringify(
    { covered: [...covered].sort(), missing, coveredBy: Object.fromEntries(coveredBy) },
    null,
    2,
  ),
);
