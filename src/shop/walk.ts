/* The journey model over Toolshop 2.0: the states the shop can be in, and the axe scan of each.

   A "state" is a page or a step of the shop after a named action, not just a URL: the checkout is
   one URL with several steps inside it, the search results and the empty search are the same URL
   with different content, the user menu only exists once it is opened. Each state is reached by
   the helper that knows how, then scanned. */

import { join } from "node:path";
import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { TAGS } from "../axe.ts";
import {
  TOKEN_KEY,
  UI_URL,
  firstBuyableProduct,
  login,
  register,
  type Product,
  type Registration,
} from "./api.ts";
import type { Occurrence, StateScan } from "./findings.ts";

/* axe hands a selector path as nested arrays (one per frame); turn it into one stable string. */
export function describeTarget(raw: unknown): string {
  if (!Array.isArray(raw)) return String(raw);
  return raw
    .map((part: unknown) => (Array.isArray(part) ? part.map(String).join(" ") : String(part)))
    .join(" >>> ");
}

export async function scanCurrentPage(page: Page, id: string, title: string): Promise<StateScan> {
  const result = await new AxeBuilder({ page }).withTags([...TAGS]).analyze();
  const occurrences: Occurrence[] = result.violations.flatMap((violation) =>
    violation.nodes.map((node) => ({
      rule: violation.id,
      impact: violation.impact ?? null,
      criteria: violation.tags.filter((tag) => /^wcag\d+$/.test(tag)),
      help: violation.help,
      target: describeTarget(node.target),
      html: node.html.trim().slice(0, 300),
    })),
  );
  const needsReview = [...new Set(result.incomplete.map((item) => item.id))].sort();
  return { id, title, url: page.url(), occurrences, needsReview };
}

export interface Shopper {
  readonly registration: Registration;
  readonly token: string;
  readonly product: Product;
}

/* Creates a shopper through the API and makes the tab signed in, by placing the token where the
   application keeps it (the same trick project 2 uses). */
export async function signedInShopper(
  context: BrowserContext,
  api: APIRequestContext,
): Promise<Shopper> {
  const registration = await register(api);
  const token = await login(api, registration);
  const product = await firstBuyableProduct(api);
  await context.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: TOKEN_KEY, value: token },
  );
  return { registration, token, product };
}

export async function addProductToCart(page: Page, product: Product): Promise<void> {
  await page.goto(`/product/${product.id}`);
  await expect(page.locator('[data-test="add-to-cart"]')).toBeVisible();
  const stored = page.waitForResponse(
    (response) =>
      /\/carts\/[^/]+$/.test(new URL(response.url()).pathname) &&
      response.request().method() === "POST" &&
      response.ok(),
  );
  await page.locator('[data-test="add-to-cart"]').click();
  await stored;
}

export async function openCheckoutAtCart(page: Page): Promise<void> {
  await page.goto("/checkout");
  await expect(page.locator('[data-test="proceed-1"]')).toBeVisible();
}

/* The whole walk, one state after another. Returns the scan of every state in order. */
export interface WalkOptions {
  /** When set, each state is captured as a PNG into this folder (the evidence bundle). */
  readonly evidenceDir?: string;
}

