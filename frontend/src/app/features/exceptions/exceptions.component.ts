import {
  AfterViewInit, ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { TradeDataService } from '../../core/services/trade-data.service';
import { ApiService, errorMessage, validationIssues } from '../../core/services/api.service';
import {
  EXCEPTION_TYPES, SEVERITIES, STATUSES, Trade, UploadResult, ValidationIssue,
} from '../../core/models/trade.model';
import { CompactUsdPipe } from '../../shared/pipes/compact-usd.pipe';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge.component';
import { StateComponent, StatusPillComponent } from '../../shared/components/ui.components';
import { TradeDetailComponent } from './trade-detail.component';

@Component({
  selector: 'app-exceptions',
  imports: [
    MatTableModule, MatSortModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatTooltipModule, MatSlideToggleModule, MatProgressBarModule, CompactUsdPipe, SeverityBadgeComponent,
    StatusPillComponent, StateComponent, TradeDetailComponent,
  ],
  templateUrl: './exceptions.component.html',
  styleUrl: './exceptions.component.scss',
  host: { class: 'page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExceptionsComponent implements AfterViewInit {
  protected readonly data = inject(TradeDataService);
  private readonly api = inject(ApiService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);

  /** ?trade=TRD-123 in the URL opens that trade's detail panel. */
  readonly trade = input<string | undefined>();

  protected readonly exceptionTypes = EXCEPTION_TYPES;
  protected readonly severities = SEVERITIES;
  protected readonly statuses = STATUSES;
  protected readonly columns = ['trade_id', 'security', 'counterparty', 'notional_usd', 'exception_type', 'status', 'risk_score', 'resolution_status'];

  // Filters
  protected readonly search = signal('');
  protected readonly typeFilter = signal<string[]>([]);
  protected readonly severityFilter = signal<string[]>([]);
  protected readonly statusFilter = signal<string[]>([]);
  protected readonly exceptionsOnly = signal(true);

  // Upload state
  protected readonly busy = signal(false);
  protected readonly uploadResult = signal<UploadResult | null>(null);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly uploadIssues = signal<ValidationIssue[]>([]);

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toUpperCase();
    const types = this.typeFilter();
    const sevs = this.severityFilter();
    const sts = this.statusFilter();
    const only = this.exceptionsOnly();
    return this.data.trades().filter((t) =>
      (!q || t.trade_id.toUpperCase().includes(q)) &&
      (!only || t.exception_type !== null) &&
      (types.length === 0 || (t.exception_type !== null && types.includes(t.exception_type))) &&
      (sevs.length === 0 || (t.severity !== null && sevs.includes(t.severity))) &&
      (sts.length === 0 || sts.includes(t.status)));
  });
  protected readonly hasFilters = computed(() =>
    !!this.search() || this.typeFilter().length > 0 || this.severityFilter().length > 0 || this.statusFilter().length > 0);

  protected readonly dataSource = new MatTableDataSource<Trade>([]);
  private readonly sort = viewChild(MatSort);
  private readonly paginator = viewChild(MatPaginator);

  constructor() {
    effect(() => { this.dataSource.data = this.filtered(); });
    this.dataSource.sortingDataAccessor = (t, col) => {
      const v = (t as unknown as Record<string, unknown>)[col];
      return (typeof v === 'number' ? v : (v ?? '')) as string | number;
    };
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort() ?? null;
    this.dataSource.paginator = this.paginator() ?? null;
  }

  clearFilters(): void {
    this.search.set('');
    this.typeFilter.set([]);
    this.severityFilter.set([]);
    this.statusFilter.set([]);
  }

  open(t: Trade): void {
    this.router.navigate([], { queryParams: { trade: t.trade_id }, queryParamsHandling: 'merge' });
  }
  closeDetail(): void {
    this.router.navigate([], { queryParams: { trade: null }, queryParamsHandling: 'merge' });
  }

  onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = ''; // allow choosing the same file again
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      this.showError('Choose a .csv file.', []);
      return;
    }
    if (file.size > 2_000_000) {
      this.showError('The file is larger than 2 MB. Split it into smaller files.', []);
      return;
    }
    this.run(this.api.upload(file), `Loaded ${file.name}`);
  }

  loadDemo(): void {
    this.run(this.api.resetDemo(), 'Demo trades reloaded');
  }

  private run(obs: ReturnType<ApiService['resetDemo']>, message: string): void {
    this.busy.set(true);
    this.uploadError.set(null);
    this.uploadIssues.set([]);
    obs.subscribe({
      next: (r) => {
        this.busy.set(false);
        this.uploadResult.set(r);
        this.data.refresh();
        this.snack.open(`${message}: ${r.trades_loaded} trades, ${r.exceptions_detected} exceptions`, 'OK');
      },
      error: (e) => {
        this.busy.set(false);
        this.showError(errorMessage(e), validationIssues(e));
      },
    });
  }

  private showError(msg: string, issues: ValidationIssue[]): void {
    this.uploadResult.set(null);
    this.uploadError.set(msg);
    this.uploadIssues.set(issues);
  }

  protected byTypeEntries(r: UploadResult) {
    return Object.entries(r.by_type).sort((a, b) => b[1] - a[1]);
  }
}
