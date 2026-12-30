# 0004 — Findings are fingerprinted and merged

**Status:** accepted (2026-12-30)

## Context

One defect appears on many pages, many times, and axe reports it per element per run. A `list`
violation on the register page repeats for every checkbox; the language selector violates the
same rule on all 15 states. Without identity, the gate cannot say whether a finding is new,
fixed, or the same one that was waived yesterday.

## Decision

- A finding is identified by a key: the first 16 hex characters of `sha256` over the kind
  (`axe` or `scripted`), the rule id, the state, and an element signature. For axe findings
  the signature is a selector built from tag, role, name and a stable path; for scripted
  checks it is the offender label.
- Findings with the same key are **merged**: all states where they appear and an occurrence
  count are kept on one record.
- Offender labels carry no measured value (no `right=430`, no `scrollWidth`), so the key is
  the same on every machine and every run; numbers go in the `detail` field.
- For the reflow check only the **outermost** overflowing element is the offender: a table
  that overflows drags its `thead`, `tr`, `th`, `tbody`, `td` and links with it, and listing
  all of them would turn one defect into fifteen keys.

## Consequences

- 41 axe occurrences across 15 states collapse to 11 unique findings.
- The key is the contract between engine, triage, waivers and baseline.
- A change to a selector or a label changes the key: that is visible in a pull request as a
  stale waiver plus a new finding, never silently.

## Rejected alternatives

- **Count occurrences only.** No way to waive "this defect" without waiving a number.
- **Line numbers or DOM indices.** They shift with the layout and with the state order.
- **Hashing the whole message.** Messages carry measurements and paths that differ per run.
