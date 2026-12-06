import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  template: `
    <div class="brand-icon" [class.brand-icon--compact]="compact">
      <svg
        [attr.width]="size"
        [attr.height]="size"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg">
        <text
          x="11"
          y="17.5"
          font-family="-apple-system, BlinkMacSystemFont, 'Outfit', 'Inter', sans-serif"
          font-size="14"
          font-weight="900"
          fill="currentColor"
          text-anchor="middle"
          letter-spacing="-0.5px">R8</text>
        <circle cx="21" cy="7" r="1.75" fill="var(--accent-highlight)" />
      </svg>
    </div>
  `
})
export class BrandLogoComponent {
  @Input() size = 24;
  @Input() compact = false;
}

