import { Report } from '../../core/models/investigation.model';
import { compactUsd } from '../../shared/pipes/compact-usd.pipe';

/** Quote a value for CSV so commas, quotes and line breaks are safe. */
export function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  // Prevent spreadsheet formula injection from values starting with = + - @
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function reportToCsv(report: Report): string {
  const header = ['trade_id', 'priority', 'severity', 'risk_score', 'exception_type', 'security', 'counterparty',
    'exposure_usd', 'suspected_root_cause', 'recommended_resolution', 'responsible_team', 'resolution_status', 'decided_by', 'simulated'];
  const rows = report.priorities.map((p) => [
    p.trade_id, p.priority, p.severity, p.risk_score, p.exception_type, p.security, p.counterparty,
    p.exposure_usd.toFixed(2), p.suspected_root_cause, p.recommended_resolution, p.responsible_team,
    p.resolution_status ?? '', p.decided_by ?? '', 'yes',
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function reportToMarkdown(report: Report): string {
  const e = report.executive;
  const lines: string[] = [
    '# Settlement exceptions report',
    '',
    `Investigation #${report.investigation_id}, generated ${new Date(report.generated_at).toLocaleString('en-GB')}`,
    '',
    '> **Simulated.** Findings come from deterministic mock agents running on synthetic data. They are not AI-generated findings and must not be used for real decisions.',
    '',
    '## 1. Executive summary',
    '',
    `**${e.headline}.**`,
    '',
    e.executive_summary,
    '',
    '## 2. Trade exception overview',
    '',
    `${e.total_exceptions} exceptions in ${e.total_trades} trades. Open exposure ${compactUsd(e.total_exposure_usd)}.`,
    '',
    '| Exception type | Count |',
    '|---|---:|',
    ...Object.entries(e.by_type).map(([k, v]) => `| ${k} | ${v} |`),
    '',
    '## 3. Settlement risk summary',
    '',
    `P1: ${e.by_priority['P1'] ?? 0}, P2: ${e.by_priority['P2'] ?? 0}, P3: ${e.by_priority['P3'] ?? 0}, P4: ${e.by_priority['P4'] ?? 0}`,
    '',
    '| Trade | Exception | Counterparty | Exposure | Score | Priority |',
    '|---|---|---|---:|---:|---|',
    ...e.critical_risks.map((c) => `| ${c.trade_id} | ${c.exception_type} | ${c.counterparty} | ${compactUsd(c.exposure_usd)} | ${c.risk_score} | ${c.priority} |`),
    '',
    '## 4. Root-cause analysis (unconfirmed hypotheses)',
    '',
    ...e.root_cause_themes.map((t) => `- ${t.theme} (${t.count})`),
    '',
    '## 5. Priority recommendations',
    '',
    ...e.recommended_actions.map((a) => `- ${a}`),
    '',
    '| Trade | Priority | Recommended action | Team | Status |',
    '|---|---|---|---|---|',
    ...report.priorities.slice(0, 10).map((p) => `| ${p.trade_id} | ${p.priority} | ${p.recommended_resolution} | ${p.responsible_team} | ${p.resolution_status ?? ''} |`),
    '',
    '## 6. Investigation evidence',
    '',
    ...report.priorities.slice(0, 5).flatMap((p) => [
      `### ${p.trade_id}: ${p.exception_type}`,
      '',
      ...p.confirmed_facts.map((f) => `- ${f}`),
      `- Missing: ${p.missing_information.join('; ')}`,
      '',
    ]),
    '## 7. Resolution status',
    '',
    ...Object.entries(report.resolution_status).map(([k, v]) => `- ${k}: ${v}`),
    '',
    '## 8. Investigation audit trail',
    '',
    ...e.audit_trail.map((a) => `- ${a.agent}: ${a.output_summary} (${a.duration_ms} ms, simulated)`),
    '',
  ];
  return lines.join('\n');
}

export function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
