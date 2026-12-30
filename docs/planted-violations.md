# Planted violations catalogue (stage 2)

Written **before** the lab pages and the checks, on 2026-12-29. Last column filled from the
first real run (`npx playwright test tests/lab`) the same day. It is the contract of the lab:
for every WCAG 2.2 A/AA success criterion, what the conformant control is, what the planted
violation is, and which check is expected to catch it.

- **axe** — the rule id from axe-core 4.14.1 that must fire on the violation and must stay quiet
  on the control. The tags in use are `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`,
  `wcag22aa`.
- **scripted** — a check written in the project (stages 3 and 4), named here; axe has no rule
  for it. The lab page proves the defect is visible in the DOM so the script has something real
  to catch.
- **manual** — a person with a checklist, named here. The lab page documents the defect so the
  manual reviewer and the report can point at it, but no automated check claims it.

The last column is filled in **after** the first axe pass: what the rule set actually did with
each planted violation. A planned `axe` entry that fires nothing is recorded as a blind spot and
moves to `scripted` or `manual`; a blind spot an axe rule catches by accident is recorded with
the rule that caught it. Nothing is removed.

Layout of the lab (`fixtures/lab/`): one HTML page per group of criteria. Each page holds
sections tagged `data-lab="LV-nn"` and `data-role="control" | "violation"`; the harness scans
one section at a time with axe's `include` so the control is judged on its own. Three criteria
are page-level (title, language, bypass blocks) and have a pair of whole pages under
`fixtures/lab/pages/`.

## In the lab (33 criteria)

