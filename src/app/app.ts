import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon } from './shared/icon';
import { NotificationService } from './core/notification.service';
import { CallStore } from './core/call-store.service';
import { DuePipe } from './shared/pipes';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, DuePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected notifications = inject(NotificationService);
  protected store = inject(CallStore);
  private router = inject(Router);

  protected bellOpen = signal(false);
  protected navOpen = signal(false);

  protected nav = [
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/calls', label: 'Call history', icon: 'phone' },
    { path: '/live', label: 'Live call', icon: 'mic' },
    { path: '/search', label: 'Smart search', icon: 'search' },
    { path: '/assistant', label: 'AI assistant', icon: 'sparkles' },
    { path: '/actions', label: 'Action items', icon: 'check-square' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
  ];

  constructor() {
    this.notifications.start();
  }

  protected quickSearch(q: string) {
    if (!q.trim()) return;
    this.router.navigate(['/search'], { queryParams: { q } });
  }
}
