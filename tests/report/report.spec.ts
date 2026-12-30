/* The conformance report as data and as HTML, on synthetic input: criteria table, statuses,
   severity, waiver join, first/last seen, trend, and escaping. The real report is built by
   npm run report over the engine's two reports; this spec is what keeps its rules true. */

import { expect, test } from "@playwright/test";
import type { Baseline } from "../../src/gate/gate.ts";
import { scriptedKey, type ScriptedRecord } from "../../src/gate/findings.ts";
import { CRITERIA, CRITERIA_BY_ID, WCAG22_ONLY } from "../../src/report/criteria.ts";
import { esc, renderReportHtml } from "../../src/report/html.ts";
import { buildReport, type ReportInput } from "../../src/report/model.ts";
import { assessSeverity, worstSeverity } from "../../src/report/severity.ts";
import type { Finding, StateScan } from "../../src/shop/findings.ts";
import type { LabStats } from "../../src/report/labStats.ts";

const LAB: LabStats = {
  criteriaInLab: 33,
  controlsScanned: 33,
  controlFalsePositives: [],
  axePlanned: 11,
  axeCaught: 11,
  reviewPlanned: 2,
  reviewCaught: 2,
  scriptedPlanned: 11,
  scriptedProved: 11,
  blindPlanned: 20,
  blindSilent: 20,
  manualInLab: 9,
  outsideLab: 22,
};

const AXE: Finding = {
  fingerprint: "hexlist0000000001",
  rule: "list",
  impact: "serious",
  criteria: ["wcag131"],
  help: "ul must contain li",
  targets: ["#filters > ul"],
  states: ["home", "search-results"],
  occurrences: 4,
  html: "<ul><div>Hand tools</div></ul>",
};

const STATES: StateScan[] = [
  {
    id: "home",
    title: "Home",
    url: "http://localhost:4200/",
    occurrences: [
      {
        rule: "list",
        impact: "serious",
        criteria: ["wcag131"],
        help: "ul must contain li",
        target: "#filters > ul",
        html: AXE.html,
      },
    ],
    needsReview: ["color-contrast"],
  },
];

const SCRIPTED: ScriptedRecord[] = [
  {
    id: "S-01",
    state: "home",
    check: "non-text-contrast",
    passed: false,
    detail: "control border(s) below 3:1",
    offenders: ["input#search border contrast 1.30:1", "button#clear fill contrast 1.63:1"],
  },
  {
    id: "S-01",
    state: "home",
    check: "focus-visible",
    passed: true,
    detail: "every focused control shows an outline or a shadow",
    offenders: [],
  },
];

const BASELINE: Baseline = {
  version: 1,
  generatedAt: "2026-12-30",
  entries: [
    {
      key: "hexlist0000000001",
      kind: "axe",
      rule: "list",
      criterion: "1.3.1",
      class: "defect",
      note: "upstream markup",
      waiver: { owner: "Dragos", reason: "upstream", expires: "2027-06-30" },
    },
    {
      key: scriptedKey("non-text-contrast", "home", "input#search border contrast 1.30:1"),
      kind: "scripted",
      rule: "non-text-contrast",
      criterion: "1.4.11",
      class: "defect",
      note: "upstream style",
      waiver: { owner: "Dragos", reason: "upstream", expires: "2027-06-30" },
    },
    {
      key: scriptedKey("non-text-contrast", "home", "button#clear fill contrast 1.63:1"),
      kind: "scripted",
      rule: "non-text-contrast",
      criterion: "1.4.11",
      class: "defect",
      note: "upstream style",
      waiver: { owner: "Dragos", reason: "upstream", expires: "2027-06-30" },
    },
  ],
};

function input(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    date: "2026-12-30",
    states: STATES,
    axe: [AXE],
    scripted: SCRIPTED,
    baseline: BASELINE,
    history: {
      version: 1,
      snapshots: [
        {
          date: "2026-12-01",
          keys: ["hexlist0000000001"],
          uniqueFindings: 1,
          occurrences: 4,
          failedCriteria: 1,
          gatePassed: true,
        },
      ],
    },
    lab: LAB,
    evidenceFiles: ["home.png"],
    ...overrides,
  };
}

test("the criteria table is the 55 of WCAG 2.2 A/AA with EN 301 549 clauses", () => {
  expect(CRITERIA).toHaveLength(55);
  expect(new Set(CRITERIA.map((c) => c.id)).size).toBe(55);
  expect(CRITERIA.filter((c) => c.level === "A")).toHaveLength(29);
  expect(CRITERIA.filter((c) => c.level === "AA")).toHaveLength(26);
  for (const criterion of CRITERIA) {
    expect(criterion.en).toBe(`9.${criterion.id}`);
    expect(criterion.name.length).toBeGreaterThan(0);
  }
  expect(WCAG22_ONLY.size).toBe(6);
  expect(CRITERIA_BY_ID.get("2.5.8")?.en).toBe("9.2.5.8");
  expect(CRITERIA_BY_ID.get("2.5.8")?.enBasis).toBe("v4.1.1 only (WCAG 2.2)");
  expect(CRITERIA_BY_ID.get("1.1.1")?.enBasis).toBe("v3.2.1 and v4.1.1");
});

test("severity: known rules are classified and the worst of a set wins", () => {
  expect(assessSeverity("label-content-name-mismatch").severity).toBe("serious");
  expect(assessSeverity("list").severity).toBe("minor");
  expect(assessSeverity("non-text-contrast").severity).toBe("moderate");
  expect(assessSeverity("something-new").severity).toBe("moderate");
  expect(assessSeverity("something-new").rationale).toContain("no entry in the severity model");
  expect(worstSeverity(["minor", "serious", "moderate"])).toBe("serious");
  expect(worstSeverity([])).toBeNull();
});

