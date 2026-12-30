# 0008 — CI runs the same Compose stack and publishes to `gh-pages`

**Status:** accepted (2026-12-30)

## Context

The suite needs a running shop (Docker Compose) and a browser. The published report has to be
the one the checks actually produced on the commit being built, not one uploaded by hand. The
author works on Windows and CI is Linux — the first Linux run proved the two are not
identical.

## Decision

- One workflow (`ci.yml`) with three jobs on `ubuntu-latest`:
  1. `static` — install, browser, `lint`, `typecheck`, `format:check`, the lab, gate logic,
     planted proof and report unit tests (60 tests, 1 min 07 s measured);
  2. `shop` — `npm run stack:up` (Toolshop 2.0 from the tag, seeded), the engine and gate
     specs (12 tests), `npm run report`, `npm run gate`; uploads the report bundle and keeps
     container logs and traces on failure (4 min 03 s);
  3. `publish` — on `main`, nightly cron and manual dispatch only; downloads the bundle and
     **replaces** `gh-pages` (7 s).
- Every `uses:` is pinned to a commit SHA; `permissions: contents: read` by default, write
  only inside `publish`; secrets come from GitHub Secrets.
- Branch protection is a ruleset in the repository (`.github/rulesets/main.json`): pull
  request required, resolved conversations, linear history, the two test jobs green on the
  current branch. The ruleset is applied with `gh api … --input`.
- The published report is the Linux measurement and is labelled as such.

## Consequences

- A pull request never publishes; the condition is in the workflow, not in a human habit.
- On the runner the stack is built from scratch on every run: about 4 minutes, measured.
- A hosted-runner hang in `Start Toolshop` (seen once, over 20 minutes) is infrastructure:
  cancel and re-run; the second attempt finished in 3 min 40 s.
- The nightly run (02:37 UTC) gives the history a row per day without a push.

## Rejected alternatives

- **Upload the report from a developer machine.** Not the build's report, needs a token on
  the laptop.
- **A separate Pages workflow/action.** More moving parts for a branch replace.
- **No protection on `main`.** The gate is only a gate if the thing behind it cannot be
  pushed past.
- **Run only on Windows.** The published numbers would hide the Linux reflow defect.
