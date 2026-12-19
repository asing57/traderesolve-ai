import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ApiService, errorMessage } from '../../core/services/api.service';
import { TradeDataService } from '../../core/services/trade-data.service';
import { AuditEvent, InvestigationSummary, Resolution } from '../../core/models/investigation.model';
import { ResolutionStatus, Trade } from '../../core/models/trade.model';
import { CompactUsdPipe } from '../../shared/pipes/compact-usd.pipe';
import {
  PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
} from '../../shared/components/ui.components';
import { DecisionDialogComponent, DecisionDialogData } from './decision-dialog.component';

type Tab = ResolutionStatus | 'All';
const REVIEWER_KEY = 'tradresolve.reviewer';

@Component({
  selector: 'app-resolution',
  imports: [
    DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule,
    MatTooltipModule, CompactUsdPipe, PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
  ],
  templateUrl: './resolution.component.html',
  styleUrl: './resolution.component.scss',
  host: { class: 'page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionComponent {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  protected readonly data = inject(TradeDataService);

  protected readonly tabs: Tab[] = ['Awaiting approval', 'Approved', 'Rejected', 'Resolved', 'All'];
  protected readonly tab = signal<Tab>('Awaiting approval');
  protected readonly reviewer = signal(localStorage.getItem(REVIEWER_KEY) ?? 'Ops reviewer');

  protected readonly resolutions = signal<Resolution[]>([]);
  protected readonly audit = signal<AuditEvent[]>([]);
  protected readonly history = signal<InvestigationSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly working = signal<number | null>(null);

  protected readonly tradeMap = computed(() => new Map<string, Trade>(this.data.trades().map((t) => [t.trade_id, t])));
  protected readonly counts = computed(() => {
    const c: Partial<Record<string, number>> = { All: this.resolutions().length };
    for (const r of this.resolutions()) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  });
  protected readonly visible = computed(() => {
    const t = this.tab();
    return this.resolutions().filter((r) => t === 'All' || r.status === t);
  });
  protected readonly exposureAwaiting = computed(() =>
    this.resolutions().filter((r) => r.status === 'Awaiting approval')
      .reduce((s, r) => s + (this.tradeMap().get(r.trade_id)?.notional_usd ?? 0), 0));

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(null);
    forkJoin({ res: this.api.resolutions(), audit: this.api.audit(100), history: this.api.investigations() }).subscribe({
      next: ({ res, audit, history }) => {
        this.resolutions.set(res);
        this.audit.set(audit);
        this.history.set(history);
        this.loading.set(false);
      },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  setReviewer(name: string): void {
    this.reviewer.set(name);
    localStorage.setItem(REVIEWER_KEY, name.trim());
  }

  decide(r: Resolution, action: DecisionDialogData['action']): void {
    const reviewer = this.reviewer().trim();
    if (reviewer.length < 2) {
      this.snack.open('Enter your name as reviewer first (at least 2 characters).', 'OK');
      return;
    }
    this.dialog.open<DecisionDialogComponent, DecisionDialogData, string>(DecisionDialogComponent, {
      width: '520px',
      data: { action, tradeId: r.trade_id, recommendation: r.recommended_action, team: r.responsible_team },
    }).afterClosed().subscribe((comment) => {
      if (comment === undefined) return;
      this.working.set(r.id);
      this.api.decide(r.id, action, reviewer, comment).subscribe({
        next: (updated) => {
          this.working.set(null);
          this.resolutions.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
          this.snack.open(`${r.trade_id}: ${updated.status.toLowerCase()} (prototype only)`, 'OK');
          this.data.refresh();
          this.api.audit(100).subscribe((a) => this.audit.set(a));
        },
        error: (e) => {
          this.working.set(null);
          this.snack.open(errorMessage(e), 'OK');
        },
      });
    });
  }
}
