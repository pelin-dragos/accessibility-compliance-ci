/* The gate: does the current state of the shop fit inside the accepted baseline?

   Pure logic, no browser: the current findings and the baseline come in as data, so every branch
   of the decision can be tested with a synthetic case and the same function is what the CLI and
   the integration test call.

   Rules:
     - a finding whose key is not in the baseline is NEW and fails the gate;
     - a finding whose waiver has expired fails the gate (the date is compared with "today");
     - a finding accepted by a waiver that is still valid passes;
     - a finding classified as a false positive passes (the tool is wrong, written down);
     - a defect in the baseline with no waiver fails: nothing is accepted silently;
     - a waiver whose finding no longer appears fails: the list must stay true;
     - an entry scoped to another environment (platform) is ignored here: a layout that depends
       on the installed fonts is measured differently on Linux and Windows. */

export type FindingKind = "axe" | "scripted";

export interface CurrentFinding {
  readonly key: string;
  readonly kind: FindingKind;
  readonly rule: string;
  readonly criterion: string;
  readonly detail: string;
}

export interface Waiver {
  readonly owner: string;
  readonly reason: string;
  /** ISO date, YYYY-MM-DD. The waiver is valid through this day and expired after it. */
  readonly expires: string;
}

export interface BaselineEntry {
  readonly key: string;
  readonly kind: FindingKind;
  readonly rule: string;
  readonly criterion: string;
  readonly class: "defect" | "false-positive";
  readonly note: string;
  readonly waiver?: Waiver;
  /** When set, the entry exists only in that environment (e.g. "linux"): a layout that depends
      on the installed fonts overflows at 320 px with the Linux fonts and not with the Windows
      ones, so the waiver for it is scoped to the machines where the finding is measured. */
  readonly platform?: string;
}

export interface Baseline {
  readonly version: number;
  readonly generatedAt: string;
  readonly entries: readonly BaselineEntry[];
}

export interface ExpiredWaiver {
  readonly entry: BaselineEntry;
  readonly expiry: string;
  readonly overdueDays: number;
}

export interface GateResult {
  readonly passed: boolean;
  readonly newFindings: readonly CurrentFinding[];
  readonly expiredWaivers: readonly ExpiredWaiver[];
  readonly staleWaivers: readonly BaselineEntry[];
  readonly unwaivedDefects: readonly BaselineEntry[];
  readonly invalidEntries: readonly string[];
  readonly acceptedWaivers: readonly BaselineEntry[];
  readonly falsePositives: readonly BaselineEntry[];
  /** Baseline entries scoped to another environment: neither required nor stale here. */
  readonly otherPlatformEntries: readonly BaselineEntry[];
  readonly asOf: string;
  readonly platform: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PLATFORMS = new Set(["linux", "win32", "darwin"]);

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.floor((b - a) / 86_400_000);
}

function validate(entry: BaselineEntry, seen: Set<string>): string[] {
  const errors: string[] = [];
  if (seen.has(entry.key)) errors.push(`duplicate key in baseline: ${entry.key}`);
  if (entry.platform !== undefined && !PLATFORMS.has(entry.platform)) {
    errors.push(`${entry.key}: platform "${entry.platform}" is not one of linux, win32, darwin`);
  }
  if (entry.waiver) {
    if (entry.waiver.owner.trim() === "") errors.push(`${entry.key}: waiver has no owner`);
    if (entry.waiver.reason.trim() === "") errors.push(`${entry.key}: waiver has no reason`);
    if (!DATE.test(entry.waiver.expires)) {
      errors.push(`${entry.key}: waiver expiry "${entry.waiver.expires}" is not YYYY-MM-DD`);
    }
  }
  return errors;
}

export function evaluateGate(
  current: readonly CurrentFinding[],
  baseline: Baseline,
  today: string,
  platform: string = process.platform,
): GateResult {
  const byKey = new Map<string, BaselineEntry>();
  const invalidEntries: string[] = [];
  const seen = new Set<string>();
  const otherPlatformEntries: BaselineEntry[] = [];
  for (const entry of baseline.entries) {
    invalidEntries.push(...validate(entry, seen));
    seen.add(entry.key);
    if (entry.platform !== undefined && entry.platform !== platform) {
      otherPlatformEntries.push(entry);
      continue;
    }
    byKey.set(entry.key, entry);
  }

  const newFindings: CurrentFinding[] = [];
  const expiredWaivers: ExpiredWaiver[] = [];
  const acceptedWaivers: BaselineEntry[] = [];
  const falsePositives: BaselineEntry[] = [];
  const matched = new Set<string>();

  for (const finding of current) {
    const entry = byKey.get(finding.key);
    if (!entry) {
      newFindings.push(finding);
      continue;
    }
    matched.add(entry.key);
    if (entry.class === "false-positive") {
      falsePositives.push(entry);
      continue;
    }
    if (!entry.waiver) {
      // A defect without a waiver is not accepted; counted under unwaivedDefects below.
      continue;
    }
    if (entry.waiver.expires < today) {
      expiredWaivers.push({
        entry,
        expiry: entry.waiver.expires,
        overdueDays: daysBetween(entry.waiver.expires, today),
      });
    } else {
      acceptedWaivers.push(entry);
    }
  }

  const staleWaivers: BaselineEntry[] = [];
  const unwaivedDefects: BaselineEntry[] = [];
  for (const entry of byKey.values()) {
    if (entry.class === "false-positive") continue;
    if (!entry.waiver) {
      unwaivedDefects.push(entry);
      continue;
    }
    if (!matched.has(entry.key)) staleWaivers.push(entry);
  }

  const passed =
    newFindings.length === 0 &&
    expiredWaivers.length === 0 &&
    staleWaivers.length === 0 &&
    unwaivedDefects.length === 0 &&
    invalidEntries.length === 0;

  return {
    passed,
    newFindings,
    expiredWaivers,
    staleWaivers,
    unwaivedDefects,
    invalidEntries,
    acceptedWaivers,
    falsePositives,
    otherPlatformEntries,
    asOf: today,
    platform,
  };
}
