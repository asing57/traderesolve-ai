import { ExceptionType, Severity } from '../models/trade.model';

/**
 * Transparent, configurable severity scoring.
 *
 * score = base points for the exception type
 *       + value points (large trades matter more)
 *       + urgency point (close to cut-off)
 *
 * Change the numbers in DEFAULT_SEVERITY_CONFIG to tune the model.
 * The same rules will later be mirrored in the FastAPI backend.
 */
export interface SeverityConfig {
  basePoints: Record<ExceptionType, number>;
  criticalNotionalUsd: number; // +2 points at or above this value
  highNotionalUsd: number;     // +1 point at or above this value
  urgentMinutes: number;       // +1 point if cut-off is this close
  thresholds: { critical: number; high: number; medium: number };
}

export const DEFAULT_SEVERITY_CONFIG: SeverityConfig = {
  basePoints: {
    'Failed settlement': 3,
    'Missing settlement instructions': 2,
    'Counterparty confirmation mismatch': 2,
    'Quantity mismatch': 2,
    'Price mismatch': 1,
    'Settlement date mismatch': 1,
  },
  criticalNotionalUsd: 10_000_000,
  highNotionalUsd: 2_000_000,
  urgentMinutes: 60,
  thresholds: { critical: 5, high: 4, medium: 2 },
};

export interface SeverityInput {
  exceptionType: ExceptionType | null;
  notionalUsd: number;
  minutesToCutoff: number;
}

export function severityScore(input: SeverityInput, cfg = DEFAULT_SEVERITY_CONFIG): number {
  if (!input.exceptionType) return 0;
  let score = cfg.basePoints[input.exceptionType];
  if (input.notionalUsd >= cfg.criticalNotionalUsd) score += 2;
  else if (input.notionalUsd >= cfg.highNotionalUsd) score += 1;
  if (input.minutesToCutoff <= cfg.urgentMinutes) score += 1;
  return score;
}

export function classifySeverity(input: SeverityInput, cfg = DEFAULT_SEVERITY_CONFIG): Severity | null {
  if (!input.exceptionType) return null;
  const s = severityScore(input, cfg);
  if (s >= cfg.thresholds.critical) return 'Critical';
  if (s >= cfg.thresholds.high) return 'High';
  if (s >= cfg.thresholds.medium) return 'Medium';
  return 'Low';
}
