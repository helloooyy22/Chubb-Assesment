import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function signInAs(name: string) {
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const demo = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(name))!;
    demo.click();
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    return fixture;
  }

  it('signs in a demo user and goes to their home page', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await signInAs('Alex Tan');
    const req = http.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ email: 'alex.claimant@example.com', password: 'password' });
    req.flush({ token: 't', user: { id: 'u', name: 'Alex Tan', email: 'alex.claimant@example.com', role: 'CLAIMANT', teamId: null, marketCode: null } });
    expect(navigate).toHaveBeenCalledWith('/claimant');
  });

  it('shows a friendly message on 401', async () => {
    const fixture = await signInAs('Alex Tan');
    http.expectOne('/api/v1/auth/login').flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401, detail: 'Bad credentials', instance: '/api/v1/auth/login' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Incorrect email or password.');
  });
});
