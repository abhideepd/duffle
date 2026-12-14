import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthResponse } from '../../models/duffle.models';
import { extractUsername, getApiBase } from '../utils/url.utils';
import { ToastService } from './toast.service';

const TOKEN_KEY = 'duffle_token';
const EMAIL_KEY = 'duffle_email';
const MAX_TIMEOUT_MS = 2_147_483_647;
const DEFAULT_EXPIRED_MESSAGE = 'Your session expired. Please sign in again.';

function getJwtExpiryMs(token: string | null): number | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string | null): boolean {
  const expMs = getJwtExpiryMs(token);
  return expMs !== null && Date.now() >= expMs;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiBase = getApiBase();
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  readonly token = signal<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
  );
  readonly userEmail = signal<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem(EMAIL_KEY) : null
  );
  readonly sessionExpiredNotice = signal<string | null>(null);

  readonly isAuthenticated = computed(() => Boolean(this.token()));
  readonly username = computed(() => extractUsername(this.userEmail()));
  readonly userInitial = computed(() => {
    const name = this.username();
    return name ? name.charAt(0).toUpperCase() : 'U';
  });

  constructor() {
    const initialToken = this.token();
    if (initialToken) {
      if (isJwtExpired(initialToken)) {
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        if (!isOffline) {
          this.handleSessionExpired(DEFAULT_EXPIRED_MESSAGE, false);
        }
      } else {
        this.scheduleExpiryCheck(initialToken);
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === TOKEN_KEY) {
          const nextToken = event.newValue;
          if (!nextToken) {
            this.clearExpiryTimer();
            this.token.set(null);
            this.userEmail.set(null);
            this.sessionExpiredNotice.set('You were signed out in another tab.');
          } else {
            this.token.set(nextToken);
            this.userEmail.set(localStorage.getItem(EMAIL_KEY));
            this.sessionExpiredNotice.set(null);
            this.scheduleExpiryCheck(nextToken);
          }
        } else if (event.key === EMAIL_KEY) {
          this.userEmail.set(event.newValue);
        }
      });

      window.addEventListener('focus', () => {
        this.ensureValidSession(true);
      });

      window.addEventListener('online', () => {
        this.ensureValidSession(false);
      });

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            this.ensureValidSession(true);
          }
        });
      }
    }
  }

  async requestOtp(email: string): Promise<{ ok: boolean; error?: string }> {
    try {
      await firstValueFrom(
        this.http.post<Record<string, unknown>>(`${this.apiBase}/auth/otp/request`, { email })
      );
      return { ok: true };
    } catch (err: any) {
      const msg = err?.error?.error || err?.error?.message || 'Failed to send OTP';
      return { ok: false, error: msg };
    }
  }

  async verifyOtp(email: string, code: string): Promise<{ ok: boolean; data?: AuthResponse; error?: string }> {
    try {
      const data = await firstValueFrom(
        this.http.post<AuthResponse>(`${this.apiBase}/auth/otp/verify`, { email, code })
      );
      if (data?.token) {
        this.setSession(data.token, data.email || email);
        return { ok: true, data };
      }
      return { ok: false, error: 'Invalid OTP code' };
    } catch (err: any) {
      const msg = err?.error?.error || err?.error?.message || 'Invalid OTP code';
      return { ok: false, error: msg };
    }
  }

  setSession(token: string, email: string): void {
    this.sessionExpiredNotice.set(null);
    this.token.set(token);
    this.userEmail.set(email);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(EMAIL_KEY, email);
    }
    this.scheduleExpiryCheck(token);
  }

  ensureValidSession(allowOffline = false): boolean {
    const current = this.token();
    if (!current) return false;
    if (!isJwtExpired(current)) return true;
    if (allowOffline && typeof navigator !== 'undefined' && !navigator.onLine) {
      return true;
    }
    this.handleSessionExpired();
    return false;
  }

  handleSessionExpired(message = DEFAULT_EXPIRED_MESSAGE, showToast = true): void {
    const hadSession = Boolean(this.token());
    this.clearExpiryTimer();
    this.token.set(null);
    this.userEmail.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(EMAIL_KEY);
    }
    const alreadyNoticed = Boolean(this.sessionExpiredNotice());
    this.sessionExpiredNotice.set(message);
    if (showToast && (hadSession || !alreadyNoticed)) {
      this.toast.show(message, 'error');
    }
  }

  logout(showToastMessage = true): void {
    this.clearExpiryTimer();
    this.sessionExpiredNotice.set(null);
    this.token.set(null);
    this.userEmail.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(EMAIL_KEY);
    }
    if (showToastMessage) {
      this.toast.show('Logged out', 'success');
    }
  }

  private scheduleExpiryCheck(token: string): void {
    this.clearExpiryTimer();
    if (typeof window === 'undefined') return;
    const expMs = getJwtExpiryMs(token);
    if (expMs === null) return;
    const remaining = expMs - Date.now();
    if (remaining <= 0) {
      this.ensureValidSession(true);
      return;
    }
    const delay = Math.min(remaining + 250, MAX_TIMEOUT_MS);
    this.expiryTimer = setTimeout(() => {
      if (isJwtExpired(this.token())) {
        this.ensureValidSession(true);
      } else if (this.token()) {
        this.scheduleExpiryCheck(this.token()!);
      }
    }, delay);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}

