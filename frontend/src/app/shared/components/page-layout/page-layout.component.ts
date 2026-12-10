import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HeaderComponent } from '../header/header.component';

@Component({
  selector: 'app-page-layout',
  standalone: true,
  imports: [HeaderComponent],
  template: `
    <app-header [mode]="mode" (logout)="logout.emit()" />
    <main [class]="containerClass">
      <ng-content />
    </main>
  `
})
export class PageLayoutComponent {
  @Input() mode: 'home' | 'profile' | 'install' | 'settings' = 'home';
  @Input() containerClass = 'main-container';
  @Output() readonly logout = new EventEmitter<void>();
}

