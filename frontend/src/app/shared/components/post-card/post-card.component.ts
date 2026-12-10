import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SafeHtmlPipe } from '../../../core/pipes/safe-html.pipe';
import { copyTextToClipboard, formatShortDate } from '../../../core/utils/url.utils';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME, PostItem } from '../../../models/duffle.models';

@Component({
  selector: 'app-post-card',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe],
  template: `
    <div
      class="post-card"
      [class.highlight-glow]="isHighlighted"
      [id]="'post-card-' + post.id">
      <div class="card-media">
        <span class="platform-tag" [class]="post.platform">{{ post.platform }}</span>

        @if (post.platform === 'YOUTUBE' && post.contentHtml) {
          <div class="card-media-embed" [innerHTML]="post.contentHtml | safeHtml"></div>
        } @else if (post.thumbnailUrl) {
          <img
            [src]="post.thumbnailUrl"
            [alt]="post.title"
            loading="lazy"
            (error)="onImgError($event)" />
        } @else {
          <div class="card-media-placeholder">
            No Image Preview
          </div>
        }
      </div>

      <div class="card-body">
        <h4 class="card-title">{{ post.title }}</h4>
        <div class="card-author">{{ post.author || post.platform }}</div>

        <div class="card-tags-row">
          @for (tag of postTags; track tag) {
            <button
              type="button"
              class="card-tag-chip"
              [class.default-tag]="tag === defaultTagName"
              [class.private-tag]="tag === privateTagName"
              (click)="tagClick.emit(tag)"
              [title]="tag === privateTagName ? 'Private (hidden from Discover Feed) · Click to filter' : 'Filter by #' + tag">
              {{ tag === privateTagName ? '🔒 #' + tag : '#' + tag }}
            </button>
          }
          @if (mode === 'owner') {
            <button
              type="button"
              class="card-tag-edit-btn"
              [attr.aria-label]="'Edit tags for ' + post.title"
              title="Edit tags"
              (click)="editTags.emit(post)">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
              <span>Tags</span>
            </button>
          }
        </div>

        @if (socialInfo; as social) {
          <div
            class="card-social-badge clickable"
            (click)="openSavers.emit(post)"
            [title]="'Click to view all ' + post.savedCount + ' users who saved this'">
            <span>
              👥 Saved by {{ post.savedCount }} users (incl.
              <a
                [routerLink]="['/profile']"
                [queryParams]="{ u: social.firstUser }"
                target="_blank"
                rel="noopener"
                class="feed-social-author-link"
                (click)="$event.stopPropagation()">&#64;{{ social.firstUser }}</a>@if (social.extraCount > 0) {
                <span class="social-extra-pill"> +{{ social.extraCount }} more</span>
              })
            </span>
          </div>
        }

        <p class="card-desc">{{ post.description || '' }}</p>

        <div class="card-footer">
          <span class="card-date">{{ formattedDate }}</span>
          <div class="card-actions">
            <a [href]="post.url" target="_blank" rel="noopener" class="action-btn">
              <span>Open</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>

            @if (mode === 'owner') {
              <button
                type="button"
                class="action-btn copy-link-btn"
                [class.copied]="copiedRecently()"
                title="Copy link to clipboard"
                aria-label="Copy link to clipboard"
                (click)="onCopyLink()">
                @if (copiedRecently()) {
                  <span>✓ Copied</span>
                } @else {
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                  <span>Copy</span>
                }
              </button>

              <button
                type="button"
                class="action-btn delete delete-post-btn"
                title="Delete"
                aria-label="Delete post"
                (click)="deletePost.emit(post.id)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            } @else {
              <button
                type="button"
                class="action-btn feed-save-btn"
                [class.saved]="isAlreadySaved"
                [disabled]="isAlreadySaved || isSaving"
                (click)="saveToMyClips.emit(post.url)">
                @if (isSaving) {
                  <span>Saving...</span>
                } @else if (isAlreadySaved) {
                  <span>✓ Saved</span>
                } @else {
                  <span>+ Save to My Clips</span>
                }
              </button>

              <button
                type="button"
                class="action-btn share-post-btn"
                title="Share link"
                aria-label="Share link"
                (click)="sharePost.emit(post)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="18" cy="5" r="3"></circle>
                  <circle cx="6" cy="12" r="3"></circle>
                  <circle cx="18" cy="19" r="3"></circle>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class PostCardComponent {
  readonly defaultTagName = DEFAULT_TAG_NAME;
  readonly privateTagName = PRIVATE_TAG_NAME;

  @Input({ required: true }) post!: PostItem;
  @Input() mode: 'owner' | 'public' = 'owner';
  @Input() currentUsername = '';
  @Input() isAlreadySaved = false;
  @Input() isSaving = false;
  @Input() isHighlighted = false;

  @Output() readonly deletePost = new EventEmitter<number>();
  @Output() readonly saveToMyClips = new EventEmitter<string>();
  @Output() readonly sharePost = new EventEmitter<PostItem>();
  @Output() readonly openSavers = new EventEmitter<PostItem>();
  @Output() readonly editTags = new EventEmitter<PostItem>();
  @Output() readonly tagClick = new EventEmitter<string>();
  @Output() readonly copyLink = new EventEmitter<PostItem>();

  readonly copiedRecently = signal<boolean>(false);

  async onCopyLink(): Promise<void> {
    const ok = await copyTextToClipboard(this.post.url);
    if (ok) {
      this.copiedRecently.set(true);
      setTimeout(() => this.copiedRecently.set(false), 1800);
    }
    this.copyLink.emit(this.post);
  }

  get postTags(): string[] {
    return this.post.tags && this.post.tags.length > 0
      ? this.post.tags
      : [DEFAULT_TAG_NAME];
  }

  get formattedDate(): string {
    return formatShortDate(this.post.createdAt);
  }

  get socialInfo(): { firstUser: string; extraCount: number } | null {
    const post = this.post;
    if (!post?.savedCount || post.savedCount <= 1 || !post.savedByUsers || post.savedByUsers.length <= 1) {
      return null;
    }

    if (this.mode === 'owner') {
      const others = post.savedByUsers.filter(
        (u) => u.toLowerCase() !== this.currentUsername.toLowerCase()
      );
      if (others.length === 0) return null;
      return {
        firstUser: others[0],
        extraCount: others.length - 1
      };
    }

    return {
      firstUser: post.savedByUsers[0],
      extraCount: post.savedCount - 1
    };
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.dataset['fallbackApplied']) {
      img.dataset['fallbackApplied'] = '1';
      img.src = 'https://via.placeholder.com/400x200?text=No+Preview';
    }
  }
}
