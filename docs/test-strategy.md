# Test strategy

The subject is the accessibility of a checkout: WCAG 2.2 level AA, read together with EN 301 549
clause 9 (the European harmonised standard that the Accessibility Act refers to). The strategy is
risk-based: what is expensive to get wrong is tested automatically and repeatedly, and what an
automaton cannot judge is written down as a manual check with a name next to it, not left to
look like a pass.

## Risks, and how each is covered

| Risk                                                                                                               | How it is covered                                                                                                                                                                | Level         |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| A rule that is believed to catch a criterion catches nothing (a rule is renamed, disabled or was never sufficient) | The planted lab: 33 controls with one conformant control and one planted violation each; a planted rule that stays silent fails the run                                          | fixture lab   |
| A new defect slips into the shop                                                                                   | Walk of 15 states with axe + 11 scripted checks + 6 journey checks; every hit is fingerprinted; an unknown key fails the gate                                                    | engine        |
| A known defect is forgotten and stays open for ever                                                                | Waivers carry owner, reason and expiry; an expired waiver fails the gate                                                                                                         | gate          |
| A defect is fixed but its waiver stays in the list                                                                 | A waiver whose finding no longer appears fails the gate (stale waiver)                                                                                                           | gate          |
| A real defect is misreported as a false positive                                                                   | Every triage note names the criterion and the measured value; false positives pass without waiver, so the reason must be on record                                               | triage review |
| A check reports a false positive on the shop                                                                       | Rules tighten on measured evidence (see `docs/stage-3-scan.md`): 1 px visually-hidden boxes, overflow that does not clip, borderless controls whose contrast comes from the text | engine        |
| A check passes only on the author's machine                                                                        | CI runs the same suite on Linux; the first Linux run exposed a font-dependent reflow defect, now modelled explicitly (`platform` scope)                                          | CI            |
| A tool upgrade changes what is caught                                                                              | The lab is measured on every report run; `axe-coverage.mjs` and the lab counts are published                                                                                     | lab + report  |
| A report silently drops a criterion or a finding                                                                   | Report unit tests (statuses, severities, evidence bundle, history); the criteria table always lists all 55                                                                       | unit          |

## Scope

**In:** Toolshop 2.0 web UI (pinned at tag 2.0, MIT, never patched); 55 WCAG 2.2 A/AA criteria; the
planted lab pages; the gate, triage, baseline and report tooling; the CI workflow.

**Out, with the reason:**

- Screen-reader and switch-access behaviour, magnifiers, voice control — needs a person with a
  real assistive technology setup. The keyboard model, focus order and announcements, which are
  the machine-checkable part of that experience, are in.
- Content quality (plain language, meaningful links beyond `link-name` and
  `label-content-name-mismatch`, alternative texts being accurate rather than present) — needs
  a reader.
- Media: 1.2.x criteria are in the table as manual checks; axe only flags them as review items.
- Native apps, PDFs, emails; other browsers and engines; other languages than English.

## Levels of testing

1. **Unit tests** (`tests/gate/gate.spec.ts`, `tests/report/`) on pure functions: gate decision on
   synthetic findings (new, expired, valid waiver, stale, unwaived, false positive, platform
   scope, invalid entries), severity mapping, criteria table model, report model, history.
   `tests/gate/gate-planted.spec.ts` proves the gate on one real finding key
   (`22385661abfd0200`): empty baseline → red; waiver through today → green; one day later → red
   with "expired, 1 day"; defect fixed with waiver left → red "stale".
2. **Fixture lab** (`tests/lab/planted.spec.ts`, `tests/lab/scripted.spec.ts`): 33 controls × two
   sides each. A criterion is classified in the catalogue written **before** the pages
   (`docs/planted-violations.md`): `axe` (11), `axe-review` (2), `scripted` (11), `manual` (9).
   The tests fail if a control raises a violation or if a planted class stays silent. 22 criteria
   are outside the lab with the reason written down.
