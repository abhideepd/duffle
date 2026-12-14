import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SafeHtmlPipe } from '../../core/pipes/safe-html.pipe';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { PwaService } from '../../core/services/pwa.service';
import { ToastService } from '../../core/services/toast.service';
import { copyTextToClipboard, formatRelativeTime } from '../../core/utils/url.utils';
import { PostItem } from '../../models/duffle.models';

@Component({
  selector: 'app-discover-feed',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    <div class="feed-hero glass-panel">
      <div class="feed-hero-badge">✨ Community Feed</div>
      <h3>Discover Recommended Links</h3>
      <p>Explore links saved across the rel8 community. Tap any creator to view their collection.</p>
    </div>

    <div id="discoverFeedGrid" class="discover-feed-grid">
      @if (initialized() && !loading() && visibleFeedPosts().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">🌐</div>
          <h4>No New Community Recommendations Yet</h4>
          <p>Links saved by other community members will appear here for you to discover.</p>
        </div>
      } @else {
        @for (post of visibleFeedPosts(); track post.id) {
          <article class="feed-card" [id]="'feed-card-' + post.id">
            <header class="feed-card-header feed-header">
              <div class="feed-user-meta feed-creator-info">
                <a
                  [routerLink]="['/profile']"
                  [queryParams]="{ u: creatorName(post) }"
                  target="_blank"
                  rel="noopener"
                  class="feed-creator-link"
                  [title]="creatorProfileTitle(post)">
                  <div class="feed-avatar">{{ creatorName(post).charAt(0).toUpperCase() }}</div>
                  <div class="feed-user-info">
                    <span class="feed-username">&#64;{{ creatorName(post) }}</span>
                    <span class="feed-time-text feed-timestamp">{{ relativeTime(post.createdAt) }}</span>
                  </div>
                </a>
              </div>
              <div class="feed-header-badges feed-badges">
                <span class="platform-tag" [class]="post.platform">{{ post.platform }}</span>
                @if (post.trending || (post.savedCount ?? 0) > 1) {
                  <span class="trending-badge">🔥 Popular ({{ post.savedCount }} saves)</span>
                }
              </div>
            </header>

            <div class="feed-card-body feed-body">
              <h4 class="feed-card-title feed-title">
                <a [href]="post.url" target="_blank" rel="noopener">{{ post.title }}</a>
              </h4>
              @if (post.author) {
                <div class="feed-card-author feed-author-tag">via {{ post.author }}</div>
              }
              @if (post.tags && post.tags.length > 0) {
                <div class="card-tags-row feed-tags-row">
                  @for (tag of post.tags; track tag) {
                    <span class="card-tag-chip card-tag-chip--static" [class.default-tag]="tag === 'general'">#{{ tag }}</span>
                  }
                </div>
              }
              @if (post.description) {
                <p class="feed-card-desc feed-desc">{{ post.description }}</p>
              }

              @if (post.platform === 'YOUTUBE' && post.contentHtml) {
                <div class="feed-media" [innerHTML]="post.contentHtml | safeHtml"></div>
              } @else if (post.thumbnailUrl) {
                <div class="feed-media">
                  <img
                    [src]="post.thumbnailUrl"
                    [alt]="post.title"
                    loading="lazy"
                    (error)="onImgError($event)" />
                </div>
              }
            </div>

            <div
              class="feed-social-bar clickable"
              (click)="openSavers(post, $event)"
              title="Click to view all who saved this">
              <span class="feed-social-icon">👥</span>
              <span class="feed-social-users">
                Saved by
                <a
                  [routerLink]="['/profile']"
                  [queryParams]="{ u: creatorName(post) }"
                  target="_blank"
                  rel="noopener"
                  class="feed-social-author-link"
                  (click)="$event.stopPropagation()">&#64;{{ creatorName(post) }}</a>
                @if ((post.savedCount ?? 1) > 1) {
                  and
                  <button
                    type="button"
                    class="feed-social-extra-btn"
                    (click)="openSavers(post, $event)">
                    {{ (post.savedCount ?? 1) - 1 }} other {{ (post.savedCount ?? 1) - 1 === 1 ? 'user' : 'users' }}
                  </button>
                }
              </span>
            </div>

            <footer class="feed-action-bar">
              <a [href]="post.url" target="_blank" rel="noopener" class="feed-action-btn">
                <span>Open Link</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
              </a>

              <button
                type="button"
                class="feed-action-btn feed-save-btn"
                [class.saved]="isSaved(post)"
                [disabled]="isSaved(post) || savingUrls().has(post.url)"
                (click)="saveFromFeed(post.url)">
                @if (savingUrls().has(post.url)) {
                  <span>Saving...</span>
                } @else if (isSaved(post)) {
                  <span>✓ Saved</span>
                } @else {
                  <span>+ Save to My Clips</span>
                }
              </button>

              <button type="button" class="feed-action-btn feed-share-btn" (click)="sharePost(post)">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="18" cy="5" r="3"></circle>
                  <circle cx="6" cy="12" r="3"></circle>
                  <circle cx="18" cy="19" r="3"></circle>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
                <span>Share</span>
              </button>
            </footer>
          </article>
        }
      }
    </div>

    @if (loading()) {
      <div id="feedLoadingSpinner" class="feed-loading-spinner">
        <div class="feed-spinner-ring"></div>
        <span>Loading more community posts...</span>
      </div>
    }

    @if (!hasMore() && initialized() && visibleFeedPosts().length > 0) {
      <div id="feedEndMarker" class="feed-end-marker">
        <div class="feed-end-dot"></div>
        <span>You're all caught up!</span>
      </div>
    }

    <div #feedSentinel id="feedSentinel" class="feed-sentinel"></div>
  `
})
export class DiscoverFeedComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() active = false;
  @ViewChild('feedSentinel') feedSentinel?: ElementRef<HTMLDivElement>;

  private readonly auth = inject(AuthService);
  private readonly postService = inject(PostService);
  private readonly pwa = inject(PwaService);
  private readonly toast = inject(ToastService);

  readonly feedPosts = signal<PostItem[]>([]);
  readonly loading = signal<boolean>(false);
  readonly hasMore = signal<boolean>(true);
  readonly initialized = signal<boolean>(false);
  readonly savingUrls = signal<Set<string>>(new Set());
  readonly savedInSessionUrls = signal<Set<string>>(new Set());

  private page = 0;
  private observer: IntersectionObserver | null = null;

  readonly visibleFeedPosts = computed(() => {
    const currentUsername = this.auth.username().toLowerCase();
    const myUrls = new Set(this.postService.posts().map((p) => p.url));
    const newlySaved = this.savedInSessionUrls();

    return this.feedPosts().filter((post) => {
      if (newlySaved.has(post.url)) return true; // Keep visible with "✓ Saved" badge after clicking save
      const isMine =
        post.savedByCurrentUser ||
        (post.savedByUsername && post.savedByUsername.toLowerCase() === currentUsername) ||
        myUrls.has(post.url);
      return !isMine;
    });
  });

  ngAfterViewInit(): void {
    this.setupObserver();
    if (this.active && !this.initialized()) {
      void this.loadMore(true);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['active'] && this.active && !this.initialized() && !this.loading()) {
      void this.loadMore(true);
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private setupObserver(): void {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window) || !this.feedSentinel) {
      return;
    }

    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && this.active && this.hasMore() && !this.loading()) {
            void this.loadMore(false);
          }
        }
      },
      { rootMargin: '300px' }
    );

    this.observer.observe(this.feedSentinel.nativeElement);
  }

  async loadMore(reset = false): Promise<void> {
    if (this.loading() || (!reset && !this.hasMore())) return;

    this.loading.set(true);
    if (reset) {
      this.page = 0;
      this.hasMore.set(true);
      this.feedPosts.set([]);
    }

    try {
      const newItems = await this.postService.getCommunityFeed(this.page, 10);
      this.feedPosts.update((list) => [...list, ...newItems]);
      this.hasMore.set(newItems.length >= 10);
      this.page += 1;
      this.initialized.set(true);
    } catch (err) {
      console.error('[Discover Feed] Network error loading feed:', err);
    } finally {
      this.loading.set(false);
    }
  }

  creatorName(post: PostItem): string {
    return post.savedByUsername || 'user';
  }

  creatorProfileTitle(post: PostItem): string {
    return `View @${this.creatorName(post)}'s profile`;
  }

  relativeTime(dateInput: string): string {
    return formatRelativeTime(dateInput);
  }

  isSaved(post: PostItem): boolean {
    return (
      Boolean(post.savedByCurrentUser) ||
      this.savedInSessionUrls().has(post.url) ||
      this.postService.posts().some((p) => p.url === post.url)
    );
  }

  async saveFromFeed(url: string): Promise<void> {
    if (!this.auth.ensureValidSession(false)) {
      if (!this.auth.sessionExpiredNotice()) {
        this.toast.show('Please sign in to save clips', 'error');
      }
      return;
    }

    this.savingUrls.update((set) => new Set(set).add(url));
    const result = await this.postService.savePost(url);
    this.savingUrls.update((set) => {
      const next = new Set(set);
      next.delete(url);
      return next;
    });

    if (result.status === 'ok') {
      this.savedInSessionUrls.update((set) => new Set(set).add(url));
      this.toast.show('Post clipped & saved!', 'success');
    } else if (result.status === 'duplicate') {
      this.savedInSessionUrls.update((set) => new Set(set).add(url));
      this.toast.show(result.error, 'info');
    } else if (!result.authExpired) {
      this.toast.show(result.error, 'error');
    }
  }

  async sharePost(post: PostItem): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: post.title, url: post.url });
        return;
      } catch {
        // User cancelled native share or share failed — fall through only if share is not supported
        return;
      }
    }
    const ok = await copyTextToClipboard(post.url);
    if (ok) {
      this.toast.show('Link copied to clipboard!', 'success');
    } else {
      this.toast.show('Could not copy link automatically', 'error');
    }
  }

  openSavers(post: PostItem, event: Event): void {
    event.stopPropagation();
    this.pwa.openSavedUsersModal({
      url: post.url,
      title: post.title,
      platform: post.platform,
      savedByUsers: post.savedByUsers,
      savedCount: post.savedCount
    });
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.dataset['fallbackApplied']) {
      img.dataset['fallbackApplied'] = '1';
      img.src = 'https://via.placeholder.com/600x320?text=No+Preview';
    }
  }
}

