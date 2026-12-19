import {
  ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, OnDestroy, afterNextRender,
} from '@angular/core';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, MarkAreaComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// Register only the ECharts pieces we use — keeps the bundle small.
echarts.use([BarChart, LineChart, PieChart, GridComponent, TooltipComponent,
  LegendComponent, MarkLineComponent, MarkAreaComponent, CanvasRenderer]);

export type EChartsOption = echarts.EChartsCoreOption;

/**
 * Reusable chart wrapper: <app-echart [options]="..." height="280px" />
 * Re-renders when options change and resizes with its container.
 */
@Component({
  selector: 'app-echart',
  template: '',
  styles: ':host { display: block; width: 100%; }',
  host: { '[style.height]': 'height()', role: 'img', '[attr.aria-label]': 'label()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EchartComponent implements OnDestroy {
  readonly options = input.required<EChartsOption>();
  readonly height = input('260px');
  readonly label = input('Chart');

  private readonly el = inject(ElementRef<HTMLElement>);
  private chart?: echarts.ECharts;
  private resizeObserver?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      this.chart = echarts.init(this.el.nativeElement, undefined, { renderer: 'canvas' });
      this.chart.setOption(this.options());
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
      this.resizeObserver.observe(this.el.nativeElement);
    });
    effect(() => {
      const opts = this.options();
      this.chart?.setOption(opts, { notMerge: true });
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.chart?.dispose();
  }
}
