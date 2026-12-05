import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { positiveAmount } from '../../../shared/validators';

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
  templateUrl: './action-dialog.html',
  styleUrl: './action-dialog.scss',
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
