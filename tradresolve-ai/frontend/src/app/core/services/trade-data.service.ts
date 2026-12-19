import { Injectable, computed, signal } from '@angular/core';
import { DailyHistory, Trade } from '../models/trade.model';
import { generateSyntheticHistory, generateSyntheticTrades } from '../data/synthetic-trades';

/**
 * Single source of trade data for the UI.
 * Today: in-memory synthetic data. Phase 6: this service will call the
 * FastAPI backend instead — components will not need to change.
 */
@Injectable({ providedIn: 'root' })
export class TradeDataService {
  private readonly _trades = signal<Trade[]>(generateSyntheticTrades());
  private readonly _history = signal<DailyHistory[]>(generateSyntheticHistory());

  readonly trades = this._trades.asReadonly();
  readonly history = this._history.asReadonly();
  readonly exceptions = computed(() => this._trades().filter((t) => t.exceptionType !== null));
}
