# Decisions

One file per decision that would be expensive to reverse. Each says what was chosen, why, and
what was rejected. The stage documents (`docs/stage-*.md`) hold the measurements behind them.

| ADR                                            | Decision                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| [0001](0001-sut-toolshop-and-own-lab.md)       | Toolshop 2.0 (pinned, MIT) as the shop under test, plus our own fixture lab |
| [0002](0002-typescript-playwright-axe.md)      | TypeScript, Playwright and `@axe-core/playwright` as the toolchain          |
| [0003](0003-catalogue-before-tools.md)         | The violation catalogue is written before pages and tools                   |
| [0004](0004-finding-fingerprint.md)            | Findings are fingerprinted and merged; offenders are the outermost element  |
| [0005](0005-waivers-baseline-gate.md)          | Waivers expire; the baseline is generated; the gate is a pure function      |
| [0006](0006-platform-scoped-baseline-entry.md) | A baseline entry can be scoped to a platform                                |
| [0007](0007-report-model-and-en-301-549.md)    | The report is a data model with an HTML view and an evidence bundle         |
| [0008](0008-ci-with-compose-and-pages.md)      | CI runs the same Compose stack and publishes to `gh-pages`                  |
| [0009](0009-manual-checklist.md)               | What a machine cannot judge is a written manual step, not a pass            |