| ID    | Criterion                           | Level | Page                                                   | Conformant control                                        | Planted violation                               | Planned check                     | After the first axe pass                                                                                                   |
| ----- | ----------------------------------- | ----- | ------------------------------------------------------ | --------------------------------------------------------- | ----------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| LV-01 | 1.1.1 Non-text Content              | A     | text-alternatives.html                                 | image with `alt`                                          | image with no `alt`                             | axe `image-alt`                   | violation, `image-alt`                                                                                                     |
| LV-02 | 1.2.1 Audio-only and Video-only     | A     | media.html                                             | audio with a captions track                               | audio with no track                             | axe `audio-caption`               | **blind spot**: `audio-caption` is deprecated in axe 4.14.1 and reports nothing → manual `audio-transcript`                |
| LV-03 | 1.2.2 Captions (Prerecorded)        | A     | media.html                                             | video with a captions track                               | video with no track                             | axe `video-caption`               | **needs review**, `video-caption` (in `incomplete`, not a violation)                                                       |
| LV-04 | 1.2.5 Audio Description             | AA    | media.html                                             | video with a descriptions track                           | video without it                                | axe (if any)                      | **blind spot**: no descriptions rule; axe silent once captions are present → manual `audio-description`                    |
| LV-05 | 1.3.1 Info and Relationships        | A     | structure.html                                         | list of `li` in `ul`                                      | `div` children inside `ul`                      | axe `list`                        | violation, `list`                                                                                                          |
| LV-06 | 1.3.2 Meaningful Sequence           | A     | structure.html                                         | DOM order is the reading order                            | CSS `order` reverses the visual order           | scripted `reading-order`          | blind spot, silent                                                                                                         |
| LV-07 | 1.3.3 Sensory Characteristics       | A     | structure.html                                         | instruction names the control ("press Continue")          | "press the round button on the right"           | manual `sensory-instructions`     | blind spot (manual)                                                                                                        |
| LV-08 | 1.3.5 Identify Input Purpose        | AA    | structure.html                                         | e-mail field with `autocomplete="email"`                  | e-mail field with no autocomplete               | scripted `input-purpose`          | blind spot, silent                                                                                                         |
| LV-09 | 2.4.6 Headings and Labels           | AA    | structure.html                                         | heading that says what the section is                     | empty `h2`                                      | axe `empty-heading`               | **blind spot**: `empty-heading` is best-practice only, not run under the WCAG tags → scripted `heading-text`               |
| LV-10 | 1.4.1 Use of Color                  | A     | color.html                                             | link underlined inside a paragraph                        | link only coloured inside a paragraph           | axe `link-in-text-block`          | violation, `link-in-text-block` (only with link/text contrast 2.70:1; 3.60:1 passed)                                       |
| LV-11 | 1.4.3 Contrast (Minimum)            | AA    | color.html                                             | dark text on white                                        | faint grey text on white                        | axe `color-contrast`              | violation, `color-contrast`                                                                                                |
| LV-12 | 1.4.11 Non-text Contrast            | AA    | color.html                                             | input border 3:1 against its background                   | input border barely above white                 | axe (if any)                      | **blind spot**: no non-text contrast rule → scripted `non-text-contrast`                                                   |
| LV-13 | 2.1.1 Keyboard                      | A     | keyboard.html                                          | `button` reachable with Tab                               | `div` with `onclick`, not focusable             | scripted `keyboard-reachable`     | blind spot, silent                                                                                                         |
| LV-14 | 2.1.2 No Keyboard Trap              | A     | keyboard.html                                          | two buttons in normal Tab order                           | script that swallows Tab inside a field         | scripted `no-keyboard-trap`       | blind spot, silent                                                                                                         |
| LV-15 | 2.1.4 Character Key Shortcuts       | A     | keyboard.html                                          | shortcut with Ctrl+Alt                                    | single-key shortcut on `k`                      | manual `single-key-shortcuts`     | blind spot (manual)                                                                                                        |
| LV-16 | 2.2.2 Pause, Stop, Hide             | A     | keyboard.html                                          | nothing moves                                             | looping CSS animation, no pause control         | manual `moving-content`           | blind spot (manual)                                                                                                        |
| LV-17 | 2.4.3 Focus Order                   | A     | keyboard.html                                          | DOM order equals visual order                             | positive `tabindex` jumping out of order        | scripted `focus-order`            | blind spot, silent                                                                                                         |
| LV-18 | 2.4.7 Focus Visible                 | AA    | keyboard.html                                          | button shows `outline` on focus                           | `outline: none` on focus                        | scripted `focus-visible`          | blind spot, silent                                                                                                         |
| LV-19 | 2.4.11 Focus Not Obscured (Minimum) | AA    | keyboard.html                                          | nothing covers the focused control                        | sticky bar covering the focused control         | scripted `focus-not-obscured`     | blind spot; axe reports `color-contrast` in `incomplete` (overlap) — documented as incidental                              |
| LV-20 | 2.4.4 Link Purpose (In Context)     | A     | navigation.html                                        | link text that says where it goes                         | link with no text                               | axe `link-name`                   | violation, `link-name`                                                                                                     |
| LV-21 | 2.5.3 Label in Name                 | A     | navigation.html                                        | visible text is inside the accessible name                | visible "Submit", `aria-label` "Send order"     | axe `label-content-name-mismatch` | violation, `label-content-name-mismatch`                                                                                   |
| LV-22 | 2.5.8 Target Size (Minimum)         | AA    | navigation.html                                        | 24x24 button                                              | 12x12 button                                    | axe `target-size`                 | violation, `target-size`                                                                                                   |
| LV-23 | 3.3.2 Labels or Instructions        | A     | inputs.html                                            | input with a `label`                                      | input with no label                             | axe `label`                       | violation, `label`                                                                                                         |
| LV-24 | 3.3.1 Error Identification          | A     | inputs.html                                            | error text next to the field, field marked `aria-invalid` | error shown by a red border only                | manual `error-identification`     | blind spot (manual)                                                                                                        |
| LV-25 | 3.3.3 Error Suggestion              | AA    | inputs.html                                            | error says the expected format                            | error says only "invalid"                       | manual `error-suggestion`         | blind spot (manual)                                                                                                        |
| LV-26 | 3.3.4 Error Prevention              | AA    | inputs.html                                            | delete asks for confirmation                              | delete happens at once                          | manual `error-prevention`         | blind spot (manual)                                                                                                        |
| LV-27 | 3.3.7 Redundant Entry               | AA    | inputs.html                                            | second step reuses the address already given              | second step asks for the address again          | manual `redundant-entry`          | blind spot (manual)                                                                                                        |
| LV-28 | 3.3.8 Accessible Authentication     | AA    | inputs.html                                            | password field allows paste                               | password field blocks paste                     | scripted `paste-allowed`          | blind spot, silent                                                                                                         |
| LV-29 | 4.1.2 Name, Role, Value             | A     | status.html                                            | `button` with visible text                                | `button` with no name                           | axe `button-name`                 | violation, `button-name`                                                                                                   |
| LV-30 | 4.1.3 Status Messages               | AA    | status.html                                            | message in `role="status"`                                | message added with no live region               | scripted `status-announced`       | blind spot, silent                                                                                                         |
| LV-31 | 2.4.1 Bypass Blocks                 | A     | pages/bypass-control.html, pages/bypass-violation.html | skip link and landmarks                                   | no skip link, repeated navigation, no landmarks | axe `bypass`                      | **needs review**, `bypass` (rule has `reviewOnFail`); silent on the first fixture because its `#` links passed as a bypass |
| LV-32 | 2.4.2 Page Titled                   | A     | pages/titled.html, pages/untitled.html                 | descriptive `title`                                       | no `title`                                      | axe `document-title`              | violation, `document-title`                                                                                                |
| LV-33 | 3.1.1 Language of Page              | A     | pages/lang.html, pages/no-lang.html                    | `lang="en"`                                               | no `lang`                                       | axe `html-has-lang`               | violation, `html-has-lang`                                                                                                 |

