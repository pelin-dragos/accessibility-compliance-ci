# accessibility-compliance-ci

[![CI](https://github.com/pelin-dragos/accessibility-compliance-ci/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pelin-dragos/accessibility-compliance-ci/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pelin-dragos/accessibility-compliance-ci)](https://github.com/pelin-dragos/accessibility-compliance-ci/releases)

Accessibility compliance checks for an e-commerce checkout: WCAG 2.2 AA and EN 301 549 against
Toolshop 2.0, with a planted-violation lab, a written triage, waivers that expire and a CI gate
that fails on anything new.

**Live report:** <https://pelin-dragos.github.io/accessibility-compliance-ci/>
**Repository:** <https://github.com/pelin-dragos/accessibility-compliance-ci>

## What it is

An accessibility audit that a team can run on every change. It answers one question — _is this
checkout still usable by people with disabilities, and did this change make it worse?_ — and it
refuses to answer any question it cannot measure.

Three things happen on every run:

1. **The lab is measured.** 33 controls are built from a catalogue written before the tools were
   chosen: one conformant control and one planted violation per WCAG 2.2 A/AA criterion. The run
   records which class of check caught each violation (axe rule, axe review item, scripted
   check, or — deliberately — nothing automatic) and fails if a control raises a violation or a
   planted rule stays silent.
2. **The shop is scanned.** 15 states of Toolshop 2.0 (home, search, product, cart, checkout,
   payment, sign-in, register, contact…) are walked with `@axe-core/playwright`, then 11 scripted
   checks and 6 journey checks (reflow at 320 px, text spacing, 200 % zoom, error announcement,
   status announcements, checkout keyboard-only) run against the same states. Every hit is
   fingerprinted so the same defect gets the same key on every run.
3. **The gate decides.** Each finding must be in `a11y/baseline.json`, and every defect must
   carry a waiver with an owner, a reason and an expiry date. New finding → red. Expired waiver →
   red. Waiver without a finding → red (the list must stay true). Defect without a waiver → red.

The result is published as a conformance report with screenshots and DOM snippets, the full
Playwright HTML report and a pass/fail verdict.

## Quick start (one command per step)

Needs Node 22.18+ (see `.nvmrc`), Docker with Compose, and about 2 GB of disk.

```bash
npm ci                                   # install
npx playwright install chromium          # browser for the tests
npm run stack:up                         # Toolshop 2.0 from its pinned tag (UI :4200, API :8091)
npx playwright test --reporter=list      # everything: lab, engine, gate, report (about 1.5 min)
```

Then either of the two scripts that produce the published artefacts:

```bash
npm run report     # measures the lab and the shop -> reports/conformance.{json,html}, a11y/history.json
npm run gate       # judges today's findings against a11y/baseline.json -> PASS / FAIL, exit code 1 on FAIL
npm run stack:down # stop Toolshop
```

Everything the project needs is in `package.json`; there is no second configuration file and no
hidden setup step. `npm ci` also installs the pre-commit hook (lint-staged: Prettier check plus
ESLint on staged files).

## What the commands do

| Command                            | What it does                                                                                  | Needs the shop? |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | --------------- |
| `npx playwright test tests/lab`    | 44 tests on the 33 planted controls and their conformant neighbours                           | no              |
| `npx playwright test tests/engine` | Walk of 15 states, axe scan, 11 scripted checks, 6 journey checks                             | yes             |
| `npx playwright test tests/gate`   | Gate logic on synthetic findings, on the planted PR proof, and against the live shop baseline | partly          |
| `npx playwright test tests/report` | Report model: criteria statuses, evidence bundle, history snapshot                            | no              |
| `npm run report`                   | Full measurement, writes the report and appends the history snapshot                          | yes             |
| `npm run gate`                     | Judges current findings against the committed baseline                                        | yes             |
| `npm run baseline`                 | Regenerates `a11y/baseline.json` from triage + waivers (refuses bad waivers)                  | no              |

## How to read the report

Open the live report or `reports/conformance.html` after `npm run report`. From the top:

- **Verdict** — gate status, open findings, the latest waiver expiry, the criteria summary.
- **Criteria table** — all 55 WCAG 2.2 A/AA criteria in scope. Each row shows its EN 301 549
  clause (9.x.y.z), whether any axe rule covers it, how it was checked on this run (automated,
  planted lab, manual) and its status: _pass_, _fail_ (with the finding keys) or _manual check_.
- **Findings** — grouped by rule: how many findings, the states they appear in, severity and the
  waiver. Each finding has a stable key (`sha256` of kind, rule, state and element signature,
  first 16 hex characters); the key is what triage, waivers and the baseline refer to.
- **Evidence** — one screenshot per state and a DOM snippet per axe rule, served from
  `evidence/` next to the report.
- **Tests** — the Playwright HTML report of the same run.
- **History** — one row per report snapshot: gate status, findings, criteria failures.

A few things worth knowing before you read a number:

- **Two environments, two numbers.** The cart table needs 430 px at 320 px with the Linux fonts
  and fits at 320 with the Windows fonts, so the cart reflow finding exists on Linux only
  (`platform: "linux"` in triage, waiver and baseline). The published report is the Linux (CI)
  one: **38 findings, 55 criteria = 9 fail / 24 pass automated / 22 manual**. Locally on Windows
  the same commit reports 37 findings and 8 failed criteria, and the gate prints
  `scoped to another environment: 1 (linux)`.
- **Pass does not mean compliant.** The gate is a change detector: 38 open findings sit under
  waivers that expire on 2027-06-30. When one expires the gate fails until the defect is fixed
  or a new decision is written down.
- **Waivers are documents, not flags.** `a11y/waivers.json` carries owner, reason and expiry;
  `scripts/baseline.ts` refuses a waiver without them, with a date that is not `YYYY-MM-DD`, or
  for a key that is not in the triage.
- **False positives are written down too.** A triage entry can be classified `false-positive`
  with a note; it then passes the gate without a waiver and stays on record.

## What it checks

Measured on the run of 2026-12-30 (`docs/metrics.md` in the repository):

- axe-core 4.14.1: 105 rules, **23 of the 55** criteria in scope have at least one rule.
- The lab: **33 criteria planted** (11 proven by an axe rule, 2 left as axe _review_ items, 11
  proven by a scripted check, 9 put down as manual), **0 false positives** on the conformant
  controls; axe does not catch **22 of the 33** planted criteria — the catalogue says which and
  why before any tool is chosen.
- The shop (Linux CI): **38 findings** (11 unique axe findings from 41 occurrences across 15
  states + 26 scripted defects + the 1 Linux-only reflow), by severity critical 0 / serious 14 /
  moderate 16 / minor 8. Every one is an upstream Toolshop 2.0 defect; none is a defect of the
  checks.
- **0 false positives** after the rules were tightened on the shop itself (visually-hidden 1 px
  boxes, overflow that does not clip, borderless controls whose contrast comes from the text).
- Keyboard checkout: the whole purchase goes through with Tab and Enter only (6 steps, 11 steps
  including payment where the card form is filled without a mouse).

## What it does NOT check, and why

The report lists every criterion outside the automatic reach as _manual check_. Nothing in it is
silently skipped; the reason is in `docs/planted-violations.md` and the manual checklist is
`docs/manual-checklist.md`.

- **22 criteria have no planted control** because a fixture in a test page would prove nothing
  (for example 1.2.3 audio description in sign language, 1.4.10 reflow has its own scripted
  check but no lab page, 2.5.1 pointer gestures, 3.1.2 language of parts, 3.2.x on focus/input,
  3.2.6 consistent help). They stay in the criteria table as manual checks.
- **1.2.x media criteria**: the lab shows where axe stops (1.2.2 and 2.4.1 land in _incomplete_;
  1.2.1's rule is deprecated in axe 4.14), and no real screen-reader or captions test is
  automated.
- **axe's `incomplete` bucket**: color-contrast is _incomplete_ on all 15 states because of
  background images and overlays; a human decides.
- **Assistive-technology behaviour** (screen readers, switch access, magnification) is not
  tested. Keyboard model, focus, announcements and structure are.
- **Native apps, PDFs, emails, native dialogs.** The SUT is the web UI.
- **One browser** (Chromium), one engine, one viewport set (320, 1280, 1920).
- **The SUT is pinned and never patched.** Defects found in Toolshop 2.0 are reported, never
  fixed in the application under test; upstream is cloned at run time from tag 2.0 (MIT) and
  never copied into this repository.

## Repository layout

```
a11y/            triage.json · waivers.json · baseline.json (generated) · history.json
docs/            one document per stage of the build, test strategy, metrics, ADRs
fixtures/lab/    the 33 planted controls and their pages; lab.json is the catalogue manifest
scripts/         toolshop.mjs (compose) · axe-coverage.mjs · baseline.ts · gate.ts · report.ts
src/             axe.ts · shop/{walk,findings,api}.ts · checks/{scripted,journeys}.ts
                 gate/gate.ts (pure) · report/{criteria,severity,model,html}.ts
tests/           spike/ · lab/ · engine/ · gate/ · report/
docker/          compose.yml pinning Toolshop tag 2.0 (commit fbe6d41)
reports/         generated: conformance.json, conformance.html, evidence/ (git-ignored)
.github/         workflows/ci.yml · rulesets/main.json · dependabot.yml
```

## CI

`.github/workflows/ci.yml` on GitHub runners (Ubuntu):

| Job                                | What it does                                                                       | Time (run 52780595008) |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ---------------------- |
| Lint, types, format and unit tests | install, chromium, lint, typecheck, format:check, the 60 lab/gate/report tests     | 1 min 07 s             |
| Shop, report and gate              | Toolshop built and seeded from the pinned tag, the 11 shop tests, `report`, `gate` | 4 min 03 s             |
| Publish the report                 | replaces the `gh-pages` branch on `main`, nightly and manual runs only             | 7 s                    |

A pull request never publishes; the rule is in the workflow condition. Branch protection
(`protect-main`) requires a pull request, resolved conversations, linear history and the two test
jobs green on the up-to-date branch. The nightly run starts at 02:37 UTC. Dependabot watches the
npm packages and the Actions weekly; a bump that needs a code change is closed with its reason.

## Using it on your own product

1. Point `TOOLSHOP_UI_URL` / `TOOLSHOP_API_URL` (or `src/shop/api.ts`) at your application and
   adjust the state model in `src/shop/walk.ts` — one function per state, returning the URL and
   the axe scope.
2. Run `npm run report` to get the first measurement (with no baseline the gate prints everything
   as new).
3. Write `a11y/triage.json`: one entry per finding key, with its criterion, a note and a class
   (`defect` or `false-positive`). Write `a11y/waivers.json` for every defect with owner, reason
   and expiry; run `npm run baseline`.
4. Keep the expiry short enough to be uncomfortable. Repair, or write a new decision down — the
   gate fails either way when the date passes.

The lab (`fixtures/lab/`, `tests/lab/`) is independent of the SUT; keep it as the proof that the
rules are alive when you change or upgrade a tool.

## Documents

- [`docs/test-strategy.md`](docs/test-strategy.md) — risks, levels, data, entry/exit criteria
- [`docs/metrics.md`](docs/metrics.md) — every measured figure with the date it was measured
- [`docs/manual-checklist.md`](docs/manual-checklist.md) — the manual checks the report points to
- [`docs/planted-violations.md`](docs/planted-violations.md) — the lab catalogue and what the tools caught
- [`docs/stage-1-spike.md`](docs/stage-1-spike.md) — axe-core coverage of WCAG 2.2 A/AA, measured
- [`docs/stage-3-scan.md`](docs/stage-3-scan.md) — the fifteen shop states, the findings, the scripted checks
- [`docs/stage-4-gate.md`](docs/stage-4-gate.md) — triage, waivers, baseline and the gate
- [`docs/stage-5-report.md`](docs/stage-5-report.md) — the conformance report and the evidence bundle
- [`docs/stage-6-ci.md`](docs/stage-6-ci.md) — what CI runs and the finding CI uncovered
- [`docs/stage-7-showcase.md`](docs/stage-7-showcase.md) — the clean-clone check, the numbers of the day and the release
- [`docs/ci-cd.md`](docs/ci-cd.md) — the workflow, the branch rules and the measured runner times
- [`docs/adr/`](docs/adr/README.md) — the decisions, with the alternatives that were rejected

## Contributing and licence

See [`CONTRIBUTING.md`](CONTRIBUTING.md). License: [MIT](LICENSE). Toolshop 2.0 is upstream
(MIT), cloned at run time and not redistributed here.
