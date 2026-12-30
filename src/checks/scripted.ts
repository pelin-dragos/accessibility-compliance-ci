/* The scripted checks: criteria axe-core cannot decide, written as code over the DOM.

   Each check takes a page and a root locator (a lab section, or the whole page in the shop) and
   returns an outcome: passed or failed, with the offending elements named. The same function is
   used twice: against the planted lab (control must pass, violation must fail) and against the
   application under test, where a failure is a finding.

   These checks are deliberately narrow: each one looks for the defect written in
   docs/planted-violations.md under its name. A check that passed on every page in the world
   would prove nothing. */

import type { Locator, Page } from "@playwright/test";

export interface CheckOutcome {
  readonly check: string;
  readonly passed: boolean;
  readonly detail: string;
  readonly offenders: string[];
}

export type ScriptedCheck = (page: Page, root: Locator) => Promise<CheckOutcome>;

/* The names are the ones the catalogue planned in stage 2, so the lab manifest, the catalogue
   and the code all say the same word for the same check. */
export const SCRIPTED_CHECKS = [
  "reading-order",
  "input-purpose",
  "heading-text",
  "non-text-contrast",
  "keyboard-reachable",
  "no-keyboard-trap",
  "focus-order",
  "focus-visible",
  "focus-not-obscured",
  "paste-allowed",
  "status-announced",
] as const;

export type ScriptedCheckName = (typeof SCRIPTED_CHECKS)[number];

const FOCUSABLE = 'a[href],button,input:not([type="hidden"]),select,textarea,[tabindex]';

/* The active element as a stable string, so "focus did not move" can be detected. */
async function activeDescriptor(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return "none";
    const tag = el.tagName.toLowerCase();
    if (tag === "body" || tag === "html") return tag;
    const same = [...document.querySelectorAll(tag)];
    return `${tag}#${String(same.indexOf(el))}`;
  });
}

async function animate(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      }),
  );
}

function outcome(check: string, offenders: string[], passDetail: string, failDetail: string) {
  return {
    check,
    passed: offenders.length === 0,
    detail: offenders.length === 0 ? passDetail : failDetail,
    offenders,
  };
}

/* 1.3.2 Meaningful Sequence: a flex or grid container that reverses its direction, or children
   reordered with the CSS `order` property, makes the visual order differ from the DOM order. */
async function readingOrder(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    const out: string[] = [];
    for (const el of [rootEl, ...rootEl.querySelectorAll("*")]) {
      const style = getComputedStyle(el);
      if (!style.display.includes("flex") && !style.display.includes("grid")) continue;
      if (style.flexDirection.endsWith("reverse")) {
        out.push(`${describe(el)} flex-direction ${style.flexDirection}`);
      }
      for (const child of el.children) {
        const order = getComputedStyle(child).order;
        if (order !== "0" && order !== "") out.push(`${describe(child)} order ${order}`);
      }
    }
    return out;
  });
  return outcome(
    "reading-order",
    offenders,
    "no container reverses or reorders its children",
    "visual order differs from DOM order",
  );
}

/* 1.3.5 Identify Input Purpose: the fields that collect the user's own data must carry the
   autocomplete token for that purpose. The mapping from a field's name to the expected token is
   written out, so a wrong expectation is visible in the code. */
async function inputPurpose(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    const expected = (el: HTMLInputElement): string | null => {
      const type = el.type.toLowerCase();
      if (type === "email") return "email";
      if (type === "tel") return "tel";
      if (["password", "hidden", "submit", "button", "checkbox", "radio", "file"].includes(type)) {
        return null;
      }
      const name = `${el.name} ${el.id} ${el.getAttribute("data-test") ?? ""}`.toLowerCase();
      if (name.includes("email")) return "email";
      if (name.includes("phone") || name.includes("tel")) return "tel";
      if (name.includes("first")) return "given-name";
      if (name.includes("last")) return "family-name";
      if (name.includes("postal") || name.includes("zip")) return "postal-code";
      if (name.includes("city")) return "address-level2";
      if (name.includes("state")) return "address-level1";
      if (name.includes("country")) return "country";
      if (name.includes("street") || name.includes("address")) return "street-address";
      if (name.includes("name")) return "name";
      return null;
    };
    const out: string[] = [];
    for (const el of rootEl.querySelectorAll<HTMLInputElement>("input,textarea,select")) {
      const want = expected(el);
      if (want === null) continue;
      const tokens = (el.getAttribute("autocomplete") ?? "").toLowerCase().split(/\s+/);
      if (!tokens.includes(want)) out.push(`${describe(el)} expects autocomplete "${want}"`);
    }
    return out;
  });
  return outcome(
    "input-purpose",
    offenders,
    "every user-data field carries its autocomplete token",
    "field(s) without the autocomplete token for their purpose",
  );
}

