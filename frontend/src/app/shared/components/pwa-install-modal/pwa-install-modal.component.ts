import { Component, HostListener, inject } from '@angular/core';
import { PwaService, UserPlatform } from '../../../core/services/pwa.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-pwa-install-modal',
  standalone: true,
  imports: [BrandLogoComponent],
  template: `
    @if (pwa.installModalOpen()) {
      <div id="pwaInstallModal" class="share-overlay" (click)="onBackdropClick($event)">
        <div class="install-dialog glass-panel">
          <div class="install-dialog-header">
            <div class="install-dialog-brand">
              <app-brand-logo [size]="18" [compact]="true" />
              <h3 class="install-dialog-title">Install rel8</h3>
            </div>
            <button id="closeInstallModalBtn" type="button" class="icon-btn" title="Close" (click)="close()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <p class="install-dialog-subtitle">
            Install rel8 for instant offline access and direct link saving from Reddit, Instagram, and Facebook via your device's Share menu.
          </p>

          <div class="install-tabs">
            <button type="button" class="install-tab-btn" [class.active]="pwa.installModalTab() === 'ios'" (click)="selectTab('ios')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
              </svg>
              <span>iOS / Safari</span>
            </button>
            <button type="button" class="install-tab-btn" [class.active]="pwa.installModalTab() === 'android'" (click)="selectTab('android')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              <span>Android</span>
            </button>
            <button type="button" class="install-tab-btn" [class.active]="pwa.installModalTab() === 'desktop'" (click)="selectTab('desktop')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
              <span>Desktop</span>
            </button>
          </div>

          @if (pwa.installModalTab() === 'ios') {
            <div class="install-tab-content">
              <div class="install-steps-list">
                <div class="install-step-item">
                  <div class="install-step-num">1</div>
                  <div class="install-step-text">
                    Tap the <strong>Share</strong> button (
                    <svg class="inline-share-svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                      <polyline points="16 6 12 2 8 6"></polyline>
                      <line x1="12" y1="2" x2="12" y2="15"></line>
                    </svg>
                    ) in Safari's bottom toolbar.
                  </div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">2</div>
                  <div class="install-step-text">Scroll down the menu and tap <strong>Add to Home Screen</strong>.</div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">3</div>
                  <div class="install-step-text">Tap <strong>Add</strong> in the top-right corner. rel8 is now installed!</div>
                </div>
              </div>
            </div>
          }

          @if (pwa.installModalTab() === 'android') {
            <div class="install-tab-content">
              <div class="install-steps-list">
                <div class="install-step-item">
                  <div class="install-step-num">1</div>
                  <div class="install-step-text">Tap the <strong>menu icon (⋮)</strong> in Chrome's top right corner.</div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">2</div>
                  <div class="install-step-text">Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).</div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">3</div>
                  <div class="install-step-text">Confirm <strong>Install</strong> to enable native share saving.</div>
                </div>
              </div>
            </div>
          }

          @if (pwa.installModalTab() === 'desktop') {
            <div class="install-tab-content">
              <div class="install-steps-list">
                <div class="install-step-item">
                  <div class="install-step-num">1</div>
                  <div class="install-step-text">Look for the <strong>Install icon (⊕ or 💻)</strong> on the right side of the address bar.</div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">2</div>
                  <div class="install-step-text">Click <strong>Install</strong> to launch rel8 in a clean desktop window.</div>
                </div>
                <div class="install-step-item">
                  <div class="install-step-num">3</div>
                  <div class="install-step-text"><em>On macOS Safari:</em> Choose <strong>File &gt; Add to Dock...</strong> from the menu bar.</div>
                </div>
              </div>
            </div>
          }

          <button id="dismissInstallModalBtn" type="button" class="btn btn-primary full-width install-dialog-dismiss" (click)="close()">
            Got It
          </button>
        </div>
      </div>
    }
  `
})
export class PwaInstallModalComponent {
  readonly pwa = inject(PwaService);

  selectTab(tab: UserPlatform): void {
    this.pwa.installModalTab.set(tab);
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.pwa.installModalOpen()) {
      this.close();
    }
  }

  close(): void {
    this.pwa.closeInstallModal();
  }
}
