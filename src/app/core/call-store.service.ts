import { Injectable, computed, effect, signal } from '@angular/core';
import { ActionItem, Call, TRUST_LEVELS, Trust, trustOf } from './models';
import { MOCK_CALLS } from '../data/mock-calls';
import { load, save } from './storage';

// v3: English + Bahasa only, calls carry trust (verified / unverified / spam / scam). Older saved demo data is replaced.
const KEY = 'tca.calls.v3';

export interface ActionWithCall extends ActionItem {
  call: Call;
}

/**
 * Local, in-browser call repository backed by dummy data.
 * Swap this for an HTTP-backed repository once the backend APIs exist.
 */
@Injectable({ providedIn: 'root' })
export class CallStore {
  private readonly _calls = signal<Call[]>(load(KEY, structuredClone(MOCK_CALLS)));

  readonly calls = computed(() =>
    [...this._calls()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  );

  readonly actions = computed<ActionWithCall[]>(() =>
    this.calls().flatMap((call) => call.actionItems.map((a) => ({ ...a, call }))),
  );

  readonly openActions = computed(() =>
    this.actions()
      .filter((a) => !a.done)
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')),
  );

  readonly stats = computed(() => {
    const calls = this.calls();
    const today = new Date().toDateString();
    const recorded = calls.filter((c) => c.recorded);
    const avgSentiment = recorded.length
      ? recorded.reduce((s, c) => s + c.insights.sentimentScore, 0) / recorded.length
      : 0;
    const langs = new Map<string, number>();
    recorded.forEach((c) => langs.set(c.language, (langs.get(c.language) ?? 0) + 1));
    return {
      total: calls.length,
      today: calls.filter((c) => new Date(c.startedAt).toDateString() === today).length,
      unknown: calls.filter((c) => !c.known).length,
      recorded: recorded.length,
      talkTimeSec: calls.reduce((s, c) => s + c.durationSec, 0),
      openActions: this.openActions().length,
      overdue: this.openActions().filter((a) => a.due && new Date(a.due) < new Date()).length,
      avgSentiment,
      languages: [...langs.entries()].sort((a, b) => b[1] - a[1]),
      trust: Object.fromEntries(TRUST_LEVELS.map((t) => [t, calls.filter((c) => trustOf(c) === t).length])) as Record<Trust, number>,
    };
  });

  constructor() {
    effect(() => save(KEY, this._calls()));
  }

  byId(id: string): Call | undefined {
    return this._calls().find((c) => c.id === id);
  }

  add(call: Call): void {
    this._calls.update((list) => [call, ...list]);
  }

  remove(id: string): void {
    this._calls.update((list) => list.filter((c) => c.id !== id));
  }

  toggleStar(id: string): void {
    this.patchCall(id, (c) => ({ ...c, starred: !c.starred }));
  }

  toggleDone(callId: string, actionId: string): void {
    this.patchAction(callId, actionId, (a) => ({ ...a, done: !a.done }));
  }

  toggleReminder(callId: string, actionId: string): void {
    this.patchAction(callId, actionId, (a) => ({ ...a, reminder: !a.reminder }));
  }

  addAction(callId: string, text: string, due?: string): void {
    this.patchCall(callId, (c) => ({
      ...c,
      actionItems: [
        ...c.actionItems,
        {
          id: `${callId}-u${Date.now()}`,
          callId,
          text,
          type: 'task',
          owner: 'me',
          priority: 'medium',
          due,
          done: false,
          reminder: !!due,
        },
      ],
    }));
  }

  /** Restore the original dummy dataset. */
  reset(): void {
    this._calls.set(structuredClone(MOCK_CALLS));
  }

  private patchCall(id: string, fn: (c: Call) => Call): void {
    this._calls.update((list) => list.map((c) => (c.id === id ? fn(c) : c)));
  }

  private patchAction(callId: string, actionId: string, fn: (a: ActionItem) => ActionItem): void {
    this.patchCall(callId, (c) => ({
      ...c,
      actionItems: c.actionItems.map((a) => (a.id === actionId ? fn(a) : a)),
    }));
  }
}
