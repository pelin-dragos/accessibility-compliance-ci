/* Builds the conformance report from the measurement and the gate's baseline. Pure data in,
   pure data out: the CLI reads the files and the HTML renderer takes the object this returns,
   so every sentence of the report can be unit-tested on synthetic input. */

import { evaluateGate, type Baseline } from "../gate/gate.ts";
import {
  axeFindings,
  CHECK_CRITERION,
  formatCriterion,
  scriptedFindings,
  scriptedKey,
  type ScriptedRecord,
} from "../gate/findings.ts";
import type { Finding, StateScan } from "../shop/findings.ts";
import { AXE_COVERED, CRITERIA, CRITERIA_BY_ID, type Level } from "./criteria.ts";
import type { LabStats } from "./labStats.ts";
import { assessSeverity, worstSeverity, type Severity } from "./severity.ts";

export interface HistorySnapshot {
  readonly date: string;
  readonly keys: readonly string[];
  readonly uniqueFindings: number;
  readonly occurrences: number;
  readonly failedCriteria: number;
  readonly gatePassed: boolean;
}

export interface History {
  readonly version: number;
  readonly snapshots: readonly HistorySnapshot[];
}

export interface ReportInput {
  readonly date: string;
  readonly states: readonly StateScan[];
  readonly axe: readonly Finding[];
  readonly scripted: readonly ScriptedRecord[];
  readonly baseline: Baseline;
  readonly history: History;
  readonly lab: LabStats;
  /** File names inside the evidence folder, e.g. "home.png". */
  readonly evidenceFiles: readonly string[];
}

export interface ReportFinding {
  readonly key: string;
  readonly kind: "axe" | "scripted";
  readonly rule: string;
  readonly criteria: readonly string[];
  readonly criterionNames: readonly string[];
  readonly severity: Severity;
  readonly rationale: string;
  readonly detail: string;
  readonly states: readonly string[];
  readonly occurrences: number;
  readonly target: string;
  readonly html: string;
  readonly waiver: {
    readonly owner: string;
    readonly reason: string;
    readonly expires: string;
  } | null;
  readonly firstSeen: string;
  readonly lastSeen: string;
}

export interface ReportCriterion {
  readonly id: string;
  readonly name: string;
  readonly level: Level;
  readonly en: string;
  readonly enBasis: string;
  readonly methods: { readonly axe: boolean; readonly scripted: readonly string[] };
  readonly status: "fail" | "pass" | "manual";
  readonly severity: Severity | null;
  readonly findingKeys: readonly string[];
}

export interface ReportState {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly occurrences: number;
  readonly rules: readonly string[];
  readonly needsReview: readonly string[];
  readonly screenshot: string | null;
}

export interface ConformanceReport {
  readonly generatedFor: string;
  readonly subject: string;
  readonly standard: string;
  readonly mapping: string;
  readonly verdict: {
    readonly gatePassed: boolean;
    readonly openFindings: number;
    readonly waivedFindings: number;
    readonly waivedUntil: string | null;
    readonly criteria: {
      readonly total: number;
      readonly fail: number;
      readonly pass: number;
      readonly manual: number;
    };
    readonly bySeverity: Readonly<Record<Severity, number>>;
  };
  readonly criteria: readonly ReportCriterion[];
  readonly states: readonly ReportState[];
  readonly findings: readonly ReportFinding[];
  readonly trend: readonly HistorySnapshot[];
  readonly coverage: {
    readonly axeCriteria: number;
    readonly manualCriteria: number;
    readonly scriptedChecksOnShop: readonly {
      readonly check: string;
      readonly runs: number;
      readonly failed: number;
    }[];
    readonly lab: LabStats;
  };
  readonly evidence: { readonly screenshots: readonly string[]; readonly domSnippets: number };
  readonly limits: readonly string[];
}

