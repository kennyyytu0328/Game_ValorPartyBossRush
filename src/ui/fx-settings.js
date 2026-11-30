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
