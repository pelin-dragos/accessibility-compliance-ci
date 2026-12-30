# 0002 — TypeScript, Playwright and `@axe-core/playwright`

**Status:** accepted (2026-12-29)

## Context

axe-core is the de facto automated engine for WCAG rules, and it is JavaScript. The checks need
a real browser: focus order, announcements, reflow and contrast are properties of rendered
pages, not of HTML text. The project has to be usable as a library (`src/`), a test suite
(`tests/`) and a CI job without a second language.

## Decision

- **TypeScript** throughout, run by Node 22 with its built-in type stripping for the scripts
  and Playwright's transpiler for the tests.
- **Playwright** for navigation, interaction, accessibility snapshots and as the test runner
  for every level (unit tests of the gate and report model included — no second test runner).
- **`@axe-core/playwright`** 4.14.1 for axe injection, pinned; `playwright-core` override pinned
  to the same version so the types do not split.
- **Vitest is not used.** The pure functions are tested through Playwright's runner; one
  runner, one report.

## Consequences

- A second TypeScript project in the portfolio is deliberate: axe is a JS product and the
  strongest evidence for accessibility work in JS.
- `page.evaluate` is the boundary for every browser-side measurement; the functions it evals
  are small and inline (no `new Function` from strings).
- `fullyParallel: false` for measurement specs, because reports are written at the end of a
  run and workers would race.

## Rejected alternatives

- **Python + axe-selenium-python.** The axe bindings lag behind the JS package; the lab and
  the report would be split across two languages.
- **Lighthouse / pa11y CI.** Good for a score, not for per-criterion evidence, fingerprinting
  and waivers; axe is inside them anyway.
- **Cypress.** Less useful keyboard model and fewer browser-side primitives for the scripted
  checks.
