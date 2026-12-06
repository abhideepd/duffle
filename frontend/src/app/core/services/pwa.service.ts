import { Injectable, inject, signal } from '@angular/core';
import { SavedUsersModalContext } from '../../models/duffle.models';
import { ToastService } from './toast.service';

export type UserPlatform = 'ios' | 'android' | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Injectable({
  providedIn: 'root'
})
export class PwaService {
  private readonly toast = inject(ToastService);

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  readonly isPwaMode = signal<boolean>(this.checkRunningInPWA());
  readonly installModalOpen = signal<boolean>(false);
  readonly installModalTab = signal<UserPlatform>(this.detectUserPlatform());
  readonly savedUsersContext = signal<SavedUsersModalContext | null>(null);

  init(): void {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => console.log('[ServiceWorker] Registered Successfully'))
        .catch((err) => console.warn('[ServiceWorker] Registration failed:', err));
    }

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      console.log('[PWA] beforeinstallprompt event captured');
    });

    window.addEventListener('appinstalled', () => {
      console.log('[PWA] rel8 app was installed successfully');
      this.deferredPrompt = null;
      this.isPwaMode.set(true);
      this.closeInstallModal();
      this.toast.show('rel8 PWA installed successfully!', 'success');
    });
  }

  checkRunningInPWA(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
      Boolean(document.referrer && document.referrer.includes('android-app://'))
    );
  }

  detectUserPlatform(): UserPlatform {
    if (typeof navigator === 'undefined') return 'desktop';
    const ua = navigator.userAgent || navigator.vendor || '';
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /android/i.test(ua);
    if (isIOS) return 'ios';
    if (isAndroid) return 'android';
    return 'desktop';
  }

  async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) {
      return 'unavailable';
    }
    await this.deferredPrompt.prompt();
    const { outcome } = await this.deferredPrompt.userChoice;
    this.deferredPrompt = null;
    return outcome;
  }

  openInstallModal(tab?: UserPlatform): void {
    this.installModalTab.set(tab ?? this.detectUserPlatform());
    this.installModalOpen.set(true);
  }

  closeInstallModal(): void {
    this.installModalOpen.set(false);
  }

  openSavedUsersModal(context: SavedUsersModalContext): void {
    this.savedUsersContext.set({
      ...context,
      url: context.url.replace(/&amp;/g, '&')
    });
  }

  closeSavedUsersModal(): void {
    this.savedUsersContext.set(null);
  }
}

