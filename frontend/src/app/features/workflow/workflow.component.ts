import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, JsonPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';

import { ApiService, errorMessage } from '../../core/services/api.service';
import { TradeDataService } from '../../core/services/trade-data.service';
import { AgentKey, AgentRun, InvestigationDetail } from '../../core/models/investigation.model';
import { SimulatedTagComponent, StateComponent } from '../../shared/components/ui.components';

type Phase = 'waiting' | 'running' | 'done';

interface AgentInfo { key: AgentKey; name: string; icon: string; role: string }

export const AGENTS: AgentInfo[] = [
  { key: 'surveillance', name: 'Trade Surveillance Agent', icon: 'radar', role: 'Scans every trade and identifies exceptions with supporting evidence.' },
  { key: 'root_cause', name: 'Root Cause Detective', icon: 'psychology_alt', role: 'Separates confirmed facts from hypotheses and lists the information still missing.' },
  { key: 'risk', name: 'Settlement Risk Assessor', icon: 'speed', role: 'Scores business impact and urgency using transparent, configurable rules.' },
  { key: 'resolution', name: 'Resolution Strategist', icon: 'route', role: 'Recommends corrective actions, owners, validation and escalation. Never executes them.' },
  { key: 'executive', name: 'Executive Intelligence Agent', icon: 'insights', role: 'Writes the stakeholder summary, key risks, actions and audit trail.' },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

@Component({
  selector: 'app-workflow',
  imports: [DatePipe, DecimalPipe, JsonPipe, RouterLink, MatButtonModule, MatTooltipModule, MatProgressBarModule, SimulatedTagComponent, StateComponent],
  templateUrl: './workflow.component.html',
  styleUrl: './workflow.component.scss',
  host: { class: 'page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkflowComponent {
  private readonly api = inject(ApiService);
  protected readonly data = inject(TradeDataService);
  private readonly snack = inject(MatSnackBar);
  private destroyed = false;

  protected readonly agents = AGENTS;
  protected readonly investigation = signal<InvestigationDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly running = signal(false);
  protected readonly phases = signal<Record<AgentKey, Phase>>(this.allPhases('waiting'));
  protected readonly progress = signal<Record<AgentKey, number>>(this.allNumbers(0));
  protected readonly expanded = signal<AgentKey | null>(null);
  protected readonly showRaw = signal(false);

  protected readonly runs = computed(() => {
    const map = {} as Record<AgentKey, AgentRun>;
    for (const r of this.investigation()?.agent_runs ?? []) map[r.agent_key] = r;
    return map;
  });
  protected readonly doneCount = computed(() => Object.values(this.phases()).filter((p) => p === 'done').length);
  protected readonly allDone = computed(() => this.doneCount() === AGENTS.length);
  protected readonly elapsedMs = computed(() =>
    AGENTS.filter((a) => this.phases()[a.key] === 'done').reduce((s, a) => s + (this.runs()[a.key]?.duration_ms ?? 0), 0));

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    this.api.latestInvestigation().subscribe({
      next: (inv) => {
        this.loading.set(false);
        if (inv) {
          this.investigation.set(inv);
          this.phases.set(this.allPhases('done'));
          this.progress.set(this.allNumbers(100));
        }
      },
      error: (e) => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }

  run(): void {
    if (this.running()) return;
    this.running.set(true);
    this.error.set(null);
    this.expanded.set(null);
    this.phases.set(this.allPhases('waiting'));
    this.progress.set(this.allNumbers(0));
    this.api.runInvestigation().subscribe({
      next: (inv) => {
        this.investigation.set(inv);
        this.play(inv);
      },
      error: (e) => {
        this.running.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  /** Replays the stored agent results one by one, scaled from their simulated execution times. */
  private async play(inv: InvestigationDetail): Promise<void> {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const agent of AGENTS) {
      if (this.destroyed) return;
      const run = inv.agent_runs.find((r) => r.agent_key === agent.key);
      this.setPhase(agent.key, 'running');
      const total = reduced ? 150 : Math.min(2600, Math.max(900, (run?.duration_ms ?? 1500) * 0.35));
      const steps = 20;
      for (let i = 1; i <= steps; i++) {
        await sleep(total / steps);
        if (this.destroyed) return;
        this.progress.update((p) => ({ ...p, [agent.key]: (i / steps) * 100 }));
      }
      this.setPhase(agent.key, 'done');
      await sleep(reduced ? 0 : 180);
    }
    this.running.set(false);
    this.data.refresh();
    this.snack.open(`Investigation #${inv.id} complete: ${inv.exceptions_count} exceptions, recommendations sent for approval`, 'OK');
  }

  toggle(key: AgentKey): void {
    this.expanded.update((k) => (k === key ? null : key));
    this.showRaw.set(false);
  }

  protected entries(obj: Record<string, number> | undefined): [string, number][] {
    return Object.entries(obj ?? {}).sort((a, b) => b[1] - a[1]);
  }

  private setPhase(key: AgentKey, phase: Phase): void {
    this.phases.update((p) => ({ ...p, [key]: phase }));
  }
  private allPhases(p: Phase): Record<AgentKey, Phase> {
    return Object.fromEntries(AGENTS.map((a) => [a.key, p])) as Record<AgentKey, Phase>;
  }
  private allNumbers(n: number): Record<AgentKey, number> {
    return Object.fromEntries(AGENTS.map((a) => [a.key, n])) as Record<AgentKey, number>;
  }
}
