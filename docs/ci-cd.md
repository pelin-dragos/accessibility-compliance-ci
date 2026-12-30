# CI/CD

One workflow, `.github/workflows/ci.yml`, covers pull requests, `main` and the nightly run.

## Jobs

| Job                                | When                        | What it proves                                                                                                                                                                                                                             |
| ---------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lint, types, format and unit tests | always                      | ESLint, `tsc`, Prettier, the planted-violation lab (33 axe tests + 11 scripted checks, no Docker needed), the gate logic unit tests, the planted pull-request proof on a real axe finding, and the report unit tests                       |
| Shop, report and gate              | always, after the first job | Toolshop 2.0 built from its pinned tag like on a developer machine, the fifteen-state journey scan, the shop scripted checks, the gate against the live shop, the generated conformance report and the gate against the committed baseline |
| Publish the report                 | `main`, nightly, manual     | the report bundle (conformance report as `index.html`, its `evidence/` screenshots, the Playwright HTML report under `tests/`) pushed to the `gh-pages` branch                                                                             |

Pull requests never publish; they only keep the `report-bundle` artifact for 14 days.

## What a pull request gets

1. `static` (about 2 minutes): install, lint, types, format, then the lab and the pure-logic
   suites. A broken rule, a dead scripted check or a gate logic regression fails here, before
   the shop is built.
2. `shop` (about X minutes: the compiler and database seed of Toolshop dominate): stack up, the
   engine (`tests/engine`), the gate against the live shop (`tests/gate/gate-shop.spec.ts`), then
   `npm run report` (which also re-measures the lab) and `npm run gate`.

If a test fails, `failure-evidence-*` keeps `test-results/` and, in the shop job, the container
logs; the Playwright report carries the trace and screenshot of the failed test.

## Supply chain

- Every action is pinned to a full commit SHA with the version in a comment; Dependabot proposes
  updates weekly (`.github/dependabot.yml`), grouped: actions, the Playwright/axe packages, the
  other tools.
- The workflow token is read-only by default (`permissions: contents: read`); only the publish
  job gets `contents: write`, and only to push `gh-pages`.
- No secrets are used: Toolshop runs locally from its Compose file, the test data is disposable.
- No third-party deploy action: the report is pushed with plain `git` (as in the other portfolio
  projects).
- The workflow runs on `pull_request`, never `pull_request_target`.

## Quality gate (branch protection)

`.github/rulesets/main.json` is the ruleset for `main`: no deletion, no force-push, linear
history, changes only through a pull request with resolved conversations, and these checks must
pass with the branch up to date:

`Lint, types, format and unit tests` and `Shop, report and gate`.

Apply it with:

```powershell
gh api repos/pelin-dragos/accessibility-compliance-ci/rulesets --method POST --input .github/rulesets/main.json
```

## Published site

`https://pelin-dragos.github.io/accessibility-compliance-ci/` — the conformance report; its
screenshots live in `evidence/`, the Playwright report in `tests/`. Only the latest run is kept:
the `gh-pages` branch is replaced on every publish.

## Measured on GitHub's runners

Measured on the green run 52780595008 (push to `main`, 2026-12-30, Ubuntu runner):

- `static` job: **1 min 07 s** (install, browser, lint, types, format, the lab 44 tests, gate
  logic, planted proof, report units).
- `shop` job: **4 min 03 s** (npm ci, browser, Toolshop built and seeded from the pinned tag,
  the engine and the gate against the live shop, `npm run report`, `npm run gate`).
- `publish` job: **7 s**.
- whole run: about **5 min 45 s** from start to last job done.

Two things learned on the runners, both written into `docs/stage-6-ci.md`: the first attempt
failed on `S-07 reflow` because the cart table overflows 320 px with the Linux fonts (fixed with
a platform-scoped baseline entry and a stable offender label), and one later attempt hung in
`Start Toolshop` for more than twenty minutes and finished normally on re-run (hosted-runner
flakiness).

## Known limits

- The report history on Pages has one row per published run: `a11y/history.json` is not committed
  by CI, the workflow regenerates the snapshot of the day it runs (in memory, in the job), so the
  published trend table shows the CI snapshot while the committed file keeps the local snapshot.
- The gate is not a required check on its own: it runs inside the `Shop, report and gate` job
  after the report step, so a failed gate fails that job.
- The plugin-free publish step replaces `gh-pages` on every publish: only the latest report is
  available at the URL.
- The nightly run (02:37 UTC) has not fired yet at the time of writing.
