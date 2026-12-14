import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DEFAULT_TAG_NAME,
  FilterValue,
  PagedPostsResponse,
  ParsePreview,
  PostItem,
  PostSaver,
  TagFilterValue,
  UserProfile,
  computeDomainCounts
} from '../../models/duffle.models';
import { isAuthHttpFailure } from '../interceptors/auth.interceptor';
import { getApiBase } from '../utils/url.utils';
import { AuthService } from './auth.service';
import { IndexedDbService } from './indexed-db.service';
import { SettingsService } from './settings.service';
import { TagService } from './tag.service';
import { ToastService } from './toast.service';

export type SavePostResult =
  | { status: 'ok'; post: PostItem }
  | { status: 'duplicate'; error: string; existingPostId?: number }
  | { status: 'error'; error: string; authExpired?: boolean };

@Injectable({
  providedIn: 'root'
})
export class PostService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly db = inject(IndexedDbService);
  private readonly settings = inject(SettingsService);
  private readonly tagService = inject(TagService);
  private readonly toast = inject(ToastService);
  private readonly apiBase = getApiBase();

  readonly posts = signal<PostItem[]>([]);
  readonly totalUserPosts = signal<number>(0);
  readonly totalFilteredPosts = signal<number>(0);
  readonly domainCounts = signal<Record<string, number>>({ ALL: 0 });
  readonly loadingPosts = signal<boolean>(false);
  readonly loadingMorePosts = signal<boolean>(false);
  readonly hasMorePosts = signal<boolean>(false);
  readonly postsInitialized = signal<boolean>(false);
  readonly isOffline = signal<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  readonly highlightedPostId = signal<number | null>(null);

  private currentPage = 0;
  private readonly pageSize = 12;
  private activeQueryFilter: FilterValue = 'ALL';
  private activeQueryTag: TagFilterValue = 'ALL';
  private activeQuerySearch = '';
  private fetchSeq = 0;

  constructor() {
    effect(() => {
      if (!this.auth.isAuthenticated()) {
        this.clearPosts();
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOffline.set(false);
        this.toast.show('Back online! Syncing latest posts...', 'success');
        if (this.auth.isAuthenticated()) {
          void this.fetchPostsPaged({
            reset: true,
            filter: this.activeQueryFilter,
            tag: this.activeQueryTag,
            search: this.activeQuerySearch
          });
          void this.tagService.fetchTags();
          void this.settings.fetchSettings();
        }
      });

      window.addEventListener('offline', () => {
        this.isOffline.set(true);
        this.toast.show('Connection lost. Working offline.', 'error');
        if (this.auth.isAuthenticated()) {
          void this.loadOfflinePosts();
          void this.tagService.loadOfflineTags();
        }
      });

      if (!navigator.onLine) {
        this.toast.show('Offline Mode: Showing cached 50 recent posts', 'error');
      }
    }
  }

  clearPosts(): void {
    this.fetchSeq++;
    this.posts.set([]);
    this.totalUserPosts.set(0);
    this.totalFilteredPosts.set(0);
    this.domainCounts.set({ ALL: 0 });
    this.currentPage = 0;
    this.loadingPosts.set(false);
    this.loadingMorePosts.set(false);
    this.hasMorePosts.set(false);
    this.postsInitialized.set(false);
    this.tagService.clearTags();
    this.settings.clearSettings();
  }

  async fetchPostsPaged(options?: {
    reset?: boolean;
    filter?: FilterValue;
    tag?: TagFilterValue;
    search?: string;
    size?: number;
  }): Promise<void> {
    const reset = options?.reset ?? true;
    if (options?.filter !== undefined) this.activeQueryFilter = options.filter;
    if (options?.tag !== undefined) this.activeQueryTag = options.tag;
    if (options?.search !== undefined) this.activeQuerySearch = options.search;

    if (!reset && (this.loadingPosts() || this.loadingMorePosts() || !this.hasMorePosts())) {
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.loadOfflinePosts(this.activeQueryFilter, this.activeQueryTag, this.activeQuerySearch);
      return;
    }

    const requestSeq = reset ? ++this.fetchSeq : this.fetchSeq;
    const pageToFetch = reset ? 0 : this.currentPage;
    const size = options?.size ?? this.pageSize;

    if (reset) {
      this.loadingPosts.set(true);
      this.hasMorePosts.set(true);
    } else {
      this.loadingMorePosts.set(true);
    }

    let params = new HttpParams()
      .set('page', String(pageToFetch))
      .set('size', String(size));
    if (this.activeQueryFilter !== 'ALL') {
      params = params.set('platform', this.activeQueryFilter);
    }
    if (this.activeQueryTag !== 'ALL') {
      params = params.set('tag', this.activeQueryTag);
    }
    const trimmedSearch = this.activeQuerySearch.trim();
    if (trimmedSearch) {
      params = params.set('q', trimmedSearch);
    }

    try {
      const res = await firstValueFrom(
        this.http.get<PagedPostsResponse>(`${this.apiBase}/posts/paged`, { params })
      );

      if (requestSeq !== this.fetchSeq) return;

      const items = res.items ?? [];
      if (reset) {
        this.posts.set(items);
        this.currentPage = 1;
      } else {
        this.posts.update((existing) => {
          const seen = new Set(existing.map((p) => p.id));
          const uniqueNew = items.filter((p) => !seen.has(p.id));
          return [...existing, ...uniqueNew];
        });
        this.currentPage = pageToFetch + 1;
      }

      this.hasMorePosts.set(Boolean(res.hasMore));
      this.totalFilteredPosts.set(res.totalElements ?? items.length);
      this.totalUserPosts.set(res.totalUserPosts ?? res.totalElements ?? items.length);
      if (res.domainCounts) {
        this.domainCounts.set(res.domainCounts);
      }
      this.postsInitialized.set(true);

      const isUnfilteredFirstPage =
        pageToFetch === 0 &&
        this.activeQueryFilter === 'ALL' &&
        this.activeQueryTag === 'ALL' &&
        !trimmedSearch;
      if (isUnfilteredFirstPage) {
        void this.db.savePostsToCache(items);
      }
    } catch (err) {
      if (requestSeq !== this.fetchSeq) return;
      if (isAuthHttpFailure(err)) {
        this.auth.handleSessionExpired();
        this.clearPosts();
        return;
      }
      console.warn('[Posts] Paged API error, falling back to local cache:', err);
      if (reset) {
        await this.loadOfflinePosts(this.activeQueryFilter, this.activeQueryTag, this.activeQuerySearch);
      } else {
        this.hasMorePosts.set(false);
      }
    } finally {
      if (requestSeq === this.fetchSeq) {
        this.loadingPosts.set(false);
        this.loadingMorePosts.set(false);
      }
    }
  }

  async loadMorePosts(): Promise<void> {
    await this.fetchPostsPaged({ reset: false });
  }

  async fetchPosts(): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.loadOfflinePosts();
      return;
    }

    try {
      const data = await firstValueFrom(this.http.get<PostItem[]>(`${this.apiBase}/posts`));
      this.posts.set(data);
      this.totalUserPosts.set(data.length);
      this.totalFilteredPosts.set(data.length);
      this.domainCounts.set(computeDomainCounts(data));
      this.hasMorePosts.set(false);
      this.postsInitialized.set(true);
      void this.db.savePostsToCache(data);
    } catch (err) {
      if (isAuthHttpFailure(err)) {
        this.auth.handleSessionExpired();
        this.clearPosts();
        return;
      }
      console.warn('[Posts] API network error, falling back to local cache:', err);
      await this.loadOfflinePosts();
    }
  }

  async loadOfflinePosts(
    filter: FilterValue = 'ALL',
    tag: TagFilterValue = 'ALL',
    search = ''
  ): Promise<void> {
    const cached = await this.db.getCachedPosts();
    this.totalUserPosts.set(cached.length);
    this.domainCounts.set(computeDomainCounts(cached));

    const filtered = cached.filter((post) => this.matchesQuery(post, filter, tag, search));

    this.posts.set(filtered);
    this.totalFilteredPosts.set(filtered.length);
    this.hasMorePosts.set(false);
    this.postsInitialized.set(true);
  }

  async parsePreview(url: string): Promise<ParsePreview | null> {
    try {
      return await firstValueFrom(
        this.http.post<ParsePreview>(`${this.apiBase}/posts/parse`, { url })
      );
    } catch {
      return null;
    }
  }

  async savePost(url: string, tags?: string[]): Promise<SavePostResult> {
    const fallback = this.settings.defaultTag() || DEFAULT_TAG_NAME;
    const rawTags = tags ?? [];
    if (rawTags.some((t) => this.tagService.hasWhitespace(this.tagService.normalizeTagName(t)))) {
      return { status: 'error', error: 'Tags cannot contain spaces' };
    }
    const normalizedTags =
      rawTags.length > 0
        ? rawTags.map((t) => this.tagService.normalizeTagName(t)).filter(Boolean)
        : [fallback];
    const payloadTags = normalizedTags.length > 0 ? normalizedTags : [fallback];

    try {
      const post = await firstValueFrom(
        this.http.post<PostItem>(`${this.apiBase}/posts`, { url, tags: payloadTags })
      );
      this.totalUserPosts.update((c) => c + 1);
      this.domainCounts.update((counts) => ({
        ...counts,
        ALL: (counts['ALL'] ?? 0) + 1,
        [post.platform]: (counts[post.platform] ?? 0) + 1
      }));
      if (this.matchesActiveQuery(post)) {
        this.posts.update((list) => [post, ...list]);
        this.totalFilteredPosts.update((c) => c + 1);
      }
      void this.db.saveSinglePostToCache(post);
      void this.tagService.fetchTags();
      return { status: 'ok', post };
    } catch (err) {
      if (isAuthHttpFailure(err)) {
        return {
          status: 'error',
          authExpired: true,
          error: 'Your session expired. Please sign in again.'
        };
      }
      if (err instanceof HttpErrorResponse) {
        if (err.status === 409) {
          return {
            status: 'duplicate',
            error: err.error?.error || 'You already saved this link! Showing existing clip.',
            existingPostId: err.error?.existingPostId
          };
        }
        return {
          status: 'error',
          error: err.error?.error || err.error?.message || 'Failed to save post'
        };
      }
      return { status: 'error', error: 'Failed to connect to backend service' };
    }
  }

  async updatePostTags(
    postId: number,
    tags: string[]
  ): Promise<{ status: 'ok'; post: PostItem } | { status: 'error'; error: string; authExpired?: boolean }> {
    const fallback = this.settings.defaultTag() || DEFAULT_TAG_NAME;
    if (tags.some((t) => this.tagService.hasWhitespace(this.tagService.normalizeTagName(t)))) {
      return { status: 'error', error: 'Tags cannot contain spaces' };
    }
    const normalizedTags = tags
      .map((t) => this.tagService.normalizeTagName(t))
      .filter(Boolean);
    const payloadTags = normalizedTags.length > 0 ? normalizedTags : [fallback];

    try {
      const updated = await firstValueFrom(
        this.http.put<PostItem>(`${this.apiBase}/posts/${postId}/tags`, { tags: payloadTags })
      );
      this.posts.update((list) => list.map((p) => (p.id === postId ? updated : p)));
      void this.db.saveSinglePostToCache(updated);
      void this.tagService.fetchTags();
      return { status: 'ok', post: updated };
    } catch (err) {
      if (isAuthHttpFailure(err)) {
        return {
          status: 'error',
          authExpired: true,
          error: 'Your session expired. Please sign in again.'
        };
      }
      const msg =
        err instanceof HttpErrorResponse && err.error?.error
          ? err.error.error
          : 'Failed to update tags';
      return { status: 'error', error: msg };
    }
  }

  async deletePost(id: number): Promise<boolean> {
    const removed = this.posts().find((p) => p.id === id);
    try {
      await firstValueFrom(this.http.delete(`${this.apiBase}/posts/${id}`));
      this.posts.update((list) => list.filter((p) => p.id !== id));
      this.totalUserPosts.update((c) => Math.max(0, c - 1));
      this.totalFilteredPosts.update((c) => Math.max(0, c - 1));
      if (removed) {
        this.domainCounts.update((counts) => ({
          ...counts,
          ALL: Math.max(0, (counts['ALL'] ?? 0) - 1),
          [removed.platform]: Math.max(0, (counts[removed.platform] ?? 0) - 1)
        }));
      }
      void this.db.deletePostFromCache(id);
      void this.tagService.fetchTags();
      this.toast.show('Post deleted', 'success');
      return true;
    } catch (err) {
      if (!isAuthHttpFailure(err)) {
        this.toast.show('Failed to delete post', 'error');
      }
      return false;
    }
  }

  private matchesActiveQuery(post: PostItem): boolean {
    return this.matchesQuery(post, this.activeQueryFilter, this.activeQueryTag, this.activeQuerySearch);
  }

  private matchesQuery(
    post: PostItem,
    filter: FilterValue,
    tag: TagFilterValue,
    search: string
  ): boolean {
    const postTags = post.tags && post.tags.length > 0 ? post.tags : [DEFAULT_TAG_NAME];
    if (filter !== 'ALL' && post.platform !== filter) {
      return false;
    }
    if (tag !== 'ALL' && !postTags.includes(tag)) {
      return false;
    }
    const query = search.toLowerCase().trim();
    if (!query) return true;
    const cleanQuery = query.startsWith('#') ? query.slice(1) : query;
    return (
      post.title.toLowerCase().includes(query) ||
      Boolean(post.author && post.author.toLowerCase().includes(query)) ||
      Boolean(post.description && post.description.toLowerCase().includes(query)) ||
      Boolean(cleanQuery && postTags.some((t) => t.toLowerCase().includes(cleanQuery)))
    );
  }

  async getCommunityFeed(page: number, size = 10): Promise<PostItem[]> {
    const res = await firstValueFrom(
      this.http.get<PostItem[] | { content: PostItem[] }>(
        `${this.apiBase}/posts/feed?page=${page}&size=${size}`
      )
    );
    return Array.isArray(res) ? res : (res.content ?? []);
  }

  async getUserProfile(username: string): Promise<UserProfile> {
    return firstValueFrom(
      this.http.get<UserProfile>(`${this.apiBase}/posts/user/${encodeURIComponent(username)}`)
    );
  }

  async getSaversForUrl(url: string): Promise<PostSaver[]> {
    return firstValueFrom(
      this.http.get<PostSaver[]>(`${this.apiBase}/posts/savers?url=${encodeURIComponent(url)}`)
    );
  }

  triggerDuplicateHighlight(postId: number): void {
    this.highlightedPostId.set(null);
    setTimeout(() => {
      this.highlightedPostId.set(postId);
      const el = document.getElementById(`post-card-${postId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setTimeout(() => {
        if (this.highlightedPostId() === postId) {
          this.highlightedPostId.set(null);
        }
      }, 3000);
    }, 120);
  }
}

