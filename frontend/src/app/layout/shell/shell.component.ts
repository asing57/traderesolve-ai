import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ScenarioClockService } from '../../core/services/scenario-clock.service';
import { SCENARIO_DATE } from '../../core/data/synthetic-trades';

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
    { path: '/exceptions', label: 'Trade exceptions', icon: 'rule', ready: false },
    { path: '/investigation', label: 'Investigation center', icon: 'troubleshoot', ready: false },
    { path: '/workflow', label: 'Agent workflow', icon: 'account_tree', ready: false },
    { path: '/resolution', label: 'Resolution queue', icon: 'task_alt', ready: false },
    { path: '/reports', label: 'Executive reports', icon: 'summarize', ready: false },
  ];

  protected readonly scenarioDate = new Date(SCENARIO_DATE + 'T12:00:00').toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

  protected readonly clockText = computed(() =>
    new Date(this.clock.now()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );
}