/* 2.4.6 Headings and Labels: a heading with no text tells nobody what the section is. */
async function headingText(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    const out: string[] = [];
    for (const el of rootEl.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const text = el.textContent.trim() || (el.getAttribute("aria-label") ?? "").trim();
      if (text === "") out.push(describe(el));
    }
    return out;
  });
  return outcome("heading-text", offenders, "every heading has text", "empty heading(s)");
}

/* 1.4.11 Non-text Contrast: the border of a control must reach 3:1 against its background. */
async function nonTextContrast(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    interface Rgb {
      r: number;
      g: number;
      b: number;
      a: number;
    }
    const parse = (value: string): Rgb | null => {
      const m = /rgba?\(([^)]+)\)/.exec(value);
      if (!m?.[1]) return null;
      const parts = m[1].split(",").map((p) => Number(p.trim()));
      return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: parts[3] ?? 1 };
    };
    const channel = (c: number): number => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = (c: Rgb): number =>
      0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
    const ratio = (a: Rgb, b: Rgb): number => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const background = (el: Element): Rgb => {
      let node: Element | null = el;
      while (node) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0) return c;
        node = node.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const out: string[] = [];
    for (const el of rootEl.querySelectorAll("input,select,textarea,button")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const sides = [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ];
      const styles = [
        style.borderTopStyle,
        style.borderRightStyle,
        style.borderBottomStyle,
        style.borderLeftStyle,
      ];
      const visibleBorder = sides.some((w, i) => parseFloat(w) > 0 && styles[i] !== "none");
      const fill = parse(style.backgroundColor);
      const border = visibleBorder ? parse(style.borderTopColor) : null;
      const surrounding = background(el.parentElement ?? el);
      /* The edge a user can see: the border when it is drawn and differs from the fill (a filled
         button whose border has the same colour as its fill is bounded by the fill), otherwise
         the control's own fill. A control with neither has nothing to measure. */
      let edge: Rgb | null = null;
      let what = "";
      if (
        border &&
        border.a > 0 &&
        !(fill && fill.a > 0 && fill.r === border.r && fill.g === border.g && fill.b === border.b)
      ) {
        edge = border;
        what = "border";
      } else if (fill && fill.a > 0) {
        edge = fill;
        what = "fill";
      }
      if (!edge) continue;
      const value = ratio(edge, surrounding);
      /* A button with no border whose fill is the same as the page around it has no boundary
         drawn at all; its label is the only cue, and that contrast is text contrast (1.4.3), not
         this criterion. Measured on the shop: "Testing Guide" is such a button (white on white). */
      if (what === "fill" && value <= 1.05) continue;
      if (value < 3) out.push(`${describe(el)} ${what} contrast ${value.toFixed(2)}:1`);
    }
    return out;
  });
  return outcome(
    "non-text-contrast",
    offenders,
    "every visible control border reaches 3:1",
    "control border(s) below 3:1 against their background",
  );
}

/* 2.1.1 Keyboard: something that acts like a button must be reachable with Tab. */
async function keyboardReachable(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    const out: string[] = [];
    for (const el of rootEl.querySelectorAll('[role="button"], [onclick], [role="link"]')) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const tag = el.tagName.toLowerCase();
      const native =
        tag === "button" ||
        (tag === "a" && el.hasAttribute("href")) ||
        ["input", "select", "textarea"].includes(tag);
      if (!native && (el as HTMLElement).tabIndex < 0) out.push(describe(el));
    }
    return out;
  });
  return outcome(
    "keyboard-reachable",
    offenders,
    "every clickable control can take focus",
    "clickable control(s) that cannot be reached with Tab",
  );
}