test("criteria get fail, pass or manual from what actually ran", () => {
  const report = buildReport(input());
  const byId = new Map(report.criteria.map((c) => [c.id, c]));

  // A finding on it: fail, with the severity of the worst finding.
  expect(byId.get("1.3.1")?.status).toBe("fail");
  expect(byId.get("1.3.1")?.severity).toBe("minor");
  expect(byId.get("1.3.1")?.methods.axe).toBe(true);
  expect(byId.get("1.3.1")?.findingKeys).toEqual(["hexlist0000000001"]);

  // Scripted check failed on it: fail, method named, rationale... severity from the check.
  expect(byId.get("1.4.11")?.status).toBe("fail");
  expect(byId.get("1.4.11")?.methods).toEqual({ axe: false, scripted: ["non-text-contrast"] });
  expect(byId.get("1.4.11")?.severity).toBe("moderate");

  // axe covered it and nothing was found: pass (automated).
  expect(byId.get("4.1.2")?.status).toBe("pass");
  expect(byId.get("4.1.2")?.severity).toBeNull();

  // A scripted check ran and passed: pass, not manual.
  expect(byId.get("2.4.7")?.status).toBe("pass");
  expect(byId.get("2.4.7")?.methods.scripted).toEqual(["focus-visible"]);

  // Nothing automated touched it: manual.
  expect(byId.get("2.4.5")?.status).toBe("manual");
  expect(byId.get("1.2.3")?.status).toBe("manual");

  const counts = { fail: 0, pass: 0, manual: 0 };
  for (const criterion of report.criteria) counts[criterion.status] += 1;
  expect(report.verdict.criteria).toEqual({ total: 55, ...counts });
  expect(report.verdict.criteria.fail).toBeGreaterThanOrEqual(2);
});

test("findings are joined with waivers, dated from history, and the gate decides the verdict", () => {
  const report = buildReport(input());
  expect(report.verdict.openFindings).toBe(3); // 1 axe + 2 scripted offenders
  expect(report.verdict.waivedFindings).toBe(3);
  expect(report.verdict.waivedUntil).toBe("2027-06-30");
  expect(report.verdict.bySeverity).toEqual({ critical: 0, serious: 0, moderate: 2, minor: 1 });
  expect(report.trend.map((snapshot) => snapshot.date)).toEqual(["2026-12-01", "2026-12-30"]);

  const axeFinding = report.findings.find((finding) => finding.kind === "axe");
  expect(axeFinding?.firstSeen).toBe("2026-12-01");
  expect(axeFinding?.lastSeen).toBe("2026-12-30");
  expect(axeFinding?.waiver?.expires).toBe("2027-06-30");
  expect(axeFinding?.html).toBe("<ul><div>Hand tools</div></ul>");
  expect(axeFinding?.criterionNames).toEqual(["Info and Relationships"]);

  const newOne = report.findings.find((finding) => finding.key !== "hexlist0000000001");
  expect(newOne?.firstSeen).toBe("2026-12-30");

  // Without the waivers the gate fails and the verdict says so.
  const unwaived = buildReport(input({ baseline: { ...BASELINE, entries: [] } }));
  expect(unwaived.verdict.gatePassed).toBe(false);
  expect(unwaived.verdict.waivedFindings).toBe(0);
  expect(unwaived.verdict.openFindings).toBe(3);
});

test("states carry the rules, the review list and the screenshot when it exists", () => {
  const report = buildReport(input());
  expect(report.states).toEqual([
    {
      id: "home",
      title: "Home",
      url: "http://localhost:4200/",
      occurrences: 1,
      rules: ["list"],
      needsReview: ["color-contrast"],
      screenshot: "home.png",
    },
  ]);
  const noShots = buildReport(input({ evidenceFiles: [] }));
  expect(noShots.states[0]?.screenshot).toBeNull();
  expect(noShots.evidence.screenshots).toEqual([]);
  expect(report.coverage.scriptedChecksOnShop).toEqual([
    { check: "focus-visible", runs: 1, failed: 0 },
    { check: "non-text-contrast", runs: 1, failed: 1 },
  ]);
});

test("the HTML report escapes everything that comes from the page", () => {
  const hostile = buildReport(
    input({
      axe: [{ ...AXE, targets: ['img[alt="><script>alert(1)</script>"]'] }],
      scripted: [
        {
          id: "S-01",
          state: "home",
          check: "non-text-contrast",
          passed: false,
          detail: "control border(s) below 3:1",
          offenders: ['<img src=x onerror="alert(1)">'],
        },
        {
          id: "S-01",
          state: "home",
          check: "focus-visible",
          passed: true,
          detail: "every focused control shows an outline or a shadow",
          offenders: [],
        },
      ],
    }),
  );
  const html = renderReportHtml(hostile);
  expect(html).not.toContain("<script>alert(1)</script>");
  expect(html).not.toContain('<img src=x onerror="alert(1)">');
  expect(html).toContain("&lt;script&gt;");
  expect(esc("a & b <c> \"d\" 'e'")).toBe("a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39;");
  expect(html).toContain("Accessibility conformance report");
  expect(html).toContain("EN 301 549");
  expect(html).toContain("9.2.5.8");
  expect(html).toContain("manual check");
  expect(html).toContain('href="evidence/home.png"');
  expect(html).toContain("What this report is not");
});
