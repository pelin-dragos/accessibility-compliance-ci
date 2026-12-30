/* Checks that need a viewport, a style override or a sequence of actions — the ones that are
   about the page as a whole rather than about one element. Same outcome shape as the scripted
   checks; the lab proves their mechanics, the shop measures them. */

import type { Locator, Page } from "@playwright/test";
import type { CheckOutcome } from "./scripted.ts";

/* Finds text that sits in a box too small for it: the failure the text-resize and text-spacing
   criteria describe. Inline elements are skipped, their box has no width of its own. */
async function clippedText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const style = getComputedStyle(el);
      if (style.display === "inline" || style.display === "none" || style.visibility === "hidden") {
        continue;
      }
      // The visually-hidden pattern (a 1px box, clipped) is how a label is kept for screen
      // readers only; it is not text lost to the user. Measured on the shop: every hit in the
      // first run was one of these.
      const box = el.getBoundingClientRect();
      if (box.width <= 2 || box.height <= 2) continue;
      const hasText = [...el.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
      if (!hasText) continue;
      /* Content that overflows a box with visible overflow is not lost: it is drawn outside.
         Only a box that hides the overflow takes the text away from the reader. Measured on the
         checkout steps: the step labels have a fixed 24px height and overflow visible, their
         text renders fine. */
      const hidesX = style.overflowX === "hidden" || style.overflowX === "clip";
      const hidesY = style.overflowY === "hidden" || style.overflowY === "clip";
      const clippedX = hidesX && el.scrollWidth > el.clientWidth + 1;
      const clippedY = hidesY && el.scrollHeight > el.clientHeight + 1;
      if (!clippedX && !clippedY) continue;
      const test = el.getAttribute("data-test");
      const label = `${el.tagName.toLowerCase()}${test ? `[data-test=${test}]` : ""}`;
      out.push(`${label} "${el.textContent.trim().slice(0, 30)}"`);
    }
    return out.slice(0, 20);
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

/* 1.4.10 Reflow: at 320 CSS px wide the page must not need horizontal scrolling. */
export async function reflow(page: Page, path: string): Promise<CheckOutcome> {
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(path);
  await animate(page);
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const wide = doc.scrollWidth > window.innerWidth + 1;
    /* Outermost elements only: when a table overflows, its thead, tr, th, tbody, td and the
       links inside them all do, and listing each of them would turn one defect into fifteen.
       The label carries no measurement, so the finding's key is the same on every machine; the
       numbers go to the detail. */
    const offenders: string[] = [];
    if (wide) {
      const over = new Set<Element>();
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > window.innerWidth + 1) over.add(el);
      }
      for (const el of over) {
        if (el.parentElement && over.has(el.parentElement)) continue;
        const test = el.getAttribute("data-test");
        const label = `${el.tagName.toLowerCase()}${test ? `[data-test=${test}]` : ""}`;
        if (!offenders.includes(label)) offenders.push(label);
        if (offenders.length >= 10) break;
      }
    }
    return { scrollWidth: doc.scrollWidth, width: window.innerWidth, wide, offenders };
  });
  if (viewport) await page.setViewportSize(viewport);
  return {
    check: "reflow",
    passed: !overflow.wide,
    detail: `at 320 px on ${path}: scrollWidth ${String(overflow.scrollWidth)} against viewport ${String(overflow.width)}`,
    offenders: overflow.offenders,
  };
}

/* 1.4.12 Text Spacing: the WCAG overrides injected; content must not be lost. */
export async function textSpacing(page: Page): Promise<CheckOutcome> {
  await page.addStyleTag({
    content:
      "*, *::before, *::after { line-height: 1.5 !important; letter-spacing: 0.12em !important;" +
      " word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }",
  });
  await animate(page);
  const offenders = await clippedText(page);
  return {
    check: "text-spacing",
    passed: offenders.length === 0,
    detail:
      offenders.length === 0
        ? "no text clipped with the WCAG text spacing overrides"
        : "text clipped with the WCAG text spacing overrides",
    offenders,
  };
}

/* 1.4.4 Resize Text (heuristic): page zoom doubled through CSS zoom, the closest thing a headless
   Chromium offers to 200% text zoom; looks for clipped text. Horizontal scrolling is allowed
   here, only lost content is reported. */
export async function resizeText(page: Page): Promise<CheckOutcome> {
  await page.evaluate(() => {
    document.documentElement.style.setProperty("zoom", "2");
  });
  await animate(page);
  const offenders = await clippedText(page);
  await page.evaluate(() => {
    document.documentElement.style.removeProperty("zoom");
  });
  return {
    check: "resize-text",
    passed: offenders.length === 0,
    detail:
      offenders.length === 0
        ? "no text clipped at zoom 2"
        : "text clipped at zoom 2 (heuristic: CSS zoom, not a real text-only zoom)",
    offenders,
  };
}

/* 3.3.1 / 4.1.3 Error announcement: every visible error message must be tied to its field
   (aria-describedby) or sit in a live region, otherwise nobody hears it. */
