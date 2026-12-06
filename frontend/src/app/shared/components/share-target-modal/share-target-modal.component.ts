import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PostService } from '../../../core/services/post.service';
import { extractUrlFromText, isValidUrl } from '../../../core/utils/url.utils';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

type ShareState = 'hidden' | 'saving' | 'success' | 'error';

@Component({
  selector: 'app-share-target-modal',
  standalone: true,
  imports: [BrandLogoComponent],
  template: `
    @if (state() !== 'hidden') {
      <div id="shareTargetOverlay" class="share-overlay">
        <div class="share-dialog glass-panel">
          <div class="share-dialog-header">
            <app-brand-logo [size]="22" />
            <span class="share-title">rel8 Quick Save</span>
          </div>

          @if (state() === 'saving') {
            <div id="shareSavingState" class="share-state">
              <div class="share-spinner"></div>
              <h4 class="share-state-heading">Saving to rel8...</h4>
              <div id="shareTargetUrl" class="share-url">{{ targetUrl() }}</div>
            </div>
          }

          @if (state() === 'success') {
            <div id="shareSuccessState" class="share-state">
              <div class="share-icon-check">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </div>
              <h4 class="share-state-heading--success">Saved to rel8!</h4>
              <div id="shareSavedTitle" class="share-post-title">{{ savedTitle() }}</div>
              <div class="share-hint">Returning to your app...</div>
              <button id="shareDoneBtn" type="button" class="btn btn-primary full-width share-done-btn" (click)="dismiss()">
                Done
              </button>
            </div>
          }

          @if (state() === 'error') {
            <div id="shareErrorState" class="share-state">
              <div class="share-icon-error">✕</div>
              <h4 id="shareErrorTitle" class="share-state-heading--error">{{ errorTitle() }}</h4>
              <div id="shareErrorMsg" class="share-error-desc">{{ errorMsg() }}</div>
              <div class="share-error-actions">
                <button id="shareRetryBtn" type="button" class="btn btn-primary" (click)="processShareTarget()">
                  Retry
                </button>
                <button id="shareDismissBtn" type="button" class="btn btn-secondary" (click)="dismiss()">
                  Close
                </button>
              </div>
            </div>
          }

          <div class="share-footer">
            <button id="shareOpenAppBtn" type="button" class="text-link-btn" (click)="openFullLibrary()">
              Open Full Library
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ShareTargetModalComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly postService = inject(PostService);

  readonly state = signal<ShareState>('hidden');
  readonly targetUrl = signal<string>('');
  readonly savedTitle = signal<string>('');
  readonly errorTitle = signal<string>('Could Not Save');
  readonly errorMsg = signal<string>('Failed to save link.');

  ngOnInit(): void {
    void this.processShareTarget();
  }

  async processShareTarget(): Promise<void> {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const rawUrl = params.get('url') || '';
    const rawText = params.get('text') || '';
    const rawTitle = params.get('title') || '';

    let validUrl = extractUrlFromText(rawUrl);
    if (!isValidUrl(validUrl)) validUrl = extractUrlFromText(rawText);
    if (!isValidUrl(validUrl)) validUrl = extractUrlFromText(rawTitle);
    if (!isValidUrl(validUrl)) {
      validUrl = extractUrlFromText(decodeURIComponent(window.location.search));
    }

    if (!isValidUrl(validUrl)) return;

    this.targetUrl.set(validUrl);
    this.state.set('saving');

    if (!this.auth.isAuthenticated()) {
      sessionStorage.setItem('duffle_pending_shared_url', validUrl);
      this.errorTitle.set('Login Required');
      this.errorMsg.set('Please log in to rel8 to save shared posts.');
      this.state.set('error');
      return;
    }

    const payloadUrl = rawText && rawText.includes('http') ? rawText : validUrl;
    const result = await this.postService.savePost(payloadUrl);

    if (result.status === 'ok') {
      this.savedTitle.set(result.post.title);
      this.state.set('success');
      setTimeout(() => this.closeShareWindow(), 900);
    } else {
      this.errorTitle.set('Save Failed');
      this.errorMsg.set(result.error || 'Failed to save post.');
      this.state.set('error');
    }
  }

  dismiss(): void {
    this.closeShareWindow();
    setTimeout(() => {
      this.state.set('hidden');
      this.clearQueryParams();
    }, 300);
  }

  openFullLibrary(): void {
    this.state.set('hidden');
    this.clearQueryParams();
    if (this.auth.isAuthenticated()) {
      void this.postService.fetchPosts();
    }
  }

  private closeShareWindow(): void {
    if (typeof window === 'undefined') return;
    window.close();
    window.history.back();
    setTimeout(() => this.clearQueryParams(), 400);
  }

  private clearQueryParams(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true
    });
  }
}
