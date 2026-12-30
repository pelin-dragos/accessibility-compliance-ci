/* The scripted half of the lab: for every criterion the catalogue planned as "scripted", the
   named check must pass on the conformant control and fail on the planted violation.

   This is the proof the scripted checks exist for: a check nobody has seen catch its defect is
   a guess. The summary line SCRIPTED-RESULT is what the catalogue records. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import {
  isScriptedCheck,
  runScriptedCheck,
  type ScriptedCheckName,
} from "../../src/checks/scripted.ts";

interface Entry {
  readonly id: string;
  readonly criterion: string;
  readonly page?: string;
  readonly control?: string;
  readonly violation?: string;
  readonly planned: { readonly by: string; readonly rule: string };
  readonly planted: string;
}

interface Manifest {
  readonly entries: Entry[];
}

const LAB = join(import.meta.dirname, "..", "..", "fixtures", "lab");
const manifest = JSON.parse(readFileSync(join(LAB, "lab.json"), "utf8")) as Manifest;
const url = (relative: string): string => pathToFileURL(join(LAB, relative)).href;

const entries = manifest.entries.filter((entry) => entry.planned.by === "scripted");

function requireCheck(name: string): ScriptedCheckName {
  if (!isScriptedCheck(name)) throw new Error(`lab.json plans an unknown scripted check: ${name}`);
  return name;
}

const results: { id: string; check: string; control: boolean; violation: boolean }[] = [];

test.afterAll(() => {
  console.log(`SCRIPTED-RESULT ${JSON.stringify(results)}`);
});

for (const entry of entries) {
  const check = entry.planned.rule;

  test(`${entry.id} ${entry.criterion} — scripted "${check}" catches: ${entry.planted}`, async ({
    page,
  }) => {
    const checkName = requireCheck(check);
    await page.goto(url(entry.page ?? ""));
    const onControl = await runScriptedCheck(checkName, page, page.locator(entry.control ?? ""));
    const onViolation = await runScriptedCheck(
      checkName,
      page,
      page.locator(entry.violation ?? ""),
    );

    results.push({
      id: entry.id,
      check: checkName,
      control: onControl.passed,
      violation: onViolation.passed,
    });

    expect(
      onControl.passed,
      `${entry.id} control should pass "${check}": ${onControl.detail} [${onControl.offenders.join("; ")}]`,
    ).toBe(true);
    expect(
      onViolation.passed,
      `${entry.id} violation should fail "${check}": ${onViolation.detail} [${onViolation.offenders.join("; ")}]`,
    ).toBe(false);
  });
}
