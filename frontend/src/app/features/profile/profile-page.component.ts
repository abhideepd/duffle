import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { PwaService } from '../../core/services/pwa.service';
import { ToastService } from '../../core/services/toast.service';
import { formatShortDate } from '../../core/utils/url.utils';
import { DEFAULT_TAG_NAME, FilterValue, PRIVATE_TAG_NAME, PostItem, TagFilterValue, computeDomainCounts } from '../../models/duffle.models';
import { FilterBarComponent, TagFilterOption } from '../../shared/components/filter-bar/filter-bar.component';
import { PageLayoutComponent } from '../../shared/components/page-layout/page-layout.component';
import { PostCardComponent } from '../../shared/components/post-card/post-card.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [PageLayoutComponent, FilterBarComponent, PostCardComponent, RouterLink],
  template: `
    <app-page-layout mode="profile">
      <section class="profile-card glass-panel">
        <div class="profile-cover-banner">
          <div class="profile-cover-gradient"></div>
          <div class="profile-cover-pattern"></div>
        </div>

        <div class="profile-header-body">
          <div class="profile-header-top">
            <div class="profile-identity-group">
              <div class="profile-avatar-wrapper">
                <div class="profile-page-avatar" id="profilePageAvatar">
                  {{ displayUsername().charAt(0).toUpperCase() || 'U' }}
                </div>
                <span class="profile-online-badge" title="Public Profile"></span>
              </div>

              <div class="profile-identity-info">
                <div class="profile-title-row">
                  <h1 id="profilePageUsername" class="profile-username-heading">&#64;{{ displayUsername() }}</h1>
                  <span class="profile-badge-pill">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                    <span>Curator</span>
                  </span>
                </div>
                <p class="profile-bio-text">
                  Public collection of clips and links curated by <strong id="profileBioName">&#64;{{ displayUsername() }}</strong>.
                </p>
                <div class="profile-identity-meta">
                  <span class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                      <line x1="16" y1="2" x2="16" y2="6"></line>
                      <line x1="8" y1="2" x2="8" y2="6"></line>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    <span id="profilePageJoined">{{ joinedLabel() }}</span>
                  </span>
                  <span class="meta-dot">•</span>
                  <span class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="2" y1="12" x2="22" y2="12"></line>
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                    </svg>
                    <span>Public Feed</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="profile-stats-card">
              <div class="profile-stat-item">
                <span class="profile-stat-number" id="profilePageTotalSaved">{{ totalSaved() }}</span>
                <span class="profile-stat-label">Saved Links</span>
              </div>
            </div>
          </div>

          <div class="profile-readonly-banner">
            <div class="readonly-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
            </div>
            <div class="readonly-text">
              <span>
                You are viewing <strong id="profileNoticeName">&#64;{{ displayUsername() }}</strong>'s feeds in read-only mode. You cannot save links into their account. To save any link to your own account, click <strong>+ Save to My Clips</strong>.
              </span>
            </div>
          </div>

          @if (!auth.isAuthenticated()) {
            <div class="profile-signed-out-banner" role="status">
              <div>
                <strong>You are signed out</strong>
                <span>{{ auth.sessionExpiredNotice() || 'Sign in to save links from this collection to your own clips.' }}</span>
              </div>
              <a routerLink="/" class="btn btn-primary profile-signin-btn">Sign In</a>
            </div>
          }

          <div class="profile-nav-tabs">
            <button type="button" class="profile-nav-tab active">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                <polyline points="17 21 17 13 7 13 7 21"></polyline>
                <polyline points="7 3 7 8 15 8"></polyline>
              </svg>
              <span>Saved Clips</span>
              <span class="profile-tab-count" id="profileTabCount">{{ totalSaved() }}</span>
            </button>
          </div>
        </div>
      </section>

      <div class="profile-gallery-controls">
        <app-filter-bar
          [activeFilter]="activeFilter()"
          [activeTag]="activeTag()"
          [availableTags]="profileTagOptions()"
          [domainCounts]="domainCounts()"
          [searchQuery]="searchQuery()"
          searchPlaceholder="Search saved links or #tags..."
          (filterChange)="activeFilter.set($event)"
          (tagChange)="activeTag.set($event)"
          (searchChange)="searchQuery.set($event)" />
      </div>

      @if (loading()) {
        <div id="profileLoading" class="feed-loading-spinner feed-loading-spinner--lg">
          <div class="feed-spinner-ring"></div>
          <span>Loading user's collection...</span>
        </div>
      } @else if (filteredPosts().length > 0) {
        <div id="profilePostsGrid" class="posts-grid">
          @for (post of filteredPosts(); track post.id) {
            <app-post-card
              [post]="post"
              mode="public"
              [isAlreadySaved]="isPostSavedByViewer(post)"
              [isSaving]="savingUrls().has(post.url)"
              (saveToMyClips)="onSaveToMyClips($event)"
              (sharePost)="onSharePost($event)"
              (tagClick)="onCardTagClick($event)"
              (openSavers)="onOpenSavers($event)" />
          }
        </div>
      } @else {
        <div id="profileEmptyState" class="empty-state">
          <div class="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h4>No Saved Links Found</h4>
          <p id="profileEmptyDesc">{{ emptyDescription() }}</p>
        </div>
      }
    </app-page-layout>
  `
})
export class ProfilePageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  private readonly postService = inject(PostService);
  private readonly pwa = inject(PwaService);
  private readonly toast = inject(ToastService);

  readonly displayUsername = signal<string>('');
  readonly joinedLabel = signal<string>('Joined rel8');
  readonly totalSaved = signal<number>(0);
  readonly profilePosts = signal<PostItem[]>([]);
  readonly loading = signal<boolean>(true);
  readonly notFound = signal<boolean>(false);
  readonly activeFilter = signal<FilterValue>('ALL');
  readonly activeTag = signal<TagFilterValue>('ALL');
  readonly searchQuery = signal<string>('');
  readonly savingUrls = signal<Set<string>>(new Set());
  readonly mySavedUrls = signal<Set<string>>(new Set());

  private sub?: Subscription;

  readonly domainCounts = computed<Record<string, number>>(() =>
    computeDomainCounts(this.profilePosts())
  );

  readonly profileTagOptions = computed<TagFilterOption[]>(() => {
    const counts = new Map<string, number>();
    for (const post of this.profilePosts()) {
      const postTags = post.tags && post.tags.length > 0 ? post.tags : [DEFAULT_TAG_NAME];
      for (const t of postTags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({
        name,
        count,
        isDefault: name === DEFAULT_TAG_NAME
      }))
      .sort((a, b) => {
        const rankA = a.isDefault || a.name === DEFAULT_TAG_NAME ? 0 : a.name === PRIVATE_TAG_NAME ? 1 : 2;
        const rankB = b.isDefault || b.name === DEFAULT_TAG_NAME ? 0 : b.name === PRIVATE_TAG_NAME ? 1 : 2;
        if (rankA !== rankB) return rankA - rankB;
        return a.name.localeCompare(b.name);
      });
  });

  readonly filteredPosts = computed(() => {
    const filter = this.activeFilter();
    const tagFilter = this.activeTag();
    const query = this.searchQuery().toLowerCase().trim();
    const cleanQuery = query.startsWith('#') ? query.slice(1) : query;

    return this.profilePosts().filter((post) => {
      const postTags = post.tags && post.tags.length > 0 ? post.tags : [DEFAULT_TAG_NAME];
      const matchesFilter = filter === 'ALL' || post.platform === filter;
      const matchesTag = tagFilter === 'ALL' || postTags.includes(tagFilter);
      const matchesSearch =
        !query ||
        post.title.toLowerCase().includes(query) ||
        (post.author && post.author.toLowerCase().includes(query)) ||
        (post.description && post.description.toLowerCase().includes(query)) ||
        (cleanQuery && postTags.some((t) => t.toLowerCase().includes(cleanQuery)));
      return matchesFilter && matchesTag && matchesSearch;
    });
  });

  readonly emptyDescription = computed(() => {
    if (this.notFound()) {
      return `User @${this.displayUsername()} does not exist or has no public profile.`;
    }
    return 'This user has not saved any links under this category.';
  });

  ngOnInit(): void {
    if (this.auth.ensureValidSession(true)) {
      void this.loadViewerSavedUrls();
    }

    this.sub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(
      ([paramMap, queryParams]) => {
        const paramUser =
          paramMap.get('username') ||
          queryParams.get('u') ||
          queryParams.get('user') ||
          '';
        const clean = paramUser.replace(/^@/, '').trim();

        if (!clean) {
          void this.router.navigateByUrl('/');
          return;
        }

        this.displayUsername.set(clean);
        void this.fetchProfile(clean);
      }
    );
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private async loadViewerSavedUrls(): Promise<void> {
    await this.postService.fetchPosts();
    this.mySavedUrls.set(new Set(this.postService.posts().map((p) => p.url)));
  }

  private async fetchProfile(username: string): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);
    try {
      const data = await this.postService.getUserProfile(username);
      const posts = data.posts ?? [];
      this.profilePosts.set(posts);
      this.displayUsername.set(data.username || username);
      this.totalSaved.set(data.totalSaved !== undefined ? data.totalSaved : posts.length);
      this.joinedLabel.set(`Member since ${formatShortDate(data.memberSince)}`);
    } catch {
      this.profilePosts.set([]);
      this.notFound.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  isPostSavedByViewer(post: PostItem): boolean {
    return Boolean(post.savedByCurrentUser) || this.mySavedUrls().has(post.url);
  }

  async onSaveToMyClips(url: string): Promise<void> {
    if (!this.auth.ensureValidSession(false)) {
      if (!this.auth.sessionExpiredNotice()) {
        this.toast.show('Please sign in to save links to your clips', 'error');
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
      this.mySavedUrls.update((set) => new Set(set).add(url));
      this.toast.show('Saved to your clips!', 'success');
    } else if (result.status === 'duplicate') {
      this.mySavedUrls.update((set) => new Set(set).add(url));
      this.toast.show('Already saved in your clips!', 'info');
    } else if (!result.authExpired) {
      this.toast.show(result.error || 'Failed to save link', 'error');
    }
  }

  onSharePost(post: PostItem): void {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: post.title, url: post.url }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(post.url).then(() => {
        this.toast.show('Link copied to clipboard!', 'success');
      });
    }
  }

  onOpenSavers(post: PostItem): void {
    this.pwa.openSavedUsersModal({
      url: post.url,
      title: post.title,
      platform: post.platform,
      savedByUsers: post.savedByUsers,
      savedCount: post.savedCount
    });
  }

  onCardTagClick(tagName: string): void {
    this.activeTag.update((current) => (current === tagName ? 'ALL' : tagName));
  }
}
