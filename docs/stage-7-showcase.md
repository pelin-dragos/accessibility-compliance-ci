# Stage 7: showcase — README, strategy, ADRs, metrics, clean clone, release

Delivered 2026-12-30.

## What was added

- **README** — the onboarding guide: what the project is, a quick start with one command per
  step, what each command does, how to read the report (and the two-environment note), what it
  checks with the measured figures, what it does **not** check and why, the repository layout,
  the CI jobs with their measured times, and how to point the tool at your own product.
- **`docs/test-strategy.md`** — risks and what covers each, scope in/out, the five levels
  (unit, lab, engine, gate against the live shop, CI), test data, oracles, entry/exit criteria,
  the flaky policy (no retries, one worker for measurement, declared platform), and what is
  left to a person.
- **`docs/manual-checklist.md`** — the manual checks the report points to: the 22 criteria with
  no planted control, the 9 lab criteria put down as manual, the 2 axe _review_ items, the
  contrast pairs axe leaves _incomplete_, and one screen-reader pass over the checkout.
- **`docs/metrics.md`** — every measured figure with the date, including the findings table per
  rule (38 findings on Linux CI) and the sums that tie back to the report.
- **`docs/adr/0001…0009`** — SUT and lab, toolchain, catalogue-first, fingerprint, waivers and
  gate, platform-scoped entries, report model, CI, manual checklist. Each names the
  alternatives it rejected.
- **`CONTRIBUTING.md`** — short: how to branch, commit, verify, open a pull request.
- Removed a stray `undefined/` directory (three screenshots committed by mistake in stage 1).

Nothing in `src/`, `tests/` or `a11y/` changed in this stage; the code is the code the report
was measured on. This stage is the documentation, the clean-clone proof and the release tag.

## Clean-clone check

Cloned the public repository fresh, installed and ran the suite that needs no shop:

```
git clone https://github.com/pelin-dragos/accessibility-compliance-ci.git
# at 880fa8f (docs: stage 6 …)
npm ci                                   # found 0 vulnerabilities
npx playwright test tests/lab tests/gate/gate.spec.ts \
  tests/gate/gate-planted.spec.ts tests/report
# 60 passed (40.1s)
```

Full local suite with the stack up: **76 passed (1.2 min)**. CI on the same tree: run
52783820471 green (static 1 min 34 s, shop 3 min 56 s, publish included).

## Numbers of the day (2026-12-30, Linux CI)

37 findings on Windows → 38 on Linux (the cart reflow, scoped `linux`). 55 criteria: 9 fail,
24 pass automated, 22 manual. 33 planted controls, 0 false positives. Gate PASS, latest waiver
expiry 2027-06-30. See `docs/metrics.md`.

## Release

`v1.0.0` — first release; see the release notes on GitHub. Tag on `main` after the showcase
pull request merged.

## Still with the owner

- Deploying the site (the site is built and pushed from the hub repository; the deploy is done
  by you) and posting the LinkedIn draft in `D:\PORTOFOLIU\docs\linkedin-project-19.md`.
