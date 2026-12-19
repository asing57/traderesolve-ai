import { describe, expect, it } from 'vitest';
import { generateSyntheticTrades } from './synthetic-trades';

describe('synthetic trade generator', () => {
  const trades = generateSyntheticTrades();

  it('creates exactly 50 trades', () => {
    expect(trades.length).toBe(50);
  });

  it('is deterministic, so the demo is repeatable', () => {
    expect(generateSyntheticTrades()).toEqual(trades);
  });

  it('contains the scenario mix of 26 settled trades and 24 exceptions', () => {
    expect(trades.filter((t) => t.status === 'Settled').length).toBe(26);
    expect(trades.filter((t) => t.exceptionType !== null).length).toBe(24);
    expect(trades.filter((t) => t.status === 'Failed').length).toBe(4);
  });

  it('uses only fictional ISINs (XX prefix)', () => {
    expect(trades.every((t) => t.isin.startsWith('XX'))).toBe(true);
  });

  it('gives every exception a severity and evidence', () => {
    for (const t of trades.filter((x) => x.exceptionType)) {
      expect(t.severity).not.toBeNull();
      expect(t.evidence).not.toBeNull();
    }
  });
});
