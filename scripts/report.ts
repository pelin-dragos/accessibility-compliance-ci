/* Builds the conformance report:
     inputs   reports/shop-scan.json, reports/shop-scripted.json, reports/evidence/*.png,
              a11y/baseline.json, a11y/history.json
     outputs  reports/conformance.json, reports/conformance.html, a11y/history.json (today's snapshot)

   The lab numbers in the report are measured here and now, with a browser, from the same
   fixtures and checks as the lab tests.

   Usage: npm run report   (after the engine has written its two reports) */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { measureLab } from "../src/report/labStats.ts";
import { buildReport, type History } from "../src/report/model.ts";
import { renderReportHtml } from "../src/report/html.ts";
import type { Baseline } from "../src/gate/gate.ts";
import type { ScriptedRecord } from "../src/gate/findings.ts";
import type { Finding, StateScan } from "../src/shop/findings.ts";

const dateArg = process.argv.find((arg) => arg.startsWith("--date="));
const date = dateArg ? dateArg.slice("--date=".length) : new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error(`--date must be YYYY-MM-DD, got "${date}"`);
  process.exit(2);
}

for (const file of ["reports/shop-scan.json", "reports/shop-scripted.json", "a11y/baseline.json"]) {
  if (!existsSync(file)) {
    console.error(`Missing ${file}. Run the engine first: npx playwright test tests/engine`);
    process.exit(2);
  }
}

const scan = JSON.parse(readFileSync("reports/shop-scan.json", "utf8")) as {
  states: StateScan[];
  findings: Finding[];
};
const scripted = JSON.parse(readFileSync("reports/shop-scripted.json", "utf8")) as ScriptedRecord[];
const baseline = JSON.parse(readFileSync("a11y/baseline.json", "utf8")) as Baseline;
const history: History = existsSync("a11y/history.json")
  ? (JSON.parse(readFileSync("a11y/history.json", "utf8")) as History)
  : { version: 1, snapshots: [] };

const evidenceDir = "reports/evidence";
const evidenceFiles = existsSync(evidenceDir)
  ? readdirSync(evidenceDir)
      .filter((name) => name.endsWith(".png"))
      .sort()
  : [];

const browser = await chromium.launch();
let lab;
try {
  // axe-core's Playwright binding insists on a page from a real context, not browser.newPage().
  const context = await browser.newContext();
  const page = await context.newPage();
  lab = await measureLab(page);
  await context.close();
} finally {
  await browser.close();
}

const report = buildReport({
  date,
  states: scan.states,
  axe: scan.findings,
  scripted,
  baseline,
  history,
  lab,
  evidenceFiles,
});

mkdirSync("reports", { recursive: true });
writeFileSync("reports/conformance.json", `${JSON.stringify(report, null, 2)}\n`);
writeFileSync("reports/conformance.html", renderReportHtml(report));

// Today's snapshot replaces an earlier one of the same date: rerunning the report does not
// invent history.
const today = report.trend.find((snapshot) => snapshot.date === date);
if (today) {
  const snapshots = [...history.snapshots.filter((snapshot) => snapshot.date !== date), today].sort(
    (a, b) => a.date.localeCompare(b.date),
  );
  writeFileSync("a11y/history.json", `${JSON.stringify({ version: 1, snapshots }, null, 2)}\n`);
}

console.log(
  `REPORT ${JSON.stringify({
    date,
    gatePassed: report.verdict.gatePassed,
    findings: report.verdict.openFindings,
    waived: report.verdict.waivedFindings,
    criteria: report.verdict.criteria,
    bySeverity: report.verdict.bySeverity,
    lab: {
      controls: lab.controlsScanned,
      falsePositives: lab.controlFalsePositives.length,
      axeCaught: `${String(lab.axeCaught)}/${String(lab.axePlanned)}`,
      reviewCaught: `${String(lab.reviewCaught)}/${String(lab.reviewPlanned)}`,
      scriptedProved: `${String(lab.scriptedProved)}/${String(lab.scriptedPlanned)}`,
      blindSilent: `${String(lab.blindSilent)}/${String(lab.blindPlanned)}`,
    },
    snapshots: report.trend.length,
  })}`,
);
