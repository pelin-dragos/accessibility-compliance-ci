/* WCAG 2.2 level A and AA: the 55 success criteria the report answers for, each with its
   EN 301 549 clause.

   Numbering: EN 301 549 numbers web-content clauses 9.<success criterion>, so WCAG 2.5.8 is
   9.2.5.8 (checked against ETSI EN 301 549 V4.1.1, which moved clause 9 to WCAG 2.2, and
   V3.2.1, which was WCAG 2.1). The six criteria that only exist from WCAG 2.2 have no clause
   in V3.2.1: they are marked "v4.1.1 only" and the report says so next to them. */

export type Level = "A" | "AA";

export interface Criterion {
  readonly id: string;
  readonly name: string;
  readonly level: Level;
  /** EN 301 549 clause, "9." + the criterion number. */
  readonly en: string;
  readonly enBasis: "v3.2.1 and v4.1.1" | "v4.1.1 only (WCAG 2.2)";
}

type Row = readonly [id: string, name: string, level: Level];

const ROWS: readonly Row[] = [
  ["1.1.1", "Non-text Content", "A"],
  ["1.2.1", "Audio-only and Video-only (Prerecorded)", "A"],
  ["1.2.2", "Captions (Prerecorded)", "A"],
  ["1.2.3", "Audio Description or Media Alternative (Prerecorded)", "A"],
  ["1.3.1", "Info and Relationships", "A"],
  ["1.3.2", "Meaningful Sequence", "A"],
  ["1.3.3", "Sensory Characteristics", "A"],
  ["1.4.1", "Use of Color", "A"],
  ["1.4.2", "Audio Control", "A"],
  ["2.1.1", "Keyboard", "A"],
  ["2.1.2", "No Keyboard Trap", "A"],
  ["2.1.4", "Character Key Shortcuts", "A"],
  ["2.2.1", "Timing Adjustable", "A"],
  ["2.2.2", "Pause, Stop, Hide", "A"],
  ["2.3.1", "Three Flashes or Below Threshold", "A"],
  ["2.4.1", "Bypass Blocks", "A"],
  ["2.4.2", "Page Titled", "A"],
  ["2.4.3", "Focus Order", "A"],
  ["2.4.4", "Link Purpose (In Context)", "A"],
  ["2.5.1", "Pointer Gestures", "A"],
  ["2.5.2", "Pointer Cancellation", "A"],
  ["2.5.3", "Label in Name", "A"],
  ["2.5.4", "Motion Actuation", "A"],
  ["3.1.1", "Language of Page", "A"],
  ["3.2.1", "On Focus", "A"],
  ["3.2.2", "On Input", "A"],
  ["3.3.1", "Error Identification", "A"],
  ["3.3.2", "Labels or Instructions", "A"],
  ["4.1.2", "Name, Role, Value", "A"],
  ["1.2.4", "Captions (Live)", "AA"],
  ["1.2.5", "Audio Description (Prerecorded)", "AA"],
  ["1.3.4", "Orientation", "AA"],
  ["1.3.5", "Identify Input Purpose", "AA"],
  ["1.4.3", "Contrast (Minimum)", "AA"],
  ["1.4.4", "Resize Text", "AA"],
  ["1.4.5", "Images of Text", "AA"],
  ["1.4.10", "Reflow", "AA"],
  ["1.4.11", "Non-text Contrast", "AA"],
  ["1.4.12", "Text Spacing", "AA"],
  ["1.4.13", "Content on Hover or Focus", "AA"],
  ["2.4.5", "Multiple Ways", "AA"],
  ["2.4.6", "Headings and Labels", "AA"],
  ["2.4.7", "Focus Visible", "AA"],
  ["2.4.11", "Focus Not Obscured (Minimum)", "AA"],
  ["2.5.7", "Dragging Movements", "AA"],
  ["2.5.8", "Target Size (Minimum)", "AA"],
  ["3.1.2", "Language of Parts", "AA"],
  ["3.2.3", "Consistent Navigation", "AA"],
  ["3.2.4", "Consistent Identification", "AA"],
  ["3.2.6", "Consistent Help", "AA"],
  ["3.3.3", "Error Suggestion", "AA"],
  ["3.3.4", "Error Prevention (Legal, Financial, Data)", "AA"],
  ["3.3.7", "Redundant Entry", "AA"],
  ["3.3.8", "Accessible Authentication (Minimum)", "AA"],
  ["4.1.3", "Status Messages", "AA"],
];

/** Criteria added by WCAG 2.2: no clause in EN 301 549 V3.2.1, clause exists in V4.1.1. */
export const WCAG22_ONLY: ReadonlySet<string> = new Set([
  "2.4.11",
  "2.5.7",
  "2.5.8",
  "3.2.6",
  "3.3.7",
  "3.3.8",
]);

export const CRITERIA: readonly Criterion[] = ROWS.map(([id, name, level]) => ({
  id,
  name,
  level,
  en: `9.${id}`,
  enBasis: WCAG22_ONLY.has(id) ? "v4.1.1 only (WCAG 2.2)" : "v3.2.1 and v4.1.1",
}));

export const CRITERIA_BY_ID: ReadonlyMap<string, Criterion> = new Map(
  CRITERIA.map((criterion) => [criterion.id, criterion]),
);

/** The 23 criteria axe-core 4.14.1 has at least one rule for, measured in stage 1
    (scripts/axe-coverage.mjs on 2026-12-29). */
export const AXE_COVERED: ReadonlySet<string> = new Set([
  "1.1.1",
  "1.2.1",
  "1.2.2",
  "1.3.1",
  "1.3.4",
  "1.3.5",
  "1.4.1",
  "1.4.2",
  "1.4.3",
  "1.4.4",
  "1.4.12",
  "2.1.1",
  "2.2.1",
  "2.2.2",
  "2.4.1",
  "2.4.2",
  "2.4.4",
  "2.5.3",
  "2.5.8",
  "3.1.1",
  "3.1.2",
  "3.3.2",
  "4.1.2",
]);
