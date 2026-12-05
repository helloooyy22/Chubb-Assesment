import { TestBed } from '@angular/core/testing';
import { StatusChip } from './status-chip';

describe('StatusChip', () => {
  it('shows the readable label and a status class', async () => {
    const fixture = TestBed.createComponent(StatusChip);
    fixture.componentRef.setInput('status', 'AWAITING_INFO');
    await fixture.whenStable();
    const chip: HTMLElement = fixture.nativeElement.querySelector('mat-chip');
    expect(chip.textContent?.trim()).toBe('Awaiting info');
    expect(chip.classList).toContain('s-awaiting_info');
  });
});
