/* Proof by planting: a new violation turns the gate red, accepting it with a waiver turns it
   green, the waiver's expiry turns it red again, and fixing the violation with the waiver still
   in place turns it red as stale.

   No real pull request is created: the repository is not published and CI is stage 6. What runs
   here is the same decision the gate makes, on a real finding axe reports on a lab page that the
   baseline does not know: the lab's planted image without alt (LV-01 violation section). */

import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { TAGS } from "../../src/axe.ts";
import {
  evaluateGate,
  type Baseline,
  type BaselineEntry,
  type CurrentFinding,
} from "../../src/gate/gate.ts";
import { formatCriterion } from "../../src/gate/findings.ts";
import { fingerprint } from "../../src/shop/findings.ts";
import { describeTarget } from "../../src/shop/walk.ts";

const LAB = join(import.meta.dirname, "..", "..", "fixtures", "lab");

test("planted pull request: red as new, green with a waiver, red when it expires, red when fixed-and-forgotten", async ({
  page,
}) => {
  // The new finding, as axe reports it on the lab page.
  await page.goto(pathToFileURL(join(LAB, "text-alternatives.html")).href);
  const result = await new AxeBuilder({ page })
    .include("#lv-01-violation")
    .withTags([...TAGS])
    .analyze();
  const violation = result.violations.find((item) => item.id === "image-alt");
  expect(violation, "the lab page has the planted image-alt violation").toBeDefined();
  const node = violation?.nodes[0];
  const target = describeTarget(node?.target);
  const current: CurrentFinding[] = [
    {
      key: fingerprint("image-alt", target),
      kind: "axe",
      rule: "image-alt",
      criterion: (violation?.tags ?? [])
        .filter((tag) => /^wcag\d+$/.test(tag))
        .map(formatCriterion)
        .join(", "),
      detail: "planted on the pull-request branch: an image without alt",
    },
  ];
  console.log(`PLANTED-PR ${JSON.stringify({ rule: "image-alt", target, key: current[0]?.key })}`);

  const empty: Baseline = { version: 1, generatedAt: "2026-12-30", entries: [] };
  const PR_DAY = "2026-12-30";

  // 1. The violation is not in the baseline: red.
  const red = evaluateGate(current, empty, PR_DAY);
  expect(red.passed).toBe(false);
  expect(red.newFindings.map((finding) => finding.rule)).toEqual(["image-alt"]);

  // 2. Accept it in the pull request with a waiver that runs through the day: green.
  const accepted: BaselineEntry = {
    key: current[0]?.key ?? "",
    kind: "axe",
    rule: "image-alt",
    criterion: "1.1.1",
    class: "defect",
    note: "image without alt, planted for the proof",
    waiver: { owner: "Dragos", reason: "planted for the proof", expires: PR_DAY },
  };
  const withWaiver: Baseline = { version: 1, generatedAt: PR_DAY, entries: [accepted] };
  const green = evaluateGate(current, withWaiver, PR_DAY);
  expect(green.passed).toBe(true);
  expect(green.acceptedWaivers).toHaveLength(1);

  // 3. One day after the expiry the same waiver fails, with the overdue days counted.
  const expired = evaluateGate(current, withWaiver, "2026-12-31");
  expect(expired.passed).toBe(false);
  expect(expired.expiredWaivers).toHaveLength(1);
  expect(expired.expiredWaivers[0]?.overdueDays).toBe(1);

  // 4. The defect fixed on a later branch, the waiver left in the baseline: red as stale, so the
  // baseline cannot quietly keep accepting something that no longer exists.
  const fixed = evaluateGate([], withWaiver, PR_DAY);
  expect(fixed.passed).toBe(false);
  expect(fixed.staleWaivers.map((entry) => entry.key)).toEqual([accepted.key]);
});
