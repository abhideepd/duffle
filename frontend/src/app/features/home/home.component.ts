import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { PwaService } from '../../core/services/pwa.service';
import { SettingsService } from '../../core/services/settings.service';
import { TagService } from '../../core/services/tag.service';
import { ToastService } from '../../core/services/toast.service';
import { extractUrlFromText, formatDisplayUrl, isValidUrl } from '../../core/utils/url.utils';
import {
  DEFAULT_TAG_NAME,
  FilterValue,
  PRIVATE_TAG_NAME,
  ParsePreview,
  PostItem,
  TagFilterValue
} from '../../models/duffle.models';
import { FilterBarComponent, TagFilterOption } from '../../shared/components/filter-bar/filter-bar.component';
import { PageLayoutComponent } from '../../shared/components/page-layout/page-layout.component';
import { PostCardComponent } from '../../shared/components/post-card/post-card.component';
import { PwaInstallModalComponent } from '../../shared/components/pwa-install-modal/pwa-install-modal.component';
import { ShareTargetModalComponent } from '../../shared/components/share-target-modal/share-target-modal.component';
import { TagDialogComponent, TagDialogMode } from '../../shared/components/tag-dialog/tag-dialog.component';
import { AuthComponent } from '../auth/auth.component';
import { DiscoverFeedComponent } from '../discover/discover-feed.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    PageLayoutComponent,
    AuthComponent,
    FilterBarComponent,
    PostCardComponent,
    DiscoverFeedComponent,
    ShareTargetModalComponent,
    PwaInstallModalComponent,
    TagDialogComponent
  ],
  template: `
    <app-page-layout mode="home" (logout)="onLogout()">
      @if (!auth.isAuthenticated()) {
        <app-auth (authenticated)="onAuthenticated()" />
      } @else {
        <section
          id="dashboardSection"
          class="dashboard-section"
          (touchstart)="onTouchStart($event)"
          (touchmove)="onTouchMove($event)"
          (touchend)="onTouchEnd($event)"
          (touchcancel)="onTouchCancel()">

          <!-- Top View Switch Navigation -->
          <div class="view-switch-wrapper">
            <div class="view-switch-nav">
              <button
                type="button"
                id="viewClipsTab"
                class="view-switch-btn"
                [class.active]="currentView() === 'clips'"
                (click)="switchView('clips')">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                  <polyline points="17 21 17 13 7 13 7 21"></polyline>
                  <polyline points="7 3 7 8 15 8"></polyline>
                </svg>
                <span>My Clips</span>
                <span id="myClipsBadge" class="switch-badge">{{ postService.totalUserPosts() || postService.posts().length }}</span>
              </button>

              <button
                type="button"
                id="viewDiscoverTab"
                class="view-switch-btn"
                [class.active]="currentView() === 'discover'"
                (click)="switchView('discover')">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
                <span>Discover Feed</span>
                <span class="switch-badge pulse">Live</span>
              </button>

              <div
                id="viewSwitchIndicator"
                class="view-switch-indicator"
                [style.transform]="currentView() === 'discover' ? 'translateX(100%)' : 'translateX(0)'"></div>
            </div>

            <div class="swipe-hint-pill" id="swipeHintPill" (click)="switchView(currentView() === 'clips' ? 'discover' : 'clips')">
              @if (currentView() === 'clips') {
                <span>Slide left to Discover <strong>→</strong></span>
              } @else {
                <span>← Slide right to My Clips</span>
              }
            </div>
          </div>

          <!-- Horizontal Swipe Views Viewport -->
          <div
            class="views-viewport"
            id="viewsViewport"
            [style.height]="viewportHeight() !== null ? viewportHeight() + 'px' : null">
            <div class="views-track" id="viewsTrack" [style.transform]="trackTransform()">

              <!-- VIEW PANEL 1: MY CLIPS -->
              <div #panelMyClips class="view-panel" [class.active]="currentView() === 'clips'" id="panelMyClips">
                @if (!isMobile()) {
                  <div class="paste-hero glass-panel">
                    <div class="hero-header">
                      <div class="hero-top-row">
                        <div class="hero-welcome-badge" id="heroWelcomeBadge">
                          <span class="welcome-dot"></span>
                          <span>Signed in as <strong id="welcomeUsername">&#64;{{ auth.username() }}</strong></span>
                        </div>

                        <button
                          type="button"
                          id="howToSaveToggleBtn"
                          class="how-to-toggle-btn"
                          [class.active]="showHowToSave()"
                          [attr.aria-expanded]="showHowToSave()"
                          (click)="toggleHowToSave()">
                          <span class="how-to-q" aria-hidden="true">?</span>
                          <span>{{ showHowToSave() ? 'Hide guide' : 'How to save' }}</span>
                        </button>
                      </div>
                      <h3>Clip a New Post</h3>
                      <p>Paste any link below, or share directly from YouTube, Instagram, Reddit, Flipkart, or X.</p>
                    </div>

                    @if (showHowToSave()) {
                      <ng-container *ngTemplateOutlet="howToSaveTemplate" />
                    }

                    @if (detectedClipboardUrl(); as clipUrl) {
                      <ng-container *ngTemplateOutlet="clipboardBannerTemplate; context: { $implicit: clipUrl }" />
                    }

                    <ng-container *ngTemplateOutlet="clipComposerTemplate" />

                    @if (showShareNudge() && !pwa.isPwaMode()) {
                      <ng-container *ngTemplateOutlet="shareNudgeTemplate" />
                    }
                  </div>
                } @else {
                  @if (detectedClipboardUrl(); as clipUrl) {
                    <div class="mobile-contextual-banner glass-panel">
                      <ng-container *ngTemplateOutlet="clipboardBannerTemplate; context: { $implicit: clipUrl }" />
                    </div>
                  }
                  @if (showShareNudge() && !pwa.isPwaMode()) {
                    <div class="mobile-contextual-banner glass-panel">
                      <ng-container *ngTemplateOutlet="shareNudgeTemplate" />
                    </div>
                  }
                }

                <app-filter-bar
                  [activeFilter]="activeFilter()"
                  [activeTag]="activeTag()"
                  [availableTags]="filterTagOptions()"
                  [domainCounts]="domainCounts()"
                  [canManageTags]="true"
                  [searchQuery]="searchQuery()"
                  searchPlaceholder="Search saved posts or #tags..."
                  (filterChange)="onFilterChange($event)"
                  (tagChange)="onTagChange($event)"
                  (manageTags)="openManageTags()"
                  (searchChange)="onSearchChange($event)" />

                @if (postService.posts().length > 0) {
                  <div id="postsGrid" class="posts-grid">
                    @for (post of postService.posts(); track post.id) {
                      <app-post-card
                        [post]="post"
                        mode="owner"
                        [currentUsername]="auth.username()"
                        [isHighlighted]="postService.highlightedPostId() === post.id"
                        (deletePost)="onDeletePost($event)"
                        (editTags)="openEditPostTags($event)"
                        (tagClick)="onCardTagClick($event)"
                        (copyLink)="onCardCopyLink($event)"
                        (openSavers)="onOpenPostSavers($event)" />
                    }
                  </div>
                } @else if (postService.postsInitialized() && !postService.loadingPosts()) {
                  <div id="emptyState" class="empty-state">
                    <div class="empty-icon">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                      </svg>
                    </div>
                    @if (postService.totalUserPosts() === 0 && activeFilter() === 'ALL' && activeTag() === 'ALL' && !searchQuery().trim()) {
                      <h4>No Posts Saved Yet</h4>
                      <p>Copy any link and tap <strong>Paste</strong> above, try a sample link, or set up 1-tap sharing from your apps.</p>
                      <div class="empty-actions">
                        <button type="button" class="btn btn-primary" (click)="onClipboardPaste()">
                          Paste from Clipboard
                        </button>
                        <button type="button" class="btn btn-secondary" (click)="trySampleLink()">
                          Try a Sample Link
                        </button>
                        <a routerLink="/install" class="btn btn-secondary">
                          Set Up 1-Tap Share
                        </a>
                      </div>
                    } @else {
                      <h4>No Matching Clips</h4>
                      <p>Try clearing your search or switching platform/tag filters.</p>
                      <div class="empty-actions">
                        <button type="button" class="btn btn-secondary" (click)="resetFilters()">
                          Reset Filters
                        </button>
                      </div>
                    }
                  </div>
                }

                @if (postService.loadingPosts() || postService.loadingMorePosts()) {
                  <div id="clipsLoadingSpinner" class="feed-loading-spinner">
                    <div class="feed-spinner-ring"></div>
                    <span>{{ postService.loadingPosts() ? 'Loading your clips...' : 'Loading more clips...' }}</span>
                  </div>
                }

                @if (!postService.hasMorePosts() && postService.postsInitialized() && postService.posts().length > 0 && !postService.loadingPosts()) {
                  <div id="clipsEndMarker" class="feed-end-marker">
                    <div class="feed-end-dot"></div>
                    <span>You're all caught up!</span>
                  </div>
                }

                <div #clipsSentinel id="clipsSentinel" class="feed-sentinel"></div>
              </div>

              <!-- VIEW PANEL 2: DISCOVER FEED -->
              <div #panelDiscover class="view-panel" [class.active]="currentView() === 'discover'" id="panelDiscover">
                <app-discover-feed [active]="currentView() === 'discover'" />
              </div>

            </div>
          </div>
        </section>
      }
    </app-page-layout>

    <app-share-target-modal />
    <app-pwa-install-modal />
    <app-tag-dialog
      [mode]="tagDialogMode()"
      [post]="editingTagsPost()"
      (closed)="onTagDialogClosed()" />

    @if (auth.isAuthenticated() && isMobile()) {
      <button
        type="button"
        id="mobileClipFab"
        class="mobile-clip-fab"
        aria-label="Clip a new post"
        title="Clip a new post"
        (click)="openClipModal()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      </button>
    }

    <dialog
      #clipModalEl
      class="clip-modal glass-panel"
      closedby="any"
      aria-labelledby="clipModalTitle"
      (close)="onClipModalNativeClose()">
      <div class="clip-modal-header">
        <div>
          <h2 id="clipModalTitle" class="clip-modal-title">Clip a New Post</h2>
          <p class="clip-modal-subtitle">Paste any link or share directly from your apps</p>
        </div>
        <div class="clip-modal-header-actions">
          <button
            type="button"
            class="how-to-toggle-btn clip-modal-help-btn"
            [class.active]="showHowToSave()"
            [attr.aria-expanded]="showHowToSave()"
            aria-label="How to save"
            title="How to save"
            (click)="toggleHowToSave()">
            <span class="how-to-q" aria-hidden="true">?</span>
          </button>
          <button
            type="button"
            class="icon-btn clip-modal-close"
            aria-label="Close quick clip"
            (click)="closeClipModal()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="clip-modal-body">
        @if (showHowToSave()) {
          <ng-container *ngTemplateOutlet="howToSaveTemplate" />
        }
        @if (isMobile()) {
          <ng-container *ngTemplateOutlet="clipComposerTemplate" />
        }
      </div>
    </dialog>

    <ng-template #howToSaveTemplate>
      <div id="howToSaveGuide" class="how-to-guide">
        <div class="how-to-steps">
          <div class="how-to-step">
            <div class="how-to-step-num">1</div>
            <div class="how-to-step-body">
              <strong>Share from any app</strong>
              <span>Tap <em>Share</em> in YouTube, Instagram, or Reddit and pick <strong>rel8</strong>.</span>
              @if (!pwa.isPwaMode()) {
                <button type="button" class="how-to-inline-action" (click)="onQuickInstallOrGuide()">
                  {{ pwa.canPromptInstall() ? 'Enable 1-tap Share →' : 'Set up Share menu →' }}
                </button>
              }
            </div>
          </div>

          <div class="how-to-step">
            <div class="how-to-step-num">2</div>
            <div class="how-to-step-body">
              <strong>Or copy &amp; paste a link</strong>
              <span>Copy a URL anywhere, switch back here, and tap <strong>Paste</strong> to preview it.</span>
            </div>
          </div>

          <div class="how-to-step">
            <div class="how-to-step-num">3</div>
            <div class="how-to-step-body">
              <strong>Tag &amp; save in 1 tap</strong>
              <span>Add tags (or <strong>🔒 #private</strong> to keep it hidden from Discover) and hit <strong>Save Post</strong>.</span>
            </div>
          </div>
        </div>

        <div class="how-to-footer">
          <a routerLink="/install" class="text-link-btn" (click)="closeClipModal()">Open full iOS, Android &amp; Desktop setup →</a>
          <button type="button" class="text-link-btn" (click)="dismissHowToSave()">Got it, hide</button>
        </div>
      </div>
    </ng-template>

    <ng-template #clipboardBannerTemplate let-clipUrl>
      <div id="clipboardDetectBanner" class="clipboard-detect-banner" role="status">
        <div class="clipboard-detect-info">
          <span class="clipboard-detect-badge">Copied link detected</span>
          <span class="clipboard-detect-url">{{ formatShortUrl(clipUrl) }}</span>
        </div>
        <div class="clipboard-detect-actions">
          <button type="button" class="btn-secondary clipboard-banner-btn" (click)="useDetectedClipboardUrl(clipUrl)">
            Preview &amp; Tag
          </button>
          <button type="button" class="btn btn-primary clipboard-banner-btn" [disabled]="savingPost()" (click)="quickSaveDetectedUrl(clipUrl)">
            1-Tap Save
          </button>
          <button type="button" class="clipboard-banner-close" aria-label="Dismiss detected link" (click)="dismissDetectedClipboardUrl(clipUrl)">
            ✕
          </button>
        </div>
      </div>
    </ng-template>

    <ng-template #shareNudgeTemplate>
      <div id="shareNudgeBanner" class="share-nudge-banner" role="status">
        <span>
          <strong>Tip:</strong> Want to skip copying &amp; pasting? Add <strong>rel8</strong> to your phone or browser Share menu.
        </span>
        <div class="share-nudge-actions">
          <button type="button" class="btn-secondary share-nudge-btn" (click)="onQuickInstallOrGuide()">
            Enable 1-Tap Share
          </button>
          <button type="button" class="text-link-btn" (click)="dismissShareNudge()">Not now</button>
        </div>
      </div>
    </ng-template>

    <ng-template #clipComposerTemplate>
      <form id="clipForm" class="clip-form" (ngSubmit)="onSaveFormSubmit()">
        <div class="url-input-container" [class.has-clear]="urlValue().trim().length > 0">
          <div class="url-input-field-wrap">
            <div class="input-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
              </svg>
            </div>
            <input
              #urlInputEl
              type="url"
              id="urlInput"
              name="urlInput"
              [ngModel]="urlValue()"
              (ngModelChange)="onUrlModelChange($event)"
              (paste)="onUrlPaste($event)"
              placeholder="Paste YouTube, Reddit, Instagram, Flipkart, or X URL..."
              required />
            @if (urlValue().trim().length > 0) {
              <button
                type="button"
                id="clearUrlBtn"
                class="url-clear-btn"
                title="Clear link"
                aria-label="Clear link"
                (click)="clearUrlInput()">
                ✕
              </button>
            }
          </div>
          <div class="url-action-btns">
            <button type="button" id="pasteBtn" class="btn-secondary" title="Paste link from clipboard" (click)="onClipboardPaste()">
              Paste
            </button>
            <button type="submit" id="savePostBtn" class="btn btn-primary" [disabled]="savingPost()">
              <span>{{ savingPost() ? 'Saving...' : 'Save Post' }}</span>
            </button>
          </div>
        </div>

        @if (clipboardHint()) {
          <div class="clipboard-inline-hint" role="status">{{ clipboardHint() }}</div>
        }

        <fieldset class="clip-tags-fieldset">
          <legend class="clip-tags-legend">
            <span>Tags for this clip</span>
            <span class="clip-tags-hint">
              @if (selectedSaveTags().includes(privateTagName)) {
                (🔒 hidden from Discover Feed)
              } @else if (selectedSaveTags().length === 0) {
                (defaults to #{{ settings.defaultTag() }})
              } @else {
                ({{ selectedSaveTags().length }} selected)
              }
            </span>
          </legend>

          <div class="clip-tags-controls">
            <div class="clip-tags-chips" role="group" aria-label="Select tags for new clip">
              @for (tagName of saveTagOptions(); track tagName) {
                <button
                  type="button"
                  class="tag-pill tag-pill--selectable"
                  [class.default-tag]="tagName === defaultTagName"
                  [class.private-tag]="tagName === privateTagName"
                  [class.active]="selectedSaveTags().includes(tagName)"
                  [attr.aria-pressed]="selectedSaveTags().includes(tagName)"
                  [title]="tagName === privateTagName ? 'Posts tagged #private will not appear in Discover Feed' : ''"
                  (click)="toggleSaveTag(tagName)">
                  <span>{{ tagName === privateTagName ? '🔒 #' + tagName : '#' + tagName }}</span>
                  @if (selectedSaveTags().includes(tagName)) {
                    <span class="tag-check" aria-hidden="true">✓</span>
                  }
                </button>
              }
            </div>

            <div class="clip-tag-inline-create-wrap">
              <div class="clip-tag-inline-create">
                <label for="quickNewTagInput" class="visually-hidden">Create new tag</label>
                <input
                  id="quickNewTagInput"
                  type="text"
                  name="quickNewTagInput"
                  maxlength="40"
                  autocorrect="off"
                  autocapitalize="none"
                  spellcheck="false"
                  [attr.aria-invalid]="hasInlineTagSpaces() ? 'true' : null"
                  [attr.aria-describedby]="hasInlineTagSpaces() ? 'quickTagSpaceErr' : null"
                  [ngModel]="newTagInput()"
                  (ngModelChange)="newTagInput.set($event)"
                  (keydown)="onInlineTagKeydown($event)"
                  (keydown.enter)="onInlineTagEnter($event)"
                  placeholder="+ New tag..." />
                <button
                  type="button"
                  id="quickCreateTagBtn"
                  class="btn-secondary clip-tag-add-btn"
                  [disabled]="creatingTag() || !newTagInput().trim() || hasInlineTagSpaces()"
                  (click)="onCreateInlineTag()">
                  {{ creatingTag() ? '...' : 'Add' }}
                </button>
              </div>
              @if (hasInlineTagSpaces()) {
                <span id="quickTagSpaceErr" class="tag-validation-error" role="status">
                  Spaces are not allowed in tags.
                </span>
              }
            </div>
          </div>
        </fieldset>
      </form>

      @if (preview(); as prev) {
        <div id="previewCard" class="preview-card">
          <div class="preview-header-bar">
            <div class="preview-badge platform-tag" [class]="prev.platform" id="previewPlatformBadge">
              {{ prev.platform }}
            </div>

            @if (prev.alreadySavedByYou) {
              <div id="previewSocialAlert" class="preview-social-alert already-saved">
                ⚠️ <strong>Already saved by you</strong> (Cannot save twice)
              </div>
            } @else if ((prev.savedCount ?? 0) > 0 && prev.savedByUsers && prev.savedByUsers.length > 0) {
              <div id="previewSocialAlert" class="preview-social-alert community-saved">
                <span>
                  👥 Also saved by <strong>{{ previewSaversSummary(prev) }}</strong>{{ previewSaversExtra(prev) }}
                </span>
                <button
                  type="button"
                  class="preview-social-view-btn"
                  (click)="openPreviewSavers(prev, $event)">
                  View List ({{ prev.savedCount }})
                </button>
              </div>
            }
          </div>

          <div class="preview-content">
            <img
              id="previewImage"
              class="preview-thumb"
              [src]="prev.thumbnailUrl || 'https://via.placeholder.com/90x60?text=Preview'"
              alt="Preview" />
            <div class="preview-details">
              <h4 id="previewTitle">{{ prev.title }}</h4>
              <p id="previewAuthor" class="preview-meta">{{ prev.author || prev.platform }}</p>
              <p id="previewDescription" class="preview-desc">{{ prev.description || '' }}</p>
            </div>
          </div>
        </div>
      }
    </ng-template>
  `
})
export class HomeComponent implements OnInit, OnDestroy {
  private panelMyClipsEl?: HTMLDivElement;
  private panelDiscoverEl?: HTMLDivElement;
  private clipsSentinelEl?: HTMLDivElement;
  private clipModalNativeEl?: HTMLDialogElement;
  private clipModalLightDismissBound = false;
  private panelResizeObserver?: ResizeObserver;
  private clipsObserver?: IntersectionObserver;

