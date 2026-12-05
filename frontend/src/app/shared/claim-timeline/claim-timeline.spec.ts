import { TestBed } from '@angular/core/testing';
import { ClaimTimeline } from './claim-timeline';

describe('ClaimTimeline', () => {
  it('renders one entry per history row, with the reason when present', async () => {
    const at = new Date().toISOString();
    const fixture = TestBed.createComponent(ClaimTimeline);
    fixture.componentRef.setInput('history', [
      { fromStatus: null, toStatus: 'SUBMITTED', actorName: 'Alex Tan', reason: null, at },
      { fromStatus: 'UNDER_REVIEW', toStatus: 'AWAITING_INFO', actorName: 'Priya Nair', reason: 'Send photos', at },
    ]);
    await fixture.whenStable();
    const items = fixture.nativeElement.querySelectorAll('li');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Alex Tan');
    expect(items[1].querySelector('.reason').textContent).toContain('Send photos');
  });
});
