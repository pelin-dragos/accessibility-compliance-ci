# 0007 — The report is a data model with an HTML view and an evidence bundle

**Status:** accepted (2026-12-30)

## Context

An accessibility audit has to be readable by three different readers: a manager who wants the
verdict, a developer who wants the offending element, and an auditor who wants the criterion
and the clause. Hand-written reports go stale the moment a check changes.

## Decision

- `npm run report` builds one JSON model (`reports/conformance.json`): generated date,
  subject, standard, mapping, verdict (gate status, findings, waiver expiry, criteria
  summary), the 55-criterion table, the 15 states, findings with keys and evidence, trend
  (history snapshots), coverage (axe criteria, lab counts, scripted checks), evidence
  (screenshots, DOM snippets) and the limits.
- The HTML report (`reports/conformance.html`) is rendered from that model only — no number
  typed in HTML.
- The **evidence bundle** (`reports/evidence/`): one screenshot per state, one DOM snippet per
  axe rule — the `html` field of the occurrence.
- **EN 301 549 mapping**: each criterion row carries its clause as `9.<criterion>` and marks
  whether the clause is cited by EN 301 549 v3.2.1 (WCAG 2.1) and v4.1.1 (WCAG 2.2); the six
  criteria new in WCAG 2.2 are marked "v4.1.1 only".
- `a11y/history.json` receives one snapshot per report run (date, keys, counts, gate status):
  the trend table of later reports is built from it.
- CI publishes the same three artefacts (report, evidence, Playwright HTML report) to
  `gh-pages`.

## Consequences

- A number on the published page can be traced to the JSON field and to the run that measured
  it.
- The report names its limits (5 statements in the `limits` array) instead of leaving them to
  the reader.
- A history snapshot written by a Windows run carries 37 keys; the published Linux run carries
  38 (the reflow finding, scoped `linux`).

## Rejected alternatives

- **A hand-written report.** Stale at the first code change.
- **Markdown generated from tests.** No tables worth reading, no evidence next to it, poor
  print.
- **A dashboard service.** Another account and another secret for a static report that a
  branch can host.
