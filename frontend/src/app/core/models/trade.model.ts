/**
 * Types that mirror the FastAPI responses (field names match the API).
 * All data is SYNTHETIC. All agent output is SIMULATED.
 */

export type SettlementStatus = 'Settled' | 'Pending' | 'Unmatched' | 'Failed';
export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
export type ResolutionStatus = 'Open' | 'Awaiting approval' | 'Approved' | 'Rejected' | 'Resolved';
export type ExceptionType =
  | 'Quantity mismatch'
  | 'Price mismatch'
  | 'Settlement date mismatch'
  | 'Missing settlement instructions'
  | 'Counterparty confirmation mismatch'
  | 'Failed settlement';

export const EXCEPTION_TYPES: ExceptionType[] = [
  'Failed settlement',
  'Missing settlement instructions',
  'Counterparty confirmation mismatch',
  'Quantity mismatch',
  'Price mismatch',
  'Settlement date mismatch',
];
export const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
export const STATUSES: SettlementStatus[] = ['Settled', 'Pending', 'Unmatched', 'Failed'];
export const SEVERITY_RANK: Record<Severity, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export interface Evidence {
  field: string;
  ours: string;
  theirs: string;
  source: string;
  note?: string;
}

export interface Trade {
  trade_id: string;
  trade_date: string;
  settlement_date: string;
  isin: string;
  security: string;
  asset_class: 'Equity' | 'Fixed income';
  market: string;
  side: 'Buy' | 'Sell';
  quantity: number;
  price: number;
  currency: string;
  counterparty: string;
  custodian: string;
  cp_side: string;
  cp_quantity: number;
  cp_price: number;
  cp_settlement_date: string;
  ssi_status: string;
  settlement_status: string;
  failure_reason: string;
  notional_usd: number;
  cutoff_offset_min: number;
  status: SettlementStatus;
  exception_type: ExceptionType | null;
  evidence: Evidence[];
  risk_score: number | null;
  severity: Severity | null;
  priority: Priority | null;
  resolution_status: ResolutionStatus | null;
}

export interface DailyHistory {
  date: string;
  total_trades: number;
  settled: number;
  exceptions: Record<ExceptionType, number>;
}

export interface UploadResult {
  source: string;
  trades_loaded: number;
  exceptions_detected: number;
  by_type: Record<string, number>;
}

export interface ValidationIssue { row: number; column: string; message: string }

export interface AppConfig {
  scenario_date: string;
  desk_cutoff_min: number;
  agent_provider: string;
  simulated: boolean;
  markets: Record<string, { currency: string; fx_usd: number; cutoff_min: number }>;
  risk_config: {
    type_points: Record<string, number>;
    value_points_max: number;
    value_full_points_usd: number;
    urgency_bands: [number, number][];
    urgency_default_points: number;
    priority_thresholds: [number, string, string][];
  };
}
