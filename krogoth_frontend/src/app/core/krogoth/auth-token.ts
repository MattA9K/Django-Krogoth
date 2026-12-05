import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { LocalStorage } from '@/app/core/local-storage/local-storage';

const STORAGE_KEY = 'krogoth-token';

/**
 * Holds the Django REST Framework token of the signed-in user. Kept apart from
 * the Auth service so the HTTP interceptor does not depend on HttpClient.
 */
@Injectable({ providedIn: 'root' })
export class AuthToken {
  private storage = inject(LocalStorage);

  readonly value = signal<string | null>(this.storage.getItem(STORAGE_KEY));

  set(token: string): void {
    this.storage.setItem(STORAGE_KEY, token);
    this.value.set(token);
  }

  clear(): void {
    this.storage.removeItem(STORAGE_KEY);
    this.value.set(null);
  }
}

/** True for URLs served by this Django site (relative or same origin). */
export const isSameOrigin = (url: string): boolean => {
  if (url.startsWith('/')) {
    return !url.startsWith('//');
  }
  return url.startsWith(`${location.origin}/`);
};

/**
 * Sends "Authorization: Token <key>" with every request to this site. If Django
 * rejects the token (deleted, or the user was deactivated), the token is
 * forgotten and the request is retried anonymously, because DRF answers 401 to
 * an invalid token even on public endpoints.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthToken);
  const key = token.value();

  if (!key || !isSameOrigin(req.url) || req.headers.has('Authorization')) {
    return next(req);
  }

  return next(
    req.clone({ setHeaders: { Authorization: `Token ${key}` } })
  ).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        token.value() === key
      ) {
        token.clear();
        return next(req);
      }
      return throwError(() => error);
    })
  );
};
