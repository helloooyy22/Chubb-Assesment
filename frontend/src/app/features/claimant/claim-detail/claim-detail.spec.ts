import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { claimDetail, tick } from '../../../testing/fixtures';
import { ClaimDetailPage } from './claim-detail';

describe('ClaimDetailPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  async function open(id = 'c-1') {
    const fixture = TestBed.createComponent(ClaimDetailPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await tick();
    return fixture;
  }

  it('shows the reply box when an info request is open', async () => {
    const at = new Date().toISOString();
    const fixture = await open();
    http.expectOne('/api/v1/claims/c-1').flush(claimDetail({
      status: 'AWAITING_INFO',
      allowedActions: ['RESPOND_INFO'],
      infoRequests: [{ id: 'r-1', question: 'Any photos?', requestedByName: 'Priya Nair', requestedAt: at, response: null, respondedAt: null }],
    }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Information requested');
    expect(fixture.nativeElement.querySelector('textarea')).not.toBeNull();
    fixture.destroy();
  });

  it('shows not found on 404', async () => {
    const fixture = await open('missing');
    http.expectOne('/api/v1/claims/missing').flush(
      { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Claim not found', instance: '/api/v1/claims/missing' },
      { status: 404, statusText: 'Not Found' },
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.toLowerCase()).toContain('not found');
    fixture.destroy();
  });
});
