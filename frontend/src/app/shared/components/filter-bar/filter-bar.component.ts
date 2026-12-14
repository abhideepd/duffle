import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewChild,
  computed,
  signal
} from '@angular/core';
import { FilterValue, PLATFORM_FILTERS, TagFilterValue } from '../../../models/duffle.models';

export interface TagFilterOption {
  name: string;
  count?: number;
  isDefault?: boolean;
}

type FilterCategory = 'domain' | 'tags';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  template: `
    <search class="gallery-controls-search">
      <div class="gallery-controls gallery-controls--unified">
        <div class="search-box">
          <label [for]="searchInputId" class="visually-hidden">{{ searchPlaceholder }}</label>
          <input
            [id]="searchInputId"
            type="search"
            name="searchQuery"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            [value]="searchQuery"
            [placeholder]="searchPlaceholder"
            (input)="onSearchInput($event)" />
        </div>

        <button
          type="button"
          [id]="filterBtnId"
          class="filter-trigger-btn"
          [class.has-active]="activeFilterCount() > 0"
          (click)="openModal()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6"></line>
            <line x1="7" y1="12" x2="17" y2="12"></line>
            <line x1="10" y1="18" x2="14" y2="18"></line>
          </svg>
          <span>Filters</span>
          @if (activeFilterCount() > 0) {
            <span class="filter-count-badge">{{ activeFilterCount() }}</span>
          }
        </button>
      </div>

      @if (activeFilter !== 'ALL' || activeTag !== 'ALL') {
        <div class="filter-bar-actions">
          @if (activeFilter !== 'ALL') {
            <button
              type="button"
              class="active-filter-chip"
              [attr.aria-label]="'Remove domain filter ' + activeDomainLabel()"
              (click)="filterChange.emit('ALL')">
              @if (activeDomainDotClass(); as dotClass) {
                <span class="pill-dot" [class]="dotClass" aria-hidden="true"></span>
              }
              <span>{{ activeDomainLabel() }}</span>
              <span class="active-filter-chip-x" aria-hidden="true">✕</span>
            </button>
          }

          @if (activeTag !== 'ALL') {
            <button
              type="button"
              class="active-filter-chip active-filter-chip--tag"
              [attr.aria-label]="'Remove tag filter #' + activeTag"
              (click)="tagChange.emit('ALL')">
              <span>{{ activeTag === 'private' ? '🔒 #private' : '#' + activeTag }}</span>
              <span class="active-filter-chip-x" aria-hidden="true">✕</span>
            </button>
          }

          @if (activeFilterCount() > 1) {
            <button type="button" class="text-link-btn filter-clear-inline" (click)="clearAppliedFilters()">
              Clear all
            </button>
          }
        </div>
      }

      <dialog
        #filterDialogEl
        class="filter-dialog glass-panel"
        closedby="any"
        [attr.aria-labelledby]="dialogTitleId"
        (close)="onNativeClose()">
        <div class="filter-dialog-header">
          <div class="filter-dialog-heading-group">
            <h2 [id]="dialogTitleId" class="filter-dialog-title">Filters</h2>
            @if (draftFilterCount() > 0) {
              <span class="filter-dialog-active-pill">{{ draftFilterCount() }} selected</span>
            }
          </div>
          <button
            type="button"
            class="icon-btn filter-dialog-close"
            aria-label="Close filters"
            (click)="closeModal()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="filter-dialog-body">
          <nav class="filter-category-rail" aria-label="Filter categories">
            <button
              #domainCategoryBtn
              type="button"
              class="filter-category-tab"
              [class.active]="activeCategory() === 'domain'"
              [attr.aria-current]="activeCategory() === 'domain' ? 'true' : null"
              (click)="activeCategory.set('domain')">
              <span class="filter-category-name">Domain</span>
              @if (draftFilter() !== 'ALL') {
                <span class="filter-category-dot" aria-label="1 selected"></span>
              }
            </button>

            <button
              type="button"
              class="filter-category-tab"
              [class.active]="activeCategory() === 'tags'"
              [attr.aria-current]="activeCategory() === 'tags' ? 'true' : null"
              (click)="activeCategory.set('tags')">
              <span class="filter-category-name">Tags</span>
              @if (draftTag() !== 'ALL') {
                <span class="filter-category-dot" aria-label="1 selected"></span>
              }
            </button>
          </nav>

          <section class="filter-options-pane" [attr.aria-label]="activeCategory() === 'domain' ? 'Domain options' : 'Tag options'">
            @if (activeCategory() === 'domain') {
              <div class="filter-pane-header">
                <div>
                  <h3 class="filter-pane-title">Domain</h3>
                  <p class="filter-pane-subtitle">Filter clips by source platform</p>
                </div>
                @if (draftFilter() !== 'ALL') {
                  <button type="button" class="text-link-btn" (click)="draftFilter.set('ALL')">
                    Reset
                  </button>
                }
              </div>

              <div class="filter-option-list" role="radiogroup" aria-label="Select domain">
                @for (option of filters; track option.value) {
                  <button
                    type="button"
                    role="radio"
                    class="filter-option-row"
                    [class.selected]="draftFilter() === option.value"
                    [attr.aria-checked]="draftFilter() === option.value"
                    (click)="selectDraftFilter(option.value)">
                    <span class="filter-option-main">
                      @if (option.dotClass) {
                        <span class="pill-dot" [class]="option.dotClass" aria-hidden="true"></span>
                      } @else {
                        <span class="filter-all-dot" aria-hidden="true"></span>
                      }
                      <span class="filter-option-label">
                        {{ option.value === 'ALL' ? 'All Domains' : option.label }}
                      </span>
                    </span>

                    <span class="filter-option-meta">
                      @if (domainCount(option.value); as count) {
                        <span class="filter-option-count">{{ count }}</span>
                      } @else if (domainCount(option.value) === 0) {
                        <span class="filter-option-count">0</span>
                      }
                      <span class="filter-radio-circle" aria-hidden="true">
                        @if (draftFilter() === option.value) {
                          <span class="filter-radio-inner"></span>
                        }
                      </span>
                    </span>
                  </button>
                }
              </div>
            } @else {
              <div class="filter-pane-header">
                <div>
                  <h3 class="filter-pane-title">Tags</h3>
                  <p class="filter-pane-subtitle">Filter clips by personal tag</p>
                </div>
                <div class="filter-pane-header-actions">
                  @if (draftTag() !== 'ALL') {
                    <button type="button" class="text-link-btn" (click)="draftTag.set('ALL')">
                      Reset
                    </button>
                  }
                  @if (canManageTags) {
                    <button
                      type="button"
                      id="manageTagsBtn"
                      class="tag-manage-btn"
                      (click)="onManageTagsFromModal()">
                      Manage Tags
                    </button>
                  }
                </div>
              </div>

              @if (availableTags.length > 6) {
                <div class="filter-tag-search">
                  <label [for]="tagSearchInputId" class="visually-hidden">Find a tag</label>
                  <input
                    [id]="tagSearchInputId"
                    type="search"
                    name="tagSearchQuery"
                    autocorrect="off"
                    autocapitalize="none"
                    spellcheck="false"
                    [value]="tagSearch()"
                    (input)="onTagSearchInput($event)"
                    placeholder="Find a tag..." />
                </div>
              }

              <div class="filter-option-list" role="radiogroup" aria-label="Select tag">
                @if (!tagSearch().trim()) {
                  <button
                    type="button"
                    role="radio"
                    class="filter-option-row"
                    [class.selected]="draftTag() === 'ALL'"
                    [attr.aria-checked]="draftTag() === 'ALL'"
                    (click)="draftTag.set('ALL')">
                    <span class="filter-option-main">
                      <span class="filter-all-dot" aria-hidden="true"></span>
                      <span class="filter-option-label">All Tags</span>
                    </span>
                    <span class="filter-option-meta">
                      <span class="filter-radio-circle" aria-hidden="true">
                        @if (draftTag() === 'ALL') {
                          <span class="filter-radio-inner"></span>
                        }
                      </span>
                    </span>
                  </button>
                }

                @for (tag of filteredTagOptions(); track tag.name) {
                  <button
                    type="button"
                    role="radio"
                    class="filter-option-row"
                    [class.selected]="draftTag() === tag.name"
                    [attr.aria-checked]="draftTag() === tag.name"
                    (click)="selectDraftTag(tag.name)">
                    <span class="filter-option-main">
                      <span
                        class="filter-tag-badge"
                        [class.default-tag]="tag.isDefault || tag.name === 'general'"
                        [class.private-tag]="tag.name === 'private'">
                        {{ tag.name === 'private' ? '🔒 #' + tag.name : '#' + tag.name }}
                      </span>
                    </span>

                    <span class="filter-option-meta">
                      @if (tag.count !== undefined) {
                        <span class="filter-option-count">{{ tag.count }}</span>
                      }
                      <span class="filter-radio-circle" aria-hidden="true">
                        @if (draftTag() === tag.name) {
                          <span class="filter-radio-inner"></span>
                        }
                      </span>
                    </span>
                  </button>
                } @empty {
                  <div class="filter-empty-tags">No tags match "{{ tagSearch().trim() }}"</div>
                }
              </div>
            }
          </section>
        </div>

        <div class="filter-dialog-footer">
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="draftFilter() === 'ALL' && draftTag() === 'ALL'"
            (click)="clearDraftFilters()">
            Clear All
          </button>
          <div class="filter-dialog-footer-right">
            <button type="button" class="btn btn-secondary" (click)="closeModal()">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="applyFilters()">
              Apply Filters
            </button>
          </div>
        </div>
      </dialog>
    </search>
  `
})
export class FilterBarComponent implements AfterViewInit, OnChanges {
  private static nextId = 0;
  private readonly instanceId = ++FilterBarComponent.nextId;
  readonly searchInputId = `filter-search-${this.instanceId}`;
  readonly filterBtnId = `filter-modal-trigger-${this.instanceId}`;
  readonly dialogTitleId = `filter-dialog-title-${this.instanceId}`;
  readonly tagSearchInputId = `filter-tag-search-${this.instanceId}`;

