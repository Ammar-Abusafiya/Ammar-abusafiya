import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, fromEvent, tap, throwError } from 'rxjs';

interface LoginResult {
  token: string;
  expiresAtUtc: string;
}

interface Credentials {
  email: string;
  password: string;
}

interface Session extends LoginResult {
  username: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly storageKey = 'task-management.session';
  private readonly state = signal<Session | null>(this.read());
  readonly current = this.state.asReadonly();

  constructor() {
    fromEvent<StorageEvent>(window, 'storage').pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key !== null && event.key !== this.storageKey) {
        return;
      }
      if (this.read()?.token !== this.state()?.token) {
        // Recreate the route so its forms and task rows belong to the current session.
        window.location.reload();
      }
    });
  }

  login(credentials: Credentials) {
    return this.http.post<LoginResult>('/api/auth/Login', credentials).pipe(
      tap(result => {
        const encoded = result.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
        const claims = JSON.parse(new TextDecoder().decode(bytes)) as { Username: string; Email: string };
        const session = { ...result, username: claims.Username, email: claims.Email };
        try {
          localStorage.setItem(this.storageKey, JSON.stringify(session));
        } catch {
          // Keep the live session when browser storage is unavailable.
        }
        this.state.set(session);
      }),
    );
  }

  signup(credentials: Credentials & { username: string }) {
    return this.http.post('/api/auth/Signup', credentials);
  }

  token(): string | null {
    const session = this.state();
    if (!session || Date.parse(session.expiresAtUtc) <= Date.now()) {
      return null;
    }
    return session.token;
  }

  clear(): void {
    this.state.set(null);
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // The in-memory session is already cleared.
    }
  }

  private read(): Session | null {
    try {
      const stored = localStorage.getItem(this.storageKey);
      const session = stored ? JSON.parse(stored) as Partial<Session> : null;
      if (typeof session?.token === 'string' && typeof session.username === 'string' &&
          typeof session.email === 'string' && typeof session.expiresAtUtc === 'string' &&
          Date.parse(session.expiresAtUtc) > Date.now()) {
        return session as Session;
      }
    } catch {
      // A browser with unavailable storage starts without a saved session.
    }
    return null;
  }
}

export const authGuard: CanActivateFn = () =>
  !!inject(SessionService).token() || inject(Router).createUrlTree(['/login']);

export const guestGuard: CanActivateFn = () =>
  !inject(SessionService).token() || inject(Router).createUrlTree(['/overview']);

export const jwtInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/tasks/')) {
    return next(request);
  }
  const session = inject(SessionService);
  const router = inject(Router);
  const sessionToken = session.current()?.token;
  const token = session.token();
  const authenticated = token
    ? request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })
    : request;
  return next(authenticated).pipe(
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401 && session.current()?.token === sessionToken) {
        session.clear();
        void router.navigate(['/login'], {
          replaceUrl: true,
          queryParams: sessionToken ? { session: 'expired' } : {},
        });
      }
      return throwError(() => error);
    }),
  );
};
