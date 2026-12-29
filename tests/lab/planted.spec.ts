/* The planted-violation lab: for every criterion in docs/planted-violations.md, does the
   conformant control stay clean and does the planted violation do what the catalogue says?

   - planned by "axe": the named rule must be reported as a violation on the planted page.
   - planned by "axe-review": the named rule must be reported in axe's `incomplete` list (the
     rule exists but axe cannot decide on its own, for example a video whose captions it cannot
     inspect, or bypass blocks which axe always hands to a human).
   - planned by "scripted" or "manual": axe must report nothing for the violation, which is the
     blind spot those checks exist for. A rule named in `incidental` is allowed only with the
     reason written in lab.json.

   The summary at the end is printed as one JSON line (marker LAB-RESULT) so the catalogue can
   be refreshed from a real run instead of from memory. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { TAGS } from "../../src/axe.ts";

interface Entry {
  readonly id: string;
  readonly criterion: string;
  readonly level: string;
  readonly kind: "section" | "page";
  readonly page?: string;
  readonly control?: string;
  readonly violation?: string;
  readonly controlPage?: string;
  readonly violationPage?: string;
  readonly planned: {
    readonly by: "axe" | "axe-review" | "scripted" | "manual";
    readonly rule: string;
  };
  readonly planted: string;
  /** Rules axe reports next to the planted defect, with the reason written down. */
  readonly incidental?: Readonly<Record<string, string>>;
}

interface Manifest {
  readonly entries: Entry[];
}

interface ScanResult {
  readonly violations: string[];
  readonly needsReview: string[];
}

interface LabResult {
  readonly id: string;
  readonly criterion: string;
  readonly planned: string;
  readonly violations: string[];
  readonly needsReview: string[];
}

const LAB = join(import.meta.dirname, "..", "..", "fixtures", "lab");
const manifest = JSON.parse(readFileSync(join(LAB, "lab.json"), "utf8")) as Manifest;
const results: LabResult[] = [];

const url = (relative: string): string => pathToFileURL(join(LAB, relative)).href;

function required(value: string | undefined, what: string): string {
  if (value === undefined) throw new Error(`lab.json: missing ${what}`);
  return value;
}

/* axe reports each rule once with its result; only the rule ids matter here. */
interface RuleCarrier {
  readonly id: string;
}

function ids(items: readonly RuleCarrier[]): string[] {
  return [...new Set(items.map((item) => item.id))].sort();
}

async function scanSection(page: Page, selector: string): Promise<ScanResult> {
  const result = await new AxeBuilder({ page })
    .include(selector)
    .withTags([...TAGS])
    .analyze();
  return { violations: ids(result.violations), needsReview: ids(result.incomplete) };
}

async function scanWhole(page: Page): Promise<ScanResult> {
  const result = await new AxeBuilder({ page }).withTags([...TAGS]).analyze();
  return { violations: ids(result.violations), needsReview: ids(result.incomplete) };
}

/* Scans the control and the violation of one entry, whichever shape the entry has. */
async function scanPair(page: Page, entry: Entry): Promise<[ScanResult, ScanResult]> {
  if (entry.kind === "section") {
    await page.goto(url(required(entry.page, `${entry.id} page`)));
    const control = await scanSection(page, required(entry.control, `${entry.id} control`));
    const violation = await scanSection(page, required(entry.violation, `${entry.id} violation`));
    return [control, violation];
  }
  await page.goto(url(required(entry.controlPage, `${entry.id} controlPage`)));
  const control = await scanWhole(page);
  await page.goto(url(required(entry.violationPage, `${entry.id} violationPage`)));
  const violation = await scanWhole(page);
  return [control, violation];
}

function record(entry: Entry, violation: ScanResult): void {
  results.push({
    id: entry.id,
    criterion: entry.criterion,
    planned: `${entry.planned.by}:${entry.planned.rule}`,
    violations: violation.violations,
    needsReview: violation.needsReview,
  });
}

/* Rules axe reports on a planted violation beyond the one planned (allowing the documented
   incidental ones), or beyond nothing at all for a blind spot. */
function unexpectedRules(entry: Entry, violation: ScanResult): string[] {
  const incidental = Object.keys(entry.incidental ?? {});
  const allowedViolations = entry.planned.by === "axe" ? [entry.planned.rule] : [];
  const allowedReview =
    entry.planned.by === "axe-review" ? [entry.planned.rule, ...incidental] : incidental;
  return [
    ...violation.violations.filter((rule) => !allowedViolations.includes(rule)),
    ...violation.needsReview.filter((rule) => !allowedReview.includes(rule)),
  ];
}

test.afterAll(() => {
  console.log(`LAB-RESULT ${JSON.stringify(results)}`);
});

const axeEntries = manifest.entries.filter((entry) => entry.planned.by === "axe");
const reviewEntries = manifest.entries.filter((entry) => entry.planned.by === "axe-review");
const blindEntries = manifest.entries.filter(
  (entry) => entry.planned.by === "scripted" || entry.planned.by === "manual",
);

for (const entry of axeEntries) {
  test(`${entry.id} ${entry.criterion} — caught as a violation: ${entry.planted}`, async ({
    page,
  }) => {
    const [control, violation] = await scanPair(page, entry);
    record(entry, violation);

    expect(control.violations, `${entry.id} control must raise no violation`).toEqual([]);
    expect(control.needsReview, `${entry.id} control must need no review`).toEqual([]);
    expect(violation.violations, `${entry.id} must violate ${entry.planned.rule}`).toContain(
      entry.planned.rule,
    );
    expect(unexpectedRules(entry, violation), `${entry.id} must raise nothing else`).toEqual([]);
  });
}

for (const entry of reviewEntries) {
  test(`${entry.id} ${entry.criterion} — left for review: ${entry.planted}`, async ({ page }) => {
    const [control, violation] = await scanPair(page, entry);
    record(entry, violation);

    expect(control.violations, `${entry.id} control must raise no violation`).toEqual([]);
    expect(control.needsReview, `${entry.id} control must need no review`).toEqual([]);
    expect(
      violation.needsReview,
      `${entry.id} must be left for review by ${entry.planned.rule}`,
    ).toContain(entry.planned.rule);
    expect(unexpectedRules(entry, violation), `${entry.id} must raise nothing else`).toEqual([]);
  });
}

for (const entry of blindEntries) {
  test(`${entry.id} ${entry.criterion} — blind spot: ${entry.planted}`, async ({ page }) => {
    const [control, violation] = await scanPair(page, entry);
    record(entry, violation);

    expect(control.violations, `${entry.id} control must raise no violation`).toEqual([]);
    expect(control.needsReview, `${entry.id} control must need no review`).toEqual([]);
    expect(
      unexpectedRules(entry, violation),
      `${entry.id} was planned as a blind spot; unexpected axe rules`,
    ).toEqual([]);
  });
}
