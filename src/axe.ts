/* The automated scan: axe-core with the WCAG 2.2 A and AA rule set.

   What comes back is a normalised finding, not axe's raw object, so later stages can store,
   compare and fingerprint findings without depending on axe's internal shape.

   axe checks only what a machine can check. A clean scan says nothing about whether a label
   makes sense to a person or whether the page works with a keyboard. */

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** WCAG 2.0, 2.1 and 2.2, levels A and AA, as axe tags them. */
export const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"] as const;

export interface Finding {
  /** The axe rule id, for example `image-alt`. */
  readonly rule: string;
  /** axe's own severity: minor, moderate, serious or critical (null when axe has none). */
  readonly impact: string | null;
  /** The WCAG success criteria the rule maps to, for example `wcag111`. */
  readonly criteria: string[];
  /** How many elements on the page break the rule. */
  readonly nodes: number;
  /** One-line description from axe. */
  readonly help: string;
}

export async function scan(page: Page): Promise<Finding[]> {
  const result = await new AxeBuilder({ page }).withTags([...TAGS]).analyze();
  return result.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact ?? null,
    criteria: violation.tags.filter((tag) => /^wcag\d+$/.test(tag)),
    nodes: violation.nodes.length,
    help: violation.help,
  }));
}

/** The rule ids only, sorted, for comparisons and baseline lists. */
export function ruleIds(findings: readonly Finding[]): string[] {
  return [...new Set(findings.map((finding) => finding.rule))].sort();
}
