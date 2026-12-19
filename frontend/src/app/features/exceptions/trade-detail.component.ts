import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../../core/services/api.service';
import { TradeDetail } from '../../core/models/investigation.model';
import { CompactUsdPipe } from '../../shared/pipes/compact-usd.pipe';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge.component';
import {
  PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
} from '../../shared/components/ui.components';

/** Slide-over panel with everything known about one trade. */
@Component({
  selector: 'app-trade-detail',
  imports: [
    DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatTooltipModule, CompactUsdPipe, SeverityBadgeComponent,
    PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
  ],
  templateUrl: './trade-detail.component.html',
  styleUrl: './trade-detail.component.scss',
  host: { '(document:keydown.escape)': 'closed.emit()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TradeDetailComponent {
  private readonly api = inject(ApiService);

  readonly tradeId = input.required<string>();
  readonly closed = output<void>();

  protected readonly detail = signal<TradeDetail | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.tradeId();
      this.detail.set(null);
      this.error.set(null);
      this.api.trade(id).subscribe({
        next: (d) => this.detail.set(d),
        error: (e) => this.error.set(errorMessage(e)),
      });
    });
  }

  /** Our booking against the counterparty's confirmation, flagging differences. */
  protected comparison(d: TradeDetail) {
    const t = d.trade;
    return [
      { field: 'Side', ours: t.side, theirs: t.cp_side },
      { field: 'Quantity', ours: t.quantity.toLocaleString('en-US'), theirs: t.cp_quantity.toLocaleString('en-US') },
      { field: 'Price', ours: t.price.toLocaleString('en-US', { maximumFractionDigits: 4 }), theirs: t.cp_price.toLocaleString('en-US', { maximumFractionDigits: 4 }) },
      { field: 'Settlement date', ours: t.settlement_date, theirs: t.cp_settlement_date },
    ].map((r) => ({ ...r, differs: r.ours !== r.theirs }));
  }
}
