# 0006 — A baseline entry can be scoped to a platform

**Status:** accepted (2026-12-30)

## Context

The first Linux CI run failed a check that passes on the author's Windows machine: the cart
table fits a 320 px viewport with the Windows fonts (Segoe UI) and needs 430 px with the Linux
fonts (DejaVu/Liberation). The defect is real for Linux users, and absent — not waived — for
Windows users. One baseline cannot be simultaneously true on both.

## Decision

- Triage, waiver and baseline entries may carry `platform`: one of `linux`, `win32`, `darwin`.
- The baseline copies it from triage; the generator refuses a waiver whose platform differs
  from its triage entry.
- `evaluateGate` ignores entries scoped to another platform: they are neither required nor
  stale there, and the result reports them as `otherPlatformEntries`. `npm run gate` prints
  `scoped to another environment: 1 (linux)`.
- The reflow check reports the finding on Linux (key `3d91ba77b52bffdd`, offender `table`,
  criterion 1.4.10, moderate); its triage, waiver and baseline entries are `linux`.
- The published report is the Linux one (38 findings, 9 failed criteria); the Windows run
  reports 37 findings, 8 failed criteria. Both are documented in `docs/metrics.md`.

## Consequences

- Tests know the difference: `tests/engine/shop-scripted.spec.ts` expects the cart to pass on
  non-Linux and fail with offender `table` on Linux; `tests/gate/gate-shop.spec.ts` carries
  the same key into the gate so the Linux baseline is satisfied; `tests/gate/gate.spec.ts`
  covers the four cases and an invalid platform value.
- A new platform-specific finding needs no code, only a `platform` field and a reason.

## Rejected alternatives

- **Ignore the cart in the reflow check.** Hiding a real defect behind a filter.
- **Force one font in the check.** Changing the application's typography to make the test
  pass is measuring a page that users do not see.
- **One baseline per operating system.** Two copies of 38 entries drift apart; the platform
  field keeps one list with a declared scope.
- **Waive it everywhere.** On Windows the finding does not exist, so the waiver would be
  stale there — the list must stay true.
