import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FilterValue, PLATFORM_FILTERS, TagFilterValue } from '../../../models/duffle.models';

export interface TagFilterOption {
  name: string;
  count?: number;
  isDefault?: boolean;
}

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  template: `
    <search class="gallery-controls-search">
      <div class="gallery-controls">
        <div class="filter-pills" role="group" aria-label="Filter by platform">
          @for (option of filters; track option.value) {
            <button
              type="button"
              class="pill"
              [class.active]="activeFilter === option.value"
              [attr.aria-pressed]="activeFilter === option.value"
              (click)="filterChange.emit(option.value)">
              @if (option.dotClass) {
                <span class="pill-dot" [class]="option.dotClass" aria-hidden="true"></span>
              }
              {{ option.label }}
            </button>
          }
        </div>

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
      </div>

      @if (availableTags.length > 0 || canManageTags) {
        <div class="tag-filter-bar">
          <div class="tag-filter-pills" role="group" aria-label="Filter by tag">
            <span class="tag-filter-label" aria-hidden="true">Tags:</span>
            <button
              type="button"
              class="tag-pill"
              [class.active]="activeTag === 'ALL'"
              [attr.aria-pressed]="activeTag === 'ALL'"
              (click)="tagChange.emit('ALL')">
              All Tags
            </button>

            @for (tag of availableTags; track tag.name) {
              <button
                type="button"
                class="tag-pill"
                [class.default-tag]="tag.isDefault || tag.name === 'general'"
                [class.private-tag]="tag.name === 'private'"
                [class.active]="activeTag === tag.name"
                [attr.aria-pressed]="activeTag === tag.name"
                (click)="tagChange.emit(activeTag === tag.name ? 'ALL' : tag.name)">
                <span>{{ tag.name === 'private' ? '🔒 #' + tag.name : '#' + tag.name }}</span>
                @if (tag.count !== undefined) {
                  <span class="tag-pill-count">{{ tag.count }}</span>
                }
              </button>
            }
          </div>

          @if (canManageTags) {
            <button
              type="button"
              id="manageTagsBtn"
              class="tag-manage-btn"
              (click)="manageTags.emit()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                <line x1="7" y1="7" x2="7.01" y2="7"></line>
              </svg>
              <span>Manage Tags</span>
            </button>
          }
        </div>
      }
    </search>
  `
})
export class FilterBarComponent {
  private static nextId = 0;
  readonly searchInputId = `filter-search-${++FilterBarComponent.nextId}`;

  @Input() activeFilter: FilterValue = 'ALL';
  @Input() activeTag: TagFilterValue = 'ALL';
  @Input() availableTags: TagFilterOption[] = [];
  @Input() canManageTags = false;
  @Input() searchQuery = '';
  @Input() searchPlaceholder = 'Search saved posts...';

  @Output() readonly filterChange = new EventEmitter<FilterValue>();
  @Output() readonly tagChange = new EventEmitter<TagFilterValue>();
  @Output() readonly manageTags = new EventEmitter<void>();
  @Output() readonly searchChange = new EventEmitter<string>();

  readonly filters = PLATFORM_FILTERS;

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchChange.emit(value);
  }
}

