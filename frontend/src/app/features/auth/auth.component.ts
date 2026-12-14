import { Component, EventEmitter, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { PwaService } from '../../core/services/pwa.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDisplayUrl } from '../../core/utils/url.utils';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section id="authSection" class="auth-section">
      <div class="auth-card glass-panel">
        <div class="auth-header">
          <div class="auth-badge">User Authentication</div>
          <h2>Welcome to rel8</h2>
          <p>Save and organize YouTube videos, Reddit posts, and Tweets with offline access.</p>
        </div>

        @if (auth.sessionExpiredNotice(); as expiredMsg) {
          <div id="sessionExpiredBanner" class="auth-session-expired-banner" role="alert">
            <strong>You have been signed out</strong>
            <span>{{ expiredMsg }}</span>
          </div>
        }

        @if (pendingShareDisplay(); as pendingUrl) {
          <div class="auth-pending-share-banner" role="status">
            <strong>Shared link ready to save</strong>
            <span>Sign in below to tag &amp; save <code>{{ pendingUrl }}</code></span>
          </div>
        }

        @if (step() === 'email') {
          <form id="emailForm" class="auth-form" (ngSubmit)="onRequestOtp()">
            <div class="input-group">
              <label for="emailInput">Email Address</label>
              <input
                type="email"
                id="emailInput"
                name="email"
                [(ngModel)]="email"
                placeholder="name@example.com"
                required
                autocomplete="email" />
            </div>
            <button type="submit" id="sendOtpBtn" class="btn btn-primary" [disabled]="sendingOtp()">
              @if (sendingOtp()) {
                <span>Sending...</span>
              } @else {
                <span>Send OTP Code</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              }
            </button>
          </form>
        } @else {
          <form id="otpForm" class="auth-form" (ngSubmit)="onVerifyOtp()">
            <div class="input-group">
              <div class="label-row">
                <label for="otpInput">Enter 6-Digit OTP</label>
                <button type="button" id="changeEmailBtn" class="text-link" (click)="resetView()">Change email</button>
              </div>
              <input
                type="text"
                id="otpInput"
                name="otp"
                [(ngModel)]="otp"
                placeholder="123456"
                maxlength="6"
                pattern="[0-9]{6}"
                required
                autocomplete="one-time-code" />
            </div>
            <button type="submit" id="verifyOtpBtn" class="btn btn-primary" [disabled]="verifyingOtp()">
              @if (verifyingOtp()) {
                <span>Verifying...</span>
              } @else {
                <span>Verify &amp; Continue</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              }
            </button>
          </form>
        }
      </div>
    </section>
  `
})
export class AuthComponent {
  @Output() readonly authenticated = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  private readonly pwa = inject(PwaService);
  private readonly toast = inject(ToastService);

  readonly pendingShareDisplay = computed(() => {
    const raw = this.pwa.peekPendingShareUrl();
    return raw ? formatDisplayUrl(raw, 44) : '';
  });

  email = '';
  otp = '';
  readonly step = signal<'email' | 'otp'>('email');
  readonly sendingOtp = signal<boolean>(false);
  readonly verifyingOtp = signal<boolean>(false);

  async onRequestOtp(): Promise<void> {
    const trimmed = this.email.trim();
    if (!trimmed) return;

    this.sendingOtp.set(true);
    const res = await this.auth.requestOtp(trimmed);
    this.sendingOtp.set(false);

    if (res.ok) {
      this.toast.show('OTP sent to your email!', 'success');
      this.step.set('otp');
    } else {
      this.toast.show(res.error || 'Failed to send OTP', 'error');
    }
  }

  async onVerifyOtp(): Promise<void> {
    const trimmedEmail = this.email.trim();
    const trimmedOtp = this.otp.trim();
    if (!trimmedEmail || !trimmedOtp) return;

    this.verifyingOtp.set(true);
    const res = await this.auth.verifyOtp(trimmedEmail, trimmedOtp);
    this.verifyingOtp.set(false);

    if (res.ok) {
      this.toast.show('Authenticated successfully!', 'success');
      this.authenticated.emit();
    } else {
      this.toast.show(res.error || 'Invalid OTP code', 'error');
    }
  }

  resetView(): void {
    this.otp = '';
    this.step.set('email');
  }
}

