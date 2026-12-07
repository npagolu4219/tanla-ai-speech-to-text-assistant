import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SpeechSegment, TtsService } from '../core/tts.service';
import { Icon } from './icon';

/** Play / stop button for reading text aloud. Hidden when TTS is off or unsupported. */
@Component({
  selector: 'app-speak',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tts.enabled()) {
      <button
        type="button"
        [class]="label() ? 'btn sm' : 'icon-btn xs'"
        [class.speaking]="on()"
        [attr.aria-label]="on() ? 'Stop reading' : (label() || 'Read aloud')"
        [title]="on() ? 'Stop reading' : (label() || 'Read aloud')"
        (click)="$event.stopPropagation(); tts.toggle(id(), segments())"
      >
        <app-icon [name]="on() ? 'stop' : 'volume'" [size]="14" />
        @if (label()) { {{ on() ? 'Stop' : label() }} }
      </button>
    }
  `,
  styles: `:host{display:inline-flex} .speaking{color:var(--brand)}`,
})
export class SpeakButton {
  protected tts = inject(TtsService);
  readonly id = input.required<string>();
  readonly segments = input.required<SpeechSegment[]>();
  readonly label = input('');
  protected on = computed(() => this.tts.speakingId() === this.id());
}
