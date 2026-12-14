import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME, TagItem } from '../../models/duffle.models';
import { isAuthHttpFailure } from '../interceptors/auth.interceptor';
import { getApiBase } from '../utils/url.utils';
import { IndexedDbService } from './indexed-db.service';
import { ToastService } from './toast.service';

export type CreateTagResult =
  | { status: 'ok'; tag: TagItem }
  | { status: 'duplicate'; tag?: TagItem; error: string }
  | { status: 'error'; error: string; authExpired?: boolean };

@Injectable({
  providedIn: 'root'
})
export class TagService {
  private readonly http = inject(HttpClient);
  private readonly db = inject(IndexedDbService);
  private readonly toast = inject(ToastService);
  private readonly apiBase = getApiBase();

  readonly tags = signal<TagItem[]>([]);
  readonly loading = signal<boolean>(false);

  normalizeTagName(raw: string): string {
    return (raw || '')
      .trim()
      .replace(/^#+/, '')
      .trim()
      .toLowerCase();
  }

  hasWhitespace(raw: string): boolean {
    return /\s/.test(raw || '');
  }

  clearTags(): void {
    this.tags.set([]);
  }

  async fetchTags(): Promise<TagItem[]> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return this.loadOfflineTags();
    }

    this.loading.set(true);
    try {
      const data = await firstValueFrom(this.http.get<TagItem[]>(`${this.apiBase}/tags`));
      const sorted = this.sortTags(data);
      this.tags.set(sorted);
      return sorted;
    } catch (err) {
      if (isAuthHttpFailure(err)) {
        this.clearTags();
        return [];
      }
      console.warn('[Tags] Failed to fetch tags from API, deriving from cache:', err);
      return this.loadOfflineTags();
    } finally {
      this.loading.set(false);
    }
  }

  async loadOfflineTags(): Promise<TagItem[]> {
    const cachedPosts = await this.db.getCachedPosts();
    const counts = new Map<string, number>();
    counts.set(DEFAULT_TAG_NAME, 0);
    counts.set(PRIVATE_TAG_NAME, 0);

    for (const post of cachedPosts) {
      const postTags = post.tags && post.tags.length > 0 ? post.tags : [DEFAULT_TAG_NAME];
      for (const name of postTags) {
        const normalized = this.normalizeTagName(name) || DEFAULT_TAG_NAME;
        counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
      }
    }

    let syntheticId = -1;
    const derived: TagItem[] = [];
    for (const [name, postCount] of counts.entries()) {
      derived.push({
        id: syntheticId--,
        name,
        isDefault: name === DEFAULT_TAG_NAME,
        isSystem: name === DEFAULT_TAG_NAME || name === PRIVATE_TAG_NAME,
        postCount
      });
    }

    const sorted = this.sortTags(derived);
    this.tags.set(sorted);
    return sorted;
  }

  async createTag(rawName: string): Promise<CreateTagResult> {
    if (this.hasWhitespace(rawName)) {
      return { status: 'error', error: 'Tags cannot contain spaces' };
    }
    const normalized = this.normalizeTagName(rawName);
    if (!normalized) {
      return { status: 'error', error: 'Tag name cannot be empty' };
    }
    if (normalized.length > 40) {
      return { status: 'error', error: 'Tag name must be 40 characters or fewer' };
    }

    try {
      const tag = await firstValueFrom(
        this.http.post<TagItem>(`${this.apiBase}/tags`, { name: normalized })
      );
      this.upsertLocalTag(tag);
      return { status: 'ok', tag };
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
          const existing: TagItem | undefined = err.error?.tag;
          if (existing) {
            this.upsertLocalTag(existing);
          }
          return {
            status: 'duplicate',
            tag: existing,
            error: err.error?.error || `Tag #${normalized} already exists`
          };
        }
        return {
          status: 'error',
          error: err.error?.error || 'Failed to create tag'
        };
      }
      return { status: 'error', error: 'Failed to connect to backend service' };
    }
  }

  async deleteTag(id: number): Promise<boolean> {
    try {
      await firstValueFrom(this.http.delete(`${this.apiBase}/tags/${id}`));
      this.tags.update((list) => list.filter((t) => t.id !== id));
      this.toast.show('Tag deleted', 'success');
      return true;
    } catch (err) {
      if (!isAuthHttpFailure(err)) {
        const msg =
          err instanceof HttpErrorResponse && err.error?.error
            ? err.error.error
            : 'Failed to delete tag';
        this.toast.show(msg, 'error');
      }
      return false;
    }
  }

  private upsertLocalTag(tag: TagItem): void {
    this.tags.update((list) => {
      const filtered = list.filter((t) => t.id !== tag.id && t.name !== tag.name);
      return this.sortTags([...filtered, tag]);
    });
  }

  private sortTags(list: TagItem[]): TagItem[] {
    return [...list].sort((a, b) => {
      const rankA = a.isDefault || a.name === DEFAULT_TAG_NAME ? 0 : a.name === PRIVATE_TAG_NAME ? 1 : 2;
      const rankB = b.isDefault || b.name === DEFAULT_TAG_NAME ? 0 : b.name === PRIVATE_TAG_NAME ? 1 : 2;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return a.name.localeCompare(b.name);
    });
  }
}

