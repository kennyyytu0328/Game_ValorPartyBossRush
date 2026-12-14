export const DIFFICULTY_NORMAL = 'normal';
export const DIFFICULTY_HARD = 'hard';

export const HARD_DEFAULTS = Object.freeze({
  hpMult: 1.3,
  atkMult: 1.25,
  cooldownMult: 0.85,
  attackIntervalMult: 1,
});

// Hard never lets a boss swing faster than this (seconds).
export const HARD_MIN_ATTACK_INTERVAL = 1.5;

// Per-boss Hard overrides, keyed by boss id (filled in later phases).
export const HARD_BOSSES = {};
