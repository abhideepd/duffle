import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PostService } from '../../../core/services/post.service';
import { PwaService } from '../../../core/services/pwa.service';
import { ThemeService } from '../../../core/services/theme.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent],
  template: `
    <header class="app-header">
      <div class="header-container">
        <div class="brand">
          @if (mode === 'home') {
            <app-brand-logo />
            <span class="brand-title">rel8</span>
          } @else {
            <a routerLink="/" class="brand-link">
              <app-brand-logo />
              <span class="brand-title">rel8</span>
            </a>
          }
        </div>

        <div class="header-actions">
          <button
            type="button"
            id="themeToggleBtn"
            class="theme-toggle-btn"
            [attr.aria-label]="theme.isLightMode() ? 'Switch to dark mode' : 'Switch to light mode'"
            [title]="theme.isLightMode() ? 'Switch to dark mode' : 'Switch to light mode'"
            (click)="theme.toggleLightDark()">
            @if (theme.isLightMode()) {
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
            } @else {
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            }
          </button>

          @if (mode === 'home') {
            @if (!pwa.isPwaMode()) {
              <a routerLink="/install" id="installPwaBtn" class="btn btn-secondary install-header-btn" title="Install rel8 for 1-tap Share menu & offline access" aria-label="Set up 1-tap Share and install app">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                  <polyline points="16 6 12 2 8 6"></polyline>
                  <line x1="12" y1="2" x2="12" y2="15"></line>
                </svg>
                <span>Get Share App</span>
              </a>
            }

            @if (postService.isOffline()) {
              <div id="offlineBadge" class="offline-badge">
                <span class="status-dot"></span> Offline Mode (Cached 50 Posts)
              </div>
            }

            <a
              routerLink="/settings"
              id="settingsHeaderBtn"
              class="theme-toggle-btn settings-header-btn"
              title="Settings &amp; Configuration"
              aria-label="Open settings and configuration">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </a>
          } @else if (mode === 'profile' || mode === 'settings') {
            <a routerLink="/" class="back-to-app-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
              <span>Back to My Clips</span>
            </a>
          } @else if (mode === 'install') {
            <a routerLink="/" class="btn btn-secondary header-back-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
              <span>Back to App</span>
            </a>
          }

          @if (mode !== 'install' && auth.isAuthenticated()) {
            <div id="userPill" class="user-pill" [title]="auth.userEmail() ? 'Logged in as ' + auth.userEmail() : 'Account profile'">
              <div class="user-avatar" id="userAvatar">{{ auth.userInitial() }}</div>
              <div class="user-meta">
                <span id="userNameLabel" class="user-username">&#64;{{ auth.username() }}</span>
                @if (mode === 'home' && !pwa.isPwaMode() && auth.userEmail()) {
                  <span id="userEmailLabel" class="user-email-sub">{{ auth.userEmail() }}</span>
                }
              </div>
              @if (mode === 'home') {
                <button id="logoutBtn" class="icon-btn" title="Logout" type="button" (click)="logout.emit()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                    <polyline points="16 17 21 12 16 7"></polyline>
                    <line x1="21" y1="12" x2="9" y2="12"></line>
                  </svg>
                </button>
              }
            </div>
          } @else if (mode !== 'install') {
            @if (mode === 'home') {
              <div id="signedOutHeaderPill" class="signed-out-pill" role="status" title="You are currently signed out">
                <span class="signed-out-dot" aria-hidden="true"></span>
                <span>Signed out</span>
              </div>
            } @else {
              <a routerLink="/" id="signedOutHeaderPill" class="signed-out-pill signed-out-pill--link" title="Sign in to save clips">
                <span class="signed-out-dot" aria-hidden="true"></span>
                <span>Signed out · Sign in</span>
              </a>
            }
          }
        </div>
      </div>
    </header>
  `
})
export class HeaderComponent {
  @Input() mode: 'home' | 'profile' | 'install' | 'settings' = 'home';
  @Output() readonly logout = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  readonly postService = inject(PostService);
  readonly pwa = inject(PwaService);
  readonly theme = inject(ThemeService);
}
