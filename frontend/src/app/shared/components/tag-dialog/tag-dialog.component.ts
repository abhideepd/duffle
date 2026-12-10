import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PostService } from '../../../core/services/post.service';
import { SettingsService } from '../../../core/services/settings.service';
import { TagService } from '../../../core/services/tag.service';
import { ToastService } from '../../../core/services/toast.service';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME, PostItem, TagItem } from '../../../models/duffle.models';

export type TagDialogMode = 'closed' | 'edit-post' | 'manage';

@Component({
  selector: 'app-tag-dialog',
  standalone: true,
  imports: [FormsModule],
  template: `
    <dialog
      #dialogEl
      class="tag-dialog glass-panel"
      closedby="any"
      aria-labelledby="tagDialogTitle"
      (close)="onNativeClose()">
      <div class="tag-dialog-header">
        <div>
          <h2 id="tagDialogTitle" class="tag-dialog-title">
            {{ mode === 'edit-post' ? 'Edit Clip Tags' : 'Manage Your Tags' }}
          </h2>
          @if (mode === 'edit-post' && post) {
            <p class="tag-dialog-subtitle">{{ post.title }}</p>
          } @else {
            <p class="tag-dialog-subtitle">Create custom tags or remove unused ones. #general is default; #private hides clips from Discover Feed.</p>
          }
        </div>
        <button
          type="button"
          class="icon-btn tag-dialog-close"
          aria-label="Close dialog"
          (click)="closeDialog()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <!-- Create a new tag -->
      <div class="tag-dialog-create-wrap">
        <div class="tag-dialog-create-row">
          <label for="dialogNewTagInput" class="visually-hidden">Create new tag</label>
          <input
            #newTagInputEl
            id="dialogNewTagInput"
            type="text"
            name="dialogNewTagInput"
            maxlength="40"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            [attr.aria-invalid]="hasNewTagSpaces() ? 'true' : null"
            [attr.aria-describedby]="hasNewTagSpaces() ? 'dialogTagSpaceErr' : null"
            [ngModel]="newTagName()"
            (ngModelChange)="newTagName.set($event)"
            (keydown)="onNewTagKeydown($event)"
            (keydown.enter)="onCreateKeydown($event)"
            placeholder="New tag name (e.g. tech, recipes)..." />
          <button
            type="button"
            class="btn btn-secondary tag-create-btn"
            [disabled]="creating() || !newTagName().trim() || hasNewTagSpaces()"
            (click)="createTag()">
            {{ creating() ? 'Adding...' : '+ Add Tag' }}
          </button>
        </div>
        @if (hasNewTagSpaces()) {
          <span id="dialogTagSpaceErr" class="tag-validation-error" role="status">
            Spaces are not allowed in tags.
          </span>
        }
      </div>

      @if (mode === 'edit-post') {
        <div class="tag-dialog-body">
          <div class="tag-picker-grid" role="group" aria-label="Select tags for this clip">
            @for (tagName of availableTagNames(); track tagName) {
              <button
                type="button"
                class="tag-pill tag-pill--selectable"
                [class.default-tag]="tagName === defaultTagName"
                [class.private-tag]="tagName === privateTagName"
                [class.active]="selectedTags().includes(tagName)"
                [attr.aria-pressed]="selectedTags().includes(tagName)"
                (click)="toggleTag(tagName)">
                <span>{{ tagName === privateTagName ? '🔒 #' + tagName : '#' + tagName }}</span>
                @if (selectedTags().includes(tagName)) {
                  <span class="tag-check" aria-hidden="true">✓</span>
                }
              </button>
            }
          </div>

          @if (selectedTags().includes(privateTagName)) {
            <p class="tag-dialog-hint tag-dialog-hint--private">🔒 Clips tagged <strong>#private</strong> will not be shown in Discover Feed.</p>
          } @else if (selectedTags().length === 0) {
            <p class="tag-dialog-hint">No tags selected — saving will assign <strong>#{{ settings.defaultTag() }}</strong> by default.</p>
          }
        </div>

        <div class="tag-dialog-footer">
          <button type="button" class="btn btn-secondary" (click)="closeDialog()">Cancel</button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="saving()"
            (click)="savePostTags()">
            {{ saving() ? 'Saving...' : 'Save Tags' }}
          </button>
        </div>
      } @else if (mode === 'manage') {
        <div class="tag-dialog-body">
          <ul class="tag-manage-list">
            @for (tag of tagService.tags(); track tag.id) {
              <li class="tag-manage-item">
                <div class="tag-manage-info">
                  <span
                    class="tag-manage-name"
                    [class.default-tag]="tag.isDefault || tag.name === defaultTagName"
                    [class.private-tag-text]="tag.name === privateTagName">
                    {{ tag.name === privateTagName ? '🔒 #' + tag.name : '#' + tag.name }}
                  </span>
                    @if (tag.name === settings.defaultTag()) {
                      <span class="tag-default-badge">Default</span>
                    }
                    @if (tag.name === privateTagName) {
                      <span class="tag-private-badge">Hidden from Discover</span>
                    }
                  <span class="tag-manage-count">
                    {{ tag.postCount }} {{ tag.postCount === 1 ? 'clip' : 'clips' }}
                  </span>
                </div>

                @if (!tag.isSystem && !tag.isDefault && tag.name !== defaultTagName && tag.name !== privateTagName) {
                  <button
                    type="button"
                    class="action-btn delete tag-delete-btn"
                    [disabled]="deletingTagId() === tag.id"
                    [attr.aria-label]="'Delete tag #' + tag.name"
                    (click)="deleteTag(tag)">
                    {{ deletingTagId() === tag.id ? 'Removing...' : 'Delete' }}
                  </button>
                }
              </li>
            }
          </ul>
        </div>

        <div class="tag-dialog-footer">
          <button type="button" class="btn btn-primary" (click)="closeDialog()">Done</button>
        </div>
      }
    </dialog>
  `
})
export class TagDialogComponent implements AfterViewInit, OnChanges {
  @ViewChild('dialogEl') dialogEl?: ElementRef<HTMLDialogElement>;
  @ViewChild('newTagInputEl') newTagInputEl?: ElementRef<HTMLInputElement>;

