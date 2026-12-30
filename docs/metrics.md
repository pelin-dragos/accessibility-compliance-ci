# Metrics

Every figure on a page or in a report comes from here or from a generated file. Measured on
2026-12-30, Node 22.23.2, axe-core 4.14.1, @playwright/test 1.65.2, Chromium (Playwright
build). "Linux CI" means the Ubuntu runner of run 52780595008; "Windows" means the author's
machine (the difference is one finding, explained in `docs/stage-6-ci.md`).

| Metric                              | Value                                                  |
| ----------------------------------- | ------------------------------------------------------ |
| Criteria in scope                   | 55                                                     |
| Criteria with at least one axe rule | 23                                                     |
| axe rules evaluated                 | 105                                                    |
| Lab controls scanned                | 33                                                     |
| Lab false positives                 | 0                                                      |
| Lab planted caught by axe           | 11 of 11                                               |
| Lab left as axe review              | 2 of 2                                                 |
| Lab proved by scripted check        | 11 of 11                                               |
| Lab put down as manual              | 9 of 9                                                 |
| Planted criteria axe does not catch | 22 of 33                                               |
| Criteria outside the lab            | 22                                                     |
| Shop states walked                  | 15                                                     |
| axe occurrences                     | 41                                                     |
| Unique axe findings                 | 11                                                     |
| Scripted checks on the shop         | 11 checks, 23 results (19 pass, 4 fail)                |
| Journey checks                      | 6                                                      |
| Shop findings, Linux CI             | 38                                                     |
| Shop findings, Windows              | 37                                                     |
| Severity, Linux CI                  | critical 0, serious 14, moderate 16, minor 8           |
| Severity, Windows                   | critical 0, serious 14, moderate 15, minor 8           |
| Criteria status, Linux CI           | 9 fail, 24 pass automated, 22 manual                   |
| Criteria status, Windows            | 8 fail, 25 pass automated, 22 manual                   |
| Waivers                             | 38, expiry 2027-06-30                                  |
| False positives on the shop         | 0                                                      |
| Keyboard checkout                   | 6 steps, 17 Tab stops at payment, pay with the "c" key |
| Tests, static                       | 60                                                     |
| Tests, shop                         | 11                                                     |
| Tests, local full suite             | 76                                                     |
| CI static job                       | 1 min 07 s                                             |
| CI shop job                         | 4 min 03 s                                             |
| CI publish job                      | 7 s                                                    |
| CI whole run                        | 5 min 45 s                                             |
| Evidence bundle                     | 15 screenshots, 11 DOM snippets                        |

## Findings per rule (Linux CI)

Sums: 1 + 1 + 1 + 4 + 4 + 3 + 11 + 12 + 1 = 38 findings. Severity sums: serious 14, moderate 16,
minor 8. Every defect is an upstream Toolshop 2.0 defect under a waiver that expires on
2027-06-30; none is a false positive of the checks (the false positives found on the way are in
`docs/stage-3-scan.md`).

| Rule                        | Criterion | Findings | States | Severity | Waiver           |
| --------------------------- | --------- | -------- | ------ | -------- | ---------------- |
| aria-hidden-focus           | 4.1.2     | 1        | 15     | serious  | until 2027-06-30 |
| button-name                 | 4.1.2     | 1        | 4      | serious  | until 2027-06-30 |
| label-content-name-mismatch | 2.5.3     | 1        | 5      | serious  | until 2027-06-30 |
| list                        | 1.3.1     | 4        | 6      | minor    | until 2027-06-30 |
| target-size                 | 2.5.8     | 4        | 1      | minor    | until 2027-06-30 |
| non-text-contrast           | 1.4.11    | 3        | 1      | moderate | until 2027-06-30 |
| error-announcement          | 3.3.1     | 11       | 1      | serious  | until 2027-06-30 |
| input-purpose               | 1.3.5     | 12       | 2      | moderate | until 2027-06-30 |
| reflow                      | 1.4.10    | 1        | 1      | moderate | until 2027-06-30 |

`reflow` exists on Linux CI only (the cart table overflows 320 px with the Linux fonts and fits
with the Windows ones): the triage, waiver and baseline entries carry `platform: "linux"`, and
the gate sets them aside on Windows.

## What the figures mean

- **Criteria with at least one axe rule — 23 of 55** (42 %): the single most useful number for
  anyone who plans an audit. The other 32 criteria are manual checks or the scripted checks,
  listed in the report.
- **Lab 0 false positives / 11 of 11 planted caught by axe / 2 of 2 review / 11 of 11 scripted /
  9 of 9 silent as planned; axe does not catch 22 of the 33 planted criteria** (2 it only
  reviews, 11 are proved by a scripted check, 9 are manual): the tools do what the catalogue
  written before them says, and where they are silent they are silent as predicted.
- **38 findings, all waived, 0 false positives**: the gate's input is a list of real upstream
  defects with an owner and a date.
- **Keyboard checkout passes**: 6 steps to the payment page, 17 Tab stops there, the "c" key
  pays. It is the only journey check that is a core task; it is a scripted check in
  `src/checks/journeys.ts`.
