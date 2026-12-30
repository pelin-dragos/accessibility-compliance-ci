/* Turning the two measurement outputs into the keys the gate compares.

   axe findings already carry their fingerprint (sha256 of rule + selector path, stage 3).
   A scripted failure is one finding per offending element, keyed by the check, the state and the
   offender text, so a new offender under an accepted check is still a new finding. */

import { createHash } from "node:crypto";
import type { CurrentFinding } from "./gate.ts";

/** The WCAG criterion each scripted check answers to, for the report and the triage file. */
export const CHECK_CRITERION: Readonly<Record<string, string>> = {
  "reading-order": "1.3.2",
  "input-purpose": "1.3.5",
  "heading-text": "2.4.6",
  "non-text-contrast": "1.4.11",
  "keyboard-reachable": "2.1.1",
  "no-keyboard-trap": "2.1.2",
  "focus-order": "2.4.3",
  "focus-visible": "2.4.7",
  "focus-not-obscured": "2.4.11",
  "paste-allowed": "3.3.8",
  "status-announced": "4.1.3",
  "status-announced-action": "4.1.3",
  "error-announcement": "3.3.1, 4.1.3",
  "keyboard-checkout": "2.1.1",
  reflow: "1.4.10",
  "text-spacing": "1.4.12",
  "resize-text": "1.4.4",
};

export interface ScriptedRecord {
  readonly id: string;
  readonly state: string;
  readonly check: string;
  readonly passed: boolean;
  readonly detail: string;
  readonly offenders: readonly string[];
}

export function scriptedKey(check: string, state: string, offender: string): string {
  return createHash("sha256")
    .update(`scripted\u0000${check}\u0000${state}\u0000${offender}`)
    .digest("hex")
    .slice(0, 16);
}

export function scriptedFindings(records: readonly ScriptedRecord[]): CurrentFinding[] {
  const out: CurrentFinding[] = [];
  for (const record of records) {
    if (record.passed) continue;
    const offenders = record.offenders.length > 0 ? record.offenders : ["(no offender named)"];
    for (const offender of offenders) {
      out.push({
        key: scriptedKey(record.check, record.state, offender),
        kind: "scripted",
        rule: record.check,
        criterion: CHECK_CRITERION[record.check] ?? "",
        detail: `${record.state}: ${offender}`,
      });
    }
  }
  return out;
}

export interface AxeReportFinding {
  readonly fingerprint: string;
  readonly rule: string;
  readonly impact: string | null;
  readonly criteria: readonly string[];
  readonly help: string;
  readonly targets: readonly string[];
  readonly states: readonly string[];
  readonly occurrences: number;
}

/** `wcag2411` → `2.4.11`; anything unexpected is passed through unchanged. */
export function formatCriterion(tag: string): string {
  const match = /^wcag(\d)(\d)(\d+)$/.exec(tag);
  if (!match) return tag;
  const [, major = "", minor = "", rest = ""] = match;
  return `${major}.${minor}.${rest}`;
}

export function axeFindings(findings: readonly AxeReportFinding[]): CurrentFinding[] {
  return findings.map((finding) => ({
    key: finding.fingerprint,
    kind: "axe",
    rule: finding.rule,
    criterion: finding.criteria.map(formatCriterion).join(", "),
    detail: `${finding.help} — ${finding.targets[0] ?? ""} (${String(finding.states.length)} states)`,
  }));
}