  @ViewChild('clipModalEl')
  set clipModalEl(ref: ElementRef<HTMLDialogElement> | undefined) {
    this.clipModalNativeEl = ref?.nativeElement;
    this.bindClipModalLightDismiss();
  }

  @ViewChild('panelMyClips')
  set panelMyClips(ref: ElementRef<HTMLDivElement> | undefined) {
    this.panelMyClipsEl = ref?.nativeElement;
    this.setupPanelObservers();
  }

  @ViewChild('panelDiscover')
  set panelDiscover(ref: ElementRef<HTMLDivElement> | undefined) {
    this.panelDiscoverEl = ref?.nativeElement;
    this.setupPanelObservers();
  }

  @ViewChild('clipsSentinel')
  set clipsSentinel(ref: ElementRef<HTMLDivElement> | undefined) {
    this.clipsSentinelEl = ref?.nativeElement;
    this.setupClipsObserver();
  }

  @ViewChild('urlInputEl') urlInputEl?: ElementRef<HTMLInputElement>;

  readonly auth = inject(AuthService);
  readonly postService = inject(PostService);
  readonly pwa = inject(PwaService);
  readonly settings = inject(SettingsService);
  readonly tagService = inject(TagService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly ngZone = inject(NgZone);

  readonly defaultTagName = DEFAULT_TAG_NAME;
  readonly privateTagName = PRIVATE_TAG_NAME;
  readonly currentView = signal<'clips' | 'discover'>('clips');
  readonly activeFilter = signal<FilterValue>('ALL');
  readonly activeTag = signal<TagFilterValue>('ALL');
  readonly searchQuery = signal<string>('');
  readonly urlValue = signal<string>('');
  readonly preview = signal<ParsePreview | null>(null);
  readonly savingPost = signal<boolean>(false);
  readonly showHowToSave = signal<boolean>(false);
  readonly clipboardHint = signal<string>('');
  readonly detectedClipboardUrl = signal<string | null>(null);
  readonly showShareNudge = signal<boolean>(false);
  private readonly dismissedClipboardUrls = new Set<string>();
  readonly selectedSaveTags = signal<string[]>([this.settings.defaultTag()]);
  readonly newTagInput = signal<string>('');
  readonly creatingTag = signal<boolean>(false);
  readonly tagDialogMode = signal<TagDialogMode>('closed');
  readonly editingTagsPost = signal<PostItem | null>(null);
  readonly clipModalOpen = signal<boolean>(false);
  readonly isMobile = signal<boolean>(
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  private readonly clipsHeight = signal<number | null>(null);
  private readonly discoverHeight = signal<number | null>(null);

  readonly viewportHeight = computed(() => {
    if (!this.isMobile()) return null;
    return this.currentView() === 'clips' ? this.clipsHeight() : this.discoverHeight();
  });

  private readonly urlInput$ = new Subject<string>();
  private readonly clipsSearch$ = new Subject<string>();
  private urlSub?: Subscription;
  private clipsSearchSub?: Subscription;
  private dashboardInitialized = false;

  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private touchSwiped = false;
  private readonly viewScrollPositions = { clips: 0, discover: 0 };

  readonly trackTransform = computed(() => {
    if (!this.isMobile()) return 'none';
    return this.currentView() === 'discover' ? 'translateX(-50%)' : 'translateX(0%)';
  });

  readonly hasInlineTagSpaces = computed(() =>
    this.tagService.hasWhitespace(this.newTagInput())
  );

  readonly saveTagOptions = computed(() => {
    const names = new Set<string>([DEFAULT_TAG_NAME, PRIVATE_TAG_NAME]);
    for (const tag of this.tagService.tags()) {
      names.add(tag.name);
    }
    for (const sel of this.selectedSaveTags()) {
      names.add(sel);
    }
    return Array.from(names).sort((a, b) => {
      const rankA = a === DEFAULT_TAG_NAME ? 0 : a === PRIVATE_TAG_NAME ? 1 : 2;
      const rankB = b === DEFAULT_TAG_NAME ? 0 : b === PRIVATE_TAG_NAME ? 1 : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.localeCompare(b);
    });
  });

  readonly domainCounts = computed<Record<string, number>>(() =>
    this.postService.domainCounts()
  );

  readonly filterTagOptions = computed<TagFilterOption[]>(() => {
    const counts = new Map<string, number>();
    for (const post of this.postService.posts()) {
      const postTags = post.tags && post.tags.length > 0 ? post.tags : [DEFAULT_TAG_NAME];
      for (const t of postTags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }

    const byName = new Map<string, TagFilterOption>();
    byName.set(DEFAULT_TAG_NAME, {
      name: DEFAULT_TAG_NAME,
      count: counts.get(DEFAULT_TAG_NAME) ?? 0,
      isDefault: true
    });
    byName.set(PRIVATE_TAG_NAME, {
      name: PRIVATE_TAG_NAME,
      count: counts.get(PRIVATE_TAG_NAME) ?? 0,
      isDefault: false
    });

    for (const tag of this.tagService.tags()) {
      byName.set(tag.name, {
        name: tag.name,
        count: tag.postCount ?? counts.get(tag.name) ?? 0,
        isDefault: tag.isDefault || tag.name === DEFAULT_TAG_NAME
      });
    }

    for (const [name, count] of counts.entries()) {
      if (!byName.has(name)) {
        byName.set(name, {
          name,
          count,
          isDefault: name === DEFAULT_TAG_NAME
        });
      }
    }

    return Array.from(byName.values()).sort((a, b) => {
      const rankA = a.isDefault || a.name === DEFAULT_TAG_NAME ? 0 : a.name === PRIVATE_TAG_NAME ? 1 : 2;
      const rankB = b.isDefault || b.name === DEFAULT_TAG_NAME ? 0 : b.name === PRIVATE_TAG_NAME ? 1 : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.name.localeCompare(b.name);
    });
  });

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        if (!this.dashboardInitialized) {
          this.dashboardInitialized = true;
          void this.initDashboardData();
        }
      } else {
        this.dashboardInitialized = false;
        this.resetLocalDashboardState();
      }
    });
  }

  ngOnInit(): void {
    this.urlSub = this.urlInput$
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe((raw) => {
        void this.loadPreview(raw);
      });

    this.clipsSearchSub = this.clipsSearch$
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        void this.reloadClipsPaged();
      });
  }

  ngOnDestroy(): void {
    this.urlSub?.unsubscribe();
    this.clipsSearchSub?.unsubscribe();
    this.panelResizeObserver?.disconnect();
    this.clipsObserver?.disconnect();
  }

  private setupClipsObserver(): void {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    this.clipsObserver?.disconnect();
    if (!this.clipsSentinelEl) return;

    this.clipsObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting &&
            this.currentView() === 'clips' &&
            this.postService.hasMorePosts() &&
            !this.postService.loadingPosts() &&
            !this.postService.loadingMorePosts()
          ) {
            this.ngZone.run(() => {
              void this.postService.loadMorePosts();
            });
          }
        }
      },
      { rootMargin: '300px' }
    );

    this.clipsObserver.observe(this.clipsSentinelEl);
  }

  private setupPanelObservers(): void {
    if (typeof window === 'undefined' || !('ResizeObserver' in window)) return;

    this.panelResizeObserver?.disconnect();

    if (!this.panelMyClipsEl && !this.panelDiscoverEl) return;

    this.panelResizeObserver = new ResizeObserver(() => {
      this.ngZone.run(() => {
        this.measurePanelHeights();
      });
    });

    if (this.panelMyClipsEl) {
      this.panelResizeObserver.observe(this.panelMyClipsEl);
    }
    if (this.panelDiscoverEl) {
      this.panelResizeObserver.observe(this.panelDiscoverEl);
    }

    this.measurePanelHeights();
  }

  private measurePanelHeights(): void {
    if (!this.isMobile()) return;
    if (this.panelMyClipsEl) {
      const h = Math.ceil(this.panelMyClipsEl.getBoundingClientRect().height);
      if (h > 0) this.clipsHeight.set(h);
    }
    if (this.panelDiscoverEl) {
      const h = Math.ceil(this.panelDiscoverEl.getBoundingClientRect().height);
      if (h > 0) this.discoverHeight.set(h);
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (typeof window !== 'undefined') {
      const mobile = window.innerWidth <= 768;
      this.isMobile.set(mobile);
      if (!mobile && this.clipModalOpen()) {
        this.closeClipModal();
      }
      this.measurePanelHeights();
    }
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    void this.checkClipboardForLink();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void this.checkClipboardForLink();
    }
  }

  private async checkClipboardForLink(): Promise<void> {
    if (
      typeof navigator === 'undefined' ||
      !this.auth.isAuthenticated() ||
      this.currentView() !== 'clips' ||
      this.urlValue().trim().length > 0 ||
      !navigator.clipboard?.readText
    ) {
      return;
    }

    try {
      // Only peek silently when clipboard-read is already granted so we never trigger an unwanted prompt
      const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
      if (!perms?.query) return;
      const status = await perms.query({ name: 'clipboard-read' as PermissionName });
      if (status.state !== 'granted') return;

      const text = await navigator.clipboard.readText();
      const url = extractUrlFromText(text);
      if (
        !isValidUrl(url) ||
        this.dismissedClipboardUrls.has(url) ||
        this.postService.posts().some((p) => p.url === url)
      ) {
        return;
      }
      this.detectedClipboardUrl.set(url);
    } catch {
      // Permissions API or clipboard read unsupported — ignore silently
    }
  }

  private async initDashboardData(): Promise<void> {
    const [, , defaultTag] = await Promise.all([
      this.postService.fetchPostsPaged({
        reset: true,
        filter: this.activeFilter(),
        tag: this.activeTag(),
        search: this.searchQuery()
      }),
      this.tagService.fetchTags(),
      this.settings.fetchSettings()
    ]);
    this.selectedSaveTags.set([defaultTag]);

    if (typeof localStorage !== 'undefined') {
      const onboardingDismissed = localStorage.getItem('duffle_onboarding_dismissed') === '1';
      if (this.postService.totalUserPosts() === 0 && !onboardingDismissed) {
        this.showHowToSave.set(true);
      }
    }

    const pendingUrl = this.pwa.consumePendingShareUrl();
    if (pendingUrl) {
      this.pwa.triggerQuickSave(pendingUrl);
    }

    void this.checkClipboardForLink();
  }

  onAuthenticated(): void {
    this.currentView.set('clips');
  }

  onLogout(): void {
    this.auth.logout(true);
    this.postService.clearPosts();
    this.resetLocalDashboardState();
  }

  openClipModal(): void {
    const dialog = this.clipModalNativeEl;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    this.clipModalOpen.set(true);
    setTimeout(() => {
      this.urlInputEl?.nativeElement?.focus();
    }, 50);
  }

  closeClipModal(): void {
    const dialog = this.clipModalNativeEl;
    if (dialog?.open) {
      dialog.close();
    }
    this.clipModalOpen.set(false);
  }

  onClipModalNativeClose(): void {
    this.clipModalOpen.set(false);
  }

  private bindClipModalLightDismiss(): void {
    if (this.clipModalLightDismissBound || typeof HTMLDialogElement === 'undefined') return;
    const dialog = this.clipModalNativeEl;
    if (!dialog) return;
    this.clipModalLightDismissBound = true;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent): boolean => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener('pointerup', (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          this.closeClipModal();
        }
        pressedOutside = false;
      });
    }
  }

  private resetLocalDashboardState(): void {
    this.closeClipModal();
    this.preview.set(null);
    this.urlValue.set('');
    this.clipboardHint.set('');
    this.detectedClipboardUrl.set(null);
    this.showShareNudge.set(false);
    this.activeFilter.set('ALL');
    this.activeTag.set('ALL');
    this.searchQuery.set('');
    this.selectedSaveTags.set([DEFAULT_TAG_NAME]);
    this.newTagInput.set('');
    this.tagDialogMode.set('closed');
    this.editingTagsPost.set(null);
  }

  switchView(viewName: 'clips' | 'discover'): void {
    if (viewName === this.currentView()) return;

    if (typeof window !== 'undefined') {
      if (this.currentView() === 'clips') {
        this.viewScrollPositions.clips = window.scrollY;
      } else {
        this.viewScrollPositions.discover = window.scrollY;
      }
    }

    this.measurePanelHeights();
    this.currentView.set(viewName);

    if (this.isMobile() && typeof window !== 'undefined') {
      const targetEl = viewName === 'clips' ? this.panelMyClipsEl : this.panelDiscoverEl;
      const targetHeight = viewName === 'clips' ? this.clipsHeight() : this.discoverHeight();
      const topOffset = targetEl ? targetEl.getBoundingClientRect().top + window.scrollY : 0;
      const maxScroll = Math.max(0, topOffset + (targetHeight ?? 0) - window.innerHeight);
      const savedScroll = this.viewScrollPositions[viewName] ?? 0;
      const clampedScroll = Math.min(savedScroll, maxScroll);

      if (Math.abs(window.scrollY - clampedScroll) > 12) {
        window.scrollTo({ top: clampedScroll, behavior: 'smooth' });
      }
    }
  }

  onUrlModelChange(value: string): void {
    this.urlValue.set(value);
    this.clipboardHint.set('');
    this.urlInput$.next(value);
  }

  onUrlPaste(event: ClipboardEvent): void {
    const pastedText = event.clipboardData?.getData('text');
    if (!pastedText) return;

    const url = extractUrlFromText(pastedText);
    if (isValidUrl(url)) {
      event.preventDefault();
      this.applyPastedUrl(url, 'Link pasted! Review preview or tags below, then click Save Post.');
    }
  }

  async onClipboardPaste(): Promise<void> {
    if (this.isMobile() && !this.clipModalOpen()) {
      this.openClipModal();
    }
    this.clipboardHint.set('');
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      this.focusInputWithPasteFallback();
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        this.toast.show('Your clipboard is empty — copy a post link first!', 'info');
        this.focusInputWithPasteFallback('Copy any link first, then tap here and paste.');
        return;
      }

      const url = extractUrlFromText(text);
      if (isValidUrl(url)) {
        this.applyPastedUrl(url, 'Link pasted! Pick tags below and click Save Post.');
      } else {
        this.urlValue.set(text.trim());
        this.clipboardHint.set('Clipboard text did not look like a URL. Paste a link starting with https://');
        this.toast.show('Copied text is not a valid link', 'info');
      }
    } catch {
      this.focusInputWithPasteFallback();
    }
  }

  private applyPastedUrl(url: string, hint: string): void {
    this.urlValue.set(url);
    this.detectedClipboardUrl.set(null);
    this.clipboardHint.set(hint);
    void this.loadPreview(url);
  }

  private focusInputWithPasteFallback(customHint?: string): void {
    const input = this.urlInputEl?.nativeElement;
    if (input) {
      input.focus();
      input.select();
    }
    this.clipboardHint.set(
      customHint || 'Auto-paste was blocked by your browser — tap the box above and choose Paste (or press Cmd/Ctrl + V).'
    );
    this.toast.show('Tap the URL box and press Paste', 'info');
  }

  clearUrlInput(): void {
    this.urlValue.set('');
    this.preview.set(null);
    this.clipboardHint.set('');
    this.urlInputEl?.nativeElement?.focus();
  }

  formatShortUrl(url: string): string {
    return formatDisplayUrl(url, 48);
  }

  useDetectedClipboardUrl(url: string): void {
    this.detectedClipboardUrl.set(null);
    this.applyPastedUrl(url, 'Link ready — choose tags below and click Save Post.');
    if (this.isMobile()) {
      this.openClipModal();
    } else {
      this.urlInputEl?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async quickSaveDetectedUrl(url: string): Promise<void> {
    this.detectedClipboardUrl.set(null);
    await this.savePostFromUrl(url);
  }

  dismissDetectedClipboardUrl(url: string): void {
    this.dismissedClipboardUrls.add(url);
    this.detectedClipboardUrl.set(null);
  }

  toggleHowToSave(): void {
    this.showHowToSave.update((v) => !v);
  }

  dismissHowToSave(): void {
    this.showHowToSave.set(false);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('duffle_onboarding_dismissed', '1');
    }
  }

  async onQuickInstallOrGuide(): Promise<void> {
    if (this.pwa.canPromptInstall()) {
      const outcome = await this.pwa.promptInstall();
      if (outcome === 'accepted') {
        this.showShareNudge.set(false);
        return;
      }
    }
    void this.router.navigate(['/install']);
  }

  dismissShareNudge(): void {
    this.showShareNudge.set(false);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('duffle_share_nudge_dismissed', '1');
    }
  }

  trySampleLink(): void {
    const sampleUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
    this.applyPastedUrl(sampleUrl, 'Sample link loaded! Pick tags below and click Save Post to try it out.');
    if (this.isMobile()) {
      this.openClipModal();
    } else {
      this.urlInputEl?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  onFilterChange(filter: FilterValue): void {
    if (this.activeFilter() === filter) return;
    this.activeFilter.set(filter);
    void this.reloadClipsPaged();
  }

  onTagChange(tag: TagFilterValue): void {
    if (this.activeTag() === tag) return;
    this.activeTag.set(tag);
    void this.reloadClipsPaged();
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.clipsSearch$.next(query);
  }

  resetFilters(): void {
    this.activeFilter.set('ALL');
    this.activeTag.set('ALL');
    this.searchQuery.set('');
    void this.reloadClipsPaged();
  }

  private async reloadClipsPaged(): Promise<void> {
    if (!this.auth.isAuthenticated()) return;
    await this.postService.fetchPostsPaged({
      reset: true,
      filter: this.activeFilter(),
      tag: this.activeTag(),
      search: this.searchQuery()
    });
  }

  onCardCopyLink(_post: PostItem): void {
    this.toast.show('Link copied to clipboard!', 'success');
  }

  async onSaveFormSubmit(): Promise<void> {
    await this.savePostFromUrl(this.urlValue().trim());
  }

  private async loadPreview(raw: string): Promise<void> {
    const url = extractUrlFromText(raw);
    if (!url || !isValidUrl(url)) {
      this.preview.set(null);
      return;
    }

    const parsed = await this.postService.parsePreview(url);
    if (parsed) {
      this.preview.set({ ...parsed, url: parsed.url || url });
    }
  }

  private async savePostFromUrl(rawUrl: string): Promise<void> {
    const url = extractUrlFromText(rawUrl);
    if (!url || !isValidUrl(url)) {
      this.toast.show('Please enter a valid HTTP/HTTPS URL', 'error');
      return;
    }

    if (!this.auth.ensureValidSession(false)) {
      if (!this.auth.sessionExpiredNotice()) {
        this.toast.show('Please sign in first to save links', 'error');
      }
      return;
    }

    this.savingPost.set(true);
    const payloadUrl = rawUrl && rawUrl.includes('http') ? rawUrl : url;
    const tagsToSave =
      this.selectedSaveTags().length > 0
        ? this.selectedSaveTags()
        : [this.settings.defaultTag()];
    const result = await this.postService.savePost(payloadUrl, tagsToSave);
    this.savingPost.set(false);

    if (result.status === 'ok') {
      this.toast.show('Post clipped & saved!', 'success');
      this.urlValue.set('');
      this.preview.set(null);
      this.clipboardHint.set('');
      this.selectedSaveTags.set([this.settings.defaultTag()]);
      if (this.clipModalOpen()) {
        this.closeClipModal();
      }
      if (
        !this.pwa.isPwaMode() &&
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('duffle_share_nudge_dismissed') !== '1'
      ) {
        this.showShareNudge.set(true);
      }
    } else if (result.status === 'duplicate') {
      this.toast.show(result.error, 'error');
      this.urlValue.set('');
      this.preview.set(null);
      if (this.clipModalOpen()) {
        this.closeClipModal();
      }
      if (result.existingPostId) {
        this.switchView('clips');
        const hadFilters =
          this.activeFilter() !== 'ALL' ||
          this.activeTag() !== 'ALL' ||
          this.searchQuery().trim().length > 0;
        if (hadFilters) {
          this.activeFilter.set('ALL');
          this.activeTag.set('ALL');
          this.searchQuery.set('');
          await this.reloadClipsPaged();
        }
        this.postService.triggerDuplicateHighlight(result.existingPostId);
      }
    } else if (!result.authExpired) {
      this.toast.show(result.error, 'error');
    }
  }

  toggleSaveTag(tagName: string): void {
    this.selectedSaveTags.update((current) =>
      current.includes(tagName)
        ? current.filter((t) => t !== tagName)
        : [...current, tagName]
    );
  }

  onInlineTagKeydown(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.key === ' ') {
      kbEvent.preventDefault();
    }
  }

  onInlineTagEnter(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.isComposing) return;
    event.preventDefault();
    void this.onCreateInlineTag();
  }

  async onCreateInlineTag(): Promise<void> {
    const raw = this.newTagInput();
    if (!raw.trim() || this.creatingTag()) return;
    if (this.tagService.hasWhitespace(raw)) {
      this.toast.show('Tags cannot contain spaces', 'error');
      return;
    }

    this.creatingTag.set(true);
    const res = await this.tagService.createTag(raw);
    this.creatingTag.set(false);

    if (res.status === 'ok') {
      this.newTagInput.set('');
      if (!this.selectedSaveTags().includes(res.tag.name)) {
        this.selectedSaveTags.update((list) => [...list, res.tag.name]);
      }
      this.toast.show(`Tag #${res.tag.name} created & selected`, 'success');
    } else if (res.status === 'duplicate' && res.tag) {
      this.newTagInput.set('');
      if (!this.selectedSaveTags().includes(res.tag.name)) {
        this.selectedSaveTags.update((list) => [...list, res.tag!.name]);
      }
      this.toast.show(`Selected existing tag #${res.tag.name}`, 'info');
    } else if (res.status === 'error' && !res.authExpired) {
      this.toast.show(res.error || 'Could not create tag', 'error');
    }
  }

  openEditPostTags(post: PostItem): void {
    this.editingTagsPost.set(post);
    this.tagDialogMode.set('edit-post');
  }

  openManageTags(): void {
    this.editingTagsPost.set(null);
    this.tagDialogMode.set('manage');
  }

  onTagDialogClosed(): void {
    this.tagDialogMode.set('closed');
    this.editingTagsPost.set(null);
    const currentActiveTag = this.activeTag();
    if (
      currentActiveTag !== 'ALL' &&
      !this.filterTagOptions().some((t) => t.name === currentActiveTag)
    ) {
      this.activeTag.set('ALL');
      void this.reloadClipsPaged();
    }
  }

  onCardTagClick(tagName: string): void {
    this.activeTag.update((current) => (current === tagName ? 'ALL' : tagName));
    void this.reloadClipsPaged();
  }

  async onDeletePost(id: number): Promise<void> {
    if (!confirm('Are you sure you want to delete this saved post?')) return;
    await this.postService.deletePost(id);
  }

  onOpenPostSavers(post: { url: string; title?: string; platform?: string; savedByUsers?: string[]; savedCount?: number }): void {
    this.pwa.openSavedUsersModal({
      url: post.url,
      title: post.title,
      platform: post.platform,
      savedByUsers: post.savedByUsers,
      savedCount: post.savedCount
    });
  }

  openPreviewSavers(prev: ParsePreview, event: Event): void {
    event.stopPropagation();
    this.pwa.openSavedUsersModal({
      url: prev.url,
      title: prev.title,
      platform: prev.platform,
      savedByUsers: prev.savedByUsers,
      savedCount: prev.savedCount
    });
  }

  previewSaversSummary(prev: ParsePreview): string {
    return (prev.savedByUsers ?? []).slice(0, 2).map((u) => `@${u}`).join(', ');
  }

  previewSaversExtra(prev: ParsePreview): string {
    const shown = Math.min(2, prev.savedByUsers?.length ?? 0);
    const extra = (prev.savedCount ?? 0) - shown;
    return extra > 0 ? ` +${extra} more` : '';
  }

  private isAnyModalOpen(): boolean {
    return Boolean(
      this.clipModalOpen() ||
      this.pwa.savedUsersContext() ||
      this.pwa.installModalOpen() ||
      this.tagDialogMode() !== 'closed' ||
      !this.auth.isAuthenticated()
    );
  }

  onTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1 && !this.isAnyModalOpen()) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
      this.touchStartTime = Date.now();
      this.touchSwiped = false;
    }
  }

  onTouchMove(e: TouchEvent): void {
    if (this.touchSwiped || e.touches.length !== 1 || this.isAnyModalOpen()) return;

    const deltaX = e.touches[0].clientX - this.touchStartX;
    const deltaY = e.touches[0].clientY - this.touchStartY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (this.currentView() === 'discover' && deltaX > 0 && absX >= 30 && absX > absY * 0.62) {
      this.touchSwiped = true;
      this.switchView('clips');
    } else if (this.currentView() === 'clips' && deltaX < 0 && absX >= 32 && absX > absY * 0.7) {
      this.touchSwiped = true;
      this.switchView('discover');
    }
  }

  onTouchEnd(e: TouchEvent): void {
    if (this.touchSwiped || this.isAnyModalOpen() || e.changedTouches.length !== 1) return;

    const deltaX = e.changedTouches[0].clientX - this.touchStartX;
    const deltaY = e.changedTouches[0].clientY - this.touchStartY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);
    const elapsedMs = Math.max(1, Date.now() - this.touchStartTime);
    const velocityX = absX / elapsedMs;
    const isFlick = velocityX > 0.18 && absX >= 20;

    if (this.currentView() === 'discover' && deltaX > 0) {
      if ((isFlick && absX > absY * 0.52) || (absX >= 25 && absX > absY * 0.62)) {
        this.touchSwiped = true;
        this.switchView('clips');
      }
    } else if (this.currentView() === 'clips' && deltaX < 0) {
      if ((isFlick && absX > absY * 0.58) || (absX >= 28 && absX > absY * 0.7)) {
        this.touchSwiped = true;
        this.switchView('discover');
      }
    }
  }

  onTouchCancel(): void {
    this.touchSwiped = false;
  }
}

