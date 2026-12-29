# Stage 1: foundation and spike (2026-12-29)

All numbers below are measured on this machine on 2026-12-29, against the Toolshop 2.0 stack
started by `npm run stack:up` (clone at tag `2.0`, commit `fbe6d41`) and `axe-core` as bundled
with `@axe-core/playwright` 4.14.1, with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`,
`wcag22a`, `wcag22aa`.

## How much of WCAG 2.2 A/AA axe-core covers by itself

`node scripts/axe-coverage.mjs` asks axe inside a browser for its own rule list and maps it to
the 55 success criteria of WCAG 2.2 at levels A and AA (30 of level A in 2.1 minus 4.1.1, plus
the 20 of level AA in 2.1, plus the six new AA criteria).

- axe rules read: **105**
- criteria with at least one axe rule: **23 of 55**
- criteria with no axe rule: **32** — 1.2.3, 1.2.4, 1.2.5, 1.3.2, 1.3.3, 1.4.5, 1.4.10, 1.4.11,
  1.4.13, 2.1.2, 2.1.4, 2.2.3, 2.3.1, 2.4.3, 2.4.5, 2.4.6, 2.4.7, 2.4.11, 2.5.1, 2.5.2, 2.5.4,
  2.5.7, 3.2.1, 3.2.2, 3.2.3, 3.2.4, 3.2.6, 3.3.1, 3.3.3, 3.3.4, 3.3.7, 3.3.8, 4.1.3.
- criteria axe does cover: 1.1.1, 1.2.1, 1.2.2, 1.3.1, 1.3.4, 1.3.5, 1.4.1, 1.4.2, 1.4.3, 1.4.4,
  1.4.12, 2.1.1, 2.2.1, 2.2.2, 2.4.1, 2.4.2, 2.4.4, 2.5.3, 2.5.8, 3.1.1, 3.1.2, 3.3.2, 4.1.2.

What this means for the project: the "automated coverage" metric has a measured denominator
(23 by default rules), and the scripted checks planned for stage 3 have a clear target — the
criteria axe cannot see and a script can (for example 2.4.3 focus order, 2.4.7 focus visible,
2.4.11 focus not obscured, 1.4.10 reflow, 3.2.6 consistent help, 3.3.7 redundant entry). The
rest is manual and goes in the manual checklist.

## The planted side (fixtures, throwaway)

`tests/spike/lab.spec.ts`:

- `fixtures/spike/violated.html` (no `lang`, image without `alt`, unlabelled input, button without
  a name, low-contrast paragraph) reports exactly five rules: `button-name` (4.1.2),
  `color-contrast` (1.4.3), `html-has-lang` (3.1.1), `image-alt` (1.1.1), `label` (3.3.2). Every
  finding carries at least one WCAG criterion tag.
- `fixtures/spike/conformant.html` reports nothing.

## The shop (tests/spike/shop.spec.ts)

Home page (`/`), after products and the category filter are drawn:

| rule                | impact  | criterion | nodes |
| ------------------- | ------- | --------- | ----- |
| `aria-hidden-focus` | serious | 4.1.2     | 1     |
| `list`              | serious | 1.3.1     | 3     |

Both are the same two rules project 2 recorded for this page (its UI-DEF-001 and UI-DEF-005).

Checkout, at the address step, signed in as a freshly registered customer with a saved address:

| rule                          | impact  | criterion | nodes |
| ----------------------------- | ------- | --------- | ----- |
| `aria-hidden-focus`           | serious | 4.1.2     | 1     |
| `label-content-name-mismatch` | serious | 2.5.3     | 1     |

The second one is new in this project: project 2 never scanned the checkout steps, so this is
the first recorded finding on that page.

## Scripted keyboard check (first eight Tab stops on `/`)

| #   | element | name             | focus indicator               |
| --- | ------- | ---------------- | ----------------------------- |
| 1   | button  | Testing Guide    | outline solid 3px             |
| 2   | a       | (empty)          | outline solid 2px             |
| 3   | a       | Home             | box-shadow 4px                |
| 4   | a       | Categories       | box-shadow 4px                |
| 5   | a       | Contact          | box-shadow 4px                |
| 6   | a       | Sign in          | box-shadow 4px                |
| 7   | button  | EN               | box-shadow 4px                |
| 8   | select  | Name (A - Z) ... | none computed (native select) |

Observations for stage 3:

- The focus indicator here is either an `outline` or a `box-shadow`, never both; a check that
  only looks at `outline` would report seven of the eight stops as having no indicator.
- Stop 2 is an anchor with an empty text content; the name, if any, comes from an image or an
  attribute, which is exactly the kind of element the scripted checks must resolve, not guess.
- Stop 8 is a native `select` whose focus ring is drawn by the browser, not by CSS; whether it
  counts as a visible indicator is a decision for the scripted check in stage 3.
- The first Tab stop is not a skip link: the page puts the header before the content.

## What changed in the plan's assumptions

Nothing had to be corrected; two numbers got measured (23 of 55 criteria by axe alone; 2 rules on
the home page, 2 on the checkout), and one thing was learned that shapes stage 3: the focus
indicator check must read both `outline` and `box-shadow` from computed styles.
