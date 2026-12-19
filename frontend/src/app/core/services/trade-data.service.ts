import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, retry, timer } from 'rxjs';
import { AppConfig, DailyHistory, Trade } from '../models/trade.model';
import { ApiService, errorMessage } from './api.service';

/**
 * Shared, cached trade data for all screens (loaded from the FastAPI backend).
 * Call refresh() after anything that changes data: upload, investigation, decision.
 */
@Injectable({ providedIn: 'root' })
export class TradeDataService {
  private readonly api = inject(ApiService);

  readonly trades = signal<Trade[]>([]);
  readonly history = signal<DailyHistory[]>([]);
  readonly config = signal<AppConfig | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly loaded = signal(false);

  /** Exceptions not yet resolved in the prototype. */
  readonly openExceptions = computed(() =>
    this.trades().filter((t) => t.exception_type !== null && t.resolution_status !== 'Resolved'));

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    forkJoin({ trades: this.api.trades(), history: this.api.history(), config: this.api.config() }).pipe(
      // The backend may still be starting: try a few more times before showing an error
      retry({ count: 3, delay: (_e, attempt) => timer(attempt * 1000) }),
    ).subscribe({
      next: ({ trades, history, config }) => {
        this.trades.set(trades);
        this.history.set(history);
        this.config.set(config);
        this.error.set(null);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }
}
