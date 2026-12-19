import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, map } from 'rxjs';
import { ScenarioClockService } from '../../core/services/scenario-clock.service';
import { TradeDataService } from '../../core/services/trade-data.service';

interface NavItem { path: string; label: string; icon: string; hint: string }
interface Crumb { label: string; link?: string; queryParams?: Record<string, string> }

const NAV_STORAGE_KEY = 'tr.navCollapsed';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatTooltipModule],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly clock = inject(ScenarioClockService);
  private readonly router = inject(Router);

  protected readonly nav: NavItem[] = [
    { path: '/dashboard', label: 'Executive dashboard', icon: 'monitoring', hint: "Today's position against the end-of-day cut-off" },
    { path: '/exceptions', label: 'Trade exceptions', icon: 'rule', hint: 'Upload trades, filter the blotter and compare both sides' },
    { path: '/workflow', label: 'Agent workflow', icon: 'account_tree', hint: 'Run the five simulated agents and see each output' },
    { path: '/investigation', label: 'Investigation center', icon: 'troubleshoot', hint: 'Root cause, risk and recommended fix per exception' },
    { path: '/resolution', label: 'Resolution queue', icon: 'task_alt', hint: 'Approve or reject recommended actions, with audit' },
    { path: '/reports', label: 'Executive report', icon: 'summarize', hint: 'Management report with PDF, Markdown and CSV export' },
  ];

  /** Left navigation collapsed to an icon rail. Remembered between visits. */
  protected readonly collapsed = signal(readCollapsed());

  constructor() {
    effect(() => {
      try { localStorage.setItem(NAV_STORAGE_KEY, String(this.collapsed())); } catch { /* storage unavailable */ }
    });
  }

  protected toggleNav(): void {
    this.collapsed.update((c) => !c);
  }

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Breadcrumb: desk, then the current module, then the selected trade if there is one. */
  protected readonly crumbs = computed<Crumb[]>(() => {
    const tree = this.router.parseUrl(this.url());
    const segment = tree.root.children['primary']?.segments[0]?.path ?? 'dashboard';
    const page = this.nav.find((n) => n.path === '/' + segment);
    const crumbs: Crumb[] = [{ label: 'Global settlements desk', link: '/dashboard' }];
    if (page) crumbs.push({ label: page.label, link: page.path });
    const trade = tree.queryParams['trade'];
    if (page && typeof trade === 'string' && trade) crumbs.push({ label: trade });
    // The last crumb is the current location and is not a link.
    const last = crumbs[crumbs.length - 1];
    crumbs[crumbs.length - 1] = { label: last.label };
    return crumbs;
  });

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

/** The saved choice wins; on a first visit, start collapsed on narrow screens. */
function readCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(NAV_STORAGE_KEY);
    if (saved !== null) return saved === 'true';
    return typeof matchMedia === 'function' && matchMedia('(max-width: 1100px)').matches;
  } catch { return false; }
}
