import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * Demo clock. The scenario starts when the app loads; every cut-off is
 * expressed as "minutes after scenario start", so the countdown is live
 * and the demo always begins with the same amount of time on the clock.
 */
@Injectable({ providedIn: 'root' })
export class ScenarioClockService {
  readonly startedAt = Date.now();
  readonly now = signal(Date.now());

  constructor() {
    const id = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  /** Absolute time of a cut-off given as minutes after scenario start. */
  cutoffAt(offsetMin: number): number {
    return this.startedAt + offsetMin * 60_000;
  }

  /** Seconds remaining until the cut-off (negative once passed). */
  secondsTo(offsetMin: number): number {
    return Math.round((this.cutoffAt(offsetMin) - this.now()) / 1000);
  }
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
