/* Spike (stage 1) against the shop itself: what does the WCAG 2.2 A/AA rule set find
   on the home page and on the checkout, and does a first scripted keyboard check hold?

   The numbers here are measurements for the plan, not a gate: the baseline, waivers and the
   gate itself come in stage 4. The setup steps use the API for data so the test stays about
   accessibility, the same rule as project 2. */

import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { ruleIds, scan } from "../../src/axe.ts";

const API = process.env["TOOLSHOP_API_URL"] ?? "http://localhost:8091";
const TOKEN_KEY = "auth-token";

interface Registration {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  dob: string;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    postal_code: string;
  };
}

async function register(api: APIRequestContext): Promise<Registration> {
  const registration: Registration = {
    first_name: "Test",
    last_name: "Accessibility",
    email: `qa.${randomUUID().replaceAll("-", "").slice(0, 12)}@example.test`,
    password: `Qa-${randomBytes(8).toString("hex")}!Z9`,
    dob: "1990-05-05",
    address: {
      street: "1 Test Street",
      city: "Testville",
      state: "TS",
      country: "NL",
      postal_code: "1234AB",
    },
  };
  const response = await api.post(`${API}/users/register`, { data: registration });
  expect(response.status(), await response.text()).toBe(201);
  return registration;
}

async function firstBuyableProduct(api: APIRequestContext): Promise<string> {
  const response = await api.get(`${API}/products?page=1`);
  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    data: { id: string; in_stock: boolean; is_rental: boolean }[];
  };
  const product = body.data.find((item) => item.in_stock && !item.is_rental);
  if (!product) throw new Error("No product in stock on the first page of the catalogue.");
  return product.id;
}

/* Signs the tab in by placing the token where the application keeps it, as project 2 does. */
async function signIn(api: APIRequestContext, page: Page, registration: Registration) {
  const login = await api.post(`${API}/users/login`, {
    data: { email: registration.email, password: registration.password },
  });
  expect(login.status(), await login.text()).toBe(200);
  const { access_token: token } = (await login.json()) as { access_token: string };
  await page.context().addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: TOKEN_KEY, value: token },
  );
}

test("home page: WCAG 2.2 A/AA scan", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-test="product-name"]').first()).toBeVisible();
  await expect(page.locator('[data-test^="category-"]').first()).toBeVisible();

  const findings = await scan(page);
  await test.info().attach("home.json", {
    body: JSON.stringify(findings, null, 2),
    contentType: "application/json",
  });
  console.log("HOME", JSON.stringify(findings));

  // Project 2 recorded the same two rules on this page with the same application (UI-DEF-001
  // and UI-DEF-005 there). The spike confirms they are still there and adds the criterion map.
  expect(ruleIds(findings)).toEqual(expect.arrayContaining(["aria-hidden-focus", "list"]));
});

test("checkout: WCAG 2.2 A/AA scan at the address step", async ({ page, request }) => {
  const registration = await register(request);
  await signIn(request, page, registration);
  const productId = await firstBuyableProduct(request);

  await page.goto(`/product/${productId}`);
  await expect(page.locator('[data-test="add-to-cart"]')).toBeVisible();
  const stored = page.waitForResponse(
    (response) =>
      /\/carts\/[^/]+$/.test(new URL(response.url()).pathname) &&
      response.request().method() === "POST" &&
      response.ok(),
  );
  await page.locator('[data-test="add-to-cart"]').click();
  await stored;

  await page.goto("/checkout");
  await expect(page.locator('[data-test="proceed-1"]')).toBeVisible();
  await page.locator('[data-test="proceed-1"]').click();
  await expect(page.locator('[data-test="proceed-2"]')).toBeVisible();
  await page.locator('[data-test="proceed-2"]').click();
  await expect(page.locator('[data-test="street"]')).toHaveValue("1 Test Street");

  const findings = await scan(page);
  await test.info().attach("checkout.json", {
    body: JSON.stringify(findings, null, 2),
    contentType: "application/json",
  });
  console.log("CHECKOUT", JSON.stringify(findings));

  // The measurement is the deliverable of this spike; the one assertion that must hold is that
  // the scan ran on a real checkout page and every finding names its WCAG criterion.
  for (const finding of findings) {
    expect(finding.criteria.length, `${finding.rule} maps to a WCAG criterion`).toBeGreaterThan(0);
  }
});

interface TabStop {
  readonly tag: string;
  readonly name: string;
  readonly outline: string;
  readonly boxShadow: string;
}

/* Presses Tab count times and records, for each stop, what has focus and how focus is shown. */
async function tabStops(page: Page, count: number): Promise<TabStop[]> {
  const stops: TabStop[] = [];
  for (let index = 0; index < count; index++) {
    await page.keyboard.press("Tab");
    stops.push(
      await page.evaluate(() => {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) {
          return { tag: "none", name: "", outline: "", boxShadow: "" };
        }
        const style = getComputedStyle(active);
        return {
          tag: active.tagName.toLowerCase(),
          name: active.textContent.trim().slice(0, 40),
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
          boxShadow: style.boxShadow,
        };
      }),
    );
  }
  return stops;
}

function firstStop(stops: readonly TabStop[]): TabStop {
  const stop = stops[0];
  if (!stop) throw new Error("No Tab stop was recorded on the home page.");
  return stop;
}

/* A visible focus indicator is either an outline or a shadow; the computed values name both. */
function showsFocus(stop: TabStop): boolean {
  return !stop.outline.startsWith("none") || stop.boxShadow !== "none";
}

test("scripted keyboard check on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-test="product-name"]').first()).toBeVisible();
  await expect(page.locator('[data-test^="category-"]').first()).toBeVisible();

  const stops = await tabStops(page, 8);
  console.log("TABSTOPS", JSON.stringify(stops));
  await test.info().attach("tabstops.json", {
    body: JSON.stringify(stops, null, 2),
    contentType: "application/json",
  });

  // The first Tab stop must be a real control, not the page body, and it must show where focus is.
  const first = firstStop(stops);
  expect(first.tag, "the first Tab stop is a control").not.toBe("body");
  expect(showsFocus(first), "the focused element shows a focus indicator").toBe(true);
});