export const LIMITS: readonly string[] = [
  "This is an automated readiness report plus the checks named scripted and manual in the catalogue; it is not a legal opinion and not a certification. There is no official EAA certificate.",
  "axe-core checks only what a machine can check: in this project 23 of the 55 WCAG 2.2 A/AA criteria have a rule at all, and a rule that fires on nothing is not proof that a page conforms.",
  "A waived finding is still a failure of its criterion. The waiver says the defect is known, owned and dated; it does not make the shop conformant.",
  "Resize text is measured with CSS zoom as a heuristic; no real text-only zoom or screen reader was part of this run.",
  "axe's incomplete results (for example color-contrast over gradients) are handed to a person and are not counted as pass or fail here.",
];

function severityCounts(findings: readonly ReportFinding[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  return counts;
}

export function buildReport(input: ReportInput): ConformanceReport {
  const baselineByKey = new Map(input.baseline.entries.map((entry) => [entry.key, entry]));

  // ---- findings: axe + scripted, one record each, joined with the waiver ----
  const rawFindings: ReportFinding[] = [];

  for (const finding of input.axe) {
    const severity = assessSeverity(finding.rule);
    const waiver = baselineByKey.get(finding.fingerprint)?.waiver ?? null;
    const criteria = finding.criteria.map(formatCriterion);
    rawFindings.push({
      key: finding.fingerprint,
      kind: "axe",
      rule: finding.rule,
      criteria,
      criterionNames: criteria.map((id) => CRITERIA_BY_ID.get(id)?.name ?? id),
      severity: severity.severity,
      rationale: severity.rationale,
      detail: finding.help,
      states: finding.states,
      occurrences: finding.occurrences,
      target: finding.targets[0] ?? "",
      html: finding.html,
      waiver,
      firstSeen: input.date,
      lastSeen: input.date,
    });
  }

  for (const record of input.scripted) {
    if (record.passed) continue;
    const severity = assessSeverity(record.check);
    const offenders = record.offenders.length > 0 ? record.offenders : ["(no offender named)"];
    for (const offender of offenders) {
      const key = scriptedKey(record.check, record.state, offender);
      const criteria = (CHECK_CRITERION[record.check] ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter((value) => value !== "");
      const waiver = baselineByKey.get(key)?.waiver ?? null;
      rawFindings.push({
        key,
        kind: "scripted",
        rule: record.check,
        criteria,
        criterionNames: criteria.map((id) => CRITERIA_BY_ID.get(id)?.name ?? id),
        severity: severity.severity,
        rationale: severity.rationale,
        detail: offender,
        states: [record.state],
        occurrences: 1,
        target: "",
        html: "",
        waiver,
        firstSeen: input.date,
        lastSeen: input.date,
      });
    }
  }

  // ---- first and last seen, from the dated snapshots (today included) ----
  const withToday: HistorySnapshot[] = [
    ...input.history.snapshots.filter((snapshot) => snapshot.date !== input.date),
    {
      date: input.date,
      keys: rawFindings.map((finding) => finding.key),
      uniqueFindings: rawFindings.length,
      occurrences: rawFindings.reduce((sum, finding) => sum + finding.occurrences, 0),
      failedCriteria: new Set(rawFindings.flatMap((finding) => finding.criteria)).size,
      gatePassed: false, // filled below
    },
  ];
  const findings: ReportFinding[] = rawFindings.map((finding) => {
    const seen = withToday
      .filter((snapshot) => snapshot.keys.includes(finding.key))
      .map((snapshot) => snapshot.date)
      .sort();
    return {
      ...finding,
      firstSeen: seen[0] ?? input.date,
      lastSeen: seen[seen.length - 1] ?? input.date,
    };
  });

  // ---- the gate, on the same data ----
  const currentForGate = [...axeFindings(input.axe), ...scriptedFindings(input.scripted)];
  const gate = evaluateGate(currentForGate, input.baseline, input.date);

  // ---- criteria ----
  const scriptedChecksById = new Map<string, Set<string>>();
  const scriptedRunCount = new Map<string, { runs: number; failed: number }>();
  for (const record of input.scripted) {
    const stats = scriptedRunCount.get(record.check) ?? { runs: 0, failed: 0 };
    stats.runs += 1;
    if (!record.passed) stats.failed += 1;
    scriptedRunCount.set(record.check, stats);
    for (const id of (CHECK_CRITERION[record.check] ?? "").split(",").map((v) => v.trim())) {
      if (id === "") continue;
      const set = scriptedChecksById.get(id) ?? new Set<string>();
      set.add(record.check);
      scriptedChecksById.set(id, set);
    }
  }

  const criteria: ReportCriterion[] = CRITERIA.map((criterion) => {
    const axeCovered = AXE_COVERED.has(criterion.id);
    const scriptedChecks = [...(scriptedChecksById.get(criterion.id) ?? new Set<string>())].sort();
    const matching = findings.filter((finding) => finding.criteria.includes(criterion.id));
    const status: ReportCriterion["status"] =
      matching.length > 0 ? "fail" : axeCovered || scriptedChecks.length > 0 ? "pass" : "manual";
    return {
      id: criterion.id,
      name: criterion.name,
      level: criterion.level,
      en: criterion.en,
      enBasis: criterion.enBasis,
      methods: { axe: axeCovered, scripted: scriptedChecks },
      status,
      severity: worstSeverity(matching.map((finding) => finding.severity)),
      findingKeys: matching.map((finding) => finding.key),
    };
  });

  const failedCriteriaCount = criteria.filter((criterion) => criterion.status === "fail").length;
  const passCount = criteria.filter((criterion) => criterion.status === "pass").length;
  const manualCount = criteria.filter((criterion) => criterion.status === "manual").length;

  // ---- states ----
  const evidenceSet = new Set(input.evidenceFiles);
  const states: ReportState[] = input.states.map((state) => {
    const file = `${state.id}.png`;
    return {
      id: state.id,
      title: state.title,
      url: state.url,
      occurrences: state.occurrences.length,
      rules: [...new Set(state.occurrences.map((occurrence) => occurrence.rule))].sort(),
      needsReview: state.needsReview,
      screenshot: evidenceSet.has(file) ? file : null,
    };
  });

  // ---- trend and the final verdict ----
  const trend: HistorySnapshot[] = withToday
    .map((snapshot) =>
      snapshot.date === input.date
        ? { ...snapshot, failedCriteria: failedCriteriaCount, gatePassed: gate.passed }
        : snapshot,
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const expiries = findings
    .map((finding) => finding.waiver?.expires)
    .filter((value): value is string => value !== undefined)
    .sort();

  return {
    generatedFor: input.date,
    subject:
      "Toolshop 2.0 practice shop (upstream testsmith-io/practice-software-testing, tag 2.0, commit fbe6d41)",
    standard: "WCAG 2.2 Level AA",
    mapping:
      "EN 301 549: clause 9.<criterion>; V3.2.1 for WCAG 2.1 criteria, V4.1.1 for the six WCAG 2.2 criteria",
    verdict: {
      gatePassed: gate.passed,
      openFindings: findings.length,
      waivedFindings: findings.filter((finding) => finding.waiver !== null).length,
      waivedUntil: expiries[expiries.length - 1] ?? null,
      criteria: {
        total: CRITERIA.length,
        fail: failedCriteriaCount,
        pass: passCount,
        manual: manualCount,
      },
      bySeverity: severityCounts(findings),
    },
    criteria,
    states,
    findings,
    trend,
    coverage: {
      axeCriteria: [...AXE_COVERED].length,
      manualCriteria: manualCount,
      scriptedChecksOnShop: [...scriptedRunCount.entries()]
        .map(([check, stats]) => ({ check, runs: stats.runs, failed: stats.failed }))
        .sort((a, b) => a.check.localeCompare(b.check)),
      lab: input.lab,
    },
    evidence: {
      screenshots: input.evidenceFiles,
      domSnippets: findings.filter((finding) => finding.html !== "").length,
    },
    limits: LIMITS,
  };
}
