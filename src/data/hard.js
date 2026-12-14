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

// Per-boss Hard overrides, keyed by boss id. Tuned with tools/sim/hard.mjs against the veteran profile and the returning-player floor.
export const HARD_BOSSES = {
  // sturdy and slow-hitting, so it takes more health and pressure to trouble a veteran
  'stone-golem': { hpMult: 2, atkMult: 1.8, cooldownMult: 1, attackIntervalMult: 1 },
  // its party-wide poison is the cliff: attack above ~1.25x beats even an upgraded returning party
  'spore-king': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // pace and damage up together
  'lava-colossus': { hpMult: 1.3, atkMult: 1.5, cooldownMult: 0.85, attackIntervalMult: 0.8 },
  // long fight, summons and chants come faster
  'flame-shaman': { hpMult: 1.3, atkMult: 2.2, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // the slam turns lethal above ~1.7x attack, so health and pace carry the difficulty
  'frost-yeti': { hpMult: 1.3, atkMult: 1.6, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack and swing pace carry it; assault cannot win it, three other formations can
  'ice-lich': { hpMult: 1.3, atkMult: 2.05, cooldownMult: 1, attackIntervalMult: 0.7 },
  // attack above 1.25x collapses even an upgraded returning party
  'abyss-gargoyle': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // the returning floor collapses above this attack; the 0.7 interval is floored to 1.5 s (about 0.71x)
  'abyss-assassin': { hpMult: 1.3, atkMult: 1.25, cooldownMult: 1, attackIntervalMult: 0.7 },
  // long fight with heavy hits and faster hymns
  'temple-warden': { hpMult: 1.6, atkMult: 1.9, cooldownMult: 0.7, attackIntervalMult: 1 },
  // limits: attack 1.6x or hp 2.5x leaves no third star, hp 2x pushes the median win to 236 s; the 0.7 interval is floored to 1.5 s (about 0.83x)
  'storm-hawk-knight': { hpMult: 1, atkMult: 1.25, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // attack carries the difficulty
  'coral-crab': { hpMult: 1.6, atkMult: 1.8, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // long fight with heavy hits and faster calls (its 1.5 s swing is already at the floor)
  'abyss-siren': { hpMult: 1.6, atkMult: 2.25, cooldownMult: 0.7, attackIntervalMult: 1 },
};
