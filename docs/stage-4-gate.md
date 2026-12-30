# Stage 4: triage, baseline and the gate (2026-12-30)

Every number here comes from a run on this machine on 2026-12-30 against the stack of stage 1
(`fbe6d41`); the CLI output lines `GATE-SHOP` and `PLANTED-PR` are printed by the tests.

## What exists now

| file                 | who writes it      | what it holds                                                                                                                                              |
| -------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `a11y/triage.json`   | a person           | one entry per known finding: key, kind (`axe`/`scripted`), rule, criterion, class (`defect`/`false-positive`), note, and the state or element it came from |
| `a11y/waivers.json`  | a person           | the accepted defects: key, rule, owner, reason, expiry                                                                                                     |
| `a11y/baseline.json` | `npm run baseline` | triage joined with the waivers; the only file the gate reads                                                                                               |
| `src/gate/gate.ts`   | code               | the decision, as a pure function over data                                                                                                                 |
| `scripts/gate.ts`    | `npm run gate`     | reads the baseline and the two reports, prints the verdict, exits 1 on fail                                                                                |

`npm run baseline` refuses to write when a waiver has no owner, no reason, a date that is not
`YYYY-MM-DD`, points at a key that is not in the triage, or sits on a false positive; when it
writes, it lists the defects that have no waiver (the gate will fail on them until they get one
or are fixed).

## The triage of the 37 known findings

37 keys: **11 axe findings** (unique by fingerprint) and **26 scripted offenders** (one finding
per offending element). **All 37 are classified as defects, all 37 are in the upstream Toolshop
2.0; none is a false positive.**

| rule or check                   | criterion    | findings | what the defect is                                                                                                                               |
| ------------------------------- | ------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `aria-hidden-focus`             | 4.1.2        | 1        | header language selector is `aria-hidden` with focusable options inside; through the shared header it is reported on all 15 states, counted once |
| `button-name`                   | 4.1.2        | 1        | icon-only button in the sign-in and registration forms has no accessible name                                                                    |
| `label-content-name-mismatch`   | 2.5.3        | 1        | header cart link: visible text not part of the accessible name                                                                                   |
| `list`                          | 1.3.1        | 4        | three filter checkbox lists on the home page and the password-help list on registration are `<ul>` whose children are not `<li>`                 |
| `target-size`                   | 2.5.8        | 4        | the four product card links on the product page are below 24x24 CSS px                                                                           |
| `non-text-contrast` (scripted)  | 1.4.11       | 3        | sort select border 1.30:1, search input border 1.30:1, clear-search button fill 1.63:1                                                           |
| `error-announcement` (scripted) | 3.3.1, 4.1.3 | 11       | the eleven registration error messages have no `aria-describedby` and no live region around them                                                 |
| `input-purpose` (scripted)      | 1.3.5        | 12       | nine registration fields and three contact fields carry no `autocomplete` token                                                                  |

The 22 criteria outside the lab stay manual, unchanged. axe's `incomplete` results (for example
`color-contrast` on all fifteen states) are not gated: they are not findings yet, they are
questions for a person, and they remain listed in `docs/stage-3-scan.md` as the first item for
the manual review.

## The waivers

One waiver per key: **37 waivers**, owner `Dragos (portfolio owner) — upstream:
testsmith-io/practice-software-testing, tag 2.0`, a reason per rule saying the defect is
upstream and why this repository reports instead of restyling the application under test, and the
same expiry, **2027-06-30** (six months from the triage). The expiry is the point of the exercise:
a waiver that never expires is a permanent exception nobody remembers.

## The gate

`evaluateGate(current, baseline, today)` decides, and the CLI prints why:

| situation                                                 | verdict                              | category        |
| --------------------------------------------------------- | ------------------------------------ | --------------- |
| finding in the baseline with a waiver, `today <= expires` | pass                                 | accepted        |
| finding in the baseline, class false positive             | pass (and is not required to appear) | false positive  |
| finding not in the baseline                               | **fail**                             | new finding     |
| waiver whose `expires < today`                            | **fail**, with the overdue days      | expired waiver  |
| waiver whose finding no longer appears                    | **fail** (the list must stay true)   | stale waiver    |
| defect in the baseline without a waiver                   | **fail**                             | unwaived defect |
| waiver without owner/reason, bad date, duplicate key      | **fail** as invalid entry            | invalid entry   |

The gate is valid **through** the expiry day and expired the day after (`expires < today`).

Measured:

```
npm run gate
Gate as of 2026-12-30: PASS
  current: 37 findings (11 axe + 26 scripted)
  accepted by waiver: 37, false positives: 0, new: 0
  waivers expire from 2027-06-30 to 2027-06-30

node --experimental-strip-types scripts/gate.ts --today=2027-07-01
Gate as of 2027-07-01: FAIL
  EXPIRED waivers: 37, overdue 1 day(s) ...  (each listed with rule and criterion)
```

## Proof by planting (the pull-request story)

`tests/gate/gate-planted.spec.ts` uses a **real finding axe reports on a lab page** — the planted
image without `alt` (LV-01 violation section), key `22385661abfd0200` for `#lv-01-violation > img`
— and walks it through the four states of a pull request. No repository is published yet and CI
is stage 6, so the decision function runs on the same data a CI job would hand it:

1. **The PR plants the defect.** Baseline does not know the key → gate **red**, category new
   finding, rule `image-alt`.
2. **The PR accepts it with a waiver** valid through 2026-12-30 → gate **green**, one accepted
   waiver.
3. **The waiver expires** (2026-12-31) → gate **red**, one expired waiver, overdue 1 day.
4. **A later branch fixes the defect** and forgets the waiver → gate **red**, stale waiver, so
   the baseline cannot keep accepting something that no longer exists.

The same walk is what the integration test `tests/gate/gate-shop.spec.ts` does against the live
shop: the committed baseline, the real fifteen-state walk and the four scripted states with
accepted failures produce **current 37, accepted 37, new 0, expired 0, stale 0, passed**. The two
key sets are compared for equality, so a finding in the shop that is missing from the baseline (or
the other way round) fails the test. Its date is fixed at 2026-12-30 on purpose: the test would
otherwise go red on the expiry day with nothing changed in the shop; the expiry itself is
exercised by the unit tests and by the CLI's `--today`.

## Tests

- `tests/gate/gate.spec.ts` — 8 unit cases on synthetic data: valid waiver, the expiry boundary
  (valid on the day, overdue 1 the next day), new finding, stale waiver, defect without waiver,
  false positive present and absent, invalid waivers (no owner, bad date, duplicate key), and one
  result carrying every failure reason at once.
- `tests/gate/gate-planted.spec.ts` — the planted pull-request proof above, on a real axe
  finding.
- `tests/gate/gate-shop.spec.ts` — the committed baseline against the live shop.

Full suite: **69 tests, all green** (5 spike + 33 lab axe + 11 lab scripted + 2 engine scan +
8 shop scripted + 10 gate). `typecheck`, `lint`, `format:check` clean.

## What is still open for stage 5

- The conformance report: per state and per criterion pass / fail / manual, WCAG 2.2 AA → EN 301
  549 clause mapping, severity by legal exposure, first and last seen, trend across runs; JSON
  bundle plus a printable HTML.
- The manual checklist (the 22 criteria outside the lab plus everything axe left in `incomplete`).
- The trend: two runs of the engine with different dates and a diff of the baseline.
