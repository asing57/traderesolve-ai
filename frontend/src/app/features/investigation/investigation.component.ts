import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';
import { switchMap, of } from 'rxjs';

import { ApiService, errorMessage } from '../../core/services/api.service';
import { TradeDataService } from '../../core/services/trade-data.service';
import { Finding, InvestigationDetail } from '../../core/models/investigation.model';
import { Trade } from '../../core/models/trade.model';
import { CompactUsdPipe } from '../../shared/pipes/compact-usd.pipe';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge.component';
import {
  PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
} from '../../shared/components/ui.components';

@Component({
  selector: 'app-investigation',
  imports: [
    DatePipe, RouterLink, MatButtonModule, MatTooltipModule, MatTabsModule, CompactUsdPipe, SeverityBadgeComponent,
    PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
  ],
  templateUrl: './investigation.component.html',
  styleUrl: './investigation.component.scss',
  host: { class: 'page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvestigationComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly data = inject(TradeDataService);

  /** ?trade=TRD-123 selects that finding. */
  readonly trade = input<string | undefined>();

  protected readonly investigation = signal<InvestigationDetail | null>(null);
  protected readonly findings = signal<Finding[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly sorted = computed(() => [...this.findings()].sort((a, b) => b.risk.risk_score - a.risk.risk_score));
  protected readonly selected = computed<Finding | null>(() => {
    const id = this.trade();
    const list = this.sorted();
    return list.find((f) => f.trade_id === id) ?? list[0] ?? null;
  });
  protected readonly tradeMap = computed(() => new Map<string, Trade>(this.data.trades().map((t) => [t.trade_id, t])));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.latestInvestigation().pipe(
      switchMap((inv) => {
        this.investigation.set(inv);
        return inv ? this.api.findings(inv.id) : of([] as Finding[]);
      }),
    ).subscribe({
      next: (f) => { this.findings.set(f); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  select(f: Finding): void {
    this.router.navigate([], { queryParams: { trade: f.trade_id }, replaceUrl: true });
  }

  /** Width of each part of the risk score bar, out of 100. */
  protected parts(f: Finding) {
    const b = f.risk.breakdown;
    return [
      { label: 'Exception type', value: b.exception_type, max: 40, cls: 'type' },
      { label: 'Trade value', value: b.trade_value, max: 35, cls: 'value' },
      { label: 'Urgency', value: b.urgency, max: 25, cls: 'urgency' },
    ];
  }
}
