# Manual checks

The report marks these criteria _manual check_. They are not a way to hide work: each row is a
step a person can do in a browser in a few minutes, with the recording written next to the
criterion in the report of the day. Until it is done, the criterion has no status — a green
status would be a lie.

## No planted control in the lab (22 criteria)

These criteria are outside the fixture lab because a test page would prove nothing about the
product; they are checked on the shop itself.

| Criterion | Name                                                 | Level | What to do                                                                                 | Record                       |
| --------- | ---------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------ | ---------------------------- |
| 1.2.3     | Audio Description or Media Alternative (Prerecorded) | A     | Is there video with speech in the product? If yes, is there an alternative?                | yes / no / not present       |
| 1.2.4     | Captions (Live)                                      | AA    | Any live audio-stream?                                                                     | not present / present        |
| 1.3.4     | Orientation                                          | AA    | Rotate / resize to portrait and landscape; content must not force one                      | passes / fails at …          |
| 1.4.2     | Audio Control                                        | A     | Any sound that plays for more than 3 s: can it be paused?                                  | not present / pass / fail    |
| 1.4.4     | Resize Text                                          | AA    | 200 % browser zoom on `/`, `/product/x`, `/checkout`                                       | pass / fail on …             |
| 1.4.5     | Images of Text                                       | AA    | Any image of text (banners, logos with text, price images)?                                | list / none                  |
| 1.4.10    | Reflow                                               | AA    | Scripted check exists (320 px); manual: 400 % zoom at 1280 px, cart and payment            | pass / scrolls sideways on … |
| 1.4.12    | Text Spacing                                         | AA    | Scripted check exists; manual: verify user stylesheet spacing holds                        | pass / fail                  |
| 1.4.13    | Content on Hover or Focus                            | AA    | Hover a product card, the cart, tooltips: can it be dismissed, is it hoverable, persistent | list / pass                  |
| 2.2.1     | Timing Adjustable                                    | A     | Any time limit on cart, session or payment?                                                | none / expires …             |
| 2.3.1     | Three Flashes or Below Threshold                     | A     | Any flashing animation?                                                                    | none                         |
| 2.4.5     | Multiple Ways                                        | AA    | Reach a product: menu, search, home link                                                   | 3 ways                       |
| 2.5.1     | Pointer Gestures                                     | A     | Any drag, pinch, two-finger gesture?                                                       | none                         |
| 2.5.2     | Pointer Cancellation                                 | A     | Click triggers on press or on release?                                                     | release                      |
| 2.5.4     | Motion Actuation                                     | A     | Any tilt / shake feature?                                                                  | none                         |
| 2.5.7     | Dragging Movements                                   | AA    | Quantity slider: can it be set without dragging (input field)?                             | pass / fail                  |
| 3.1.2     | Language of Parts                                    | AA    | Any foreign words marked with `lang`?                                                      | list / none                  |
| 3.2.1     | On Focus                                             | A     | Tab through the header: does focus alone open or move anything?                            | pass / fail on …             |
| 3.2.2     | On Input                                             | A     | Change the sort, the quantity, the country: does the page change without warning?          | pass / fail on …             |
| 3.2.3     | Consistent Navigation                                | AA    | Header and footer identical on `/`, `/product/x`, `/checkout`                              | pass                         |
| 3.2.4     | Consistent Identification                            | AA    | Cart button and search have the same name everywhere                                       | pass / fail on …             |
| 3.2.6     | Consistent Help                                      | A     | Contact link in the same place on every main page                                          | pass / absent                |

## In the lab, but a person decides (9 criteria)

| Criterion | Name                      | Level | What to look at                                                                                                 | Record      |
| --------- | ------------------------- | ----- | --------------------------------------------------------------------------------------------------------------- | ----------- |
| 1.2.1     | Audio-only and Video-only | A     | `fixtures/lab/media.html` LV-02: is the transcript provided beside the audio?                                   | pass / fail |
| 1.2.5     | Audio Description         | AA    | LV-04: is the description track present beside the video?                                                       | pass / fail |
| 1.3.3     | Sensory Characteristics   | A     | LV-07: does the instruction use a shape or position only?                                                       | pass / fail |
| 2.1.4     | Character Key Shortcuts   | A     | LV-15: single-key shortcut `k` with no way to turn it off?                                                      | pass / fail |
| 2.2.2     | Pause, Stop, Hide         | A     | LV-16: can the moving banner be paused?                                                                         | pass / fail |
| 3.3.1     | Error Identification      | A     | LV-24: is the error described in text? (Shop: `error-announcement` scripted check covers the announcement half) | pass / fail |
| 3.3.3     | Error Suggestion          | AA    | LV-25: does the message say what to do?                                                                         | pass / fail |
| 3.3.4     | Error Prevention          | AA    | LV-26: is there a confirmation / review step before the purchase?                                               | pass / fail |
| 3.3.7     | Redundant Entry           | A     | LV-27: is information already given asked again in the same process?                                            | pass / fail |

## axe _review_ items (2) and _incomplete_ contrast

- **1.2.2 Captions (Prerecorded)** (A), LV-03: axe puts it in `incomplete`; a person checks
  that the captions track matches the audio. Same question on the shop if it hosts video.
- **2.4.1 Bypass Blocks** (A), LV-31: axe reports `bypass` as _incomplete_ because it cannot
  judge whether the skip link lands on the content; tab once from the top and press Enter.
- **1.4.3 Contrast (Minimum)**: axe leaves `color-contrast` in `incomplete` on all 15 shop
  states because the product images sit behind text and price badges. Read the six pairs
  below from the theme tokens and record the ratio:

  | Pair                          | Foreground     | Background        | Required | Ratio measured |
  | ----------------------------- | -------------- | ----------------- | -------- | -------------- |
  | body text on page             | `--text`       | `--surface`       | 4.5:1    |                |
  | muted text on page            | `--muted`      | `--surface`       | 4.5:1    |                |
  | nav link on header            | `--text`       | `--surface`       | 4.5:1    |                |
  | button label on primary       | `--on-primary` | `--primary`       | 4.5:1    |                |
  | button label on primary hover | `--on-primary` | `--primary-hover` | 4.5:1    |                |
  | price badge on card           | `--text`       | `--surface-2`     | 4.5:1    |                |

## Screen-reader pass over the checkout (not automated anywhere)

One sitting, 15 minutes, NVDA (Windows) or Orca (Linux), Chromium. Record checkbox and note:

1. Open `/` — the page announces its language and title; the skip link is the first stop.
2. Header: menu button has a name; language selector is reachable and not silent.
3. Product card: name → price → "Add to cart" button reads as one item; the confirmation
   message after adding is announced.
4. Cart `/checkout` step 1: line items, quantity (`spinbutton` **Quantity**), price, remove
   button; the table has a header row announced.
5. Checkout address: every field has its label read before it; the error summary after an
   empty submit is announced and the invalid field is named.
6. Payment: radio buttons "Cash on delivery" / "Gift card" / "Credit card"; the card fields are
   labelled; pay button has a name.
7. Confirmation: the success message is announced.
8. Register with errors: the announcement is the first thing read after submit (this is the
   `error-announcement` defect, waived until 2027-06-30; confirm it is still the upstream
   behaviour, not worse).

Record for each: passed / defect (with key if it matches a finding) / new defect (new finding,
triage entry).
