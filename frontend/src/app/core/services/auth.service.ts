import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthResponse } from '../../models/duffle.models';
import { extractUsername, getApiBase } from '../utils/url.utils';
import { ToastService } from './toast.service';

const TOKEN_KEY = 'duffle_token';
const EMAIL_KEY = 'duffle_email';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiBase = getApiBase();

  readonly token = signal<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
  );
  readonly userEmail = signal<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem(EMAIL_KEY) : null
  );

  readonly isAuthenticated = computed(() => Boolean(this.token()));
  readonly username = computed(() => extractUsername(this.userEmail()));
  readonly userInitial = computed(() => {
    const name = this.username();
    return name ? name.charAt(0).toUpperCase() : 'U';
  });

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
    this.token.set(token);
    this.userEmail.set(email);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(EMAIL_KEY, email);
    }
  }

  logout(showToastMessage = true): void {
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
}