## Outside the lab (22 criteria)

Not planted in the lab because the defect is a behaviour over time, a media asset, or a
judgement a machine page cannot hold. Each still has its owner check; the manual ones go into
the checklist of stage 3.

| Criterion                                                  | Level | Why no lab page                                                               | Check                              |
| ---------------------------------------------------------- | ----- | ----------------------------------------------------------------------------- | ---------------------------------- |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | A     | needs a media alternative (transcript) as a document                          | manual `media-alternative`         |
| 1.2.4 Captions (Live)                                      | AA    | live captions cannot be recorded in a static page                             | manual `live-captions`             |
| 1.3.4 Orientation                                          | AA    | depends on device orientation and a media query                               | manual `orientation`               |
| 1.4.2 Audio Control                                        | A     | needs playing audio with autoplay                                             | manual `audio-control`             |
| 1.4.4 Resize Text                                          | AA    | 200% text zoom is measured at a viewport, not in a section                    | scripted `resize-text`             |
| 1.4.5 Images of Text                                       | AA    | whether text is real text is a content decision                               | manual `images-of-text`            |
| 1.4.10 Reflow                                              | AA    | 320 CSS px viewport; a section-level probe would be misleading                | scripted `reflow`                  |
| 1.4.12 Text Spacing                                        | AA    | needs the text-spacing override injected on a full page                       | scripted `text-spacing`            |
| 1.4.13 Content on Hover or Focus                           | AA    | hover/focus tooltip behaviour over time                                       | manual `hover-content`             |
| 2.2.1 Timing Adjustable                                    | A     | needs a session with a time limit                                             | manual `time-limits`               |
| 2.3.1 Three Flashes                                        | A     | needs flashing media                                                          | manual `flashing`                  |
| 2.4.5 Multiple Ways                                        | AA    | property of the site (search, sitemap), not a page                            | manual `multiple-ways`             |
| 2.5.1 Pointer Gestures                                     | A     | needs a multi-point or path gesture                                           | manual `pointer-gestures`          |
| 2.5.2 Pointer Cancellation                                 | A     | an up-event check across the site                                             | manual `pointer-cancellation`      |
| 2.5.4 Motion Actuation                                     | A     | needs device motion                                                           | manual `motion-actuation`          |
| 2.5.7 Dragging Movements                                   | AA    | drag-only slider belongs on a real journey                                    | manual `dragging`                  |
| 3.1.2 Language of Parts                                    | AA    | the defect is a missing `lang` on a phrase; only a reader knows it is foreign | manual `language-of-parts`         |
| 3.2.1 On Focus                                             | A     | context change on focus is a journey behaviour                                | manual `on-focus`                  |
| 3.2.2 On Input                                             | A     | context change on input is a journey behaviour                                | manual `on-input`                  |
| 3.2.3 Consistent Navigation                                | AA    | needs more than one page of a site                                            | manual `consistent-navigation`     |
| 3.2.4 Consistent Identification                            | AA    | needs repeated components across pages                                        | manual `consistent-identification` |
| 3.2.6 Consistent Help                                      | AA    | needs help offered on more than one page                                      | manual `consistent-help`           |

