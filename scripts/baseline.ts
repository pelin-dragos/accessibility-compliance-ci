/* Builds a11y/baseline.json out of the two hand-written files:
     a11y/triage.json   — what each known finding is (defect / false positive) and why
     a11y/waivers.json  — the accepted defects: owner, reason, expiry
   The baseline is generated so nobody edits the joined file by hand; the gate reads it.

   Usage: npm run baseline */

import { readFileSync, writeFileSync } from "node:fs";
import type { Baseline, BaselineEntry } from "../src/gate/gate.ts";

interface TriageEntry {
  readonly key: string;
  readonly kind: "axe" | "scripted";
  readonly rule: string;
  readonly criterion: string;
  readonly class: "defect" | "false-positive";
  readonly note: string;
  readonly platform?: string;
}

interface Triage {
  readonly version: number;
  readonly written: string;
  readonly entries: readonly TriageEntry[];
}

interface WaiverFile {
  readonly version: number;
  readonly waivers: readonly {
    readonly key: string;
    readonly rule: string;
    readonly owner: string;
    readonly reason: string;
    readonly expires: string;
    readonly platform?: string;
  }[];
}

const triage = JSON.parse(readFileSync("a11y/triage.json", "utf8")) as Triage;
const waiverFile = JSON.parse(readFileSync("a11y/waivers.json", "utf8")) as WaiverFile;

const errors: string[] = [];
const triageByKey = new Map<string, TriageEntry>();
for (const entry of triage.entries) {
  if (triageByKey.has(entry.key)) errors.push(`triage: duplicate key ${entry.key}`);
  triageByKey.set(entry.key, entry);
  if (entry.note.trim() === "") errors.push(`triage: ${entry.key} has no note`);
}

const waiverByKey = new Map<string, WaiverFile["waivers"][number]>();
for (const waiver of waiverFile.waivers) {
  const entry = triageByKey.get(waiver.key);
  if (!entry) errors.push(`waivers: ${waiver.key} (${waiver.rule}) is not in triage.json`);
  if (entry?.class === "false-positive") {
    errors.push(`waivers: ${waiver.key} is a false positive; it must not have a waiver`);
  }
  if (entry && entry.rule !== waiver.rule) {
    errors.push(`waivers: ${waiver.key} names ${waiver.rule}, triage says ${entry.rule}`);
  }
  if (waiverByKey.has(waiver.key)) errors.push(`waivers: duplicate waiver for ${waiver.key}`);
  waiverByKey.set(waiver.key, waiver);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(waiver.expires)) {
    errors.push(`waivers: ${waiver.key} expiry "${waiver.expires}" is not YYYY-MM-DD`);
  }
  if (waiver.owner.trim() === "") errors.push(`waivers: ${waiver.key} has no owner`);
  if (waiver.reason.trim() === "") errors.push(`waivers: ${waiver.key} has no reason`);
  if (waiver.platform !== entry?.platform) {
    errors.push(
      `waivers: ${waiver.key} platform "${waiver.platform ?? ""}" must match triage "${entry?.platform ?? ""}"`,
    );
  }
}

if (errors.length > 0) {
  console.error("Baseline not written:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const entries: BaselineEntry[] = [...triage.entries]
  .sort((a, b) => a.rule.localeCompare(b.rule) || a.key.localeCompare(b.key))
  .map((entry) => {
    const waiver = waiverByKey.get(entry.key);
    return {
      key: entry.key,
      kind: entry.kind,
      rule: entry.rule,
      criterion: entry.criterion,
      class: entry.class,
      note: entry.note,
      ...(entry.platform !== undefined ? { platform: entry.platform } : {}),
      ...(waiver
        ? { waiver: { owner: waiver.owner, reason: waiver.reason, expires: waiver.expires } }
        : {}),
    };
  });

const baseline: Baseline = {
  version: 1,
  generatedAt: new Date().toISOString().slice(0, 10),
  entries,
};

writeFileSync("a11y/baseline.json", `${JSON.stringify(baseline, null, 2)}\n`);

const defects = entries.filter((entry) => entry.class === "defect");
const unwaived = defects.filter((entry) => !entry.waiver);
console.log(
  `a11y/baseline.json: ${String(entries.length)} entries — ${String(entries.length - defects.length)} false positive(s), ${String(defects.length)} defect(s), ${String(unwaived.length)} without a waiver`,
);
if (unwaived.length > 0) {
  console.log("Defects without a waiver (the gate will fail on them until waived or fixed):");
  for (const entry of unwaived) console.log(`  - ${entry.rule}: ${entry.note}`);
}
