import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ActionDialog, ActionDialogData } from './action-dialog';

describe('ActionDialog', () => {
  function create(data: ActionDialogData) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    return { fixture: TestBed.createComponent(ActionDialog), close };
  }

  it('closes with the trimmed value', async () => {
    const { fixture, close } = create({ title: 'Reject', label: 'Reason', kind: 'text', submitLabel: 'Reject', initial: '  Duplicate claim  ', min: 5, max: 500 });
    await fixture.whenStable();
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    expect(close).toHaveBeenCalledWith('Duplicate claim');
  });

  it('does not close with an invalid amount', async () => {
    const { fixture, close } = create({ title: 'Reserve', label: 'Amount', kind: 'amount', submitLabel: 'Set', initial: '12.345' });
    await fixture.whenStable();
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    await fixture.whenStable();
    expect(close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('at most 2 decimals');
  });
});
