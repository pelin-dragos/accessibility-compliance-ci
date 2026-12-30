## What and why

<!-- One or two sentences. Link the issue if there is one. -->

## How I checked it

- [ ] `lint`, `typecheck`, `format:check` and the static tests (`tests/lab`, `tests/gate/gate.spec.ts`, `tests/gate/gate-planted.spec.ts`, `tests/report`) pass locally
- [ ] Shop tests ran against a fresh stack (`npm run stack:up`, then `npx playwright test tests/engine tests/gate/gate-shop.spec.ts`)
- [ ] If a finding changed: `npm run baseline` regenerated `a11y/baseline.json`, and the triage/waivers say why
- [ ] `npm run report` and `npm run gate` run clean locally
- [ ] No secrets, personal data or copied upstream code

## Notes for the reviewer

<!-- Risks, things left out on purpose, follow-ups. -->
