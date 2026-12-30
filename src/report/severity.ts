/* Severity by legal exposure: what a finding costs the operator of the shop if an authority or a
   court looks at it.

   Four levels, from the way the European Accessibility Act is enforced in practice (an order
   that cannot be completed with assistive technology is the case regulators have run):

     critical  the defect stops a person from completing a purchase or signing in
     serious   a core task (find a product, register, use the header) is blocked or put in doubt,
               or a level A failure sits on the purchase path
     moderate  a task is possible but slower or harder; no demonstrated blocker
     minor     markup or sizing defects with no demonstrated task blockage

   The table is written per rule and per scripted check; a rule missing from it is reported as
   "moderate" with the reason printed, never quietly dropped. */

export type Severity = "critical" | "serious" | "moderate" | "minor";

export const SEVERITY_ORDER: readonly Severity[] = ["critical", "serious", "moderate", "minor"];

export interface SeverityAssessment {
  readonly severity: Severity;
  readonly rationale: string;
}

export const SEVERITY: Readonly<Record<string, SeverityAssessment>> = {
  "aria-hidden-focus": {
    severity: "serious",
    rationale:
      "The header language selector keeps focusable options inside an aria-hidden region on every page: a screen-reader user meets controls that are hidden from the accessibility tree. The purchase is still possible.",
  },
  "button-name": {
    severity: "serious",
    rationale:
      "An icon-only button in the sign-in and registration forms has no accessible name: a screen-reader user cannot tell what the control does.",
  },
  "label-content-name-mismatch": {
    severity: "serious",
    rationale:
      "The header cart link's visible text is not part of its accessible name: voice control users cannot reach it by the words they see.",
  },
  list: {
    severity: "minor",
    rationale:
      "Lists drawn with children that are not list items: the structure is announced wrongly but every item stays reachable.",
  },
  "target-size": {
    severity: "minor",
    rationale:
      "Product card links below 24x24 CSS px: more precision needed on touch; the link still works with enough accuracy.",
  },
  "non-text-contrast": {
    severity: "moderate",
    rationale:
      "Control boundaries below 3:1 (sort select and search input at 1.30:1, clear-search button fill at 1.63:1): the controls are operable, but their edge is hard to see.",
  },
  "error-announcement": {
    severity: "serious",
    rationale:
      "The registration errors are neither tied to their field nor in a live region: a screen-reader user may not know why registration failed, which blocks creating an account.",
  },
  "input-purpose": {
    severity: "moderate",
    rationale:
      "Form fields carry no autocomplete token: slower to fill on mobile and with assistive technology; every field still works by hand.",
  },
  reflow: {
    severity: "moderate",
    rationale:
      "At 320 CSS px the cart table needs sideways scrolling (measured: scrollWidth 430 against 320 on Linux fonts, 320 on Windows fonts): the purchase stays possible, the content has to be panned.",
  },
};

export function assessSeverity(rule: string): SeverityAssessment {
  return (
    SEVERITY[rule] ?? {
      severity: "moderate",
      rationale: `Rule "${rule}" has no entry in the severity model yet; reported as moderate until it is classified.`,
    }
  );
}

export function worstSeverity(values: readonly Severity[]): Severity | null {
  for (const candidate of SEVERITY_ORDER) {
    if (values.includes(candidate)) return candidate;
  }
  return null;
}
