/* The lab, measured again for the report: how many controls stayed clean, how many planted
   detections fired, how many blind spots stayed silent. Same manifest and same checks as
   tests/lab, so the false-positive rate printed in the report is a measurement of this run and
   not a number copied from a document. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { TAGS } from "../axe.ts";
import { isScriptedCheck, runScriptedCheck } from "../checks/scripted.ts";

interface LabEntry {
  readonly id: string;
  readonly kind: "section" | "page";
  readonly page?: string;
  readonly control?: string;
  readonly violation?: string;
  readonly controlPage?: string;
  readonly violationPage?: string;
  readonly planned: { readonly by: string; readonly rule: string };
  /** Rules axe reports next to the planted defect, with the reason written in lab.json. */
  readonly incidental?: Readonly<Record<string, string>>;
}

interface Manifest {
  readonly entries: readonly LabEntry[];
}

export interface LabStats {
  readonly criteriaInLab: number;
  readonly controlsScanned: number;
  readonly controlFalsePositives: readonly string[];
  readonly axePlanned: number;
  readonly axeCaught: number;
  readonly reviewPlanned: number;
  readonly reviewCaught: number;
  readonly scriptedPlanned: number;
  readonly scriptedProved: number;
  readonly blindPlanned: number;
  readonly blindSilent: number;
  readonly manualInLab: number;
  readonly outsideLab: number;
}

interface ScanResult {
  readonly violations: readonly string[];
  readonly needsReview: readonly string[];
}

interface Carrier {
  readonly id: string;
}

function ids(items: readonly Carrier[]): string[] {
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

export async function measureLab(page: Page, labDir = "fixtures/lab"): Promise<LabStats> {
  const manifest = JSON.parse(readFileSync(join(labDir, "lab.json"), "utf8")) as Manifest;
  const url = (relative: string): string => pathToFileURL(join(labDir, relative)).href;

  const controlFalsePositives: string[] = [];
  let axePlanned = 0;
  let axeCaught = 0;
  let reviewPlanned = 0;
  let reviewCaught = 0;
  let scriptedPlanned = 0;
  let scriptedProved = 0;
  let blindPlanned = 0;
  let blindSilent = 0;
  let manualInLab = 0;

  for (const entry of manifest.entries) {
    let control: ScanResult;
    let violation: ScanResult;
    if (entry.kind === "section") {
      await page.goto(url(entry.page ?? ""));
      control = await scanSection(page, entry.control ?? "");
      violation = await scanSection(page, entry.violation ?? "");
    } else {
      await page.goto(url(entry.controlPage ?? ""));
      control = await scanWhole(page);
      await page.goto(url(entry.violationPage ?? ""));
      violation = await scanWhole(page);
    }
    if (control.violations.length > 0 || control.needsReview.length > 0) {
      controlFalsePositives.push(entry.id);
    }

    const by = entry.planned.by;
    if (by === "axe") {
      axePlanned += 1;
      if (violation.violations.includes(entry.planned.rule)) axeCaught += 1;
    } else if (by === "axe-review") {
      reviewPlanned += 1;
      if (violation.needsReview.includes(entry.planned.rule)) reviewCaught += 1;
    } else if (by === "scripted") {
      scriptedPlanned += 1;
      if (!isScriptedCheck(entry.planned.rule)) continue;
      await page.goto(url(entry.page ?? ""));
      const onControl = await runScriptedCheck(
        entry.planned.rule,
        page,
        page.locator(entry.control ?? ""),
      );
      const onViolation = await runScriptedCheck(
        entry.planned.rule,
        page,
        page.locator(entry.violation ?? ""),
      );
      if (onControl.passed && !onViolation.passed) scriptedProved += 1;
    } else if (by === "manual") {
      manualInLab += 1;
    }

    if (by === "scripted" || by === "manual") {
      blindPlanned += 1;
      const incidental = Object.keys(entry.incidental ?? {});
      const silent =
        violation.violations.length === 0 &&
        violation.needsReview.every((rule) => incidental.includes(rule));
      if (silent) blindSilent += 1;
    }
  }

  return {
    criteriaInLab: manifest.entries.length,
    controlsScanned: manifest.entries.length,
    controlFalsePositives,
    axePlanned,
    axeCaught,
    reviewPlanned,
    reviewCaught,
    scriptedPlanned,
    scriptedProved,
    blindPlanned,
    blindSilent,
    manualInLab,
    outsideLab: 55 - manifest.entries.length,
  };
}
