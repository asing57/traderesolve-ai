import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Placeholder for modules delivered in later phases. Inputs come from route data. */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink],
  template: `
    <section class="panel">
      <span class="material-symbols-outlined icon" aria-hidden="true">construction</span>
      <h1>{{ title() }}</h1>
      <p class="phase">Planned for phase {{ phase() }}</p>
      <p class="summary">{{ summary() }}</p>
      <a routerLink="/dashboard">Back to the executive dashboard</a>
    </section>
  `,
  styles: `
    section { max-width: 620px; margin: 4rem auto; padding: 2.5rem; text-align: left; }
    .icon { font-size: 32px; color: var(--signal); }
    h1 { font-size: var(--fs-xl); margin-top: .75rem; }
    .phase { margin: .25rem 0 1rem; color: var(--sev-medium); font-size: var(--fs-sm); }
    .summary { color: var(--mist); max-width: 60ch; margin: 0 0 1.5rem; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoonComponent {
  readonly title = input('');
  readonly phase = input(0);
  readonly summary = input('');
}
