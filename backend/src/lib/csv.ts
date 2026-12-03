/** RFC-4180 CSV with formula-injection neutralization (CSV injection / "CSV bomb"). */

function escapeCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection: prefix leading = + - @ \t \r with a single quote.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) lines.push(row.map(escapeCell).join(','));
  // CRLF per RFC 4180
  return lines.join('\r\n') + '\r\n';
}
