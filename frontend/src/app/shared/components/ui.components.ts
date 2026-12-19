import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/** "Simulated" label shown next to every agent output. */
@Component({
  selector: 'app-simulated-tag',
  template: `<span class="material-symbols-outlined" aria-hidden="true">science</span>{{ text() }}`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: .3rem; padding: .15rem .55rem; border-radius: 999px;
      font-size: var(--fs-xs); font-weight: 500; color: var(--sev-medium);
      background: rgba(242, 201, 76, .08); border: 1px solid rgba(242, 201, 76, .28); white-space: nowrap; }
    .material-symbols-outlined { font-size: 14px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulatedTagComponent {
  readonly text = input('Simulated');
}

/** Settlement or resolution status as a quiet pill. */
@Component({
  selector: 'app-status-pill',
  template: `<i aria-hidden="true"></i>{{ status() }}`,
  host: { '[attr.data-s]': 'status()' },
  styles: `
    :host { --c: var(--mist); display: inline-flex; align-items: center; gap: .4rem; font-size: var(--fs-sm); white-space: nowrap; color: var(--ice); }
    i { width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
    :host([data-s='Settled']), :host([data-s='Resolved']), :host([data-s='Approved']), :host([data-s='Completed']) { --c: var(--ok); }
    :host([data-s='Failed']), :host([data-s='Rejected']) { --c: var(--sev-critical); }
    :host([data-s='Unmatched']) { --c: var(--signal); }
    :host([data-s='Pending']), :host([data-s='Awaiting approval']) { --c: var(--sev-medium); }
    :host([data-s='Open']) { --c: var(--sev-high); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusPillComponent {
  readonly status = input.required<string>();
}

/** P1–P4 priority chip. */
@Component({
  selector: 'app-priority-chip',
  template: `{{ priority() }}`,
  host: { '[attr.data-p]': 'priority()', '[attr.title]': 'labels[priority()]' },
  styles: `
    :host { display: inline-grid; place-items: center; min-width: 30px; height: 22px; padding: 0 .35rem; border-radius: 5px;
      font-size: var(--fs-xs); font-weight: 700; font-stretch: 110%; color: #06101f; background: var(--sev-low); }
    :host([data-p='P1']) { background: var(--sev-critical); }
    :host([data-p='P2']) { background: var(--sev-high); }
    :host([data-p='P3']) { background: var(--sev-medium); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityChipComponent {
  readonly priority = input.required<string>();
  protected readonly labels: Record<string, string> = {
    P1: 'P1: escalate now', P2: 'P2: high priority', P3: 'P3: normal queue', P4: 'P4: low priority',
  };
}

/** Loading, error and empty states in one consistent block. */
@Component({
  selector: 'app-state',
  imports: [MatButtonModule, MatProgressSpinnerModule],
  template: `
    @switch (kind()) {
      @case ('loading') {
        <mat-spinner diameter="28" aria-label="Loading" />
        <p>{{ message() || 'Loading…' }}</p>
      }
      @case ('error') {
        <span class="material-symbols-outlined err" aria-hidden="true">error</span>
        <p role="alert">{{ message() }}</p>
        <button mat-stroked-button type="button" (click)="retry.emit()">Try again</button>
      }
      @default {
        <span class="material-symbols-outlined" aria-hidden="true">{{ icon() }}</span>
        <p>{{ message() }}</p>
        <ng-content />
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: .75rem; padding: 3rem 1.5rem; text-align: center; color: var(--mist); }
    p { margin: 0; max-width: 56ch; }
    .material-symbols-outlined { font-size: 32px; color: var(--signal); }
    .err { color: var(--sev-critical); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateComponent {
  readonly kind = input<'loading' | 'error' | 'empty'>('empty');
  readonly message = input('');
  readonly icon = input('inbox');
  readonly retry = output<void>();
}
