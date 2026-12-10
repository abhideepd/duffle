import { Injectable, computed, signal } from '@angular/core';

export type AppTheme = 'dark' | 'light' | 'midnight' | 'emerald' | 'sunset';

const THEME_STORAGE_KEY = 'duffle_theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly systemLight = signal<boolean>(this.readSystemLight());
  private readonly storedTheme = signal<AppTheme | null>(this.readStoredTheme());

  readonly activeTheme = computed<AppTheme>(() => {
    const stored = this.storedTheme();
    if (stored) return stored;
    return this.systemLight() ? 'light' : 'dark';
  });

  readonly isLightMode = computed<boolean>(() => this.activeTheme() === 'light');
  readonly isSystemTheme = computed<boolean>(() => this.storedTheme() === null);

  init(): void {
    this.applyTheme(this.activeTheme(), this.storedTheme());

    if (typeof window !== 'undefined') {
      if (typeof window.matchMedia === 'function') {
        const media = window.matchMedia('(prefers-color-scheme: light)');
        media.addEventListener('change', (event) => {
          this.systemLight.set(event.matches);
          this.applyTheme(this.activeTheme(), this.storedTheme());
        });
      }

      window.addEventListener('storage', (event) => {
        if (event.key === THEME_STORAGE_KEY) {
          this.storedTheme.set(this.readStoredTheme());
          this.applyTheme(this.activeTheme(), this.storedTheme());
        }
      });
    }
  }

  toggleLightDark(): void {
    const target: 'light' | 'dark' = this.isLightMode() ? 'dark' : 'light';
    const systemDefault: 'light' | 'dark' = this.systemLight() ? 'light' : 'dark';

    if (target === systemDefault) {
      this.clearThemeOverride();
    } else {
      this.setTheme(target);
    }
  }

  setTheme(theme: AppTheme): void {
    this.storedTheme.set(theme);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
    this.applyTheme(theme, theme);
  }

  clearThemeOverride(): void {
    this.storedTheme.set(null);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.applyTheme(this.activeTheme(), null);
  }

  private readSystemLight(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  }

  private readStoredTheme(): AppTheme | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as AppTheme | null;
      if (
        stored === 'dark' ||
        stored === 'light' ||
        stored === 'midnight' ||
        stored === 'emerald' ||
        stored === 'sunset'
      ) {
        return stored;
      }
    } catch {
      return null;
    }
    return null;
  }

  private applyTheme(theme: AppTheme, stored: AppTheme | null): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);

    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) {
      const content = stored === 'light' || stored === 'dark' ? stored : 'light dark';
      metaScheme.setAttribute('content', content);
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const computedColor = getComputedStyle(root).getPropertyValue('--theme-meta-color').trim();
      if (computedColor) {
        metaTheme.setAttribute('content', computedColor);
      }
    }
  }
}
