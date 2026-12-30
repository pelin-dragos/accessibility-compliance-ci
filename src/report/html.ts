/* The printable HTML of the conformance report. Every dynamic value goes through esc(), so a
   DOM snippet or a selector path cannot inject markup. No external assets: the file opens from
   disk and prints to PDF as it is; screenshots are relative links into the evidence folder. */

import type { ConformanceReport, ReportCriterion, ReportFinding } from "./model.ts";

export function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const STATUS_LABEL: Record<ReportCriterion["status"], string> = {
  fail: "fail",
  pass: "pass (automated)",
  manual: "manual check",
};

function criteriaRow(criterion: ReportCriterion): string {
  const methods: string[] = [];
  if (criterion.methods.axe) methods.push("axe");
  for (const check of criterion.methods.scripted) methods.push(`scripted: ${check}`);
  const basis =
    criterion.enBasis === "v3.2.1 and v4.1.1" ? "" : ` <small>(${esc(criterion.enBasis)})</small>`;
  return `<tr class="st-${criterion.status}">
    <td>${esc(criterion.id)}</td>
    <td>${esc(criterion.name)}</td>
    <td>${esc(criterion.level)}</td>
    <td>${esc(criterion.en)}${basis}</td>
    <td>${methods.length > 0 ? esc(methods.join("; ")) : "—"}</td>
    <td>${esc(STATUS_LABEL[criterion.status])}</td>
    <td>${criterion.severity ?? "—"}</td>
  </tr>`;
}

function findingRow(finding: ReportFinding): string {
  const waiver = finding.waiver
    ? `<strong>waived</strong> until ${esc(finding.waiver.expires)}<br /><small>${esc(finding.waiver.owner)} — ${esc(finding.waiver.reason)}</small>`
    : "no waiver";
  const target = finding.target !== "" ? esc(finding.target) : "—";
  const html = finding.html !== "" ? `<pre>${esc(finding.html)}</pre>` : "";
  return `<tr>
    <td><code>${esc(finding.key)}</code></td>
    <td><strong>${esc(finding.rule)}</strong><br /><small>${esc(finding.kind)}</small></td>
    <td>${esc(finding.criteria.join(", "))}<br /><small>${esc(finding.criterionNames.join(", "))}</small></td>
    <td class="sev-${finding.severity}">${esc(finding.severity)}<br /><small>${esc(finding.rationale)}</small></td>
    <td>${esc(finding.states.slice(0, 4).join(", "))}${finding.states.length > 4 ? ` +${String(finding.states.length - 4)}` : ""}<br /><small>${String(finding.occurrences)} occurrence(s)</small></td>
    <td><small>${esc(finding.detail)}</small>${target !== "—" ? `<br /><code>${esc(finding.target)}</code>` : ""}${html}</td>
    <td><small>first ${esc(finding.firstSeen)} · last ${esc(finding.lastSeen)}</small></td>
    <td><small>${waiver}</small></td>
  </tr>`;
}

