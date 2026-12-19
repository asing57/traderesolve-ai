import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface DecisionDialogData {
  action: 'approve' | 'reject' | 'resolve';
  tradeId: string;
  recommendation: string;
  team: string;
}

const COPY = {
  approve: { title: 'Approve recommendation', button: 'Approve', label: 'Comment (optional)' },
  reject: { title: 'Reject recommendation', button: 'Reject', label: 'Reason for rejecting (required)' },
  resolve: { title: 'Mark as resolved', button: 'Mark resolved', label: 'How was it resolved? (optional)' },
};

/** Confirms a human decision. Returns the comment, or undefined if cancelled. */
@Component({
  selector: 'app-decision-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ copy.title }}</h2>
    <mat-dialog-content>
      <p class="trade"><span class="code">{{ data.tradeId }}</span>, {{ data.team }}</p>
      <p class="rec">{{ data.recommendation }}</p>
      <mat-form-field appearance="outline" class="full">
        <mat-label>{{ copy.label }}</mat-label>
        <textarea matInput rows="3" maxlength="1000" [value]="comment()" (input)="comment.set($any($event.target).value)" cdkFocusInitial></textarea>
        @if (needsReason() && touched()) { <mat-error>Enter a reason before rejecting.</mat-error> }
      </mat-form-field>
      <p class="note">
        <span class="material-symbols-outlined" aria-hidden="true">shield</span>
        This updates only the local prototype. No instruction is sent to any bank, market or settlement system.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancel</button>
      <button mat-flat-button type="button" [class.danger]="data.action === 'reject'" (click)="confirm()">{{ copy.button }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .trade { margin: 0 0 .35rem; color: var(--mist); font-size: var(--fs-sm); .code { color: var(--signal); } }
    .rec { margin: 0 0 1rem; color: var(--ice); }
    .full { width: 100%; }
    .note { display: flex; gap: .5rem; align-items: flex-start; margin: .25rem 0 0; font-size: var(--fs-xs); color: var(--sev-medium);
      .material-symbols-outlined { font-size: 16px; } }
    .danger { --mat-button-filled-container-color: var(--sev-critical); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecisionDialogComponent {
  protected readonly data = inject<DecisionDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<DecisionDialogComponent, string>);
  protected readonly copy = COPY[this.data.action];
  protected readonly comment = signal('');
  protected readonly touched = signal(false);
  protected readonly needsReason = () => this.data.action === 'reject' && !this.comment().trim();

  confirm(): void {
    this.touched.set(true);
    if (this.needsReason()) return;
    this.ref.close(this.comment().trim());
  }
}
