import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PostService } from '../../core/services/post.service';
import { DefaultTagChoice, SettingsService } from '../../core/services/settings.service';
import { TagService } from '../../core/services/tag.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { DEFAULT_TAG_NAME, PRIVATE_TAG_NAME, TagItem } from '../../models/duffle.models';
import { PageLayoutComponent } from '../../shared/components/page-layout/page-layout.component';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [PageLayoutComponent, RouterLink, FormsModule],
  template: `
    <app-page-layout mode="settings">
      <div class="settings-page">
        <section class="settings-hero glass-panel">
          <div class="settings-hero-badge">Configuration</div>
          <h1>Settings &amp; Preferences</h1>
          <p>Choose your theme, set your default clip tag, and create or manage custom tags.</p>
        </section>

        <!-- Appearance: Dark Mode / Light Mode -->
        <section class="settings-card glass-panel" aria-labelledby="appearanceHeading">
          <div class="settings-card-header">
            <div>
              <h2 id="appearanceHeading">Appearance</h2>
              <p class="settings-card-desc">Switch between pure dark mode and pure light mode anytime.</p>
            </div>
            <span class="settings-status-pill">
              {{ theme.isLightMode() ? 'Light Mode' : 'Dark Mode' }}
              @if (theme.isSystemTheme()) {
                (System)
              }
            </span>
          </div>

          <fieldset class="settings-fieldset">
            <legend class="visually-hidden">Choose theme mode</legend>
            <div class="settings-choice-grid">
              <label
                class="settings-choice-card"
                [class.selected]="!theme.isLightMode()"
                for="themeDarkRadio">
                <input
                  id="themeDarkRadio"
                  type="radio"
                  name="themeMode"
                  value="dark"
                  [checked]="!theme.isLightMode()"
                  (change)="onSelectTheme('dark')" />
                <div class="settings-choice-icon" aria-hidden="true">🌙</div>
                <div class="settings-choice-content">
                  <strong>Dark Mode</strong>
                  <span>Pure black background with high-contrast text.</span>
                </div>
              </label>

              <label
                class="settings-choice-card"
                [class.selected]="theme.isLightMode()"
                for="themeLightRadio">
                <input
                  id="themeLightRadio"
                  type="radio"
                  name="themeMode"
                  value="light"
                  [checked]="theme.isLightMode()"
                  (change)="onSelectTheme('light')" />
                <div class="settings-choice-icon" aria-hidden="true">☀️</div>
                <div class="settings-choice-content">
                  <strong>Light Mode</strong>
                  <span>Clean white surface for bright environments.</span>
                </div>
              </label>
            </div>
          </fieldset>

          @if (!theme.isSystemTheme()) {
            <div class="settings-inline-footer">
              <button
                type="button"
                class="text-link-btn"
                (click)="onUseSystemTheme()">
                Reset to device system appearance
              </button>
            </div>
          }
        </section>

        @if (auth.isAuthenticated()) {
          <!-- Default Tag Selection (general vs private) -->
          <section class="settings-card glass-panel" aria-labelledby="defaultTagHeading">
            <div class="settings-card-header">
              <div>
                <h2 id="defaultTagHeading">Default Clip Tag</h2>
                <p class="settings-card-desc">
                  Pre-selected whenever you clip a link, share into the PWA, or save from the Discover Feed.
                </p>
              </div>
              <span
                class="settings-status-pill"
                [class.private-pill]="settings.defaultTag() === privateTagName">
                {{ settings.defaultTag() === privateTagName ? '🔒 #private' : '#general' }}
              </span>
            </div>

            <fieldset class="settings-fieldset" [disabled]="settings.saving()">
              <legend class="visually-hidden">Select default tag</legend>
              <div class="settings-choice-grid">
                <label
                  class="settings-choice-card"
                  [class.selected]="settings.defaultTag() === defaultTagName"
                  for="defaultTagGeneralRadio">
                  <input
                    id="defaultTagGeneralRadio"
                    type="radio"
                    name="defaultTag"
                    [value]="defaultTagName"
                    [checked]="settings.defaultTag() === defaultTagName"
                    (change)="onSelectDefaultTag(defaultTagName)" />
                  <div class="settings-choice-icon" aria-hidden="true">#</div>
                  <div class="settings-choice-content">
                    <strong>#general</strong>
                    <span>Standard default tag. Clips are eligible to appear in the community Discover Feed.</span>
                  </div>
                </label>

                <label
                  class="settings-choice-card settings-choice-card--private"
                  [class.selected]="settings.defaultTag() === privateTagName"
                  for="defaultTagPrivateRadio">
                  <input
                    id="defaultTagPrivateRadio"
                    type="radio"
                    name="defaultTag"
                    [value]="privateTagName"
                    [checked]="settings.defaultTag() === privateTagName"
                    (change)="onSelectDefaultTag(privateTagName)" />
                  <div class="settings-choice-icon" aria-hidden="true">🔒</div>
                  <div class="settings-choice-content">
                    <strong>#private</strong>
                    <span>Clips saved with #private stay personal and will not be shown in the Discover Feed.</span>
                  </div>
                </label>
              </div>
            </fieldset>
          </section>

          <!-- Create & Manage Tags -->
          <section class="settings-card glass-panel" aria-labelledby="manageTagsHeading">
            <div class="settings-card-header">
              <div>
                <h2 id="manageTagsHeading">Tags</h2>
                <p class="settings-card-desc">
                  Create new custom tags to organize your clips, or remove tags you no longer need.
                </p>
              </div>
              <span class="settings-status-pill">{{ tagService.tags().length }} total</span>
            </div>

            <form class="settings-create-tag-form" (ngSubmit)="onCreateTag()">
              <label for="settingsNewTagInput" class="visually-hidden">New tag name</label>
              <input
                id="settingsNewTagInput"
                type="text"
                name="settingsNewTagInput"
                maxlength="40"
                autocorrect="off"
                autocapitalize="none"
                spellcheck="false"
                [attr.aria-invalid]="hasNewTagSpaces() ? 'true' : null"
                [attr.aria-describedby]="hasNewTagSpaces() ? 'settingsTagSpaceErr' : null"
                [ngModel]="newTagName()"
                (ngModelChange)="newTagName.set($event)"
                (keydown)="onNewTagKeydown($event)"
                placeholder="Create a new tag (e.g. reading, recipes, design)..." />
              <button
                type="submit"
                id="settingsCreateTagBtn"
                class="btn btn-primary"
                [disabled]="creatingTag() || !newTagName().trim() || hasNewTagSpaces()">
                {{ creatingTag() ? 'Creating...' : '+ Create Tag' }}
              </button>
            </form>
            @if (hasNewTagSpaces()) {
              <span id="settingsTagSpaceErr" class="tag-validation-error" role="status">
                Spaces are not allowed in tags.
              </span>
            }

            <ul class="tag-manage-list">
              @for (tag of tagService.tags(); track tag.id) {
                <li class="tag-manage-item">
                  <div class="tag-manage-info">
                    <span
                      class="tag-manage-name"
                      [class.default-tag]="tag.name === defaultTagName"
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

                  @if (!tag.isSystem && tag.name !== defaultTagName && tag.name !== privateTagName) {
                    <button
                      type="button"
                      class="action-btn delete tag-delete-btn"
                      [disabled]="deletingTagId() === tag.id"
                      [attr.aria-label]="'Delete tag #' + tag.name"
                      (click)="onDeleteTag(tag)">
                      {{ deletingTagId() === tag.id ? 'Removing...' : 'Delete' }}
                    </button>
                  }
                </li>
              }
            </ul>
          </section>
        } @else {
          <section class="settings-card glass-panel settings-auth-notice" role="status">
            @if (auth.sessionExpiredNotice(); as expiredMsg) {
              <div class="auth-session-expired-banner" role="alert">
                <strong>You have been signed out</strong>
                <span>{{ expiredMsg }}</span>
              </div>
            }
            <h2>Sign in for Tag Configuration</h2>
            <p class="settings-card-desc">
              Sign in to choose your default tag (#general or #private) and create custom tags.
            </p>
            <a routerLink="/" class="btn btn-primary">Go to Sign In</a>
          </section>
        }
      </div>
    </app-page-layout>
  `
})
export class SettingsPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  readonly settings = inject(SettingsService);
  readonly tagService = inject(TagService);
  private readonly postService = inject(PostService);
  private readonly toast = inject(ToastService);

  readonly defaultTagName = DEFAULT_TAG_NAME;
  readonly privateTagName = PRIVATE_TAG_NAME;
  readonly newTagName = signal<string>('');
  readonly creatingTag = signal<boolean>(false);
  readonly deletingTagId = signal<number | null>(null);
  readonly hasNewTagSpaces = computed(() =>
    this.tagService.hasWhitespace(this.newTagName())
  );

  ngOnInit(): void {
    if (this.auth.ensureValidSession(true)) {
      void Promise.all([
        this.settings.fetchSettings(),
        this.tagService.fetchTags()
      ]);
    }
  }

  onSelectTheme(mode: 'dark' | 'light'): void {
    this.theme.setTheme(mode);
    this.toast.show(`Switched to ${mode} mode`, 'success');
  }

  onUseSystemTheme(): void {
    this.theme.clearThemeOverride();
    this.toast.show('Using device system appearance', 'info');
  }

  async onSelectDefaultTag(tag: DefaultTagChoice): Promise<void> {
    if (this.settings.defaultTag() === tag || this.settings.saving()) return;
    await this.settings.setDefaultTag(tag);
  }

  onNewTagKeydown(event: Event): void {
    const kbEvent = event as KeyboardEvent;
    if (kbEvent.key === ' ') {
      kbEvent.preventDefault();
    }
  }

  async onCreateTag(): Promise<void> {
    const raw = this.newTagName();
    if (!raw.trim() || this.creatingTag()) return;
    if (this.tagService.hasWhitespace(raw)) {
      this.toast.show('Tags cannot contain spaces', 'error');
      return;
    }

    this.creatingTag.set(true);
    const res = await this.tagService.createTag(raw);
    this.creatingTag.set(false);

    if (res.status === 'ok') {
      this.newTagName.set('');
      this.toast.show(`Created tag #${res.tag.name}`, 'success');
    } else if (res.status === 'duplicate' && res.tag) {
      this.newTagName.set('');
      this.toast.show(`Tag #${res.tag.name} already exists`, 'info');
    } else if (res.status === 'error' && !res.authExpired) {
      this.toast.show(res.error || 'Could not create tag', 'error');
    }
  }

  async onDeleteTag(tag: TagItem): Promise<void> {
    if (tag.isSystem || tag.name === DEFAULT_TAG_NAME || tag.name === PRIVATE_TAG_NAME) return;
    this.deletingTagId.set(tag.id);
    const deleted = await this.tagService.deleteTag(tag.id);
    this.deletingTagId.set(null);

    if (deleted) {
      await Promise.all([
        this.postService.fetchPostsPaged({ reset: true }),
        this.tagService.fetchTags()
      ]);
    }
  }
}

