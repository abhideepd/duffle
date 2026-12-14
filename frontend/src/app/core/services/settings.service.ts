import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME } from '../../models/duffle.models';
import { isAuthHttpFailure } from '../interceptors/auth.interceptor';
import { getApiBase } from '../utils/url.utils';
import { TagService } from './tag.service';
import { ToastService } from './toast.service';

export type DefaultTagChoice = typeof DEFAULT_TAG_NAME | typeof PRIVATE_TAG_NAME;

const DEFAULT_TAG_STORAGE_KEY = 'duffle_default_tag';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly tagService = inject(TagService);
  private readonly toast = inject(ToastService);
  private readonly apiBase = getApiBase();

  readonly defaultTag = signal<DefaultTagChoice>(this.readCachedDefaultTag());
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);

  async fetchSettings(): Promise<DefaultTagChoice> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return this.defaultTag();
    }

    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<{ defaultTag?: string }>(`${this.apiBase}/settings`)
      );
      const normalized = this.normalizeDefaultTag(res?.defaultTag);
      this.setLocalDefaultTag(normalized);
      return normalized;
    } catch (err) {
      console.warn('[Settings] Failed to load settings from API:', err);
      return this.defaultTag();
    } finally {
      this.loading.set(false);
    }
  }

  async setDefaultTag(tag: DefaultTagChoice): Promise<boolean> {
    const normalized = this.normalizeDefaultTag(tag);
    this.saving.set(true);
    try {
      const res = await firstValueFrom(
        this.http.put<{ defaultTag?: string }>(`${this.apiBase}/settings`, {
          defaultTag: normalized
        })
      );
      const saved = this.normalizeDefaultTag(res?.defaultTag ?? normalized);
      this.setLocalDefaultTag(saved);
      void this.tagService.fetchTags();
      this.toast.show(`Default tag set to #${saved}`, 'success');
      return true;
    } catch (err) {
      if (!isAuthHttpFailure(err)) {
        const msg =
          err instanceof HttpErrorResponse && err.error?.error
            ? err.error.error
            : 'Failed to update default tag';
        this.toast.show(msg, 'error');
      }
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  clearSettings(): void {
    this.defaultTag.set(DEFAULT_TAG_NAME);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(DEFAULT_TAG_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  private normalizeDefaultTag(value?: string | null): DefaultTagChoice {
    return value?.toLowerCase() === PRIVATE_TAG_NAME
      ? PRIVATE_TAG_NAME
      : DEFAULT_TAG_NAME;
  }

  private setLocalDefaultTag(tag: DefaultTagChoice): void {
    this.defaultTag.set(tag);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(DEFAULT_TAG_STORAGE_KEY, tag);
      } catch {
        // Ignore storage errors
      }
    }
  }

  private readCachedDefaultTag(): DefaultTagChoice {
    if (typeof localStorage === 'undefined') return DEFAULT_TAG_NAME;
    try {
      const stored = localStorage.getItem(DEFAULT_TAG_STORAGE_KEY);
      return stored === PRIVATE_TAG_NAME ? PRIVATE_TAG_NAME : DEFAULT_TAG_NAME;
    } catch {
      return DEFAULT_TAG_NAME;
    }
  }
}

