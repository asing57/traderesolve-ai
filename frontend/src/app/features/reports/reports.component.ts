import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ApiService, errorMessage } from '../../core/services/api.service';
import { Report } from '../../core/models/investigation.model';
import { EXCEPTION_TYPES, ExceptionType } from '../../core/models/trade.model';
import { CompactUsdPipe, compactUsd } from '../../shared/pipes/compact-usd.pipe';
import { EchartComponent, EChartsOption } from '../../shared/components/echart.component';
import { PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent } from '../../shared/components/ui.components';
import { CHART_BASE, TYPE_COLOR } from '../dashboard/dashboard.component';
import { download, reportToCsv, reportToMarkdown } from './report-export';

@Component({
  selector: 'app-reports',
  imports: [
    DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatTooltipModule, CompactUsdPipe, EchartComponent,
    PriorityChipComponent, SimulatedTagComponent, StateComponent, StatusPillComponent,
  ],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  host: { class: 'page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsComponent {
  private readonly api = inject(ApiService);

  protected readonly report = signal<Report | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notRun = signal(false);

  protected readonly priorityRows = computed(() => {
    const p = this.report()?.executive.by_priority ?? {};
    return ['P1', 'P2', 'P3', 'P4'].map((k) => ({ k, v: p[k] ?? 0 }));
  });
  protected readonly statusRows = computed(() => Object.entries(this.report()?.resolution_status ?? {}).sort((a, b) => b[1] - a[1]));
  protected readonly typeRows = computed(() => Object.entries(this.report()?.executive.by_type ?? {}).sort((a, b) => b[1] - a[1]));

  protected readonly typeChart = computed<EChartsOption>(() => {
    const r = this.report();
    if (!r) return {};
    const types = EXCEPTION_TYPES.filter((t) => r.executive.by_type[t]);
    const exposure = (t: string) => r.priorities.filter((p) => p.exception_type === t).reduce((s, p) => s + p.exposure_usd, 0);
    return {
      ...CHART_BASE,
      animation: false, // keeps the printed version identical to the screen
      tooltip: { ...CHART_BASE.tooltip, trigger: 'item', valueFormatter: (v: number) => compactUsd(v) },
      grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', show: false },
      yAxis: { type: 'category', data: types, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#8a9dbb', fontSize: 11 } },
      series: [{
        type: 'bar', barWidth: 14,
        data: types.map((t) => ({ value: exposure(t), itemStyle: { color: TYPE_COLOR[t as ExceptionType], borderRadius: [0, 3, 3, 0] } })),
        label: { show: true, position: 'right', color: '#e4ecf7', fontSize: 11, formatter: (p: { value: number }) => compactUsd(p.value) },
      }],
    };
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.latestReport().subscribe({
      next: (r) => { this.report.set(r); this.loading.set(false); },
      error: (e) => {
        this.loading.set(false);
        if (e instanceof HttpErrorResponse && e.status === 404) this.notRun.set(true);
        else this.error.set(errorMessage(e));
      },
    });
  }

  print(): void { window.print(); }

  exportMarkdown(): void {
    const r = this.report();
    if (r) download(`tradresolve-report-${r.investigation_id}.md`, reportToMarkdown(r), 'text/markdown;charset=utf-8');
  }

  exportCsv(): void {
    const r = this.report();
    if (r) download(`tradresolve-exceptions-${r.investigation_id}.csv`, '﻿' + reportToCsv(r), 'text/csv;charset=utf-8');
  }
}
