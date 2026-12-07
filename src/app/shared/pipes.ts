import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(sec: number, style: 'clock' | 'short' = 'short'): string {
    sec = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (style === 'clock') return `${m}:${s.toString().padStart(2, '0')}`;
    if (!sec) return '—';
    return m ? `${m}m ${s}s` : `${s}s`;
  }
}

@Pipe({ name: 'when' })
export class WhenPipe implements PipeTransform {
  transform(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diffDays = Math.round((day(now) - day(d)) / 86_400_000);
    if (diffDays === 0) return `Today, ${time}`;
    if (diffDays === 1) return `Yesterday, ${time}`;
    if (diffDays < 7 && diffDays > 0) return `${d.toLocaleDateString('en-IN', { weekday: 'long' })}, ${time}`;
    return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`;
  }
}

@Pipe({ name: 'due' })
export class DuePipe implements PipeTransform {
  transform(iso?: string): { label: string; tone: 'overdue' | 'soon' | 'later' | 'none' } {
    if (!iso) return { label: 'No due date', tone: 'none' };
    const d = new Date(iso);
    const ms = d.getTime() - Date.now();
    const h = ms / 3_600_000;
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    if (ms < 0) {
      const ago = -h < 24 ? `${Math.max(1, Math.round(-h))}h` : `${Math.round(-h / 24)}d`;
      return { label: `Overdue by ${ago}`, tone: 'overdue' };
    }
    const now = new Date();
    const dayDiff = Math.round(
      (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
        new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
        86_400_000,
    );
    if (dayDiff === 0) return { label: `Today, ${time}`, tone: 'soon' };
    if (dayDiff === 1) return { label: `Tomorrow, ${time}`, tone: 'soon' };
    return {
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + `, ${time}`,
      tone: 'later',
    };
  }
}

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(name: string, known = true): string {
    if (!known && /^unknown/i.test(name)) return '?';
    const base = name.split('·')[0].replace(/^(dr\.?|mr\.?|ms\.?)\s+/i, '').trim();
    const parts = base.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
  }
}
