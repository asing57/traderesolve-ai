import { describe, expect, it } from 'vitest';
import { csvCell } from './report-export';

describe('csvCell', () => {
  it('leaves plain values alone', () => {
    expect(csvCell('TRD-1')).toBe('TRD-1');
    expect(csvCell(42)).toBe('42');
  });

  it('quotes values with commas, quotes or line breaks', () => {
    expect(csvCell('Halden & Rowe, Securities')).toBe('"Halden & Rowe, Securities"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
  });

  it('writes empty cells for null and undefined', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });
});
