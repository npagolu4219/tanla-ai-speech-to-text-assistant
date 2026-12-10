import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Call, trustOf } from '../core/models';
import { Icon } from './icon';
import { DurationPipe, InitialsPipe, WhenPipe } from './pipes';

export function avatarClass(c: Call): string {
  const t = trustOf(c);
  if (t === 'spam' || t === 'scam') return 'spam';
  return c.known ? '' : 'unknown';
}

@Component({
  selector: 'app-call-row',
  imports: [RouterLink, Icon, DurationPipe, WhenPipe, InitialsPipe],
  host: { style: 'display:contents' },
  template: `
    @let c = call();
    <a class="call-row" [routerLink]="['/calls', c.id]">
      <span class="avatar" [class]="avClass()">{{ c.callerName | initials: c.known }}</span>
      <div class="grow">
        <div class="row" style="gap:8px">
          <span class="name">{{ c.callerName }}</span>
          @switch (trust()) {
            @case ('scam') { <span class="trust t-scam">Scam</span> }
            @case ('spam') { <span class="trust t-spam">Spam</span> }
            @case ('verified') { @if (c.businessId) { <span class="trust t-verified">Verified business</span> } }
            @default { <span class="chip warn">Unknown</span> }
          }
          @if (c.starred) { <app-icon name="star" [size]="14" style="color:#f59e0b" /> }
        </div>
        <div class="sub">
          <app-icon class="dir" [class]="c.direction" [name]="dirIcon()" [size]="13" />
          <span>{{ c.phone }}</span> · <span>{{ c.startedAt | when }}</span>
          @if (c.recorded) { · <span>{{ c.durationSec | duration }}</span> · <span>{{ c.language }}</span> }
        </div>
        @if (showSummary()) {
          <div class="summary">{{ c.summary }}</div>
        }
      </div>
      <div class="row" style="gap:6px">
        @if (c.recorded) {
          <span class="chip" [class]="c.insights.sentiment">{{ c.insights.sentiment }}</span>
        } @else {
          <span class="chip danger">Missed</span>
        }
        <ng-content />
        <app-icon name="chevron-right" [size]="16" style="color:var(--muted)" />
      </div>
    </a>
  `,
})
export class CallRow {
  readonly call = input.required<Call>();
  readonly showSummary = input(true);
  protected avClass = computed(() => avatarClass(this.call()));
  protected trust = computed(() => trustOf(this.call()));
  protected dirIcon = computed(() =>
    ({ incoming: 'phone-in', outgoing: 'phone-out', missed: 'phone-missed' })[this.call().direction],
  );
}
