import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PwaService } from './core/services/pwa.service';
import { ThemeService } from './core/services/theme.service';
import { SavedUsersModalComponent } from './shared/components/saved-users-modal/saved-users-modal.component';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SavedUsersModalComponent, ToastContainerComponent],
  template: `
    <router-outlet />
    <app-saved-users-modal />
    <app-toast-container />
  `
})
export class AppComponent implements OnInit {
  private readonly pwa = inject(PwaService);
  private readonly theme = inject(ThemeService);

  ngOnInit(): void {
    this.theme.init();
    this.pwa.init();
  }
}
