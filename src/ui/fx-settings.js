import { t } from '../i18n/index.js';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion() {
  if (typeof globalThis.matchMedia !== 'function') return false;
  return globalThis.matchMedia(REDUCED_MOTION_QUERY).matches === true;
}

export function resolveStrongFx(mode, reducedMotion) {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return !reducedMotion;
}

export function soundOptions(current) {
  return [0, 1, 2, 3].map((value) => ({ label: t(`sound.level.${value}`), value, active: value === current }));
}

export const musicOptions = soundOptions;

export function strongFxOptions(mode, reducedMotion) {
  const on = resolveStrongFx(mode, reducedMotion);
  return [
    { label: t('toggle.on'), value: 'on', active: on },
    { label: t('toggle.off'), value: 'off', active: !on },
  ];
}

export function applySoundChoice(audio, value) {
  audio.setVolume(value);
  audio.unlock();
  audio.play('preview');
}

export function applyMusicChoice(music, audio, value) {
  audio.unlock();
  music.setLevel(value);
}
