import { Component, HostListener, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PostService } from '../../../core/services/post.service';
import { PwaService } from '../../../core/services/pwa.service';
import { formatMonthYear } from '../../../core/utils/url.utils';
import { PostSaver } from '../../../models/duffle.models';

@Component({
  selector: 'app-saved-users-modal',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (pwa.savedUsersContext(); as ctx) {
      <div id="savedUsersModal" class="share-overlay" (click)="onBackdropClick($event)">
        <div class="saved-users-dialog glass-panel">
          <div class="saved-users-header">
            <div class="saved-users-title-group">
              <div class="saved-users-icon">👥</div>
              <div>
                <h3>People Who Saved This Link</h3>
                <span class="saved-users-subtitle" id="savedUsersModalSubtitle">
                  Saved by {{ countLabel() }} {{ countLabel() === 1 ? 'community member' : 'community members' }}
                </span>
              </div>
            </div>
            <button id="closeSavedUsersModalBtn" type="button" class="icon-btn" title="Close" (click)="close()">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="saved-users-link-preview" id="savedUsersLinkPreview">
            <span class="platform-tag" [class]="ctx.platform || 'LINK'">{{ ctx.platform || 'LINK' }}</span>
            <span class="saved-users-link-title">{{ ctx.title || ctx.url }}</span>
            <a [href]="ctx.url" target="_blank" rel="noopener" class="saved-users-link-icon" title="Open original link">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>
          </div>

          <div class="saved-users-list" id="savedUsersList">
            @if (loading() && savers().length === 0 && (!ctx.savedByUsers || ctx.savedByUsers.length === 0)) {
              <div class="saved-users-loading">
                <div class="feed-spinner-ring feed-spinner-ring--centered"></div>
                <span>Loading community members...</span>
              </div>
            } @else if (savers().length > 0) {
              @for (saver of savers(); track saver.userId + '-' + saver.username) {
                <div class="saved-user-row">
                  <div class="saved-user-info-side">
                    <div class="saved-user-avatar">{{ (saver.username || 'u').charAt(0).toUpperCase() }}</div>
                    <div class="saved-user-text">
                      <div class="saved-user-name-row">
                        <a
                          [routerLink]="['/profile']"
                          [queryParams]="{ u: saver.username }"
                          target="_blank"
                          rel="noopener"
                          class="saved-user-name">&#64;{{ saver.username }}</a>
                        @if (isCurrentUser(saver.username, saver.isCurrentUser)) {
                          <span class="saved-user-you-tag">You</span>
                        }
                      </div>
                      <span class="saved-user-subtext">{{ formatSubtext(saver) }}</span>
                    </div>
                  </div>
                  <a
                    [routerLink]="['/profile']"
                    [queryParams]="{ u: saver.username }"
                    target="_blank"
                    rel="noopener"
                    class="saved-user-action-btn">
                    <span>View Profile</span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                      <polyline points="15 3 21 3 21 9"></polyline>
                      <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                  </a>
                </div>
              }
            } @else if (ctx.savedByUsers && ctx.savedByUsers.length > 0) {
              @for (uname of ctx.savedByUsers; track uname) {
                <div class="saved-user-row">
                  <div class="saved-user-info-side">
                    <div class="saved-user-avatar">{{ uname.charAt(0).toUpperCase() }}</div>
                    <div class="saved-user-text">
                      <div class="saved-user-name-row">
                        <a
                          [routerLink]="['/profile']"
                          [queryParams]="{ u: uname }"
                          target="_blank"
                          rel="noopener"
                          class="saved-user-name">&#64;{{ uname }}</a>
                        @if (isCurrentUser(uname, false)) {
                          <span class="saved-user-you-tag">You</span>
                        }
                      </div>
                      <span class="saved-user-subtext">Community Member</span>
                    </div>
                  </div>
                  <a
                    [routerLink]="['/profile']"
                    [queryParams]="{ u: uname }"
                    target="_blank"
                    rel="noopener"
                    class="saved-user-action-btn">
                    <span>View Profile</span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                      <polyline points="15 3 21 3 21 9"></polyline>
                      <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                  </a>
                </div>
              }
            } @else {
              <div class="saved-users-empty">
                No savers found for this link.
              </div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class SavedUsersModalComponent {
  readonly pwa = inject(PwaService);
  private readonly postService = inject(PostService);
  private readonly auth = inject(AuthService);

  readonly savers = signal<PostSaver[]>([]);
  readonly loading = signal<boolean>(false);
  readonly countLabel = signal<number>(1);

  constructor() {
    effect(() => {
      const ctx = this.pwa.savedUsersContext();
      if (!ctx) {
        this.savers.set([]);
        this.loading.set(false);
        return;
      }

      const initialCount = ctx.savedByUsers?.length || ctx.savedCount || 1;
      this.countLabel.set(initialCount);
      this.savers.set([]);
      void this.loadSavers(ctx.url);
    });
  }

  private async loadSavers(url: string): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.postService.getSaversForUrl(url);
      if (Array.isArray(list) && list.length > 0) {
        this.savers.set(list);
        this.countLabel.set(list.length);
      }
    } catch (err) {
      console.warn('[rel8] Could not fetch enriched savers details:', err);
    } finally {
      this.loading.set(false);
    }
  }

  isCurrentUser(username: string, flagged?: boolean): boolean {
    if (flagged) return true;
    const current = this.auth.isAuthenticated() ? this.auth.username() : '';
    return Boolean(current && username.toLowerCase() === current.toLowerCase());
  }

  formatSubtext(saver: PostSaver): string {
    const joinedDate = formatMonthYear(saver.memberSince);
    const totalClips =
      saver.totalSaved !== undefined
        ? `${saver.totalSaved} ${saver.totalSaved === 1 ? 'clip' : 'clips'}`
        : '';
    if (joinedDate && totalClips) {
      return `Joined ${joinedDate} • ${totalClips}`;
    }
    if (joinedDate) {
      return `Member since ${joinedDate}`;
    }
    return 'Community Member';
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.pwa.savedUsersContext()) {
      this.close();
    }
  }

  close(): void {
    this.pwa.closeSavedUsersModal();
  }
}

