import { Injectable, computed, inject, signal } from '@angular/core';
import { CallStore } from './call-store.service';
import { SettingsStore } from './settings.service';
import { load, save } from './storage';

export interface Toast {
  id: number;
  title: string;
  body?: string;
  kind: 'info' | 'success' | 'warning' | 'reminder';
  link?: string;
}

const NOTIFIED_KEY = 'tca.notified.v1';

/** In-app toasts + reminder engine (checks due action items every 30 s). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private store = inject(CallStore);
  private settings = inject(SettingsStore);
  private notified = new Set<string>(load<string[]>(NOTIFIED_KEY, []));
  private seq = 0;

  readonly toasts = signal<Toast[]>([]);

  /** Reminders that are due within the lead window or overdue. */
  readonly dueReminders = computed(() => {
    const lead = this.settings.settings().reminderLeadMinutes * 60_000;
    const now = Date.now();
    return this.store
      .openActions()
      .filter((a) => a.reminder && a.due && new Date(a.due).getTime() - now <= Math.max(lead, 24 * 3600_000));
  });

  start(): void {
    setTimeout(() => this.check(), 1500);
    setInterval(() => this.check(), 30_000);
  }

  show(t: Omit<Toast, 'id'>, ttl = 5000): void {
    const toast = { ...t, id: ++this.seq };
    this.toasts.update((l) => [...l, toast]);
    setTimeout(() => this.dismiss(toast.id), ttl);
  }

  dismiss(id: number): void {
    this.toasts.update((l) => l.filter((t) => t.id !== id));
  }

  async requestBrowserPermission(): Promise<boolean> {
    if (!('Notification' in window)) return false;
    const p = await Notification.requestPermission();
    return p === 'granted';
  }

  private check(): void {
    const lead = this.settings.settings().reminderLeadMinutes * 60_000;
    const now = Date.now();
    for (const a of this.store.openActions()) {
      if (!a.reminder || !a.due || this.notified.has(a.id)) continue;
      const diff = new Date(a.due).getTime() - now;
      if (diff <= lead) {
        this.notified.add(a.id);
        const title = diff < 0 ? 'Overdue from a call' : 'Reminder from a call';
        this.show({ title, body: `${a.text} — ${a.call.callerName}`, kind: 'reminder', link: `/calls/${a.callId}` }, 8000);
        if (this.settings.settings().browserNotifications && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body: a.text });
        }
      }
    }
    save(NOTIFIED_KEY, [...this.notified]);
  }
}