  @ViewChild('filterDialogEl') filterDialogEl?: ElementRef<HTMLDialogElement>;
  @ViewChild('domainCategoryBtn') domainCategoryBtn?: ElementRef<HTMLButtonElement>;

  @Input() activeFilter: FilterValue = 'ALL';
  @Input() activeTag: TagFilterValue = 'ALL';
  @Input() availableTags: TagFilterOption[] = [];
  @Input() domainCounts?: Record<string, number>;
  @Input() canManageTags = false;
  @Input() searchQuery = '';
  @Input() searchPlaceholder = 'Search saved posts...';

  @Output() readonly filterChange = new EventEmitter<FilterValue>();
  @Output() readonly tagChange = new EventEmitter<TagFilterValue>();
  @Output() readonly manageTags = new EventEmitter<void>();
  @Output() readonly searchChange = new EventEmitter<string>();

  readonly filters = PLATFORM_FILTERS;
  readonly activeCategory = signal<FilterCategory>('domain');
  readonly draftFilter = signal<FilterValue>('ALL');
  readonly draftTag = signal<TagFilterValue>('ALL');
  readonly tagSearch = signal<string>('');
  private lightDismissBound = false;

  readonly draftFilterCount = computed(() => {
    let count = 0;
    if (this.draftFilter() !== 'ALL') count++;
    if (this.draftTag() !== 'ALL') count++;
    return count;
  });