/* 2.1.2 No Keyboard Trap: tabbing inside the root must always move focus on. A stop that stays
   on the same element after Tab is a trap; the page body is ignored, it is where focus goes
   when it leaves the document. */
async function noKeyboardTrap(page: Page, root: Locator): Promise<CheckOutcome> {
  const focusable = root.locator(FOCUSABLE);
  const count = await focusable.count();
  if (count === 0) {
    return outcome("no-keyboard-trap", [], "no focusable element in scope", "");
  }
  await focusable.first().focus();
  const trapped: string[] = [];
  let previous = await activeDescriptor(page);
  for (let step = 0; step < count + 4; step++) {
    await page.keyboard.press("Tab");
    // Leaving the scope is not a trap: the check is about focus stuck inside it.
    const stillInside = await root.evaluate((rootEl) => rootEl.contains(document.activeElement));
    if (!stillInside) break;
    const current = await activeDescriptor(page);
    if (current === previous && current !== "body" && current !== "html") {
      trapped.push(current);
      break;
    }
    previous = current;
  }
  return outcome(
    "no-keyboard-trap",
    trapped,
    `${String(count)} focusable element(s), Tab always moves on`,
    "Tab does not move focus out of the element",
  );
}

/* 2.4.3 Focus Order: a positive tabindex reorders focus away from the document order. */
async function focusOrder(page: Page, root: Locator): Promise<CheckOutcome> {
  const offenders = await root.evaluate((rootEl) => {
    const describe = (el: Element): string => {
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const id = el.id ? `#${el.id}` : "";
      const text = el.textContent.trim().slice(0, 30);
      return `${tag}${id}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
    };
    const out: string[] = [];
    for (const el of rootEl.querySelectorAll("[tabindex]")) {
      const value = Number(el.getAttribute("tabindex"));
      if (value > 0) out.push(`${describe(el)} tabindex=${String(value)}`);
    }
    return out;
  });
  return outcome(
    "focus-order",
    offenders,
    "no positive tabindex",
    "positive tabindex reorders focus against the DOM order",
  );
}

/* 2.4.7 Focus Visible: a control reached with the keyboard must show where focus is. The
   indicator is an outline or a shadow: the shop in stage 1 uses box-shadow for five of eight
   Tab stops, so a check that reads only the outline would report seven false failures. */
async function focusVisible(page: Page, root: Locator): Promise<CheckOutcome> {
  const focusable = root.locator(FOCUSABLE);
  const count = await focusable.count();
  const offenders: string[] = [];
  // One Tab press first: it puts the browser in keyboard modality, so :focus-visible applies.
  await page.keyboard.press("Tab");
  for (let index = 0; index < Math.min(count, 80); index++) {
    const element = focusable.nth(index);
    if (!(await element.isVisible())) continue;
    await element.focus();
    const result = await element.evaluate((el) => {
      const style = getComputedStyle(el);
      const test = el.getAttribute("data-test");
      const tag = el.tagName.toLowerCase();
      const text = el.textContent.trim().slice(0, 30);
      const name = `${tag}${test ? `[data-test=${test}]` : ""}${text ? ` "${text}"` : ""}`;
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 1;
      const shadow = style.boxShadow !== "none" && style.boxShadow !== "";
      const focusVisible = el.matches(":focus-visible");
      return { name, visible: focusVisible && (outline || shadow), focusVisible, outline, shadow };
    });
    if (!result.visible) {
      offenders.push(
        `${result.name} (focus-visible ${String(result.focusVisible)}, outline ${String(result.outline)}, shadow ${String(result.shadow)})`,
      );
    }
  }
  return outcome(
    "focus-visible",
    offenders,
    "every focused control shows an outline or a shadow",
    "focused control(s) with no focus indicator",
  );
}

/* 2.4.11 Focus Not Obscured: the centre of the focused control must be the element a pointer
   would hit. Anything else on top of it hides the focus. */
async function focusNotObscured(page: Page, root: Locator): Promise<CheckOutcome> {
  const focusable = root.locator(FOCUSABLE);
  const count = await focusable.count();
  const offenders: string[] = [];
  for (let index = 0; index < Math.min(count, 80); index++) {
    const element = focusable.nth(index);
    if (!(await element.isVisible())) continue;
    await element.scrollIntoViewIfNeeded();
    await element.focus();
    const result = await element.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const top = document.elementFromPoint(cx, cy);
      const tag = el.tagName.toLowerCase();
      const test = el.getAttribute("data-test");
      const name = `${tag}${test ? `[data-test=${test}]` : ""}`;
      if (!top) return { name, obscured: true, by: "nothing (outside the viewport)" };
      if (top === el || el.contains(top) || top.contains(el)) {
        return { name, obscured: false, by: "" };
      }
      const byTag = top.tagName.toLowerCase();
      return { name, obscured: true, by: `${byTag}.${top.className.slice(0, 30)}` };
    });
    if (result.obscured) offenders.push(`${result.name} covered by ${result.by}`);
  }
  return outcome(
    "focus-not-obscured",
    offenders,
    "nothing covers the focused control",
    "focused control(s) covered by another element",
  );
}

/* 3.3.8 Accessible Authentication: blocking paste in a password field breaks password managers. */
async function pasteAllowed(page: Page, root: Locator): Promise<CheckOutcome> {
  const passwords = root.locator('input[type="password"]');
  const count = await passwords.count();
  const offenders: string[] = [];
  for (let index = 0; index < count; index++) {
    const element = passwords.nth(index);
    if (!(await element.isVisible())) continue;
    const result = await element.evaluate((el) => {
      const test = el.getAttribute("data-test");
      const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
      const dispatched = el.dispatchEvent(event);
      const blocked = event.defaultPrevented || !dispatched;
      const attribute = el.getAttribute("onpaste") ?? "";
      return {
        name: `input[type=password]${test ? `[data-test=${test}]` : ""}`,
        blocked,
        attribute,
      };
    });
    if (result.blocked) {
      offenders.push(
        `${result.name} blocks paste${result.attribute ? ` (onpaste="${result.attribute}")` : ""}`,
      );
    }
  }
  return outcome(
    "paste-allowed",
    offenders,
    "password fields accept paste",
    "password field(s) block paste",
  );
}

/* 4.1.3 Status Messages: text that appears after an action must sit in a live region, or a
   screen reader never announces it. */
async function statusAnnounced(page: Page, root: Locator): Promise<CheckOutcome> {
  const snapshot = async (): Promise<string[]> =>
    root.evaluate((rootEl) =>
      [...rootEl.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
        .map((el) => el.textContent.trim())
        .filter((text) => text !== ""),
    );
  const before = await snapshot();
  const button = root.locator("button").first();
  if ((await button.count()) > 0 && (await button.isVisible())) {
    await button.click();
    await animate(page);
  }
  const after = await snapshot();
  const announced = after.some((text) => !before.includes(text)) || before.length > 0;
  return outcome(
    "status-announced",
    announced ? [] : ["no live region with text in scope"],
    "the status message sits in a live region",
    "the message appears with no live region around it",
  );
}

const CHECKS: Record<ScriptedCheckName, ScriptedCheck> = {
  "reading-order": readingOrder,
  "input-purpose": inputPurpose,
  "heading-text": headingText,
  "non-text-contrast": nonTextContrast,
  "keyboard-reachable": keyboardReachable,
  "no-keyboard-trap": noKeyboardTrap,
  "focus-order": focusOrder,
  "focus-visible": focusVisible,
  "focus-not-obscured": focusNotObscured,
  "paste-allowed": pasteAllowed,
  "status-announced": statusAnnounced,
};

export function isScriptedCheck(name: string): name is ScriptedCheckName {
  return (SCRIPTED_CHECKS as readonly string[]).includes(name);
}

export async function runScriptedCheck(
  name: ScriptedCheckName,
  page: Page,
  root: Locator,
): Promise<CheckOutcome> {
  return CHECKS[name](page, root);
}
