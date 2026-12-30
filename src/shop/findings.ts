/* Fingerprints and the merge that deduplicates findings across the states of the shop.

   A finding is one violation of one rule on one element. The fingerprint is built from the rule
   and the element's selector path only — not from the state or the run — so the same header link
   reported on five pages is one finding that names five states, and a second run produces the
   same fingerprint. That is what a baseline (stage 4) and a trend (stage 5) need. */

import { createHash } from "node:crypto";

export interface Occurrence {
  readonly rule: string;
  readonly impact: string | null;
  readonly criteria: readonly string[];
  readonly help: string;
  /** The selector path axe used for the element, joined with " >>> ". */
  readonly target: string;
  /** The element's DOM as axe saw it (trimmed), the first piece of evidence. */
  readonly html: string;
}

export interface StateScan {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly occurrences: readonly Occurrence[];
  readonly needsReview: readonly string[];
}

export interface Finding {
  readonly fingerprint: string;
  readonly rule: string;
  readonly impact: string | null;
  readonly criteria: readonly string[];
  readonly help: string;
  readonly targets: readonly string[];
  readonly states: readonly string[];
  readonly occurrences: number;
  /** The DOM of the first element seen, for the evidence bundle. */
  readonly html: string;
}

export function fingerprint(rule: string, target: string): string {
  return createHash("sha256").update(`${rule}\u0000${target}`).digest("hex").slice(0, 16);
}

export interface MergedScan {
  readonly findings: readonly Finding[];
  readonly summary: {
    readonly states: number;
    readonly statesWithFindings: number;
    readonly rawOccurrences: number;
    readonly uniqueFindings: number;
    readonly findingsByRule: Readonly<Record<string, number>>;
    readonly needsReviewByState: Readonly<Record<string, readonly string[]>>;
  };
}

export function mergeStates(states: readonly StateScan[]): MergedScan {
  const byFingerprint = new Map<
    string,
    {
      rule: string;
      impact: string | null;
      criteria: readonly string[];
      help: string;
      targets: Set<string>;
      states: Set<string>;
      occurrences: number;
      html: string;
    }
  >();
  let rawOccurrences = 0;

  for (const state of states) {
    for (const occurrence of state.occurrences) {
      rawOccurrences += 1;
      const print = fingerprint(occurrence.rule, occurrence.target);
      const existing = byFingerprint.get(print);
      if (existing) {
        existing.targets.add(occurrence.target);
        existing.states.add(state.id);
        existing.occurrences += 1;
      } else {
        byFingerprint.set(print, {
          rule: occurrence.rule,
          impact: occurrence.impact,
          criteria: occurrence.criteria,
          help: occurrence.help,
          targets: new Set([occurrence.target]),
          states: new Set([state.id]),
          occurrences: 1,
          html: occurrence.html,
        });
      }
    }
  }

  const findings: Finding[] = [...byFingerprint.entries()]
    .map(([print, value]) => ({
      fingerprint: print,
      rule: value.rule,
      impact: value.impact,
      criteria: value.criteria,
      help: value.help,
      targets: [...value.targets].sort(),
      states: [...value.states].sort(),
      occurrences: value.occurrences,
      html: value.html,
    }))
    .sort((a, b) => a.rule.localeCompare(b.rule) || a.fingerprint.localeCompare(b.fingerprint));

  const findingsByRule: Record<string, number> = {};
  for (const finding of findings) {
    findingsByRule[finding.rule] = (findingsByRule[finding.rule] ?? 0) + 1;
  }

  const needsReviewByState: Record<string, readonly string[]> = {};
  for (const state of states) {
    if (state.needsReview.length > 0) needsReviewByState[state.id] = state.needsReview;
  }

  return {
    findings,
    summary: {
      states: states.length,
      statesWithFindings: states.filter((state) => state.occurrences.length > 0).length,
      rawOccurrences,
      uniqueFindings: findings.length,
      findingsByRule,
      needsReviewByState,
    },
  };
}
