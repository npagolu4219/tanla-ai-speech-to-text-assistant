import { Component, computed, inject, signal } from '@angular/core';
import { CallStore } from '../../core/call-store.service';
import { Call, Direction, Language } from '../../core/models';
import { CallRow } from '../../shared/call-row';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-calls',
  imports: [CallRow, Icon],
  templateUrl: './calls.html',
  styles: `
    .filters { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:16px; }
    .filters .input { width:auto; }
    .filter-q { flex:1; min-width:200px; position:relative; }
    .filter-q app-icon { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:var(--muted); }
    .filter-q .input { padding-left:34px; width:100%; }
    .day { padding:10px 20px; font-size:12px; font-weight:600; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; background:var(--surface-2); border-top:1px solid var(--line); }
    .day:first-child { border-top:0; border-radius: var(--radius) var(--radius) 0 0; }
  `,
})
export class Calls {
  private store = inject(CallStore);

  protected dir = signal<'all' | Direction>('all');
  protected who = signal<'all' | 'known' | 'unknown'>('all');
  protected lang = signal<'all' | Language>('all');
  protected q = signal('');
  protected starred = signal(false);

  protected langs = computed(() => [...new Set(this.store.calls().map((c) => c.language))]);

  protected filtered = computed(() => {
    const q = this.q().toLowerCase();
    return this.store.calls().filter((c) => {
      if (this.dir() !== 'all' && c.direction !== this.dir()) return false;
      if (this.who() === 'known' && !c.known) return false;
      if (this.who() === 'unknown' && c.known) return false;
      if (this.lang() !== 'all' && c.language !== this.lang()) return false;
      if (this.starred() && !c.starred) return false;
      if (q && !`${c.callerName} ${c.phone} ${c.summary} ${c.insights.topics.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  protected groups = computed(() => {
    const out: { label: string; calls: Call[] }[] = [];
    const today = new Date().toDateString();
    const y = new Date(Date.now() - 86_400_000).toDateString();
    for (const c of this.filtered()) {
      const d = new Date(c.startedAt);
      const ds = d.toDateString();
      const label = ds === today ? 'Today' : ds === y ? 'Yesterday' : d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
      const g = out.at(-1);
      if (g?.label === label) g.calls.push(c);
      else out.push({ label, calls: [c] });
    }
    return out;
  });

  protected setLang(v: string) {
    this.lang.set(v as Language | 'all');
  }
}