## What the first axe pass showed (2026-12-29)

33 planted criteria: **11 became violations**, **2 went to axe's `incomplete`** (needs review),
**20 were silent** (11 left to scripted checks, 9 to the manual checklist). Mechanically, the
passes and the surprises:

- `audio-caption` still exists in the rule list of axe 4.14.1 but is tagged **deprecated**, so it
  reports nothing: 1.2.1 has no automated check from axe. LV-02 moved to manual.
- `video-caption` reports in `incomplete`, not in `violations`: the fixture's media cannot be
  loaded, so axe hands the video to a human. A real video loaded in a browser may become a
  violation; the catalogue records it as "needs review" rather than pretending either way.
- `empty-heading` is **best-practice only** (no `wcag246` tag), so it is not part of the WCAG 2.2
  A/AA tag set; 2.4.6 is left to a scripted check (`heading-text`).
- `bypass` has `reviewOnFail: true` and always lands in `incomplete`. Its
  `internal-link-present` check accepts any visible in-page `a[href^="#"]`, so the first
  violation page **passed** because its navigation used `#` anchors. Changed to real paths
  (`/home`, ...) and then the rule reported `bypass` in `incomplete`.
- `link-in-text-block` fires only when the link colour is within 3:1 of the surrounding text
  colour. The first fixture (5.84:1 against white, 3.60:1 against the black text) **passed**;
  with #33518c (7.79:1 against white, 2.70:1 against the text) it reports a violation. A link
  that merely is not underlined while its colour is far from the text colour is not what axe
  flags.
- `target-size` applies its 24x24 minimum to navigation links too: the bypass control page
  tripped it until the links got padding (`min-width`/`min-height` 24px, 6px 8px padding).
- An element covered by the sticky bar makes axe report `color-contrast` as **incomplete**
  ("Element's background color could not be determined because it is overlapped by another
  element"). LV-19 records it as `incidental` in `lab.json`; it is a side effect of the planted
  overlap, not a catch of 2.4.11, which stays a scripted check.

Stage 3 added `tests/lab/scripted.spec.ts`: the 11 checks named `scripted` in the catalogue are
implemented in `src/checks/scripted.ts` and proved in the lab — each passes the conformant
control and fails the planted violation (11 of 11, `SCRIPTED-RESULT`). No entry changed class.

The lab now runs as 44 tests (33 axe + 11 scripted): every conformant control raises no violation and needs no
review; every axe entry fires its named rule as a violation; the two review entries land in
`incomplete`; the 20 blind-spot entries are silent. Together with the 22 criteria that are
outside the lab, the split of the 55 WCAG 2.2 A/AA criteria is: 11 caught by an axe rule in
this lab (part of the 23 criteria rules cover in total), 2 handed to review, 11 planned for
scripted checks, and the rest manual.

## Notes kept while writing the catalogue

- Where the planned check is "axe (if any)" the criterion was included to measure whether
  axe-core 4.14.1 has a rule at all; the first pass decides between `axe` and `scripted`/`manual`.
- LV-14 and LV-30 need a script inside the fixture (a Tab trap; a status message inserted later).
  That is allowed: they are fixtures, not application code.
- A planted violation that also happens to fire a second rule is not wrong; the harness asserts
  the named rule is present and records every rule it saw.
