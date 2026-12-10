import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { InstallPageComponent } from './features/install/install-page.component';
import { ProfilePageComponent } from './features/profile/profile-page.component';
import { SettingsPageComponent } from './features/settings/settings-page.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'install', component: InstallPageComponent },
  { path: 'install.html', redirectTo: 'install', pathMatch: 'full' },
  { path: 'settings', component: SettingsPageComponent },
  { path: 'settings.html', redirectTo: 'settings', pathMatch: 'full' },
  { path: 'config', redirectTo: 'settings', pathMatch: 'full' },
  { path: 'profile', component: ProfilePageComponent },
  { path: 'profile.html', redirectTo: 'profile', pathMatch: 'full' },
  { path: 'profile/:username', component: ProfilePageComponent },
  { path: '**', redirectTo: '' }
];

