import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FilterValue, PLATFORM_FILTERS } from '../../../models/duffle.models';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  template: `
    <div class="gallery-controls">
      <div class="filter-pills">
        @for (option of filters; track option.value) {
          <button
            type="button"
            class="pill"
            [class.active]="activeFilter === option.value"
            (click)="filterChange.emit(option.value)">
            @if (option.dotClass) {
              <span class="pill-dot" [class]="option.dotClass"></span>
            }
            {{ option.label }}
          </button>
        }
      </div>

      <div class="search-box">
        <input
          type="text"
          [value]="searchQuery"
          [placeholder]="searchPlaceholder"
          (input)="onSearchInput($event)" />
      </div>
    </div>
  `
})
export class FilterBarComponent {
  @Input() activeFilter: FilterValue = 'ALL';
  @Input() searchQuery = '';
  @Input() searchPlaceholder = 'Search saved posts...';

  @Output() readonly filterChange = new EventEmitter<FilterValue>();
  @Output() readonly searchChange = new EventEmitter<string>();

  readonly filters = PLATFORM_FILTERS;

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchChange.emit(value);
  }
}

