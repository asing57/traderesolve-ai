import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

import { TradeDataService } from '../../core/services/trade-data.service';
import { ScenarioClockService, formatCountdown } from '../../core/services/scenario-clock.service';
import { EXCEPTION_TYPES, ExceptionType, Severity, SEVERITIES, SEVERITY_RANK, Trade } from '../../core/models/trade.model';
import { EchartComponent, EChartsOption } from '../../shared/components/echart.component';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge.component';
import { StateComponent } from '../../shared/components/ui.components';
import { CompactUsdPipe, compactUsd } from '../../shared/pipes/compact-usd.pipe';

type AssetFilter = 'All' | 'Equity' | 'Fixed income';

export const SEV_COLOR: Record<Severity, string> = {
  Critical: '#ff5c6c', High: '#ff9f43', Medium: '#f2c94c', Low: '#6fb5ff',
};
export const TYPE_COLOR: Record<ExceptionType, string> = {
  'Quantity mismatch': '#4c9aff',
  'Price mismatch': '#3bc4d9',
  'Settlement date mismatch': '#8c7cff',
  'Missing settlement instructions': '#c98cff',
  'Counterparty confirmation mismatch': '#6fd6b8',
  'Failed settlement': '#ff7a85',
};
const RAIL_WINDOW_MIN = 150; // the cut-off rail shows the next 2.5 hours of the scenario

