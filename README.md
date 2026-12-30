# accessibility-compliance-ci

[![CI](https://github.com/pelin-dragos/accessibility-compliance-ci/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pelin-dragos/accessibility-compliance-ci/actions/workflows/ci.yml)

Accessibility compliance checks for an e-commerce checkout: WCAG 2.2 AA against Toolshop 2.0, mapped
to EN 301 549, with a planted-violation lab, a written triage, waivers that expire and a gate that
fails on anything new.

**Live report:** <https://pelin-dragos.github.io/accessibility-compliance-ci/>

## Documents

- [`docs/planted-violations.md`](docs/planted-violations.md) — the lab catalogue: one conformant
  control and one planted violation per criterion, and what the tools actually caught
- [`docs/stage-1-spike.md`](docs/stage-1-spike.md) — axe-core coverage of WCAG 2.2 A/AA, measured
- [`docs/stage-3-scan.md`](docs/stage-3-scan.md) — the fifteen shop states, the findings, the scripted checks
- [`docs/stage-4-gate.md`](docs/stage-4-gate.md) — triage, waivers, baseline and the gate
- [`docs/stage-5-report.md`](docs/stage-5-report.md) — the conformance report and the evidence bundle
- [`docs/stage-6-ci.md`](docs/stage-6-ci.md) — what CI runs, what was measured on the runners, and the finding CI uncovered
- [`docs/ci-cd.md`](docs/ci-cd.md) — the workflow, the branch rules and what was measured on GitHub's runners

The full onboarding guide (what it checks, what it does NOT check and why, how to run it, how to
read the report) comes with the showcase stage.
