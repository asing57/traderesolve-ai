/**
 * SYNTHETIC DATA GENERATOR — fictional demo data only.
 *
 * Produces the same 50 trades every time (seeded random numbers), so the
 * demo is repeatable. No real securities, firms, clients or ISINs are used.
 * In Phase 5 this will be replaced by a CSV upload; in Phase 6 by the API.
 */
import { DailyHistory, ExceptionType, Trade } from '../models/trade.model';
import { classifySeverity } from '../rules/severity.rules';

export const SCENARIO_DATE = '2026-12-18'; // a Friday: settlement day for the demo
export const DESK_CUTOFF_MIN = 135;        // end-of-day settlement cut-off, minutes from scenario start

/** Small deterministic pseudo-random generator (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Market { name: string; currency: string; fxUsd: number; cutoffMin: number; settleLag: number }
const MARKETS: Record<string, Market> = {
  Tokyo:       { name: 'Tokyo',     currency: 'JPY', fxUsd: 0.0066, cutoffMin: 15,  settleLag: 2 },
  'Hong Kong': { name: 'Hong Kong', currency: 'HKD', fxUsd: 0.128,  cutoffMin: 40,  settleLag: 2 },
  London:      { name: 'London',    currency: 'GBP', fxUsd: 1.27,   cutoffMin: 70,  settleLag: 1 },
  Frankfurt:   { name: 'Frankfurt', currency: 'EUR', fxUsd: 1.08,   cutoffMin: 95,  settleLag: 2 },
  'New York':  { name: 'New York',  currency: 'USD', fxUsd: 1,      cutoffMin: 125, settleLag: 1 },
};

interface Security { name: string; market: string; asset: 'Equity' | 'Fixed income'; price: number }
const SECURITIES: Security[] = [
  { name: 'Aurora Grid Holdings',            market: 'London',    asset: 'Equity',       price: 18.4 },
  { name: 'Velantis Therapeutics',           market: 'New York',  asset: 'Equity',       price: 142.1 },
  { name: 'Northmere Logistics',             market: 'Frankfurt', asset: 'Equity',       price: 64.25 },
  { name: 'Osprey Semiconductor',            market: 'Tokyo',     asset: 'Equity',       price: 4820 },
  { name: 'Halcyon Retail Group',            market: 'Hong Kong', asset: 'Equity',       price: 38.6 },
  { name: 'Calder Rail',                     market: 'London',    asset: 'Equity',       price: 7.85 },
  { name: 'Brightwater Foods',               market: 'New York',  asset: 'Equity',       price: 56.3 },
  { name: 'Tessaro Mining',                  market: 'Frankfurt', asset: 'Equity',       price: 22.4 },
  { name: 'Republic of Valdoria 4.25% 2034', market: 'Frankfurt', asset: 'Fixed income', price: 98.75 },
  { name: 'Kestrel Energy 5.10% 2031',       market: 'New York',  asset: 'Fixed income', price: 101.4 },
  { name: 'Lumen Telecom 3.875% 2029',       market: 'London',    asset: 'Fixed income', price: 96.2 },
  { name: 'Port Avalon Water 4.60% 2036',    market: 'New York',  asset: 'Fixed income', price: 99.1 },
];

const COUNTERPARTIES = [
  'Northbridge Capital Markets', 'Halden & Rowe Securities', 'Kestrel Bay Partners',
  'Meridian Crest Bank', 'Ashgrove Clearing', 'Solent Prime Brokerage',
];
const CUSTODIANS = ['Stoneharbor Custody', 'Bluegate Trust Services', 'Fairlane Custodial'];

/** Fixed mix: 26 clean trades + 24 exceptions = 50 trades. */
const MIX: Array<ExceptionType | null> = [
  ...Array(26).fill(null),
  ...Array(5).fill('Quantity mismatch'),
  ...Array(5).fill('Price mismatch'),
  ...Array(3).fill('Settlement date mismatch'),
  ...Array(4).fill('Missing settlement instructions'),
  ...Array(3).fill('Counterparty confirmation mismatch'),
  ...Array(4).fill('Failed settlement'),
];

const STATUS_FOR: Record<ExceptionType, Trade['status']> = {
  'Quantity mismatch': 'Unmatched',
  'Price mismatch': 'Unmatched',
  'Settlement date mismatch': 'Unmatched',
  'Counterparty confirmation mismatch': 'Unmatched',
  'Missing settlement instructions': 'Pending',
  'Failed settlement': 'Failed',
};

function shiftBusinessDays(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  let left = Math.abs(days);
  const step = days < 0 ? -1 : 1;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + step);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d.toISOString().slice(0, 10);
}

function fakeIsin(rand: () => number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  let body = '';
  for (let i = 0; i < 9; i++) body += chars[Math.floor(rand() * chars.length)];
  return `XX${body}${Math.floor(rand() * 10)}`; // "XX" = not a real country code
}

