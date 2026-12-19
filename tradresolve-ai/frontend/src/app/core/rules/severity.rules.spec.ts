import { describe, expect, it } from 'vitest';
import { classifySeverity, severityScore } from './severity.rules';

describe('severity rules', () => {
  it('returns null for a clean trade', () => {
    expect(classifySeverity({ exceptionType: null, notionalUsd: 50_000_000, minutesToCutoff: 5 })).toBeNull();
  });

  it('marks a large, urgent failed settlement as Critical', () => {
    const input = { exceptionType: 'Failed settlement' as const, notionalUsd: 12_000_000, minutesToCutoff: 30 };
    expect(severityScore(input)).toBe(6);
    expect(classifySeverity(input)).toBe('Critical');
  });

  it('marks a small, non-urgent price mismatch as Low', () => {
    expect(classifySeverity({ exceptionType: 'Price mismatch', notionalUsd: 400_000, minutesToCutoff: 200 })).toBe('Low');
  });

  it('adds one point for a mid-sized trade and one for urgency', () => {
    expect(severityScore({ exceptionType: 'Quantity mismatch', notionalUsd: 3_000_000, minutesToCutoff: 45 })).toBe(4);
    expect(classifySeverity({ exceptionType: 'Quantity mismatch', notionalUsd: 3_000_000, minutesToCutoff: 45 })).toBe('High');
  });
});
