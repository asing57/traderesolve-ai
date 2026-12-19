import { describe, expect, it } from 'vitest';
import { compactUsd } from './compact-usd.pipe';

describe('compactUsd', () => {
  it('formats millions, thousands and billions', () => {
    expect(compactUsd(48_210_000)).toBe('$48.2m');
    expect(compactUsd(640_000)).toBe('$640k');
    expect(compactUsd(2_500_000_000)).toBe('$2.50bn');
    expect(compactUsd(950)).toBe('$950');
  });

  it('shows a dash for missing values', () => {
    expect(compactUsd(null)).toBe('–');
    expect(compactUsd(undefined)).toBe('–');
  });
});
