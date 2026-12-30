/* Toolshop API helpers: data the tests need is created through the API, so that a test stays
   about accessibility and never about filling in a registration form. Same rule as project 2. */

import { randomBytes, randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";

export const API_URL = process.env["TOOLSHOP_API_URL"] ?? "http://localhost:8091";
export const UI_URL = process.env["TOOLSHOP_UI_URL"] ?? "http://localhost:4200";
export const TOKEN_KEY = "auth-token";

export interface Registration {
  readonly first_name: string;
  readonly last_name: string;
  readonly email: string;
  readonly password: string;
  readonly dob: string;
  readonly address: {
    readonly street: string;
    readonly city: string;
    readonly state: string;
    readonly country: string;
    readonly postal_code: string;
  };
}

export interface Product {
  readonly id: string;
  readonly name: string;
}

export async function register(api: APIRequestContext): Promise<Registration> {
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
  const response = await api.post(`${API_URL}/users/register`, { data: registration });
  expect(response.status(), await response.text()).toBe(201);
  return registration;
}

export async function login(api: APIRequestContext, registration: Registration): Promise<string> {
  const response = await api.post(`${API_URL}/users/login`, {
    data: { email: registration.email, password: registration.password },
  });
  expect(response.status(), await response.text()).toBe(200);
  const body = (await response.json()) as { access_token: string };
  return body.access_token;
}

export async function firstBuyableProduct(api: APIRequestContext): Promise<Product> {
  const response = await api.get(`${API_URL}/products?page=1`);
  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    data: { id: string; name: string; in_stock: boolean; is_rental: boolean }[];
  };
  const product = body.data.find((item) => item.in_stock && !item.is_rental);
  if (!product) throw new Error("No product in stock on the first page of the catalogue.");
  return { id: product.id, name: product.name };
}
