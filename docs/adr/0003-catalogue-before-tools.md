# 0003 — The violation catalogue is written before the pages and the tools

**Status:** accepted (2026-12-29)

## Context

If you build fixtures after choosing the tool, you prove the tool catches what it already
catches. The interesting facts are the opposite: where does the tool stay silent, and where
does it raise an alarm on a conformant control?

## Decision

`docs/planted-violations.md` is written first: one row per WCAG 2.2 A/AA criterion in scope
(55), each saying what the conformant control is, what the violation is, and which class of
check is _planned_ to catch it. Then the pages and the checks are written to the catalogue.

- Each planted criterion has a **control** (must raise nothing) and a **violation** (must be
  caught by the planned class).
- Classes: `axe` (a rule catches it), `axe-review` (the rule puts it in _incomplete_, a
  person confirms), `scripted` (our own check), `manual` (no automation possible).
- 33 criteria are planted; 22 are outside the lab with the reason written down (a fixture
  would prove nothing: media alternatives, reflow, pointer gestures, consistent navigation…).
- The run fails if a control raises a violation, or if a planted class stays silent.

## Consequences

Measured on the first run after classification (2026-12-29): 33 controls, 0 false positives,
and most of the plan held. Seven criteria moved after measurement because the tool disagreed
with the plan: 1.2.1 (`audio-caption` is deprecated in axe 4.14 and silent → manual), 1.2.2
and 1.2.5 (the rule lands in _incomplete_ → `axe-review`), 2.4.6 (`empty-heading` is
best-practice only → scripted), 1.4.1 (`link-in-text-block` passed until the fixture had the
link contrast below 3:1 → scripted), 1.4.11 (no non-text contrast rule → scripted), 2.4.1
(`bypass` did not fire on hash links → fixture with real links, `axe-review`).

## Rejected alternatives

- **Scan the shop only.** Every finding would be "axe said so"; nothing would show what
  axe cannot see on the shop (input purpose, non-text contrast, keyboard, reflow).
- **Trust the tool's tag documentation.** Measured coverage of 23 of 55 criteria is 20 points
  lower than "WCAG 2.2 AA supported" suggests; the lab makes that number impossible to fudge.