  readonly filteredTagOptions = computed(() => {
    const q = this.tagSearch().trim().toLowerCase().replace(/^#+/, '');
    if (!q) return this.availableTags;
    return this.availableTags.filter((t) => t.name.toLowerCase().includes(q));
  });

  ngAfterViewInit(): void {
    this.bindLightDismissFallback();
  }

  ngOnChanges(): void {
    // Keep draft synced if inputs change while modal is closed
    if (!this.filterDialogEl?.nativeElement?.open) {
      this.draftFilter.set(this.activeFilter);
      this.draftTag.set(this.activeTag);
    }
  }

  activeFilterCount(): number {
    let count = 0;
    if (this.activeFilter !== 'ALL') count++;
    if (this.activeTag !== 'ALL') count++;
    return count;
  }

  activeDomainLabel(): string {
    return this.filters.find((f) => f.value === this.activeFilter)?.label || this.activeFilter;
  }

  activeDomainDotClass(): string | undefined {
    return this.filters.find((f) => f.value === this.activeFilter)?.dotClass;
  }

  domainCount(value: FilterValue): number | undefined {
    return this.domainCounts?.[value];
  }

  openModal(initialCategory?: FilterCategory): void {
    const dialog = this.filterDialogEl?.nativeElement;
    if (!dialog) return;

    this.draftFilter.set(this.activeFilter);
    this.draftTag.set(this.activeTag);
    this.tagSearch.set('');
    if (initialCategory) {
      this.activeCategory.set(initialCategory);
    } else if (this.activeFilter === 'ALL' && this.activeTag !== 'ALL') {
      this.activeCategory.set('tags');
    } else {
      this.activeCategory.set('domain');
    }

    if (!dialog.open) {
      dialog.showModal();
      this.domainCategoryBtn?.nativeElement?.focus();
    }
  }

  closeModal(): void {
    const dialog = this.filterDialogEl?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
  }

  onNativeClose(): void {
    this.tagSearch.set('');
  }

  selectDraftFilter(value: FilterValue): void {
    if (value !== 'ALL' && this.draftFilter() === value) {
      this.draftFilter.set('ALL');
    } else {
      this.draftFilter.set(value);
    }
  }

  selectDraftTag(tagName: string): void {
    this.draftTag.set(this.draftTag() === tagName ? 'ALL' : tagName);
  }

  clearDraftFilters(): void {
    this.draftFilter.set('ALL');
    this.draftTag.set('ALL');
  }

  clearAppliedFilters(): void {
    if (this.activeFilter !== 'ALL') {
      this.filterChange.emit('ALL');
    }
    if (this.activeTag !== 'ALL') {
      this.tagChange.emit('ALL');
    }
  }

  applyFilters(): void {
    const nextFilter = this.draftFilter();
    const nextTag = this.draftTag();
    if (nextFilter !== this.activeFilter) {
      this.filterChange.emit(nextFilter);
    }
    if (nextTag !== this.activeTag) {
      this.tagChange.emit(nextTag);
    }
    this.closeModal();
  }

  onManageTagsFromModal(): void {
    this.closeModal();
    this.manageTags.emit();
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchChange.emit(value);
  }

  onTagSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.tagSearch.set(value);
  }

  private bindLightDismissFallback(): void {
    if (this.lightDismissBound || typeof HTMLDialogElement === 'undefined') return;
    const dialog = this.filterDialogEl?.nativeElement;
    if (!dialog) return;
    this.lightDismissBound = true;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent): boolean => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener('pointerup', (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          this.closeModal();
        }
        pressedOutside = false;
      });
    }
  }
}

