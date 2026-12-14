import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DEFAULT_TAG_NAME, ParsePreview, PostItem, PostSaver, UserProfile } from '../../models/duffle.models';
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
  readonly isOffline = signal<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  readonly highlightedPostId = signal<number | null>(null);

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
          void this.fetchPosts();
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
    this.posts.set([]);
    this.tagService.clearTags();
    this.settings.clearSettings();
  }

  async fetchPosts(): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await this.loadOfflinePosts();
      return;
    }

    try {
      const data = await firstValueFrom(this.http.get<PostItem[]>(`${this.apiBase}/posts`));
      this.posts.set(data);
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

  async loadOfflinePosts(): Promise<void> {
    const cached = await this.db.getCachedPosts();
    this.posts.set(cached);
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
      this.posts.update((list) => [post, ...list]);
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
    try {
      await firstValueFrom(this.http.delete(`${this.apiBase}/posts/${id}`));
      this.posts.update((list) => list.filter((p) => p.id !== id));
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

