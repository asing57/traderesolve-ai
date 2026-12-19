import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ScenarioClockService } from '../../core/services/scenario-clock.service';
import { TradeDataService } from '../../core/services/trade-data.service';

interface NavItem { path: string; label: string; icon: string; ready: boolean }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly clock = inject(ScenarioClockService);

  protected readonly nav: NavItem[] = [
    { path: '/dashboard', label: 'Executive dashboard', icon: 'monitoring', ready: true },
    { path: '/exceptions', label: 'Trade exceptions', icon: 'rule', ready: true },
    { path: '/workflow', label: 'Agent workflow', icon: 'account_tree', ready: true },
    { path: '/investigation', label: 'Investigation center', icon: 'troubleshoot', ready: true },
    { path: '/resolution', label: 'Resolution queue', icon: 'task_alt', ready: true },
    { path: '/reports', label: 'Executive report', icon: 'summarize', ready: true },
  ];

  protected readonly data = inject(TradeDataService);
  protected readonly scenarioDate = computed(() => {
    const iso = this.data.config()?.scenario_date;
    return iso
      ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      : '…';
  });

  protected readonly clockText = computed(() =>
    new Date(this.clock.now()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );
}
