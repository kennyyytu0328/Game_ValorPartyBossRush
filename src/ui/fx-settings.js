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

const SOUND_LABELS = ['關', '小', '中', '大'];

export function soundOptions(current) {
  return SOUND_LABELS.map((label, value) => ({ label, value, active: value === current }));
}

export const musicOptions = soundOptions;

export function strongFxOptions(mode, reducedMotion) {
  const on = resolveStrongFx(mode, reducedMotion);
  return [
    { label: '開', value: 'on', active: on },
    { label: '關', value: 'off', active: !on },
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
