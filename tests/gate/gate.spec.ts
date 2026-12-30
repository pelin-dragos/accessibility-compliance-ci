/* The gate's decisions with synthetic data: every branch, including the dates, without a
   browser. The shop integration lives in gate-shop.spec.ts and the planted pull-request proof
   in gate-planted.spec.ts. */

import { expect, test } from "@playwright/test";
import {
  evaluateGate,
  type Baseline,
  type BaselineEntry,
  type CurrentFinding,
} from "../../src/gate/gate.ts";

const TODAY = "2026-12-30";

function finding(key: string, rule = "list"): CurrentFinding {
  return { key, kind: "axe", rule, criterion: "1.3.1", detail: `detail ${key}` };
}

function waived(
  key: string,
  expires: string,
  overrides: Partial<BaselineEntry> = {},
): BaselineEntry {
  return {
    key,
    kind: "axe",
    rule: "list",
    criterion: "1.3.1",
    class: "defect",
    note: "a known defect",
    waiver: { owner: "Dragos", reason: "upstream defect", expires },
    ...overrides,
  };
}

function baseline(entries: BaselineEntry[]): Baseline {
  return { version: 1, generatedAt: TODAY, entries };
}

test("a finding with a valid waiver passes", () => {
  const result = evaluateGate([finding("a")], baseline([waived("a", "2027-06-30")]), TODAY);
  expect(result.passed).toBe(true);
  expect(result.acceptedWaivers).toHaveLength(1);
  expect(result.newFindings).toEqual([]);
});

test("a waiver is valid through its expiry date and expired after it", () => {
  const onTheDay = evaluateGate([finding("a")], baseline([waived("a", TODAY)]), TODAY);
  expect(onTheDay.passed, "expires today: still valid").toBe(true);

  const nextDay = evaluateGate([finding("a")], baseline([waived("a", TODAY)]), "2026-12-31");
  expect(nextDay.passed).toBe(false);
  expect(nextDay.expiredWaivers).toHaveLength(1);
  expect(nextDay.expiredWaivers[0]?.overdueDays).toBe(1);
});

test("a finding not in the baseline fails as new", () => {
  const result = evaluateGate(
    [finding("a"), finding("b", "image-alt")],
    baseline([waived("a", "2027-06-30")]),
    TODAY,
  );
  expect(result.passed).toBe(false);
  expect(result.newFindings.map((f) => f.key)).toEqual(["b"]);
});

test("a waiver whose finding disappeared fails as stale", () => {
  const result = evaluateGate([], baseline([waived("a", "2027-06-30")]), TODAY);
  expect(result.passed).toBe(false);
  expect(result.staleWaivers.map((entry) => entry.key)).toEqual(["a"]);
});

test("a defect in the baseline without a waiver fails", () => {
  const entry: BaselineEntry = {
    key: "a",
    kind: "axe",
    rule: "list",
    criterion: "1.3.1",
    class: "defect",
    note: "no waiver on purpose",
  };
  const result = evaluateGate([finding("a")], baseline([entry]), TODAY);
  expect(result.passed).toBe(false);
  expect(result.unwaivedDefects.map((e) => e.key)).toEqual(["a"]);
});

test("a false positive passes and is not required to appear", () => {
  const falsePositive: BaselineEntry = {
    key: "fp",
    kind: "axe",
    rule: "color-contrast",
    criterion: "1.4.3",
    class: "false-positive",
    note: "the tool misreads the gradient background",
  };
  const withIt = evaluateGate([finding("fp", "color-contrast")], baseline([falsePositive]), TODAY);
  expect(withIt.passed).toBe(true);
  expect(withIt.falsePositives).toHaveLength(1);

  const withoutIt = evaluateGate([], baseline([falsePositive]), TODAY);
  expect(withoutIt.passed).toBe(true);
});

test("an invalid waiver fails the gate instead of passing quietly", () => {
  const noOwner = evaluateGate(
    [finding("a")],
    baseline([
      waived("a", "2027-06-30", { waiver: { owner: " ", reason: "x", expires: "2027-06-30" } }),
    ]),
    TODAY,
  );
  expect(noOwner.passed).toBe(false);
  expect(noOwner.invalidEntries.join(" ")).toContain("no owner");

  const badDate = evaluateGate([finding("a")], baseline([waived("a", "30-06-2027")]), TODAY);
  expect(badDate.passed).toBe(false);
  expect(badDate.invalidEntries.join(" ")).toContain("YYYY-MM-DD");

  const duplicate = evaluateGate(
    [finding("a")],
    baseline([waived("a", "2027-06-30"), waived("a", "2027-06-30")]),
    TODAY,
  );
  expect(duplicate.passed).toBe(false);
  expect(duplicate.invalidEntries.join(" ")).toContain("duplicate key");
});

test("every failure reason adds up in one result", () => {
  const entries = [
    waived("kept", "2027-06-30"),
    waived("old", "2026-01-01"),
    waived("gone", "2027-06-30"),
  ];
  const current = [finding("kept"), finding("old"), finding("brand new")];
  const result = evaluateGate(current, baseline(entries), TODAY);
  expect(result.passed).toBe(false);
  expect(result.acceptedWaivers.map((e) => e.key)).toEqual(["kept"]);
  expect(result.expiredWaivers.map((e) => e.entry.key)).toEqual(["old"]);
  expect(result.staleWaivers.map((e) => e.key)).toEqual(["gone"]);
  expect(result.newFindings.map((f) => f.key)).toEqual(["brand new"]);
});

test("an entry scoped to another platform is neither required nor stale", () => {
  const linuxOnly = waived("linux-only", "2027-06-30", { platform: "linux" });

  // On Windows the entry is set aside: absent from the findings, not stale, listed as other-platform.
  const onWindows = evaluateGate([], baseline([linuxOnly]), TODAY, "win32");
  expect(onWindows.passed).toBe(true);
  expect(onWindows.otherPlatformEntries.map((entry) => entry.key)).toEqual(["linux-only"]);
  expect(onWindows.staleWaivers).toEqual([]);

  // On Linux it is required: missing finding = stale waiver.
  const missingOnLinux = evaluateGate([], baseline([linuxOnly]), TODAY, "linux");
  expect(missingOnLinux.passed).toBe(false);
  expect(missingOnLinux.staleWaivers.map((entry) => entry.key)).toEqual(["linux-only"]);

  // And accepted when the finding is there.
  const presentOnLinux = evaluateGate(
    [finding("linux-only")],
    baseline([linuxOnly]),
    TODAY,
    "linux",
  );
  expect(presentOnLinux.passed).toBe(true);
  expect(presentOnLinux.acceptedWaivers.map((entry) => entry.key)).toEqual(["linux-only"]);

  // A platform outside the three known values is an invalid entry, not a silent pass.
  const unknown = evaluateGate(
    [],
    baseline([waived("scoped", "2027-06-30", { platform: "beos" })]),
    TODAY,
    "win32",
  );
  expect(unknown.passed).toBe(false);
  expect(unknown.invalidEntries.join(" ")).toContain("platform");
});