/** Shared ECharts styling so every chart matches the design tokens. */
export const CHART_BASE = {
  textStyle: { fontFamily: 'Archivo, sans-serif', color: '#8a9dbb' },
  tooltip: {
    backgroundColor: '#13284a', borderColor: '#1d3560', borderWidth: 1,
    textStyle: { color: '#e4ecf7', fontSize: 12 }, extraCssText: 'border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35);',
  },
  animationDuration: 600,
};
export const AXIS_LABEL = { color: '#5d7194', fontSize: 11 };
export const SPLIT_LINE = { lineStyle: { color: '#162b4f' } };

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink, MatButtonToggleModule, MatSelectModule, MatFormFieldModule, MatButtonModule, MatTooltipModule,
    EchartComponent, SeverityBadgeComponent, CompactUsdPipe, StateComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly data = inject(TradeDataService);
  private readonly clock = inject(ScenarioClockService);

  // ---------- Filters ----------
  protected readonly assetFilter = signal<AssetFilter>('All');
  protected readonly marketFilter = signal<string[]>([]);
  protected readonly counterpartyFilter = signal<string[]>([]);

  protected readonly markets = computed(() => unique(this.data.trades().map((t) => t.market)));
  protected readonly counterparties = computed(() => unique(this.data.trades().map((t) => t.counterparty)));
  protected readonly isFiltered = computed(
    () => this.assetFilter() !== 'All' || this.marketFilter().length > 0 || this.counterpartyFilter().length > 0,
  );

  protected readonly trades = computed(() => {
    const asset = this.assetFilter();
    const mkts = this.marketFilter();
    const cps = this.counterpartyFilter();
    return this.data.trades().filter((t) =>
      (asset === 'All' || t.asset_class === asset) &&
      (mkts.length === 0 || mkts.includes(t.market)) &&
      (cps.length === 0 || cps.includes(t.counterparty)));
  });
  protected readonly open = computed(() =>
    this.trades().filter((t) => t.exception_type !== null && t.resolution_status !== 'Resolved'));

  resetFilters(): void {
    this.assetFilter.set('All');
    this.marketFilter.set([]);
    this.counterpartyFilter.set([]);
  }

  // ---------- KPIs ----------
  protected readonly kpi = computed(() => {
    const t = this.trades();
    const open = this.open();
    const count = (s: Trade['status']) => t.filter((x) => x.status === s).length;
    const settled = count('Settled');
    const highRisk = open.filter((x) => x.severity === 'Critical' || x.severity === 'High');
    return {
      total: t.length,
      settled,
      settledPct: t.length ? Math.round((settled / t.length) * 100) : 0,
      unmatched: count('Unmatched'),
      pending: count('Pending'),
      failed: count('Failed'),
      failedValue: t.filter((x) => x.status === 'Failed').reduce((a, x) => a + x.notional_usd, 0),
      critical: open.filter((x) => x.severity === 'Critical').length,
      high: open.filter((x) => x.severity === 'High').length,
      highRiskExposure: highRisk.reduce((a, x) => a + x.notional_usd, 0),
      openExposure: open.reduce((a, x) => a + x.notional_usd, 0),
      resolved: t.filter((x) => x.resolution_status === 'Resolved').length,
      awaiting: t.filter((x) => x.resolution_status === 'Awaiting approval').length,
    };
  });

  // ---------- Cut-off rail ----------
  private readonly deskCutoffMin = computed(() => this.data.config()?.desk_cutoff_min ?? 135);
  protected readonly secondsToDeskCutoff = computed(() => this.clock.secondsTo(this.deskCutoffMin()));
  protected readonly countdown = computed(() => formatCountdown(this.secondsToDeskCutoff()));
  protected readonly urgency = computed(() => {
    const s = this.secondsToDeskCutoff();
    return s <= 0 ? 'passed' : s <= 30 * 60 ? 'critical' : s <= 60 * 60 ? 'high' : 'normal';
  });
  protected readonly deskCutoffClock = computed(() => clockTime(this.clock.cutoffAt(this.deskCutoffMin())));
  protected readonly deskCutoffPct = computed(() => (this.deskCutoffMin() / RAIL_WINDOW_MIN) * 100);
  protected readonly nowPct = computed(() =>
    Math.min(100, Math.max(0, ((this.clock.now() - this.clock.startedAt) / 60_000 / RAIL_WINDOW_MIN) * 100)));

  /** Tick marks on real clock half-hours (e.g. 11:30, 12:00) inside the rail window. */
  protected readonly railTicks = (() => {
    const start = this.clock.startedAt;
    const end = start + RAIL_WINDOW_MIN * 60_000;
    const half = 30 * 60_000;
    const ticks: { pct: number; label: string }[] = [];
    for (let t = Math.ceil(start / half) * half; t <= end; t += half) {
      ticks.push({ pct: ((t - start) / (end - start)) * 100, label: clockTime(t) });
    }
    return ticks;
  })();

  /** One marker per market cut-off, carrying that market's open exceptions. */
  protected readonly railMarkets = computed(() => {
    const byMarket = new Map<string, { offset: number; items: Trade[] }>();
    for (const t of this.data.trades()) {
      if (!byMarket.has(t.market)) byMarket.set(t.market, { offset: t.cutoff_offset_min, items: [] });
    }
    for (const t of this.open()) byMarket.get(t.market)!.items.push(t);
    return [...byMarket.entries()]
      .map(([market, v]) => ({
        market,
        pct: (v.offset / RAIL_WINDOW_MIN) * 100,
        time: clockTime(this.clock.cutoffAt(v.offset)),
        closed: this.clock.secondsTo(v.offset) <= 0,
        exposure: v.items.reduce((a, x) => a + x.notional_usd, 0),
        pips: [...v.items].sort((a, b) => SEVERITY_RANK[a.severity!] - SEVERITY_RANK[b.severity!]).map((x) => x.severity!),
      }))
      .sort((a, b) => a.pct - b.pct);
  });

  // ---------- Priority queue ----------
  protected readonly priorityQueue = computed(() =>
    [...this.open()]
      .sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0) || a.cutoff_offset_min - b.cutoff_offset_min)
      .slice(0, 8)
      .map((t) => ({ ...t, secondsLeft: this.clock.secondsTo(t.cutoff_offset_min) })));

  protected countdownShort(seconds: number): string {
    if (seconds <= 0) return 'Cut-off passed';
    const m = Math.ceil(seconds / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
  }

  // ---------- Charts ----------
  protected readonly trendChart = computed<EChartsOption>(() => {
    const hist = this.data.history();
    const today = this.trades().filter((t) => t.exception_type);
    const labels = [...hist.map((d) => shortDate(d.date)), 'Today'];
    return {
      ...CHART_BASE,
      tooltip: { ...CHART_BASE.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: '#8a9dbb', fontSize: 11 } },
      grid: { left: 8, right: 8, top: 16, bottom: 56, containLabel: true },
      xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: '#1d3560' } }, axisTick: { show: false }, axisLabel: AXIS_LABEL },
      yAxis: { type: 'value', minInterval: 1, axisLabel: AXIS_LABEL, splitLine: SPLIT_LINE },
      series: EXCEPTION_TYPES.map((type) => ({
        name: type, type: 'bar', stack: 'ex', barWidth: '52%',
        itemStyle: { color: TYPE_COLOR[type] },
        emphasis: { focus: 'series' },
        data: [...hist.map((d) => d.exceptions[type] ?? 0), today.filter((t) => t.exception_type === type).length],
      })),
    };
  });

  protected readonly performanceChart = computed<EChartsOption>(() => {
    const hist = this.data.history();
    const k = this.kpi();
    const rates = [...hist.map((d) => +((d.settled / d.total_trades) * 100).toFixed(1)), k.settledPct];
    const labels = [...hist.map((d) => shortDate(d.date)), 'Today'];
    return {
      ...CHART_BASE,
      tooltip: { ...CHART_BASE.tooltip, trigger: 'axis', valueFormatter: (v: number) => `${v}%` },
      grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
      xAxis: { type: 'category', boundaryGap: false, data: labels, axisLine: { lineStyle: { color: '#1d3560' } }, axisTick: { show: false }, axisLabel: AXIS_LABEL },
      yAxis: { type: 'value', min: 40, max: 100, axisLabel: { ...AXIS_LABEL, formatter: '{value}%' }, splitLine: SPLIT_LINE },
      series: [{
        name: 'Settlement rate', type: 'line', smooth: 0.3, symbolSize: 6, data: rates,
        lineStyle: { color: '#4c9aff', width: 2 }, itemStyle: { color: '#4c9aff' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(76,154,255,.28)' }, { offset: 1, color: 'rgba(76,154,255,0)' }] } },
        markLine: {
          symbol: 'none', silent: true,
          lineStyle: { color: '#34c79a', type: 'dashed', width: 1 },
          label: { formatter: 'Target 95%', color: '#34c79a', fontSize: 11, position: 'insideEndTop' },
          data: [{ yAxis: 95 }],
        },
      }],
    };
  });

  protected readonly counterpartyChart = computed<EChartsOption>(() => {
    const open = this.open();
    const total = (cp: string) => open.filter((t) => t.counterparty === cp).reduce((a, t) => a + t.notional_usd, 0);
    const cps = unique(open.map((t) => t.counterparty)).sort((a, b) => total(a) - total(b));
    return {
      ...CHART_BASE,
      tooltip: { ...CHART_BASE.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => compactUsd(v) },
      legend: { bottom: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: '#8a9dbb', fontSize: 11 } },
      grid: { left: 8, right: 24, top: 8, bottom: 32, containLabel: true },
      xAxis: { type: 'value', axisLabel: { ...AXIS_LABEL, formatter: (v: number) => compactUsd(v) }, splitLine: SPLIT_LINE },
      yAxis: { type: 'category', data: cps, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#8a9dbb', fontSize: 11 } },
      series: SEVERITIES.map((sev) => ({
        name: sev, type: 'bar', stack: 'v', barWidth: 14,
        itemStyle: { color: SEV_COLOR[sev] },
        data: cps.map((cp) => open.filter((t) => t.counterparty === cp && t.severity === sev).reduce((a, t) => a + t.notional_usd, 0)),
      })),
    };
  });

  protected readonly statusChart = computed<EChartsOption>(() => {
    const k = this.kpi();
    const data = [
      { name: 'Settled', value: k.settled, itemStyle: { color: '#34c79a' } },
      { name: 'Unmatched', value: k.unmatched, itemStyle: { color: '#4c9aff' } },
      { name: 'Pending', value: k.pending, itemStyle: { color: '#c98cff' } },
      { name: 'Failed', value: k.failed, itemStyle: { color: '#ff5c6c' } },
    ];
    return {
      ...CHART_BASE,
      tooltip: { ...CHART_BASE.tooltip, trigger: 'item', formatter: '{b}: {c} trades ({d}%)' },
      legend: { orient: 'vertical', right: 0, top: 'middle', icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { color: '#8a9dbb', fontSize: 12 } },
      series: [{
        type: 'pie', radius: ['58%', '80%'], center: ['32%', '50%'], padAngle: 2,
        itemStyle: { borderRadius: 4, borderColor: '#0c1c36', borderWidth: 2 },
        label: { show: true, position: 'center', formatter: () => `{v|${k.settledPct}%}\n{l|settled}`, rich: {
          v: { fontSize: 26, fontWeight: 600, color: '#e4ecf7', fontFamily: 'Archivo' },
          l: { fontSize: 11, color: '#5d7194', padding: [4, 0, 0, 0] },
        } },
        emphasis: { scale: false, label: { show: true } },
        labelLine: { show: false },
        data,
      }],
    };
  });
}

// ---------- helpers ----------
function unique<T>(arr: T[]): T[] { return [...new Set(arr)].sort() as T[]; }
export function shortDate(iso: string): string {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
