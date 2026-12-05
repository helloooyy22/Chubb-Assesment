import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, map, throwError, timer } from 'rxjs';
import { ApiError, MockStore } from './mock-store';

const LATENCY_MS = 300;

/** Serves /api/v1 from memory. Registered only when `environment.useMocks` is true. */
export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/v1')) {
    return next(req);
  }
  const store = inject(MockStore);
  return timer(LATENCY_MS).pipe(
    map(() => store.handle(req)),
    catchError((err: unknown) =>
      err instanceof ApiError
        ? throwError(
            () =>
              new HttpErrorResponse({
                status: err.status,
                url: req.url,
                error: err.toProblem(req.url),
                headers: undefined,
              }),
          )
        : throwError(() => err),
    ),
  );
};