export async function errorAnnouncement(page: Page, root: Locator): Promise<CheckOutcome> {
  const analysis = await root.evaluate((rootEl) => {
    interface Entry {
      error: string;
      field: string;
      tied: boolean;
      live: boolean;
    }
    const entries: Entry[] = [];
    const errors = [
      ...rootEl.querySelectorAll<HTMLElement>(
        '[data-test$="-error"], [role="alert"], .invalid-feedback',
      ),
    ].filter((el) => {
      const style = getComputedStyle(el);
      return (
        style.display !== "none" && style.visibility !== "hidden" && el.textContent.trim() !== ""
      );
    });
    for (const error of errors) {
      const describedBy = error.id ? `[aria-describedby~="${error.id}"]` : "";
      const field = describedBy ? rootEl.querySelector(describedBy) : null;
      const liveRegion = error.closest('[role="alert"], [role="status"], [aria-live]');
      entries.push({
        error: `${error.getAttribute("data-test") ?? (error.id || error.tagName.toLowerCase())}: "${error.textContent.trim().slice(0, 40)}"`,
        field: field
          ? (field.getAttribute("data-test") ?? field.getAttribute("id") ?? "field")
          : "",
        tied: field !== null,
        live: liveRegion !== null,
      });
    }
    return entries;
  });
  const offenders = analysis
    .filter((entry) => !entry.tied && !entry.live)
    .map((entry) => `${entry.error} (no aria-describedby, no live region)`);
  return {
    check: "error-announcement",
    passed: offenders.length === 0,
    detail:
      analysis.length === 0
        ? "no visible error message in scope"
        : `${String(analysis.filter((e) => e.tied || e.live).length)} of ${String(analysis.length)} error message(s) tied to a field or announced`,
    offenders,
  };
}

/* 4.1.3 Status message after an action: the text that appears after a click must be in a live
   region. Measured on the step it names. */
export async function statusAfterAction(
  page: Page,
  action: () => Promise<void>,
): Promise<CheckOutcome> {
  const snapshot = async (): Promise<string[]> =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[role="status"], [role="alert"], [aria-live]')]
        .map((el) => el.textContent.trim())
        .filter((text) => text !== ""),
    );
  const before = await snapshot();
  await action();
  await animate(page);
  const after = await snapshot();
  const newlyAnnounced = after.filter((text) => !before.includes(text));
  return {
    check: "status-announced-action",
    passed: newlyAnnounced.length > 0,
    detail:
      newlyAnnounced.length > 0
        ? `announced: "${newlyAnnounced[0]?.slice(0, 60) ?? ""}"`
        : "nothing new appeared in a live region after the action",
    offenders: newlyAnnounced.length > 0 ? [] : ["no live region text changed"],
  };
}

/* 2.1.1 Keyboard, the journey: the checkout can be finished without a mouse. Tabs until the
   named control has focus, presses Enter, and records how many presses each step took. */
export interface KeyboardStep {
  readonly step: string;
  readonly ok: boolean;
  readonly tabs: number;
}

async function tabTo(page: Page, dataTest: string, maxTabs: number): Promise<number> {
  for (let press = 1; press <= maxTabs; press++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("data-test") ?? "",
    );
    if (focused === dataTest) return press;
  }
  return 0;
}

export async function keyboardCheckout(page: Page): Promise<{
  outcome: CheckOutcome;
  steps: KeyboardStep[];
}> {
  const steps: KeyboardStep[] = [];
  const waitFor = async (selector: string): Promise<boolean> => {
    try {
      await page.locator(selector).first().waitFor({ state: "visible", timeout: 8000 });
      return true;
    } catch {
      return false;
    }
  };

  // Step 1: cart to sign-in step.
  let tabs = await tabTo(page, "proceed-1", 80);
  if (tabs > 0) await page.keyboard.press("Enter");
  steps.push({
    step: "cart: proceed-1 (button, Enter)",
    ok: tabs > 0 && (await waitFor('[data-test="proceed-2"]')),
    tabs,
  });

  // Step 2: sign-in step to address step (signed in).
  tabs = await tabTo(page, "proceed-2", 80);
  if (tabs > 0) await page.keyboard.press("Enter");
  steps.push({
    step: "sign-in step: proceed-2 (button, Enter)",
    ok: tabs > 0 && (await waitFor('[data-test="street"]')),
    tabs,
  });

  // Step 3: address step to payment step.
  tabs = await tabTo(page, "proceed-3", 80);
  if (tabs > 0) await page.keyboard.press("Enter");
  steps.push({
    step: "address step: proceed-3 (button, Enter)",
    ok: tabs > 0 && (await waitFor('[data-test="payment-method"]')),
    tabs,
  });

  // Step 4: choose the payment method with the keyboard on the native select.
  tabs = await tabTo(page, "payment-method", 80);
  let paymentChosen = false;
  if (tabs > 0) {
    await page.keyboard.press("c"); // cash-on-delivery, the first option starting with c
    await animate(page);
    const value = await page.locator('[data-test="payment-method"]').inputValue();
    paymentChosen = value !== "";
  }
  steps.push({
    step: "payment step: payment-method (select, key c)",
    ok: tabs > 0 && paymentChosen,
    tabs,
  });

  // Step 5: finish the order.
  tabs = await tabTo(page, "finish", 80);
  if (tabs > 0) await page.keyboard.press("Enter");
  const success = await waitFor('[data-test="payment-success-message"]');
  steps.push({ step: "payment step: finish (button, Enter)", ok: tabs > 0 && success, tabs });

  // Step 6: confirm the order.
  tabs = await tabTo(page, "finish", 80);
  if (tabs > 0) await page.keyboard.press("Enter");
  const confirmed = await waitFor("#order-confirmation");
  steps.push({
    step: "confirmation: finish again (button, Enter)",
    ok: tabs > 0 && confirmed,
    tabs,
  });

  const failed = steps.filter((step) => !step.ok);
  return {
    steps,
    outcome: {
      check: "keyboard-checkout",
      passed: failed.length === 0,
      detail:
        failed.length === 0
          ? `order placed with the keyboard in ${String(steps.length)} steps`
          : `keyboard checkout stuck at: ${failed.map((step) => step.step).join("; ")}`,
      offenders: failed.map((step) => `${step.step} (${String(step.tabs)} tabs)`),
    },
  };
}
