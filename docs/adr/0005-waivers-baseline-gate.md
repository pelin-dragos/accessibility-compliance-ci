# 0005 — Waivers expire, the baseline is generated, the gate is a pure function

**Status:** accepted (2026-12-30)

## Context

Accessibility debt behaves like any debt: an allowlist that nobody reads becomes permanent.
A gate that fails on every existing defect is turned off within a week and takes the new
defects with it.

## Decision

- Every finding key must be in `a11y/baseline.json`. The baseline is **generated**
  (`npm run baseline`) from two reviewed files, never edited by hand:
  - `a11y/triage.json` — for every key: kind, rule, criterion, class (`defect` or
    `false-positive`) and a note;
  - `a11y/waivers.json` — for every `defect`: owner, reason, expiry `YYYY-MM-DD`.
- **The waiver is valid through its expiry date** and invalid the day after.
- `src/gate/gate.ts` is a pure function: `evaluateGate(current, baseline, today, platform)`.
  It fails on: new finding (key not in baseline), expired waiver, defect without waiver,
  waiver without finding (stale), invalid entry (missing owner/reason/expiry, duplicate key,
  unknown platform, expiry not a date). False positives pass without a waiver, on record.
- The baseline generator refuses the same invalid inputs as the gate, so a broken waiver
  never reaches the file.
- Dependabot and other bots cannot change `a11y/` without a human merge.

## Consequences

- Today: 38 keys (11 axe + 27 scripted incl. the Linux-only reflow), 38 waivers, expiry
  2027-06-30; gate PASS through 2026-12-30; with `--today=2027-07-01` the gate fails with 38
  expired waivers.
- Proving the gate: `tests/gate/gate-planted.spec.ts` runs the rules on a real finding key
  (`22385661abfd0200`, the `image-alt` violation LV-01): empty baseline → red, waiver through
  today → green, one day later → red "expired, 1 day", defect fixed with waiver left → red
  "stale".

## Rejected alternatives

- **Permanent allowlist with no dates.** Becomes invisible debt.
- **Auto-updating the baseline on every run.** Turns the gate into a recorder.
- **Inline annotations in the test** (`test.skip`-style). No owner, no reason, no expiry, no
  review of the list as a whole.
- **Failing on existings findings from day one.** The gate would be switched off.