export async function walkShop(
  page: Page,
  api: APIRequestContext,
  options: WalkOptions = {},
): Promise<StateScan[]> {
  const shoot = async (id: string): Promise<void> => {
    if (!options.evidenceDir) return;
    await page.screenshot({ path: join(options.evidenceDir, `${id}.png`), fullPage: false });
  };
  const shopper = await signedInShopper(page.context(), api);
  const { product } = shopper;
  const states: StateScan[] = [];

  // 1. Home, catalogue drawn.
  await page.goto("/");
  await expect(page.locator('[data-test="product-name"]').first()).toBeVisible();
  await expect(page.locator('[data-test^="category-"]').first()).toBeVisible();
  await shoot("home");
  states.push(await scanCurrentPage(page, "home", "Home"));

  // 2. The user menu open (only exists once opened).
  await page.locator('[data-test="nav-menu"]').click();
  await expect(page.locator('[data-test="nav-sign-out"]')).toBeVisible();
  await shoot("menu-open");
  states.push(await scanCurrentPage(page, "menu-open", "Home, user menu open"));
  await page.locator('[data-test="nav-menu"]').click();

  // 3. Search with results.
  await page.locator('[data-test="search-query"]').fill(product.name);
  await page.locator('[data-test="search-submit"]').click();
  await expect(page.locator('[data-test="search-caption"]')).toBeVisible();
  await shoot("search-results");
  states.push(await scanCurrentPage(page, "search-results", "Search with results"));

  // 4. Search with no results.
  await page.locator('[data-test="search-query"]').fill("zzz-no-such-tool-zzz");
  await page.locator('[data-test="search-submit"]').click();
  await expect(page.locator('[data-test="no-results"]')).toBeVisible();
  await shoot("search-empty");
  states.push(await scanCurrentPage(page, "search-empty", "Search with no results"));

  // 5. Product detail.
  await page.goto(`/product/${product.id}`);
  await expect(page.locator('[data-test="add-to-cart"]')).toBeVisible();
  await shoot("product");
  states.push(await scanCurrentPage(page, "product", "Product detail"));

  // 6. Cart (first checkout step).
  await addProductToCart(page, product);
  await openCheckoutAtCart(page);
  await shoot("cart");
  states.push(await scanCurrentPage(page, "cart", "Checkout step 1: cart"));

  // 7. Checkout, address step.
  await page.locator('[data-test="proceed-1"]').click();
  await expect(page.locator('[data-test="proceed-2"]')).toBeVisible();
  await page.locator('[data-test="proceed-2"]').click();
  await expect(page.locator('[data-test="street"]')).toHaveValue("1 Test Street");
  await shoot("checkout-address");
  states.push(await scanCurrentPage(page, "checkout-address", "Checkout step 3: address"));

  // 8. Checkout, payment step.
  await page.locator('[data-test="proceed-3"]').click();
  await expect(page.locator('[data-test="payment-method"]')).toBeVisible();
  await shoot("checkout-payment");
  states.push(await scanCurrentPage(page, "checkout-payment", "Checkout step 4: payment"));

  // 9. Payment success message.
  await page.locator('[data-test="payment-method"]').selectOption("cash-on-delivery");
  await page.locator('[data-test="finish"]').click();
  await expect(page.locator('[data-test="payment-success-message"]')).toBeVisible();
  await shoot("payment-success");
  states.push(await scanCurrentPage(page, "payment-success", "Checkout: payment success"));

  // 10. Order confirmation.
  await page.locator('[data-test="finish"]').click();
  await expect(page.locator("#order-confirmation")).toBeVisible();
  await shoot("confirmation");
  states.push(await scanCurrentPage(page, "confirmation", "Order confirmation"));

  // 11-15. The anonymous pages, in a clean context (a signed-in tab would show a different header).
  const browser = page.context().browser();
  if (!browser) throw new Error("The page has no browser.");
  const anonymous = await browser.newContext();
  const visitor = await anonymous.newPage();
  try {
    // 11. Sign-in page.
    await visitor.goto(`${UI_URL}/auth/login`);
    await expect(visitor.locator('[data-test="login-submit"]')).toBeVisible();
    if (options.evidenceDir)
      await visitor.screenshot({ path: join(options.evidenceDir, "sign-in.png") });
    states.push(await scanCurrentPage(visitor, "sign-in", "Sign-in page"));

    // 12. Sign-in with wrong credentials: the error state.
    await visitor.locator('[data-test="email"]').fill("nobody@example.test");
    await visitor.locator('[data-test="password"]').fill("Wrong-Pass1!");
    await visitor.locator('[data-test="login-submit"]').click();
    await expect(visitor.locator('[data-test="login-error"]')).toBeVisible();
    if (options.evidenceDir)
      await visitor.screenshot({ path: join(options.evidenceDir, "sign-in-error.png") });
    states.push(await scanCurrentPage(visitor, "sign-in-error", "Sign-in with wrong credentials"));

    // 13. Registration page.
    await visitor.goto(`${UI_URL}/auth/register`);
    await expect(visitor.locator('[data-test="register-submit"]')).toBeVisible();
    if (options.evidenceDir)
      await visitor.screenshot({ path: join(options.evidenceDir, "register.png") });
    states.push(await scanCurrentPage(visitor, "register", "Registration page"));

    // 14. Registration with every field empty: the validation error state.
    await visitor.locator('[data-test="register-submit"]').click();
    await expect(visitor.locator('[data-test="first-name-error"]')).toBeVisible();
    if (options.evidenceDir) {
      await visitor.screenshot({ path: join(options.evidenceDir, "register-errors.png") });
    }
    states.push(
      await scanCurrentPage(visitor, "register-errors", "Registration, validation errors"),
    );

    // 15. Contact page.
    await visitor.goto(`${UI_URL}/contact`);
    await expect(visitor.locator('[data-test="contact-submit"]')).toBeVisible();
    if (options.evidenceDir)
      await visitor.screenshot({ path: join(options.evidenceDir, "contact.png") });
    states.push(await scanCurrentPage(visitor, "contact", "Contact page"));
  } finally {
    await anonymous.close();
  }

  return states;
}
