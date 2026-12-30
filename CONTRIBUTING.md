# Contributing

Small project, short rules.

## Before a change

- Read [`docs/test-strategy.md`](docs/test-strategy.md) and the ADRs in [`docs/adr/`](docs/adr/README.md) that touch what you are changing.
- A defect found in Toolshop 2.0 is never patched in the SUT: it gets a triage entry and a
  waiver. The SUT stays pinned at tag 2.0.
- Do not write a waiver without an owner, a reason and an expiry; `npm run baseline` refuses
  it anyway.

## Working

- Branch from `main`; `main` is protected (pull request, linear history, both checks green).
- Commits: conventional style, imperative, English (`fix: …`, `feat: …`, `docs: …`,
  `test: …`, `chore: …`).
- Pre-commit runs Prettier and ESLint on staged files (`npx simple-git-hooks` installs it,
  `npm ci` runs it).
- Before pushing: `npm run lint && npm run typecheck && npm run format:check`, then
  `npx playwright test` with the shop up (`npm run stack:up`, `npm run stack:down`).
- Changing a check, a rule or the baseline: run `npm run report` and `npm run gate` and
  commit the regenerated `a11y/baseline.json` in the same change.
- CI numbers or findings quoted in a document go in `docs/metrics.md` with their table, not
  only in prose.

## Pull requests

Use `.github/PULL_REQUEST_TEMPLATE.md`. A pull request says what changed, how it was
verified (commands and their result), and — if a waiver was added, renewed or removed — why.

## Reporting a problem

Open an issue with: the command or state, the expected behaviour, the measured value, and the
finding key if the report shows one.
