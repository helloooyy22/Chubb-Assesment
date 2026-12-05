import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { positiveAmount } from '../../shared/validators';

export interface ActionDialogData {
  title: string;
  label: string;
  kind: 'amount' | 'text';
  submitLabel: string;
  initial?: string;
  currency?: string;
  min?: number;
  max?: number;
}

/** One small dialog for every command that needs a single value. Closes with the entered string. */
@Component({
  selector: 'app-action-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <mat-form-field class="full">
          <mat-label>{{ data.label }}</mat-label>
          @if (data.kind === 'amount') {
            <input matInput inputmode="decimal" formControlName="value" cdkFocusInitial />
            @if (data.currency) {
              <span matTextSuffix>{{ data.currency }}</span>
            }
          } @else {
            <textarea matInput rows="4" formControlName="value" [maxlength]="data.max ?? 1000" cdkFocusInitial></textarea>
          }
          @if (control.errors) {
            <mat-error>{{ data.kind === 'amount' ? 'Enter an amount above 0 with at most 2 decimals' : 'Enter ' + data.min + ' to ' + data.max + ' characters' }}</mat-error>
          }
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">{{ data.submitLabel }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.full { width: 100%; min-width: 360px; }`,
})
export class ActionDialog {
  protected readonly data = inject<ActionDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ActionDialog, string>>(MatDialogRef);

  protected readonly control = new FormControl(this.data.initial ?? '', {
    nonNullable: true,
    validators:
      this.data.kind === 'amount'
        ? [Validators.required, positiveAmount]
        : [Validators.required, Validators.minLength(this.data.min ?? 1), Validators.maxLength(this.data.max ?? 1000)],
  });

  // Wrapped in a group so the form's ngSubmit is handled by Angular and never submits natively.
  protected readonly form = new FormGroup({ value: this.control });

  protected submit(): void {
    if (this.control.invalid) {
      this.control.markAsTouched();
      return;
    }
    this.ref.close(this.control.value.trim());
  }
}
