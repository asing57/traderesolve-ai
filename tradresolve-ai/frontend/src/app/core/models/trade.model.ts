/**
 * Trade domain model.
 * Every value in this prototype is SYNTHETIC — fictional securities,
 * fictional counterparties, fictional ISINs (country code "XX").
 */

export type AssetClass = 'Equity' | 'Fixed income';

export type SettlementStatus = 'Settled' | 'Pending' | 'Unmatched' | 'Failed';

export type ExceptionType =
  | 'Quantity mismatch'
  | 'Price mismatch'
  | 'Settlement date mismatch'
  | 'Missing settlement instructions'
  | 'Counterparty confirmation mismatch'
  | 'Failed settlement';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export const EXCEPTION_TYPES: ExceptionType[] = [
  'Quantity mismatch',
  'Price mismatch',
  'Settlement date mismatch',
  'Missing settlement instructions',
  'Counterparty confirmation mismatch',
  'Failed settlement',
];

export const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];

export interface Trade {
  tradeId: string;
  tradeDate: string;        // ISO date
  settlementDate: string;   // ISO date (our booking)
  isin: string;
  security: string;
  assetClass: AssetClass;
  market: string;
  side: 'Buy' | 'Sell';
  quantity: number;
  price: number;
  currency: string;
  notionalUsd: number;
  counterparty: string;
  custodian: string;
  status: SettlementStatus;
  exceptionType: ExceptionType | null;
  severity: Severity | null;
  /** Minutes from scenario start until this trade's market cut-off. */
  cutoffOffsetMin: number;
  /** Our booked value vs. the counterparty's value, when they differ. */
  evidence: { field: string; ours: string; theirs: string } | null;
}

/** One business day of aggregated history, used for trend charts. */
export interface DailyHistory {
  date: string;
  totalTrades: number;
  settled: number;
  exceptions: Record<ExceptionType, number>;
}
