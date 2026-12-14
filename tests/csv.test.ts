import { describe, expect, it } from 'vitest';
import { buildCsvContent, escapeCsvCell } from '../src/utils/csv';

describe('CSV export sanitization', () => {
  it('neutralizes spreadsheet formula injection prefixes (=, +, -, @, tab, cr)', () => {
    expect(escapeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(escapeCsvCell('\t=1')).toBe('"\'\t=1"');
  });

  it('escapes double quotes and preserves normal Persian/English text', () => {
    expect(escapeCsvCell('نوید "تست"')).toBe('"نوید ""تست"""');
    expect(escapeCsvCell('مهندسی کامپیوتر')).toBe('"مهندسی کامپیوتر"');
    expect(escapeCsvCell(null)).toBe('""');
  });

  it('builds UTF-8 BOM CSV content with header and rows', () => {
    const csv = buildCsvContent(['نام', 'دانشگاه'], [['علی', '=HYPERLINK("x")']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFF"نام","دانشگاه"\n"علی","\'=HYPERLINK(""x"")"');
  });
});
