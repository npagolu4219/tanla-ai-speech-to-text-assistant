import { Language } from './models';

/**
 * The app speaks English and Bahasa Indonesia only.
 *
 * Sarvam (per its API reference, checked December 2026):
 *  - Bulbul text-to-speech: English (en-IN) yes; Bahasa (id-ID) no.
 *  - Saaras speech-to-text: English (en-IN) yes; Bahasa (id-ID) no.
 * Sarvam's other languages are Indian languages this app does not use.
 * So English goes to Sarvam, Bahasa to the browser voice / Google. Re-check https://docs.sarvam.ai if this changes.
 */

/** App languages that Sarvam Bulbul can speak. */
export const SARVAM_TTS_LANGS = ['en-IN'];

/** App languages that Sarvam Saaras can transcribe. */
export const SARVAM_STT_LANGS = ['en-IN'];

const TAG: Record<Language, string> = {
  English: 'en-IN',
  Bahasa: 'id-ID',
};

export const sarvamSpeaks = (lang: string) => SARVAM_TTS_LANGS.includes(lang);

/** Which speech-to-text engine a call in `lang` goes to, given the preferred provider. */
export function sttRoute(lang: Language, pref: string): string {
  if (pref === 'sarvam') {
    return SARVAM_STT_LANGS.includes(TAG[lang])
      ? `Sarvam Saaras (${TAG[lang]})`
      : `Google Speech-to-Text (${TAG[lang]}); Sarvam has no ${lang}`;
  }
  if (pref === 'google') return `Google Speech-to-Text (${TAG[lang]})`;
  return `Scripted transcript (demo) · ${TAG[lang]}`;
}

/** Which text-to-speech voice a `lang` segment is spoken with. */
export function ttsRoute(lang: Language, pref: string): string {
  return pref === 'sarvam' && sarvamSpeaks(TAG[lang]) ? 'Sarvam Bulbul' : 'Browser voice';
}
