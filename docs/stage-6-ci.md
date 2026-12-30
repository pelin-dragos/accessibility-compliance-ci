# Stage 6: CI/CD, the public repository and the published report (2026-12-30)

Repository: <https://github.com/pelin-dragos/accessibility-compliance-ci> (public)
Published report: <https://pelin-dragos.github.io/accessibility-compliance-ci/>
Pages branch: `gh-pages`, source configured through the API (`source.branch=gh-pages`, `path=/`)
Ruleset: `protect-main`, id 30904301, applied with `gh api … --input .github/rulesets/main.json`

## What a run does on Linux

Measured on the green run 52780595008 (push to `main`, 2026-12-30):

| job                                    | time             | result |
| -------------------------------------- | ---------------- | ------ |
| Lint, types, format and unit tests     | 1 min 07 s       | green  |
| Shop, report and gate                  | 4 min 03 s       | green  |
| Publish the report                     | 7 s              | green  |
| whole run, from start to last job done | about 5 min 45 s |        |

The shop job builds Toolshop from its pinned tag with Docker Compose the same way a developer
machine does (`npm run stack:up`), runs `tests/engine` and `tests/gate/gate-shop.spec.ts`, then
`npm run report` (which re-measures the lab in the same job) and `npm run gate`. The first CI
attempt failed here for a real reason (below); a later attempt hung in `Start Toolshop` for more
than twenty minutes on the runner, was cancelled and re-run, and the re-run finished normally —
hosted-runner network flakiness, not a repository problem.

## The finding CI uncovered: the cart table at 320 px on Linux fonts

Locally (Windows, Segoe UI) the cart step fit 320 CSS px. On the Ubuntu runner it did not:

```
at 320 px on /checkout: scrollWidth 430 against viewport 320
[table right=430; thead; tr; th; tbody; td; span[data-test=line-price]; td; a; fa-icon; svg; path; tfoot]
```

The four-column Bootstrap table needs 430 px with the Linux fonts; the Windows fonts draw the
same content in 320 px. Two things were wrong in the first design and are fixed:

- **The offender list was every node under the table.** Fifteen offenders on one defect, each
  becoming its own gate key. `reflow()` now reports only the outermost overflowing element, with
  a label that carries no measurements (`table`), so the key (`3d91ba77b52bffdd` for
  `reflow`/`cart`/`table`) is the same on every machine; the numbers stay in the detail line.
- **One baseline cannot be true on two font stacks.** An entry can now be scoped to a platform
  (`platform: "linux"` in `a11y/triage.json`, copied to `a11y/baseline.json`; the waiver mirrors
  it and `npm run baseline` refuses a mismatch). The gate ignores entries scoped to another
  platform: on Windows the cart finding is not measured, so it is neither required nor stale; on
  Linux it is required and accepted. `npm run gate` prints `scoped to another environment,
not judged here: 1 (linux)`. Unit tests cover the four cases and a bad platform value.

Severity of this finding: moderate (the purchase stays possible; the content has to be panned),
criterion 1.4.10, EN 301 549 clause 9.1.4.10, owner and expiry as every other waiver
(2027-06-30).

## What the published report says (measured on Linux, 2026-12-30)

Read back from <https://pelin-dragos.github.io/accessibility-compliance-ci/>:

- **Gate: PASS**, 38 open finding(s), 38 under a waiver (latest expiry 2027-06-30)
- **Criteria: 55 in scope — 9 fail, 24 pass (automated), 22 manual check**
- the 38th finding is the reflow one above; the local Windows run shows 37 findings and 8 failed
  criteria because the cart fits there. The published numbers are the Linux ones and the report
  text names the platform scope.
- pages served: `/` (conformance report, `index.html`), `evidence/<state>.png` (15 screenshots),
  `tests/index.html` (Playwright HTML report); all checked 200 over HTTPS.

## Branch protection

`.github/rulesets/main.json` requires a pull request with resolved conversations, linear history,
no deletion and no force-push, with these checks green on the up-to-date branch:

`Lint, types, format and unit tests` and `Shop, report and gate`.

The publish job runs only on `main`, nightly and manual runs; pull requests never publish.

## Dependabot

Two PRs opened on the first push were closed with the reason written on each:

- **#1 Playwright 1.65.2 → 1.66.1**: the bump has to move together with the `playwright-core`
  override (the two `Page` types split otherwise) and re-run the lab proof.
- **#2 the grouped tooling bump**: `npm ci` fails with `ERESOLVE` — typescript-eslint 8.77 and
  typescript 7.1.2 from the same group do not resolve. It needs a manual grouped update.

Weekly Dependabot stays on for `github-actions` and `npm`.

## Tests

Local Windows run before the push: 60 static tests (lab, gate logic, planted proof, report
units), the shop specs and `npm run report` / `npm run gate` green with the Linux-scoped entry
set aside. Linux CI run: all three jobs green. The full suite count is unchanged in code; the
report unit tests and the gate unit tests each gained the platform cases.

## Known limits

- The published report history has one snapshot (the run that produced it): `a11y/history.json`
  is not committed back by CI. The committed file carries the local Windows snapshot.
- The nightly run has not fired yet (cron 02:37 UTC); the first one is expected the next night.
- The report publishes on every push to `main` and on the nightly; only the latest is kept on
  `gh-pages` (the branch is replaced).
