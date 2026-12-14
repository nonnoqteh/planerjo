const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Quote a CSV cell and neutralize spreadsheet formula prefixes (=, +, -, @, tab, cr).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Build a UTF-8 BOM CSV string from headers and data rows.
 */
export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\n')}`;
}
