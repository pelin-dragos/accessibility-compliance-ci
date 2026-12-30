/* The gate against the last measurement. Reads a11y/baseline.json and the two reports the
   engine wrote (reports/shop-scan.json, reports/shop-scripted.json); writes nothing.

   Usage:
     npm run gate                               today is the system date
     node --experimental-strip-types scripts/gate.ts --today=2027-12-31   to see an expiry fail

   Exit code 0 = pass, 1 = fail. */

import { existsSync, readFileSync } from "node:fs";
import { evaluateGate, type Baseline, type GateResult } from "../src/gate/gate.ts";
import { axeFindings, scriptedFindings, type AxeReportFinding } from "../src/gate/findings.ts";
import type { ScriptedRecord } from "../src/gate/findings.ts";

const todayArg = process.argv.find((arg) => arg.startsWith("--today="));
const today = todayArg ? todayArg.slice("--today=".length) : new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error(`--today must be YYYY-MM-DD, got "${today}"`);
  process.exit(2);
}
const platformArg = process.argv.find((arg) => arg.startsWith("--platform="));
const platform = platformArg ? platformArg.slice("--platform=".length) : process.platform;

for (const file of ["a11y/baseline.json", "reports/shop-scan.json", "reports/shop-scripted.json"]) {
  if (!existsSync(file)) {
    console.error(`Missing ${file}. Run the engine first: npx playwright test tests/engine`);
    process.exit(2);
  }
}

const baseline = JSON.parse(readFileSync("a11y/baseline.json", "utf8")) as Baseline;
const scan = JSON.parse(readFileSync("reports/shop-scan.json", "utf8")) as {
  findings: readonly AxeReportFinding[];
};
const scripted = JSON.parse(readFileSync("reports/shop-scripted.json", "utf8")) as ScriptedRecord[];

const current = [...axeFindings(scan.findings), ...scriptedFindings(scripted)];
const result: GateResult = evaluateGate(current, baseline, today, platform);

function printFinding(line: string): void {
  console.log(`  - ${line}`);
}

console.log(`Gate as of ${result.asOf} (${result.platform}): ${result.passed ? "PASS" : "FAIL"}`);
console.log(
  `  current: ${String(current.length)} findings (${String(scan.findings.length)} axe + ${String(current.length - scan.findings.length)} scripted)`,
);
console.log(
  `  accepted by waiver: ${String(result.acceptedWaivers.length)}, false positives: ${String(result.falsePositives.length)}, new: ${String(result.newFindings.length)}`,
);
if (result.otherPlatformEntries.length > 0) {
  console.log(
    `  scoped to another environment, not judged here: ${String(result.otherPlatformEntries.length)} (${[...new Set(result.otherPlatformEntries.map((entry) => entry.platform ?? ""))].join(", ")})`,
  );
}
const expiries = result.acceptedWaivers
  .map((entry) => entry.waiver?.expires ?? "")
  .filter((value) => value !== "")
  .sort();
const soonest = expiries[0];
if (soonest) {
  console.log(`  waivers expire from ${soonest} to ${expiries[expiries.length - 1] ?? soonest}`);
  const days = Math.floor(
    (Date.parse(`${soonest}T00:00:00Z`) - Date.parse(`${result.asOf}T00:00:00Z`)) / 86_400_000,
  );
  if (days <= 30) console.log(`  warning: the soonest waiver expires in ${String(days)} day(s)`);
}

if (result.newFindings.length > 0) {
  console.log("NEW findings (not in the baseline):");
  for (const finding of result.newFindings) {
    printFinding(`${finding.rule} (${finding.criterion}): ${finding.detail}`);
  }
}
if (result.expiredWaivers.length > 0) {
  console.log("EXPIRED waivers:");
  for (const expired of result.expiredWaivers) {
    printFinding(
      `${expired.entry.rule} (${expired.entry.criterion}) expired ${expired.expiry}, overdue ${String(expired.overdueDays)} day(s): ${expired.entry.note}`,
    );
  }
}
if (result.staleWaivers.length > 0) {
  console.log(
    "STALE waivers (finding no longer reported: remove the waiver so the baseline stays true):",
  );
  for (const stale of result.staleWaivers) printFinding(`${stale.rule}: ${stale.note}`);
}
if (result.unwaivedDefects.length > 0) {
  console.log("DEFECTS without a waiver:");
  for (const entry of result.unwaivedDefects) printFinding(`${entry.rule}: ${entry.note}`);
}
if (result.invalidEntries.length > 0) {
  console.log("INVALID baseline entries:");
  for (const error of result.invalidEntries) printFinding(error);
}

process.exit(result.passed ? 0 : 1);