export function renderReportHtml(report: ConformanceReport): string {
  const v = report.verdict;
  const lab = report.coverage.lab;
  const criteriaRows = report.criteria.map(criteriaRow).join("\n");
  const findingRows = report.findings.map(findingRow).join("\n");
  const stateRows = report.states
    .map(
      (state) => `<tr>
    <td><code>${esc(state.id)}</code></td>
    <td>${esc(state.title)}</td>
    <td><small>${esc(state.url)}</small></td>
    <td>${String(state.occurrences)}</td>
    <td>${esc(state.rules.join(", ") || "—")}</td>
    <td><small>${esc(state.needsReview.join(", ") || "—")}</small></td>
    <td>${state.screenshot ? `<a href="evidence/${esc(state.screenshot)}">${esc(state.screenshot)}</a>` : "—"}</td>
  </tr>`,
    )
    .join("\n");
  const trendRows = report.trend
    .map(
      (snapshot) => `<tr>
    <td>${esc(snapshot.date)}</td>
    <td>${String(snapshot.uniqueFindings)}</td>
    <td>${String(snapshot.occurrences)}</td>
    <td>${String(snapshot.failedCriteria)}</td>
    <td>${snapshot.gatePassed ? "PASS" : "FAIL"}</td>
  </tr>`,
    )
    .join("\n");
  const scriptedRows = report.coverage.scriptedChecksOnShop
    .map(
      (row) =>
        `<tr><td><code>${esc(row.check)}</code></td><td>${String(row.runs)}</td><td>${String(row.failed)}</td></tr>`,
    )
    .join("\n");
  const limitItems = report.limits.map((limit) => `<li>${esc(limit)}</li>`).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Accessibility conformance report — ${esc(report.generatedFor)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { font: 14px/1.45 -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #16181d; margin: 0 auto; max-width: 1180px; padding: 24px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 28px 0 8px; border-bottom: 2px solid #16181d; padding-bottom: 4px; }
  h3 { font-size: 15px; margin: 16px 0 6px; }
  small { color: #4a4f5a; }
  code, pre { font-family: ui-monospace, Consolas, "Cascadia Mono", monospace; font-size: 12px; }
  pre { margin: 4px 0 0; padding: 4px 6px; background: #f4f5f7; border: 1px solid #d9dce2; white-space: pre-wrap; word-break: break-all; max-height: 80px; overflow: hidden; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; }
  th, td { border: 1px solid #c9cdd4; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background: #eef0f3; font-size: 12px; text-transform: uppercase; letter-spacing: .03em; }
  tr { page-break-inside: avoid; }
  .verdict { border: 2px solid #16181d; padding: 12px 16px; margin: 14px 0; }
  .verdict strong { font-size: 16px; }
  .pass { color: #0a6b2d; font-weight: 600; }
  .fail { color: #a1121b; font-weight: 600; }
  tr.st-fail td { background: #fdf1f1; }
  tr.st-pass td:nth-child(6) { color: #0a6b2d; }
  tr.st-manual td:nth-child(6) { color: #6b5200; }
  .sev-critical { color: #a1121b; font-weight: 600; }
  .sev-serious { color: #b3420a; }
  .sev-moderate { color: #6b5200; }
  .sev-minor { color: #35404f; }
  ul { margin: 6px 0; padding-left: 20px; }
  @media print {
    body { padding: 0; max-width: none; font-size: 11px; }
    h2 { page-break-after: avoid; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
<h1>Accessibility conformance report</h1>
<p><strong>Subject:</strong> ${esc(report.subject)}<br />
<strong>Standard:</strong> ${esc(report.standard)} · <strong>Mapping:</strong> ${esc(report.mapping)}<br />
<strong>Report date:</strong> ${esc(report.generatedFor)}</p>

<div class="verdict">
  <strong class="${v.gatePassed ? "pass" : "fail"}">Gate: ${v.gatePassed ? "PASS" : "FAIL"}</strong> —
  ${String(v.openFindings)} open finding(s), ${String(v.waivedFindings)} under a waiver${v.waivedUntil ? ` (latest expiry ${esc(v.waivedUntil)})` : ""}.<br />
  <strong>Criteria:</strong> ${String(v.criteria.total)} in scope —
  ${String(v.criteria.fail)} fail, ${String(v.criteria.pass)} pass (automated), ${String(v.criteria.manual)} manual check.<br />
  <strong>By severity:</strong> critical ${String(v.bySeverity.critical)}, serious ${String(v.bySeverity.serious)}, moderate ${String(v.bySeverity.moderate)}, minor ${String(v.bySeverity.minor)}.<br />
  <strong>Evidence:</strong> ${String(report.evidence.domSnippets)} DOM snippet(s), ${String(report.evidence.screenshots.length)} state screenshot(s) in the <code>evidence/</code> folder.
</div>

<h2>1. Criteria (WCAG 2.2 A/AA, EN 301 549 clause)</h2>
<p><small>A criterion is <em>fail</em> when at least one finding maps to it, <em>pass (automated)</em> when an automated method ran and found nothing, <em>manual check</em> when no automated method exists. A waived finding is still a failure of its criterion.</small></p>
<table>
<thead><tr><th>Criterion</th><th>Name</th><th>Level</th><th>EN 301 549</th><th>Automated method</th><th>Status</th><th>Severity</th></tr></thead>
<tbody>
${criteriaRows}
</tbody>
</table>

<h2>2. Findings and evidence</h2>
<table>
<thead><tr><th>Key</th><th>Rule / check</th><th>Criterion</th><th>Severity</th><th>States</th><th>Detail and DOM</th><th>Seen</th><th>Decision</th></tr></thead>
<tbody>
${findingRows}
</tbody>
</table>

<h2>3. States of the shop scanned</h2>
<table>
<thead><tr><th>State</th><th>What it is</th><th>URL</th><th>Occurrences</th><th>Rules</th><th>Needs review (axe incomplete)</th><th>Screenshot</th></tr></thead>
<tbody>
${stateRows}
</tbody>
</table>

<h2>4. Trend across runs</h2>
<table>
<thead><tr><th>Date</th><th>Unique findings</th><th>Occurrences</th><th>Criteria failing</th><th>Gate</th></tr></thead>
<tbody>
${trendRows}
</tbody>
</table>

<h2>5. Coverage and the lab</h2>
<p><strong>axe-core:</strong> ${String(report.coverage.axeCriteria)} of 55 criteria have at least one rule;
<strong>manual:</strong> ${String(report.coverage.manualCriteria)} criteria have no automated method on the shop.</p>
<table>
<thead><tr><th>Scripted check</th><th>Runs on the shop</th><th>Failed runs</th></tr></thead>
<tbody>
${scriptedRows}
</tbody>
</table>
<h3>Planted-violation lab (measured on this run)</h3>
<table>
<tbody>
<tr><th>Criteria planted</th><td>${String(lab.criteriaInLab)} of 55 (${String(lab.outsideLab)} outside the lab, manual)</td></tr>
<tr><th>Controls scanned</th><td>${String(lab.controlsScanned)}</td></tr>
<tr><th>False positives on the controls</th><td>${String(lab.controlFalsePositives.length)}${lab.controlFalsePositives.length > 0 ? ` — ${esc(lab.controlFalsePositives.join(", "))}` : ""}</td></tr>
<tr><th>Planted violations caught by axe as violations</th><td>${String(lab.axeCaught)} of ${String(lab.axePlanned)}</td></tr>
<tr><th>Planted violations axe left for review</th><td>${String(lab.reviewCaught)} of ${String(lab.reviewPlanned)}</td></tr>
<tr><th>Planted violations caught by the scripted checks</th><td>${String(lab.scriptedProved)} of ${String(lab.scriptedPlanned)}</td></tr>
<tr><th>Blind spots that stayed silent in axe</th><td>${String(lab.blindSilent)} of ${String(lab.blindPlanned)} (${String(lab.manualInLab)} manual in the lab)</td></tr>
</tbody>
</table>

<h2>6. What this report is not</h2>
<ul>
${limitItems}
</ul>
</body>
</html>
`;
}
