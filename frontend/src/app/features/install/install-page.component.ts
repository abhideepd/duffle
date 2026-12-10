import { Component, OnInit, inject, signal } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PwaService } from '../../core/services/pwa.service';
import { ToastService } from '../../core/services/toast.service';
import { copyTextToClipboard } from '../../core/utils/url.utils';
import { PageLayoutComponent } from '../../shared/components/page-layout/page-layout.component';

@Component({
  selector: 'app-install-page',
  standalone: true,
  imports: [RouterLink, PageLayoutComponent],
  template: `
    <app-page-layout mode="install" containerClass="install-page-container">
      <div class="install-hero">
        <div class="install-badge">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          Multi-Platform Sync
        </div>
        <h1 class="install-hero-title">Choose Your rel8 Experience</h1>
        <p class="install-hero-subtitle">
          Clip and organize posts from Reddit, YouTube, Instagram, Facebook, and Twitter/X with 1-tap, across all your devices.
        </p>

        @if (bannerText()) {
          <div id="deviceBanner" class="device-detection-banner">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="16" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
            <span id="deviceBannerText">{{ bannerText() }}</span>
          </div>
        }
      </div>

      <!-- Section 1: Instant Web Apps & Extension -->
      <div class="section-title-wrap">
        <h2 class="section-title">Web Apps &amp; Extensions</h2>
        <span class="section-pill">Available Now</span>
      </div>

      <div class="install-grid">
        <!-- 1. Android Web App -->
        <div class="install-card" [class.highlighted]="highlightedCard() === 'android'" id="cardAndroidWeb">
          <div class="card-top">
            <div class="card-icon-wrap icon-android-web">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="4" y1="18" x2="4" y2="20"></line>
                <line x1="20" y1="18" x2="20" y2="20"></line>
                <circle cx="9" cy="8" r="1"></circle>
                <circle cx="15" cy="8" r="1"></circle>
                <path d="M12 2a8 8 0 0 0-8 8v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a8 8 0 0 0-8-8z"></path>
                <line x1="6" y1="3" x2="8" y2="5"></line>
                <line x1="18" y1="3" x2="16" y2="5"></line>
              </svg>
            </div>
            <span class="card-tag tag-instant">Native Share Menu</span>
          </div>

          <h3 class="card-title">Android Web App</h3>
          <p class="card-desc">
            Add rel8 to your Android home screen via Chrome. Directly integrates with your native system <strong>Share</strong> menu across Reddit, YouTube, Instagram &amp; Facebook.
          </p>

          <ul class="card-features">
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              1-tap share target in all Android apps
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Offline caching for 50 recent bookmarks
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Clean standalone window without address bar
            </li>
          </ul>

          <div class="card-actions">
            <button type="button" id="androidInstallBtn" class="btn-action-primary btn-install-android" (click)="onAndroidInstall()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Install Android Web App</span>
            </button>
            <button type="button" id="toggleAndroidGuideBtn" class="btn-action-secondary" (click)="showAndroidGuide.set(!showAndroidGuide())">
              <span>Show Chrome Install Guide</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
          </div>

          @if (showAndroidGuide()) {
            <div id="androidGuideBox" class="step-guide-box">
              <div class="guide-step">
                <div class="guide-num">1</div>
                <div class="guide-text">Open <strong>rel8.fyi</strong> in Google Chrome on Android.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">2</div>
                <div class="guide-text">Tap the three dots <strong>menu (⋮)</strong> in the top-right corner.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">3</div>
                <div class="guide-text">Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">4</div>
                <div class="guide-text">Confirm install. rel8 will now appear in your Android Share sheet!</div>
              </div>
            </div>
          }
        </div>

        <!-- 2. iOS Web App -->
        <div class="install-card" [class.highlighted]="highlightedCard() === 'ios'" id="cardIosWeb">
          <div class="card-top">
            <div class="card-icon-wrap icon-ios-web">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"></path>
                <path d="M10 2c1 .5 2 2 2 5"></path>
              </svg>
            </div>
            <span class="card-tag tag-instant">1-Tap Share Sheet</span>
          </div>

          <h3 class="card-title">iOS Web App</h3>
          <p class="card-desc">
            Add rel8 to your iPhone/iPad Home Screen in Safari, and connect our 1-tap <strong>Apple Shortcut</strong> to save links directly from Reddit, Safari, YouTube &amp; IG.
          </p>

          <ul class="card-features">
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              1-tap "Save to rel8" in iOS Share Sheet
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Full-screen app experience on iPhone/iPad
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Works on 100% of iPhones running iOS 14+
            </li>
          </ul>

          <div class="card-actions">
            <button type="button" id="toggleIosShortcutBtn" class="btn-action-primary btn-install-ios" (click)="showIosShortcut.set(!showIosShortcut())">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                <polyline points="16 6 12 2 8 6"></polyline>
                <line x1="12" y1="2" x2="12" y2="15"></line>
              </svg>
              <span>Set Up Apple Shortcut</span>
            </button>
            <button type="button" id="toggleIosPwaBtn" class="btn-action-secondary" (click)="showIosPwa.set(!showIosPwa())">
              <span>Safari "Add to Home Screen" Guide</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
          </div>

          @if (showIosShortcut()) {
            <div id="iosShortcutBox" class="step-guide-box">
              <div class="step-guide-heading">Easy 2-Step Share Setup (No Token Needed):</div>
              <div class="guide-step">
                <div class="guide-num">1</div>
                <div class="guide-text">
                  Open Apple <strong>Shortcuts</strong> → tap <strong>+</strong> → name it <strong>Save to rel8</strong> and turn ON <strong>Show in Share Sheet</strong>.
                </div>
              </div>
              <div class="guide-step">
                <div class="guide-num">2</div>
                <div class="guide-text">
                  Add action <strong>Open URLs</strong> and set the URL to:
                  <div class="shortcut-url-copy-row">
                    <code>{{ shareShortcutTemplate }}</code>
                    <button type="button" class="copy-token-btn" (click)="copyShareTemplate()">Copy URL</button>
                  </div>
                  <span class="guide-subnote">Tap inside the URL field and replace <code>URL</code> with the <strong>Shortcut Input</strong> variable. Whenever you share any post, rel8 opens with live preview &amp; tag picker!</span>
                </div>
              </div>

              <button type="button" class="text-link-btn ios-advanced-toggle" (click)="showIosAdvanced.set(!showIosAdvanced())">
                {{ showIosAdvanced() ? 'Hide' : 'Advanced:' }} Silent background save (uses API token)
              </button>

              @if (showIosAdvanced()) {
                <div class="ios-advanced-box">
                  <div class="guide-step">
                    <div class="guide-num">3</div>
                    <div class="guide-text">
                      Instead of <em>Open URLs</em>, add <strong>Get Contents of URL</strong>:
                      <br>• URL: <code>{{ apiPostsUrl }}</code>
                      <br>• Method: <code>POST</code>
                      <br>• Header: <code>Authorization: Bearer [Your Token]</code>
                      <br>• JSON Body: <code>&#123;"url": Shortcut Input&#125;</code>
                    </div>
                  </div>

                  <div id="iosUserTokenContainer" class="token-section">
                    <div class="token-section-label">Your Personal Auth Token (Tap to copy):</div>
                    <div class="token-copy-box">
                      @if (auth.token(); as token) {
                        <span id="iosTokenDisplay" class="token-text">{{ token }}</span>
                        <button type="button" id="copyIosTokenBtn" class="copy-token-btn" (click)="copyToken(token)">Copy</button>
                      } @else {
                        <span id="iosTokenDisplay" class="token-text">
                          <a routerLink="/" class="token-login-link">Log in to rel8</a> to view your token
                        </span>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          }

          @if (showIosPwa()) {
            <div id="iosPwaBox" class="step-guide-box">
              <div class="guide-step">
                <div class="guide-num">1</div>
                <div class="guide-text">Open <strong>rel8.fyi</strong> in Safari on your iPhone.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">2</div>
                <div class="guide-text">
                  Tap the <strong>Share</strong> button (
                  <svg class="inline-share-svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                    <polyline points="16 6 12 2 8 6"></polyline>
                    <line x1="12" y1="2" x2="12" y2="15"></line>
                  </svg>
                  ) in Safari's bottom bar.
                </div>
              </div>
              <div class="guide-step">
                <div class="guide-num">3</div>
                <div class="guide-text">Scroll down and tap <strong>"Add to Home Screen"</strong>.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">4</div>
                <div class="guide-text">Tap <strong>Add</strong>. rel8 is now an app on your home screen!</div>
              </div>
            </div>
          }
        </div>

        <!-- 3. Desktop Web App PWA -->
        <div class="install-card" id="cardDesktopWeb">
          <div class="card-top">
            <div class="card-icon-wrap icon-desktop-web">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </div>
            <span class="card-tag tag-instant">Windows • Mac • Linux</span>
          </div>

          <h3 class="card-title">Desktop Web App PWA</h3>
          <p class="card-desc">
            Install rel8 as a clean standalone desktop app on Windows, macOS, Linux, and Chromebooks with complete offline caching.
          </p>

          <ul class="card-features">
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              No app store download required
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Automatic silent background updates
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Pin directly to your Taskbar or macOS Dock
            </li>
          </ul>

          <div class="card-actions">
            <a [href]="bookmarkletSafeUrl" class="btn-action-primary btn-install-desktop" title="Drag this button to your bookmarks bar" (click)="onBookmarkletClick($event)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>Save to rel8 (Drag to Bookmarks Bar)</span>
            </a>
            <button type="button" id="desktopInstallBtn" class="btn-action-secondary" (click)="onDesktopInstall()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
              <span>Install Desktop Window App</span>
            </button>
            <button type="button" class="btn-action-secondary" (click)="copyBookmarklet()">
              <span>Copy Bookmarklet Code (All Browsers)</span>
            </button>
          </div>

          @if (showDesktopGuide()) {
            <div id="desktopGuideBox" class="step-guide-box">
              <div class="guide-step">
                <div class="guide-num">1</div>
                <div class="guide-text">Look for the <strong>Install icon (⊕ or 💻)</strong> on the right side of the browser address bar.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">2</div>
                <div class="guide-text">Click <strong>Install</strong> to launch rel8 in its own clean window.</div>
              </div>
            </div>
          }
        </div>

        <!-- 4. Chrome Extension -->
        <div class="install-card" [class.highlighted]="highlightedCard() === 'ext'" id="cardExt">
          <div class="card-top">
            <div class="card-icon-wrap icon-ext">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 7V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v3H7a2 2 0 0 0-2 2v3h3a2 2 0 0 1 2 2 2 2 0 0 1-2 2H5v3a2 2 0 0 0 2 2h3v-3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v3h3a2 2 0 0 0 2-2v-3h-3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h3V9a2 2 0 0 0-2-2z"></path>
              </svg>
            </div>
            <span class="card-tag tag-instant">Chrome • Brave • Edge • Arc</span>
          </div>

          <h3 class="card-title">Chrome Extension</h3>
          <p class="card-desc">
            Save any open tab in 1 click right from Chrome, Brave, Edge, or Arc. Automatically extracts post titles, authors, and thumbnails.
          </p>

          <ul class="card-features">
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              1-click toolbar icon save
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Keyboard shortcut: Cmd/Ctrl + Shift + S
            </li>
            <li class="card-feature-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Right-click "Save Link to rel8"
            </li>
          </ul>

          <div class="card-actions">
            <a href="downloads/rel8-extension.zip" download="rel8-extension.zip" id="downloadExtZipBtn" class="btn-action-primary btn-install-ext">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Download Extension (.zip)</span>
            </a>
            <button type="button" id="toggleExtGuideBtn" class="btn-action-secondary" (click)="showExtGuide.set(!showExtGuide())">
              <span>Show 20-Second Install Guide</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
          </div>

          @if (showExtGuide()) {
            <div id="extGuideBox" class="step-guide-box">
              <div class="guide-step">
                <div class="guide-num">1</div>
                <div class="guide-text">Click the button above to download and unzip <strong>rel8-extension.zip</strong>.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">2</div>
                <div class="guide-text">Open Chrome and navigate to <code>chrome://extensions</code>.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">3</div>
                <div class="guide-text">Turn ON <strong>Developer mode</strong> in the top-right corner.</div>
              </div>
              <div class="guide-step">
                <div class="guide-num">4</div>
                <div class="guide-text">Click <strong>Load unpacked</strong> and select the unzipped <code>extension</code> folder.</div>
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Section 2: Native App Store & Play Store Apps (Coming Soon) -->
      <div class="section-title-wrap">
        <h2 class="section-title">Native Mobile Apps</h2>
        <span class="section-pill section-pill--warning">In Development</span>
      </div>

      <div class="install-grid">
        <!-- 5. Android App - Coming Soon -->
        <div class="install-card coming-soon-card" id="cardAndroidNative">
          <div class="card-top">
            <div class="card-icon-wrap icon-android-native">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
            </div>
            <span class="card-tag tag-coming-soon">Coming Soon</span>
          </div>

          <h3 class="card-title">Android App</h3>
          <p class="card-desc">
            Official Google Play Store app and direct standalone APK download with native notifications and home screen quick actions.
          </p>

          <ul class="card-features">
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Google Play Store release
            </li>
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Direct .APK download option
            </li>
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Use the Android Web App in the meantime
            </li>
          </ul>

          <div class="card-actions">
            <div class="btn-action-disabled">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>Coming Soon to Google Play</span>
            </div>
          </div>
        </div>

        <!-- 6. iOS App - Coming Soon -->
        <div class="install-card coming-soon-card" id="cardIosNative">
          <div class="card-top">
            <div class="card-icon-wrap icon-ios-native">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"></path>
                <path d="M10 2c1 .5 2 2 2 5"></path>
              </svg>
            </div>
            <span class="card-tag tag-coming-soon">Coming Soon</span>
          </div>

          <h3 class="card-title">iOS App</h3>
          <p class="card-desc">
            Native Swift app for iPhone and iPad with built-in iOS Share Sheet Extension, Face ID unlock, and interactive Home Screen widgets.
          </p>

          <ul class="card-features">
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Apple App Store &amp; TestFlight release
            </li>
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Native iOS Share Extension
            </li>
            <li class="card-feature-item muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              Use the iOS Web App / Shortcut in the meantime
            </li>
          </ul>

          <div class="card-actions">
            <div class="btn-action-disabled">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>Coming Soon to App Store</span>
            </div>
          </div>
        </div>
      </div>
    </app-page-layout>
  `
})
export class InstallPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pwa = inject(PwaService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly bannerText = signal<string>('');
  readonly highlightedCard = signal<'ios' | 'android' | 'ext' | null>(null);
  readonly showAndroidGuide = signal<boolean>(false);
  readonly showIosShortcut = signal<boolean>(false);
  readonly showIosAdvanced = signal<boolean>(false);
  readonly showIosPwa = signal<boolean>(false);
  readonly showDesktopGuide = signal<boolean>(false);
  readonly showExtGuide = signal<boolean>(false);

  private readonly appOrigin = 'https://www.rel8.fyi';

  readonly shareShortcutTemplate = `${this.appOrigin}/?url=URL`;
  readonly apiPostsUrl = `${this.appOrigin}/api/posts`;
  readonly bookmarkletHref = `javascript:(function(){window.open('${this.appOrigin}/?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title),'_blank');})();`;
  readonly bookmarkletSafeUrl: SafeUrl = this.sanitizer.bypassSecurityTrustUrl(this.bookmarkletHref);

  ngOnInit(): void {
    this.detectPlatform();
  }

  private detectPlatform(): void {
    if (typeof navigator === 'undefined') return;
    const ua = navigator.userAgent || '';
    const platform = this.pwa.detectUserPlatform();

    if (platform === 'ios') {
      this.bannerText.set('Detected Apple iOS device — see iOS Web App & 1-Tap Shortcut below!');
      this.highlightedCard.set('ios');
      this.showIosShortcut.set(true);
    } else if (platform === 'android') {
      this.bannerText.set('Detected Android device — tap "Install Android Web App" for native share menu!');
      this.highlightedCard.set('android');
    } else if (/Chrome|Chromium|Brave|Edg/i.test(ua)) {
      this.bannerText.set('Detected Chrome/Chromium desktop — grab the Extension or Desktop App below!');
      this.highlightedCard.set('ext');
    }
  }

  async onAndroidInstall(): Promise<void> {
    const outcome = await this.pwa.promptInstall();
    if (outcome === 'accepted') {
      this.toast.show('rel8 Android Web App installed successfully!', 'success');
    } else if (outcome === 'unavailable') {
      this.showAndroidGuide.set(!this.showAndroidGuide());
    }
  }

  async onDesktopInstall(): Promise<void> {
    const outcome = await this.pwa.promptInstall();
    if (outcome === 'accepted') {
      this.toast.show('rel8 Desktop App installed!', 'success');
    } else if (outcome === 'unavailable') {
      this.showDesktopGuide.set(!this.showDesktopGuide());
    }
  }

  async copyToken(token: string): Promise<void> {
    const ok = await copyTextToClipboard(token);
    if (ok) {
      this.toast.show('Auth token copied to clipboard!', 'success');
    } else {
      this.toast.show('Please select and copy the token manually', 'info');
    }
  }

  async copyShareTemplate(): Promise<void> {
    const ok = await copyTextToClipboard(this.shareShortcutTemplate);
    if (ok) {
      this.toast.show('Shortcut URL copied! Paste it into Open URLs.', 'success');
    } else {
      this.toast.show('Copy the URL shown above', 'info');
    }
  }

  onBookmarkletClick(event: Event): void {
    event.preventDefault();
    this.toast.show('Drag this button onto your browser Bookmarks Bar (or use Copy Bookmarklet Code)!', 'info');
  }

  async copyBookmarklet(): Promise<void> {
    const ok = await copyTextToClipboard(this.bookmarkletHref);
    if (ok) {
      this.toast.show('Bookmarklet copied! Create a new bookmark and paste it as the URL.', 'success');
    } else {
      this.toast.show('Could not copy bookmarklet code', 'error');
    }
  }
}