  @Input() mode: TagDialogMode = 'closed';
  @Input() post: PostItem | null = null;
  @Output() readonly closed = new EventEmitter<void>();

  readonly tagService = inject(TagService);
  readonly settings = inject(SettingsService);
  private readonly postService = inject(PostService);
  private readonly toast = inject(ToastService);

  readonly defaultTagName = DEFAULT_TAG_NAME;
  readonly privateTagName = PRIVATE_TAG_NAME;
  readonly selectedTags = signal<string[]>([]);
  readonly newTagName = signal<string>('');
  readonly creating = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly deletingTagId = signal<number | null>(null);

  private viewReady = false;
  private lightDismissBound = false;

  readonly hasNewTagSpaces = computed(() =>
    this.tagService.hasWhitespace(this.newTagName())
  );

  readonly availableTagNames = computed(() => {
    const names = new Set<string>([DEFAULT_TAG_NAME, PRIVATE_TAG_NAME]);
    for (const t of this.tagService.tags()) {
      names.add(t.name);
    }
    for (const s of this.selectedTags()) {
      names.add(s);
    }
    return Array.from(names).sort((a, b) => {
      const rankA = a === DEFAULT_TAG_NAME ? 0 : a === PRIVATE_TAG_NAME ? 1 : 2;
      const rankB = b === DEFAULT_TAG_NAME ? 0 : b === PRIVATE_TAG_NAME ? 1 : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.localeCompare(b);
    });
  });

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.bindLightDismissFallback();
    this.syncDialogState();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['post'] && this.post) {
      const currentTags =
        this.post.tags && this.post.tags.length > 0 ? this.post.tags : [DEFAULT_TAG_NAME];
      this.selectedTags.set([...currentTags]);
    }
    if (changes['mode'] && this.mode !== 'closed') {
      this.newTagName.set('');
      if (this.mode === 'edit-post' && this.post) {
        const currentTags =
          this.post.tags && this.post.tags.length > 0 ? this.post.tags : [DEFAULT_TAG_NAME];
        this.selectedTags.set([...currentTags]);
      }
    }
    if (this.viewReady) {
      this.syncDialogState();
    }
  }

  private bindLightDismissFallback(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (!dialog || this.lightDismissBound) return;
    this.lightDismissBound = true;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      });
    }
  }

  private syncDialogState(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (!dialog) return;

    if (this.mode !== 'closed') {
      if (!dialog.open) {
        dialog.showModal();
        setTimeout(() => this.newTagInputEl?.nativeElement.focus(), 30);
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }

  closeDialog(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.closed.emit();
    }
  }

  onNativeClose(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    this.closed.emit();
  }

  toggleTag(tagName: string): void {
    this.selectedTags.update((current) =>
      current.includes(tagName)
        ? current.filter((t) => t !== tagName)
        : [...current, tagName]
    );
  }

  onNewTagKeydown(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.key === ' ') {
      kbEvent.preventDefault();
    }
  }

  onCreateKeydown(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.isComposing) return;
    event.preventDefault();
    void this.createTag();
  }

  async createTag(): Promise<void> {
    const raw = this.newTagName();
    if (!raw.trim() || this.creating()) return;
    if (this.tagService.hasWhitespace(raw)) {
      this.toast.show('Tags cannot contain spaces', 'error');
      return;
    }

    this.creating.set(true);
    const res = await this.tagService.createTag(raw);
    this.creating.set(false);

    if (res.status === 'ok') {
      this.newTagName.set('');
      this.toast.show(`Created tag #${res.tag.name}`, 'success');
      if (this.mode === 'edit-post' && !this.selectedTags().includes(res.tag.name)) {
        this.selectedTags.update((list) => [...list, res.tag.name]);
      }
    } else if (res.status === 'duplicate' && res.tag) {
      this.newTagName.set('');
      if (this.mode === 'edit-post' && !this.selectedTags().includes(res.tag.name)) {
        this.selectedTags.update((list) => [...list, res.tag!.name]);
      }
      this.toast.show(`Tag #${res.tag.name} already exists`, 'info');
    } else {
      this.toast.show(res.error || 'Could not create tag', 'error');
    }
  }

  async savePostTags(): Promise<void> {
    if (!this.post || this.saving()) return;

    this.saving.set(true);
    const tagsToSave =
      this.selectedTags().length > 0
        ? this.selectedTags()
        : [this.settings.defaultTag()];
    const res = await this.postService.updatePostTags(this.post.id, tagsToSave);
    this.saving.set(false);

    if (res.status === 'ok') {
      this.toast.show('Clip tags updated!', 'success');
      this.closeDialog();
    } else {
      this.toast.show(res.error, 'error');
    }
  }

  async deleteTag(tag: TagItem): Promise<void> {
    if (tag.isDefault || tag.name === DEFAULT_TAG_NAME || this.deletingTagId() !== null) return;

    this.deletingTagId.set(tag.id);
    const deleted = await this.tagService.deleteTag(tag.id);
    this.deletingTagId.set(null);

    if (deleted) {
      await this.postService.fetchPosts();
      await this.tagService.fetchTags();
    }
  }
}

