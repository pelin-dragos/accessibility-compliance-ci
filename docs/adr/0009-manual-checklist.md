# 0009 — What a machine cannot judge is a written manual step, not a pass

**Status:** accepted (2026-12-30)

## Context

Automated accessibility tools cover part of WCAG: in this project 23 of 55 criteria have an
axe rule and 33 of 55 have a planted control. The temptation is to print "37 of 55 passed"
as if the rest were fine.

## Decision

- The report gives each criterion one of three statuses only: **fail** (a finding or a failed
  check), **pass automated** (a rule or scripted check ran and found nothing), **manual
  check** (nothing automatic ran). The manual count is on the verdict line, in bold, next to
  the pass count: `9 fail, 24 pass automated, 22 manual check`.
- `docs/manual-checklist.md` turns every manual status into a step: what to do, what to
  record. It covers the 22 criteria with no planted control, the 9 in the lab classified
  `manual`, the 2 left as axe _review_ items, the `color-contrast` results axe leaves
  _incomplete_ on all 15 states, and one screen-reader pass over the checkout.
- The report's `limits` array states in plain words what the number is not: not a
  certification, not a legal opinion, a rule that fires on nothing is not proof of conformity,
  a waived finding is still a failure of its criterion.

## Consequences

- Nobody can read the report as "compliant": the words, the manual count and the limits say
  otherwise on the first screen.
- A manual check left undone stays _manual check_ — it never turns green by itself.

## Rejected alternatives

- **Count manual criteria as passed.** The most common way an accessibility report misleads.
- **Omit manual criteria from the table.** Then 55 becomes 23 in the reader's head.
- **Automate the screen reader with a library.** Screen-reader output is experience, not
  DOM; a fake "pass" would be worse than a checklist.
