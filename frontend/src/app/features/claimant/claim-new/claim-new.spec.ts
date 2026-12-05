import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ClaimNew } from './claim-new';

describe('ClaimNew', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads policies and does not submit an empty form', async () => {
    const fixture = TestBed.createComponent(ClaimNew);
    fixture.detectChanges();
    http.expectOne('/api/v1/me/policies').flush([]);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('button[type="submit"]').click();
    await fixture.whenStable();
    http.expectNone('/api/v1/claims');
    expect(fixture.nativeElement.textContent).toContain('Select a policy');
  });
});
