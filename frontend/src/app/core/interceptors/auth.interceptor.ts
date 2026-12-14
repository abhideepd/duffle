import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export function isAuthHttpFailure(err: unknown): boolean {
  if (!(err instanceof HttpErrorResponse)) return false;
  if (err.status === 401) return true;
  // Backwards-compatibility: Spring Security's default entry point returns 403 with an empty body
  return err.status === 403 && !err.error?.error;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();
  const isApiRequest = req.url.includes('/api/');
  const isAuthEndpoint = req.url.includes('/api/auth/');

  const handledReq =
    token && isApiRequest
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        })
      : req;

  return next(handledReq).pipe(
    catchError((err: unknown) => {
      if (isApiRequest && !isAuthEndpoint && isAuthHttpFailure(err)) {
        authService.handleSessionExpired();
      }
      return throwError(() => err);
    })
  );
};

