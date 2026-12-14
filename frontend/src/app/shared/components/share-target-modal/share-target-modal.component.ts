import {
  Component,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PostService } from '../../../core/services/post.service';
import { PwaService } from '../../../core/services/pwa.service';
import { SettingsService } from '../../../core/services/settings.service';
import { TagService } from '../../../core/services/tag.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractUrlFromText, isValidUrl } from '../../../core/utils/url.utils';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME, ParsePreview } from '../../../models/duffle.models';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

type ShareState = 'hidden' | 'ready' | 'saving' | 'success' | 'error';

@Component({
  selector: 'app-share-target-modal',
  standalone: true,
  imports: [BrandLogoComponent, FormsModule],
  template: `
    @if (state() !== 'hidden') {
      <div
        id="shareTargetOverlay"
        class="share-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shareDialogHeading"
        (click)="onOverlayClick($event)">
        <div class="share-dialog share-dialog--wide glass-panel" (click)="$event.stopPropagation()">
          <div class="share-dialog-header">
            <app-brand-logo [size]="22" />
            <span id="shareDialogHeading" class="share-title">rel8 Quick Save</span>
          </div>

          @if (state() === 'ready') {
            <div id="shareReadyState" class="share-state share-state--left">
              <div class="share-preview-box">
                @if (loadingPreview()) {
                  <div class="share-preview-loading">
                    <span class="share-mini-spinner" aria-hidden="true"></span>
                    <span>Fetching link details...</span>
                  </div>
                } @else if (preview(); as prev) {
                  <div class="share-preview-row">
                    @if (prev.thumbnailUrl) {
                      <img [src]="prev.thumbnailUrl" [alt]="prev.title" class="share-preview-thumb" />
                    }
                    <div class="share-preview-meta">
                      <span class="platform-tag share-platform-pill" [class]="prev.platform">{{ prev.platform }}</span>
                      <div class="share-preview-title">{{ prev.title }}</div>
                      <div class="share-preview-url">{{ targetUrl() }}</div>
                    </div>
                  </div>
                } @else {
                  <div class="share-preview-url share-preview-url--plain">{{ targetUrl() }}</div>
                }
              </div>

              @if (duplicatePostId()) {
                <div class="share-already-saved-banner">
                  Already in your clips — update its tags below.
                </div>
              }

              <fieldset class="share-tags-fieldset">
                <legend class="share-tags-legend">
                  <span>Select tags</span>
                  <span class="share-tags-hint">
                    @if (selectedTags().includes(privateTagName)) {
                      (🔒 hidden from Discover Feed)
                    } @else if (selectedTags().length === 0) {
                      (defaults to #{{ settings.defaultTag() }})
                    } @else {
                      ({{ selectedTags().length }} selected)
                    }
                  </span>
                </legend>

                <div class="share-tags-chips" role="group" aria-label="Select tags for shared link">
                  @for (tagName of availableTagNames(); track tagName) {
                    <button
                      type="button"
                      class="tag-pill tag-pill--selectable"
                      [class.default-tag]="tagName === defaultTagName"
                      [class.private-tag]="tagName === privateTagName"
                      [class.active]="selectedTags().includes(tagName)"
                      [attr.aria-pressed]="selectedTags().includes(tagName)"
                      (click)="toggleTag(tagName)">
                      <span>{{ tagName === privateTagName ? '🔒 #' + tagName : '#' + tagName }}</span>
                      @if (selectedTags().includes(tagName)) {
                        <span class="tag-check" aria-hidden="true">✓</span>
                      }
                    </button>
                  }
                </div>

                <div class="share-tag-inline-create">
                  <label for="shareNewTagInput" class="visually-hidden">New tag name</label>
                  <input
                    id="shareNewTagInput"
                    type="text"
                    name="shareNewTagInput"
                    maxlength="40"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    [attr.aria-invalid]="hasNewTagSpaces() ? 'true' : null"
                    [attr.aria-describedby]="hasNewTagSpaces() ? 'shareTagSpaceErr' : null"
                    [ngModel]="newTagName()"
                    (ngModelChange)="newTagName.set($event)"
                    (keydown)="onNewTagKeydown($event)"
                    (keydown.enter)="onNewTagEnter($event)"
                    placeholder="+ New tag..." />
                  <button
                    type="button"
                    class="btn-secondary share-tag-add-btn"
                    [disabled]="creatingTag() || !newTagName().trim() || hasNewTagSpaces()"
                    (click)="createTag()">
                    {{ creatingTag() ? '...' : 'Add' }}
                  </button>
                </div>
                @if (hasNewTagSpaces()) {
                  <span id="shareTagSpaceErr" class="tag-validation-error" role="status">
                    Spaces are not allowed in tags.
                  </span>
                }
              </fieldset>

              <div class="share-ready-actions">
                <button type="button" class="btn btn-secondary" (click)="dismiss()">
                  Cancel
                </button>
                <button
                  id="shareConfirmSaveBtn"
                  type="button"
                  class="btn btn-primary"
                  (click)="confirmSave()">
                  {{ duplicatePostId() ? 'Update Tags' : 'Save Clip' }}
                </button>
              </div>
            </div>
          }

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
              @if (savedTags().length > 0) {
                <div class="share-saved-tags">
                  @for (tag of savedTags(); track tag) {
                    <span
                      class="card-tag-chip card-tag-chip--static"
                      [class.default-tag]="tag === defaultTagName"
                      [class.private-tag]="tag === privateTagName">
                      {{ tag === privateTagName ? '🔒 #' + tag : '#' + tag }}
                    </span>
                  }
                </div>
              }
              @if (openedFromShareQuery()) {
                <div class="share-hint">Returning to your app...</div>
              }
              <button id="shareDoneBtn" type="button" class="btn btn-primary full-width share-done-btn" (click)="dismiss()">
                Done
              </button>
            </div>
          }

          @if (state() === 'error') {
            <div id="shareErrorState" class="share-state">
              @if (needsLogin()) {
                <div class="share-icon-auth" aria-hidden="true">🔒</div>
              } @else {
                <div class="share-icon-error">✕</div>
              }
              <h4 id="shareErrorTitle" [class]="needsLogin() ? 'share-state-heading--auth' : 'share-state-heading--error'">
                {{ errorTitle() }}
              </h4>
              <div id="shareErrorMsg" class="share-error-desc">{{ errorMsg() }}</div>
              <div class="share-error-actions">
                @if (needsLogin()) {
                  <button id="shareSignInBtn" type="button" class="btn btn-primary" (click)="goToSignIn()">
                    Sign In to Save
                  </button>
                  <button id="shareDismissBtn" type="button" class="btn btn-secondary" (click)="dismiss()">
                    Cancel
                  </button>
                } @else {
                  <button id="shareRetryBtn" type="button" class="btn btn-primary" (click)="processShareTarget()">
                    Retry
                  </button>
                  <button id="shareDismissBtn" type="button" class="btn btn-secondary" (click)="dismiss()">
                    Close
                  </button>
                }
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
  private readonly pwa = inject(PwaService);
  readonly settings = inject(SettingsService);
  private readonly tagService = inject(TagService);
  private readonly toast = inject(ToastService);

  readonly defaultTagName = DEFAULT_TAG_NAME;
  readonly privateTagName = PRIVATE_TAG_NAME;
  readonly state = signal<ShareState>('hidden');
  readonly needsLogin = signal<boolean>(false);
  readonly targetUrl = signal<string>('');
  readonly payloadUrl = signal<string>('');
  readonly preview = signal<ParsePreview | null>(null);
  readonly loadingPreview = signal<boolean>(false);
  readonly selectedTags = signal<string[]>([this.settings.defaultTag()]);
  private tagsTouched = false;
  readonly openedFromShareQuery = signal<boolean>(false);
  readonly newTagName = signal<string>('');
  readonly creatingTag = signal<boolean>(false);
  readonly duplicatePostId = signal<number | null>(null);
  readonly savedTitle = signal<string>('');
  readonly savedTags = signal<string[]>([]);
  readonly errorTitle = signal<string>('Could Not Save');
  readonly errorMsg = signal<string>('Failed to save link.');

  readonly hasNewTagSpaces = computed(() =>
    this.tagService.hasWhitespace(this.newTagName())
  );

  readonly availableTagNames = computed(() => {
    const names = new Set<string>([DEFAULT_TAG_NAME, PRIVATE_TAG_NAME]);
    for (const t of this.tagService.tags()) {
      names.add(t.name);
    }
    for (const s of this.selectedTags()) {
      names.add(s);
    }
    return Array.from(names).sort((a, b) => {
      const rankA = a === DEFAULT_TAG_NAME ? 0 : a === PRIVATE_TAG_NAME ? 1 : 2;
      const rankB = b === DEFAULT_TAG_NAME ? 0 : b === PRIVATE_TAG_NAME ? 1 : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.localeCompare(b);
    });
  });

  constructor() {
    effect(() => {
      const pending = this.pwa.pendingShareUrl();
      if (pending && this.auth.isAuthenticated()) {
        this.pwa.pendingShareUrl.set(null);
        this.openedFromShareQuery.set(false);
        void this.openReadyForUrl(pending, pending);
      }
    });

    effect(() => {
      if (
        !this.auth.isAuthenticated() &&
        (this.state() === 'ready' || this.state() === 'saving')
      ) {
        this.switchToLoginRequired(
          'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
          'You have been signed out'
        );
      }
    });
  }

  ngOnInit(): void {
    void this.processShareTarget();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.state() !== 'hidden' && this.state() !== 'saving') {
      this.dismiss();
    }
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && this.state() !== 'saving') {
      this.dismiss();
    }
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

    this.openedFromShareQuery.set(true);
    const payload = rawText && rawText.includes('http') ? rawText : validUrl;
    await this.openReadyForUrl(validUrl, payload);
  }

  private async openReadyForUrl(validUrl: string, payload: string): Promise<void> {
    this.targetUrl.set(validUrl);
    this.payloadUrl.set(payload);
    this.preview.set(null);
    this.duplicatePostId.set(null);
    this.needsLogin.set(false);
    this.tagsTouched = false;
    this.selectedTags.set([this.settings.defaultTag()]);
    this.newTagName.set('');

    const hadToken = Boolean(this.auth.token());
    if (!this.auth.ensureValidSession(false)) {
      const wasSignedOut = hadToken || Boolean(this.auth.sessionExpiredNotice());
      this.switchToLoginRequired(
        wasSignedOut
          ? 'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen right away.'
          : 'Sign in once with your email — your shared link will open right back up with tag options.',
        wasSignedOut ? 'You have been signed out' : 'Sign in to save this link'
      );
      return;
    }

    this.state.set('ready');
    void this.tagService.fetchTags();
    void this.settings.fetchSettings().then((preferredDefault) => {
      if (!this.tagsTouched && !this.duplicatePostId()) {
        this.selectedTags.set([preferredDefault]);
      }
    });
    void this.loadSharePreview(validUrl);
  }

  goToSignIn(): void {
    this.state.set('hidden');
    this.clearQueryParams();
  }

  private async loadSharePreview(url: string): Promise<void> {
    this.loadingPreview.set(true);
    const parsed = await this.postService.parsePreview(url);
    this.loadingPreview.set(false);
    if (!parsed) return;

    this.preview.set(parsed);
    if (parsed.alreadySavedByYou) {
      await this.ensureExistingPostMatch(parsed.url || url);
    }
  }

  private async ensureExistingPostMatch(targetUrl: string): Promise<void> {
    if (this.postService.posts().length === 0) {
      await this.postService.fetchPosts();
    }
    const existing = this.postService.posts().find(
      (p) => p.url === targetUrl || p.url === this.targetUrl()
    );
    if (existing) {
      this.duplicatePostId.set(existing.id);
      const existingTags =
        existing.tags && existing.tags.length > 0 ? existing.tags : [DEFAULT_TAG_NAME];
      this.selectedTags.set([...existingTags]);
    }
  }

  toggleTag(tagName: string): void {
    this.tagsTouched = true;
    this.selectedTags.update((current) =>
      current.includes(tagName)
        ? current.filter((t) => t !== tagName)
        : [...current, tagName]
    );
  }

  onNewTagKeydown(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.key === ' ') {
      kbEvent.preventDefault();
    }
  }

  onNewTagEnter(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.isComposing) return;
    event.preventDefault();
    void this.createTag();
  }

  async createTag(): Promise<void> {
    const raw = this.newTagName();
    if (!raw.trim() || this.creatingTag()) return;
    if (this.tagService.hasWhitespace(raw)) {
      this.toast.show('Tags cannot contain spaces', 'error');
      return;
    }

    this.creatingTag.set(true);
    const res = await this.tagService.createTag(raw);
    this.creatingTag.set(false);

    if (res.status === 'ok') {
      this.tagsTouched = true;
      this.newTagName.set('');
      if (!this.selectedTags().includes(res.tag.name)) {
        this.selectedTags.update((list) => [...list, res.tag.name]);
      }
    } else if (res.status === 'duplicate' && res.tag) {
      this.tagsTouched = true;
      this.newTagName.set('');
      if (!this.selectedTags().includes(res.tag.name)) {
        this.selectedTags.update((list) => [...list, res.tag!.name]);
      }
    } else if ((res.status === 'error' && res.authExpired) || !this.auth.isAuthenticated()) {
      this.switchToLoginRequired(
        'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
        'You have been signed out'
      );
    } else {
      this.toast.show(res.error || 'Could not create tag', 'error');
    }
  }

  async confirmSave(): Promise<void> {
    if (this.state() !== 'ready') return;
    if (!this.auth.ensureValidSession(false)) {
      this.switchToLoginRequired(
        'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
        'You have been signed out'
      );
      return;
    }

    const tagsToSave =
      this.selectedTags().length > 0
        ? this.selectedTags()
        : [this.settings.defaultTag()];
    this.state.set('saving');

    const existingId = this.duplicatePostId();
    if (existingId !== null) {
      const updateRes = await this.postService.updatePostTags(existingId, tagsToSave);
      if (updateRes.status === 'ok') {
        this.finishSaveSuccess(updateRes.post.title, updateRes.post.tags ?? tagsToSave);
      } else if (updateRes.authExpired || !this.auth.isAuthenticated()) {
        this.switchToLoginRequired(
          'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
          'You have been signed out'
        );
      } else {
        this.errorTitle.set('Update Failed');
        this.errorMsg.set(updateRes.error);
        this.state.set('error');
      }
      return;
    }

    const result = await this.postService.savePost(this.payloadUrl(), tagsToSave);
    if (result.status === 'ok') {
      this.finishSaveSuccess(result.post.title, result.post.tags ?? tagsToSave);
    } else if (result.status === 'duplicate' && result.existingPostId) {
      const updateRes = await this.postService.updatePostTags(
        result.existingPostId,
        tagsToSave
      );
      if (updateRes.status === 'ok') {
        this.finishSaveSuccess(updateRes.post.title, updateRes.post.tags ?? tagsToSave);
      } else if (updateRes.authExpired || !this.auth.isAuthenticated()) {
        this.switchToLoginRequired(
          'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
          'You have been signed out'
        );
      } else {
        this.errorTitle.set('Already Saved');
        this.errorMsg.set(result.error);
        this.state.set('error');
      }
    } else if ((result.status === 'error' && result.authExpired) || !this.auth.isAuthenticated()) {
      this.switchToLoginRequired(
        'Your session expired and you were signed out. Sign in once with your email — your shared link will reopen automatically.',
        'You have been signed out'
      );
    } else {
      this.errorTitle.set('Save Failed');
      this.errorMsg.set(result.error || 'Failed to save post.');
      this.state.set('error');
    }
  }

  private switchToLoginRequired(message: string, title = 'You have been signed out'): void {
    const url = this.targetUrl();
    if (url) {
      this.pwa.savePendingShareUrl(url);
    }
    this.needsLogin.set(true);
    this.errorTitle.set(title);
    this.errorMsg.set(message);
    this.state.set('error');
  }

  private finishSaveSuccess(title: string, tags: string[]): void {
    this.savedTitle.set(title);
    this.savedTags.set(tags);
    this.state.set('success');
    if (this.openedFromShareQuery()) {
      setTimeout(() => this.closeShareWindow(), 900);
    } else {
      setTimeout(() => this.dismiss(), 1100);
    }
  }

  dismiss(): void {
    if (this.openedFromShareQuery()) {
      this.closeShareWindow();
      setTimeout(() => {
        this.state.set('hidden');
        this.clearQueryParams();
      }, 300);
    } else {
      this.state.set('hidden');
    }
  }

  openFullLibrary(): void {
    this.state.set('hidden');
    this.clearQueryParams();
    if (this.auth.isAuthenticated()) {
      void this.postService.fetchPostsPaged({ reset: true });
      void this.tagService.fetchTags();
    }
  }

  private closeShareWindow(): void {
    if (typeof window === 'undefined' || !this.openedFromShareQuery()) return;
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