3. **Engine** (`tests/engine/shop-scan.spec.ts`, `shop-scripted.spec.ts`): 15 states; axe findings
   merged by fingerprint; 11 scripted checks and 6 journey checks (reflow at 320 px, text
   spacing 1.5/2/0.12 em, 200 % zoom, error announcement, status announcement, checkout with
   keyboard only). Each engine test records `SHOP-SCAN` / `SCRIPTED-SHOP` / `LAB-RESULT` lines
   that the report and the docs numbers can be regenerated from.
4. **Gate against the live shop** (`tests/gate/gate-shop.spec.ts`): the keys from the engine run
   must equal the applicable baseline keys exactly, every defect must carry a valid waiver at
   the baseline date, and the gate must pass; the Linux-only reflow entry is asserted where it
   applies.
5. **CI** (`static` 60 tests; `shop` 12 tests + report + gate; `publish`): the same commands a
   developer runs, on Ubuntu, with Toolshop built and seeded from the pinned tag.

## Test data

- Toolshop is seeded by its own compose profile (`docker/compose.yml`); the stack is reset before
  a run (`npm run stack:reset`), so states like an empty cart or a fresh registration start from
  the same place.
- Shoppers are registered through the API at the start of a spec; the card data is Toolshop's
  test card; no real personal data, no real payment.
- Lab fixtures are static HTML in `fixtures/lab/`, committed, and their catalogue is
  `fixtures/lab/lab.json`.
- Triage, waivers and baseline are JSON in `a11y/`, reviewed in the pull request like code.

## Oracles

- WCAG 2.2 success criteria and EN 301 549 clause 9 (mapping: clause 9.<criterion>; the six new
  WCAG 2.2 criteria are marked as v4.1.1-only because the older ETSI version still cited WCAG
  2.1).
- axe-core 4.14.1 rule results, with its tags; `incomplete` is never treated as a pass — it is
  a review item.
- The scripted checks are narrow on purpose: each one tests the defect described for one
  criterion, and is proven in the lab (control passes, violation fails).
- The gate rules in `src/gate/gate.ts`, documented rule by rule in its header.

## Entry and exit criteria

Entry for a report run: toolchain installed (`npm ci`), browser installed, Toolshop reachable and
reset, triage and waivers up to date.

Exit for a changed check, rule or baseline (a pull request merges) when:

- `lint`, `typecheck`, `format:check` are clean;
- the lab shows 33 controls with 0 false positives and the planted classes catching what the
  catalogue says (11 axe, 2 review, 11 scripted) and 20 silent blind runs;
- the engine finds the keys the baseline expects, no new keys;
- `npm run gate` passes on `main` (CI `Shop, report and gate` job);
- `npm run report` shows all 55 criteria with a status, and the evidence bundle has 15 screenshots
  and 11 DOM snippets.

Exit for a release: everything above on `main`, plus the published report read back from Pages
and the release notes naming the numbers of the day.

## Flaky policy

- Measurement specs run with `fullyParallel: false` (one worker, order stable) because they
  write in `test.afterAll`; they are not retried.
- No test retries. A test that fails twice for the same reason with the same evidence is a
  defect in the check or in the SUT, and gets a triage entry, not a `retry`.
- Timeouts: 30 s per test, 120 s for the walk; the scripted checks wait on roles and labels, not
  on sleeps.
- A runner hang (seen once: `Start Toolshop` over 20 minutes) is treated as infrastructure: the
  run is cancelled and re-run; if the same step hangs twice, it is investigated.
- The one environment-dependent check (reflow on the cart table, font metrics) is declared in
  the data (`platform`), not excused in prose.

## What is not automated, and who does it

`docs/manual-checklist.md` lists the manual checks the report points to: the 22 criteria with
no planted control, the two `axe-review` items, the `incomplete` color-contrast results and the
screen-reader pass over the checkout. Each one is a step a person can perform and record; none
is hidden inside a green tick.
