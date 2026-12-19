import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Severity } from '../../core/models/trade.model';

/** Coloured severity indicator. Shape (bar count) as well as colour, so it reads without colour too. */
@Component({
  selector: 'app-severity-badge',
  template: `
    <span class="bars" aria-hidden="true">
      <i [class.on]="level() >= 1"></i><i [class.on]="level() >= 2"></i><i [class.on]="level() >= 3"></i><i [class.on]="level() >= 4"></i>
    </span>
    {{ severity() }}
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: .45rem; font-size: var(--fs-sm); font-weight: 500; color: var(--c); white-space: nowrap; }
    :host(.Critical) { --c: var(--sev-critical); }
    :host(.High) { --c: var(--sev-high); }
    :host(.Medium) { --c: var(--sev-medium); }
    :host(.Low) { --c: var(--sev-low); }
    .bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; }
    i { width: 3px; background: var(--line); border-radius: 1px; }
    i:nth-child(1) { height: 4px; } i:nth-child(2) { height: 7px; } i:nth-child(3) { height: 10px; } i:nth-child(4) { height: 12px; }
    i.on { background: var(--c); }
  `,
  host: { '[class]': 'severity()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<Severity>();
  protected level = () => ({ Low: 1, Medium: 2, High: 3, Critical: 4 })[this.severity()];
}
