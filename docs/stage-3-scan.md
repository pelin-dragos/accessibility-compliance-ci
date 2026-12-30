# Stage 3: the journey scan and the scripted checks against the shop (2026-12-29)

Measured on Toolshop 2.0 (pin `fbe6d41`) with axe-core as bundled in `@axe-core/playwright` 4.14.1,
tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`, `wcag22aa`, Chromium from Playwright
1.65.2. Raw output: `reports/shop-scan.json` and `reports/shop-scripted.json` (git-ignored,
rebuilt on every run); the two specs print one `SHOP-SCAN` and one `SCRIPTED-SHOP` line.

## The journey model: fifteen states

A state is a page **or** a step inside a page after a named action — the checkout is one URL with
six steps, search results and empty search share a URL, the user menu only exists open.

| id               | what it is                        | axe occurrences | axe rules on it                                |
| ---------------- | --------------------------------- | --------------- | ---------------------------------------------- |
| home             | `/`, catalogue drawn              | 4               | aria-hidden-focus, list                        |
| menu-open        | home, user menu opened            | 4               | aria-hidden-focus, list                        |
| search-results   | search with a product name        | 4               | aria-hidden-focus, list                        |
| search-empty     | search for `zzz-no-such-tool-zzz` | 4               | aria-hidden-focus, list                        |
| product          | `/product/<id>`                   | 5               | aria-hidden-focus, target-size                 |
| cart             | `/checkout`, step 1               | 2               | aria-hidden-focus, label-content-name-mismatch |
| checkout-address | `/checkout`, step 3               | 2               | aria-hidden-focus, label-content-name-mismatch |
| checkout-payment | `/checkout`, step 4               | 2               | aria-hidden-focus, label-content-name-mismatch |
| payment-success  | `/checkout`, payment accepted     | 2               | aria-hidden-focus, label-content-name-mismatch |
| confirmation     | `/checkout`, order confirmation   | 1               | aria-hidden-focus                              |
| sign-in          | `/auth/login` (anonymous context) | 2               | aria-hidden-focus, button-name                 |
| sign-in-error    | sign-in with wrong credentials    | 2               | aria-hidden-focus, button-name                 |
| register         | `/auth/register`                  | 3               | aria-hidden-focus, button-name, list           |
| register-errors  | register submitted empty          | 3               | aria-hidden-focus, button-name, list           |
| contact          | `/contact`                        | 1               | aria-hidden-focus                              |

The anonymous pages run in a second, clean browser context: a signed-in tab draws a different
header, and the sign-in and registration pages are the visitor's.

## What axe reported, merged by fingerprint

**41 occurrences → 11 unique findings**, every one of the 15 states carries at least one.
Fingerprint = sha256 of `rule` + the element's selector path, cut to 16 hex characters; the state
is not part of it, so a shared header problem is one finding naming fifteen states.

| rule                        | impact   | criterion | occurrences   | states | element                                                                              |
| --------------------------- | -------- | --------- | ------------- | ------ | ------------------------------------------------------------------------------------ |
| aria-hidden-focus           | serious  | 4.1.2     | 15            | 15     | `#language` (language selector)                                                      |
| button-name                 | critical | 4.1.2     | 4             | 4      | `.btn-outline-secondary` (icon-only button on sign-in/register)                      |
| label-content-name-mismatch | serious  | 2.5.3     | 4             | 4      | `a[data-test="nav-cart"]` (cart link)                                                |
| list                        | serious  | 1.3.1     | 4             | 4      | three filter lists `.checkbox:nth-child(2..4) > ul` (home, menu-open, both searches) |
| list                        | serious  | 1.3.1     | 2             | 2      | `#passwordHelp > ul` (register)                                                      |
| target-size                 | serious  | 2.5.8     | 1 + 1 + 1 + 1 | 1      | four `a[large][href="#"]` in product cards on the product page                       |

Rules axe left in `incomplete` (needs review, not violations): `color-contrast` on all 15 states,
`label-content-name-mismatch` on home/menu-open/search-results, `aria-prohibited-attr` and
`aria-valid-attr-value` on product, `aria-valid-attr-value` on register-errors, `bypass` on cart
and confirmation. The baseline in stage 4 decides what happens with them; nothing here is called
clean just because it is not a violation.

What dedup bought: 41 raw nodes became 11 findings; `aria-hidden-focus` is one code defect that
appears on every page through the header, and it is now one line, not fifteen.

## The scripted checks, proved in the lab first

