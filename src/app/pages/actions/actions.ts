import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActionWithCall, CallStore } from '../../core/call-store.service';
import { NotificationService } from '../../core/notification.service';
import { Icon } from '../../shared/icon';
import { DuePipe } from '../../shared/pipes';

type View = 'open' | 'mine' | 'theirs' | 'done';

@Component({
  selector: 'app-actions',
  imports: [Icon, RouterLink, DuePipe],
  templateUrl: './actions.html',
  styleUrl: './actions.scss',
})
export class Actions {
  protected store = inject(CallStore);
  private notify = inject(NotificationService);

  protected view = signal<View>('open');
  protected type = signal<string>('all');

  protected counts = computed(() => {
    const all = this.store.actions();
    return {
      open: all.filter((a) => !a.done).length,
      mine: all.filter((a) => !a.done && a.owner === 'me').length,
      theirs: all.filter((a) => !a.done && a.owner === 'caller').length,
      done: all.filter((a) => a.done).length,
    };
  });

  protected groups = computed(() => {
    const v = this.view();
    let list = this.store.actions().filter((a) =>
      v === 'done' ? a.done : !a.done && (v === 'open' || (v === 'mine' ? a.owner === 'me' : a.owner === 'caller')),
    );
    if (this.type() !== 'all') list = list.filter((a) => a.type === this.type());
    list = [...list].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));

    const now = new Date();
    const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    const endWeek = new Date(endToday.getTime() + 7 * 86_400_000);
    const buckets: { key: string; label: string; items: ActionWithCall[] }[] = [
      { key: 'overdue', label: 'Overdue', items: [] },
      { key: 'today', label: 'Today', items: [] },
      { key: 'week', label: 'Next 7 days', items: [] },
      { key: 'later', label: 'Later', items: [] },
      { key: 'none', label: 'No due date', items: [] },
    ];
    for (const a of list) {
      if (v === 'done') {
        buckets[3].items.push(a);
        continue;
      }
      const d = a.due ? new Date(a.due) : null;
      const b = !d ? 4 : d < now ? 0 : d <= endToday ? 1 : d <= endWeek ? 2 : 3;
      buckets[b].items.push(a);
    }
    if (v === 'done') buckets[3].label = 'Completed';
    return buckets.filter((b) => b.items.length);
  });

  protected complete(a: ActionWithCall) {
    this.store.toggleDone(a.callId, a.id);
    if (!a.done) this.notify.show({ title: 'Marked as done', body: a.text, kind: 'success' }, 2500);
  }
}