const fmtNum = (n: number, dp = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function generateSyntheticTrades(seed = 20261218): Trade[] {
  const rand = seeded(seed);
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  // Shuffle the mix so exceptions are spread through the blotter
  const mix = [...MIX];
  for (let i = mix.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [mix[i], mix[j]] = [mix[j], mix[i]];
  }

  const isinBySecurity = new Map(SECURITIES.map((s) => [s.name, fakeIsin(rand)]));

  return mix.map((exceptionType, i) => {
    // Failed settlements are biased towards large bond trades — the scenario's pain point
    const sec = exceptionType === 'Failed settlement' && rand() < 0.75
      ? pick(SECURITIES.filter((s) => s.asset === 'Fixed income'))
      : pick(SECURITIES);
    const mkt = MARKETS[sec.market];

    const quantity = sec.asset === 'Equity'
      ? Math.round((5_000 + rand() * 395_000) / 100) * 100
      : Math.round((1_000_000 + rand() * 24_000_000) / 250_000) * 250_000;
    const price = +(sec.price * (0.985 + rand() * 0.03)).toFixed(sec.price > 1000 ? 0 : 2);
    const localNotional = sec.asset === 'Equity' ? quantity * price : (quantity * price) / 100;
    const notionalUsd = Math.round(localNotional * mkt.fxUsd);
    const side: Trade['side'] = rand() < 0.5 ? 'Buy' : 'Sell';
    const counterparty = pick(COUNTERPARTIES);
    const settlementDate = SCENARIO_DATE;

    let evidence: Trade['evidence'] = null;
    switch (exceptionType) {
      case 'Quantity mismatch': {
        const theirs = quantity + (rand() < 0.5 ? -1 : 1) * Math.round((quantity * (0.02 + rand() * 0.08)) / 100) * 100;
        evidence = { field: 'Quantity', ours: fmtNum(quantity), theirs: fmtNum(theirs) };
        break;
      }
      case 'Price mismatch': {
        const theirs = price * (1 + (rand() < 0.5 ? -1 : 1) * (0.002 + rand() * 0.012));
        evidence = { field: 'Price', ours: fmtNum(price, 2), theirs: fmtNum(theirs, 2) };
        break;
      }
      case 'Settlement date mismatch':
        evidence = { field: 'Settlement date', ours: settlementDate, theirs: shiftBusinessDays(settlementDate, 1) };
        break;
      case 'Missing settlement instructions':
        evidence = { field: 'Settlement instructions', ours: 'None on file for account', theirs: `Required by ${pick(CUSTODIANS)}` };
        break;
      case 'Counterparty confirmation mismatch':
        evidence = { field: 'Trade side', ours: `Booked as ${side}`, theirs: `Confirmed as ${side === 'Buy' ? 'Sell' : 'Buy'}` };
        break;
      case 'Failed settlement':
        evidence = { field: 'Delivery', ours: 'Delivery instructed', theirs: pick(['Insufficient securities at counterparty', 'Cash shortfall at counterparty', 'Rejected by depository: account blocked']) };
        break;
    }

    const cutoffOffsetMin = mkt.cutoffMin;
    return {
      tradeId: `TRD-${48210 + i * 7}`,
      tradeDate: shiftBusinessDays(settlementDate, -mkt.settleLag),
      settlementDate,
      isin: isinBySecurity.get(sec.name)!,
      security: sec.name,
      assetClass: sec.asset,
      market: mkt.name,
      side,
      quantity,
      price,
      currency: mkt.currency,
      notionalUsd,
      counterparty,
      custodian: pick(CUSTODIANS),
      status: exceptionType ? STATUS_FOR[exceptionType] : 'Settled',
      exceptionType,
      severity: classifySeverity({ exceptionType, notionalUsd, minutesToCutoff: cutoffOffsetMin }),
      cutoffOffsetMin,
      evidence,
    } satisfies Trade;
  });
}

/** Nine prior business days of synthetic aggregates for trend charts. */
export function generateSyntheticHistory(seed = 77): DailyHistory[] {
  const rand = seeded(seed);
  const days: DailyHistory[] = [];
  for (let back = 9; back >= 1; back--) {
    const date = shiftBusinessDays(SCENARIO_DATE, -back);
    const totalTrades = 44 + Math.floor(rand() * 14);
    const r = () => Math.floor(rand() * 3);
    const exceptions = {
      'Quantity mismatch': 1 + r(),
      'Price mismatch': 1 + r(),
      'Settlement date mismatch': r(),
      'Missing settlement instructions': r(),
      'Counterparty confirmation mismatch': r(),
      'Failed settlement': Math.floor(rand() * 2),
    };
    const exTotal = Object.values(exceptions).reduce((a, b) => a + b, 0);
    days.push({ date, totalTrades, settled: totalTrades - exTotal, exceptions });
  }
  return days;
}