`tests/lab/scripted.spec.ts` — 11 tests, all green: for every catalogue entry planned as
`scripted`, the named check **passes on the conformant control and fails on the planted
violation**. The 11 checks: reading-order, input-purpose, heading-text, non-text-contrast,
keyboard-reachable, no-keyboard-trap, focus-order, focus-visible, focus-not-obscured,
paste-allowed, status-announced. No check moved to another class; `SCRIPTED-RESULT` matches the
catalogue entry for entry.

## The scripted checks against the shop: 23 outcomes, 19 pass, 4 fail

| id   | state                        | check                                                                                                                            | result                 | detail                                                                                                                      |
| ---- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| S-01 | home                         | reading-order, input-purpose, heading-text, keyboard-reachable, focus-order, focus-visible, focus-not-obscured, no-keyboard-trap | pass (8)               | the focus indicator here is an outline on two stops and a box-shadow on the next five (stage 1 spike); the check reads both |
| S-01 | home                         | non-text-contrast                                                                                                                | **fail, 3 offenders**  | `select[sort]` border 1.30:1, `input#search-query` border 1.30:1, `button[search-reset]` fill 1.63:1                        |
| S-02 | sign-in-error                | error-announcement                                                                                                               | pass                   | the login error sits in a div with `aria-live="assertive"`                                                                  |
| S-03 | register-errors              | error-announcement                                                                                                               | **fail, 11 offenders** | 0 of 11 error messages have `aria-describedby` or a live region around them                                                 |
| S-03 | register-errors              | input-purpose                                                                                                                    | **fail, 9 offenders**  | first/last name, street, postcode, city, state, country, phone, e-mail: no `autocomplete`                                   |
| S-04 | contact                      | input-purpose                                                                                                                    | **fail, 3 offenders**  | first name, last name, e-mail: no `autocomplete`                                                                            |
| S-05 | product                      | status-announced-action                                                                                                          | pass                   | the add-to-cart action puts new text in a live region                                                                       |
| S-06 | checkout                     | keyboard-checkout                                                                                                                | pass                   | six steps, tabs per step: 11, 1, 6, 1 (select, key `c`), 1, 17                                                              |
| S-07 | home, product, cart, sign-in | reflow                                                                                                                           | pass (4)               | at 320 CSS px none of the four pages scrolls horizontally                                                                   |
| S-08 | home, checkout-address       | text-spacing                                                                                                                     | pass (2)               | no text clipped with the WCAG text spacing overrides                                                                        |
| S-08 | home, checkout-address       | resize-text                                                                                                                      | pass (2)               | no text clipped at CSS zoom 2 (heuristic; see below)                                                                        |

The keyboard-only checkout completes: on `/checkout` the first Tab lands 11 stops away from
`proceed-1` (header, language selector, categories, filters), the payment method is a native
`select` answered with the key `c`, and the final confirmation needs 17 more Tabs. Nothing needs a
mouse.

## The heuristic ones, labelled as such

- **resize-text** uses CSS `zoom: 2` as the closest thing headless Chromium has to 200% text zoom,
  and only counts text whose box hides the overflow. It is a heuristic, not a browser text zoom;
  the report says so in the outcome text.
- **text-spacing** injects the four WCAG overrides (line-height 1.5, letter-spacing 0.12em,
  word-spacing 0.16em, paragraph spacing 2em) and looks for text hidden by a box with
  `overflow: hidden | clip`.

Two false-positive sources were found and fixed inside this stage, both recorded because they
change what the checks mean:

1. **visually-hidden boxes.** The first run reported 12 "clipped" labels on home and checkout:
   Bootstrap's `.visually-hidden` (a 1px box with `overflow: hidden`) used for screen-reader
   labels. A box of 2px or less on either side is now skipped. The alternative — reporting every
   screen-reader label as lost text — would have been twelve false findings.
2. **overflow that is visible is not loss.** The checkout step labels have a fixed 24px height and
   `overflow: visible`: their text renders fine. Only hiding overflow counts as clipped text.
3. **no boundary drawn.** On `non-text-contrast`, a button with no border and a fill identical to
   the page (white on white: "Testing Guide") is identified by its label, whose contrast is text
   contrast (1.4.3), not 1.4.11. A fill within 1.05:1 of its surroundings is skipped; borders and
   fills that are actually drawn are measured.

## What is still open for stage 4

- Turn the 11 unique axe findings and the 4 failed scripted checks into a written baseline with
  owners and expiry dates; the runs before that are measurements, not a gate.
- Decide the class of each `incomplete` (needs review) item, starting with `color-contrast` on all
  fifteen states: axe hands it to a human because the background is an image or a gradient.
- The 22 criteria outside the lab stay manual; nothing in this stage claims them.
