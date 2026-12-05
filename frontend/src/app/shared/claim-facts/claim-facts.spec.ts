import { TestBed } from '@angular/core/testing';
import { claimDetail } from '../../testing/fixtures';
import { ClaimFacts } from './claim-facts';

describe('ClaimFacts', () => {
  it('shows the reference, claimed amount and info-request history', async () => {
    const at = new Date().toISOString();
    const fixture = TestBed.createComponent(ClaimFacts);
    fixture.componentRef.setInput('claim', claimDetail({
      infoRequests: [{ id: 'r-1', question: 'Any photos?', requestedByName: 'Priya Nair', requestedAt: at, response: 'Attached', respondedAt: at }],
    }));
    await fixture.whenStable();
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('CLM-SG-000001');
    expect(text).toContain('4,200.00');
    expect(text).toContain('Any photos?');
    expect(text).toContain('Attached');
  });
});
