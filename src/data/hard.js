const PLAGUE_TOUCH_EFFECT = { type: 'status', kind: 'plague', value: 0.25, cleansable: true, spread: { every: 6, growth: 1.25 } };
const status = (kind, value, duration, extra = {}) => ({ type: 'status', kind, value, duration, ...extra });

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

// Per-boss Hard overrides, keyed by boss id. Tuned with tools/sim/hard.mjs against the veteran profile and the owned-party floor.
export const HARD_BOSSES = {
  // transforms at 40% health: berserk, faster swings, and an ambush on the weakest back-line hero (the goblin call stays active)
  'goblin-chief': {
    hpMult: 1.75, atkMult: 1.2, cooldownMult: 0.8, attackIntervalMult: 1,
    phases: [1, 0.4],
    phaseStats: { 2: { atkMult: 1.7, attackInterval: 1.8 } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 11.2 s, first 4.8 s
      id: 'berserk-ambush', phase: 2,
      trigger: { type: 'interval', every: 14, first: 6 },
      castTime: 3, interruptible: false, target: 'lowestHpBack',
      responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 2.0 }],
    }],
  },
  // transforms at half health: molten scales that hurt whoever hits it, swinging a little faster than in phase 1 (2.16 s)
  'magma-dragon': {
    hpMult: 1.3, atkMult: 1.7, cooldownMult: 0.55, attackIntervalMult: 0.9,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1, attackInterval: 2.1, thorns: 0.2 } },
    phaseHints: { 2: '' },
  },
  // transforms at half health: frost seals the strongest attacker that cannot cleanse, and phase 2 hits 1.8x as hard as phase 1.
  // A phase-2 multiplier of 2.0 or more leaves almost no third star; the seal keeps the transformation a real threat
  'frost-wyrm': {
    hpMult: 1.3, atkMult: 1.3, cooldownMult: 0.85, attackIntervalMult: 1,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1.8, attackInterval: 2.35 } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 15.3 s, first 5.1 s
      id: 'ice-prison', phase: 2,
      trigger: { type: 'interval', every: 18, first: 6 },
      castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
      responds: ['cleanse'], effects: [status('seal', 0, 8, { cleansable: true })],
    }],
  },
  // transforms at half health: a team-wide void blast that the whole party must weather together (the chant and cage stay active)
  'void-mage': {
    hpMult: 1.4, atkMult: 1.8, cooldownMult: 0.85, attackIntervalMult: 1,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1.1, attackInterval: 2.35 } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult
      id: 'void-collapse', nuke: true, phase: 2,
      trigger: { type: 'interval', every: 24, first: 10 },
      castTime: 3, interruptible: false, target: 'allHeroes',
      responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 3.8, damageType: 'magic' }],
    }],
  },
  // already transforms at half health (thorns); phase 2 adds a team-wide judgment on top of the dark ambush
  'fallen-angel': {
    hpMult: 1.7, atkMult: 1.3, cooldownMult: 0.85, attackIntervalMult: 1,
    phaseStats: { 2: { atkMult: 1.1 } },
    phaseHints: { 2: '' },
    abilities: [{
      id: 'final-judgment', nuke: true, phase: 2,
      trigger: { type: 'interval', every: 26, first: 14 },
      castTime: 3, interruptible: false, target: 'allHeroes',
      responds: ['mitigate', 'heal'], effects: [{ type: 'damage', power: 5, damageType: 'magic' }],
    }],
  },
  // already enrages at 40% health; its rage now also seals the strongest attacker that cannot cleanse (the waves, chant and 3-star stay as they were); attack 3.2x or more cuts the owned floor to ~12%
  'abyss-leviathan': {
    hpMult: 1.3, atkMult: 2.8, cooldownMult: 0.85, attackIntervalMult: 1,
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 17 s, first 7.65 s
      id: 'bubble-prison', phase: 2,
      trigger: { type: 'interval', every: 20, first: 9 },
      castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
      responds: ['cleanse'], effects: [status('seal', 0, 8, { cleansable: true })],
    }],
  },
  // slow, heavy hits: attack carries the difficulty (health stays modest so wins finish in time)
  'stone-golem': { hpMult: 1.3, atkMult: 2.8, cooldownMult: 1, attackIntervalMult: 1 },
  // its party-wide poison is the cliff: a party without a defense combo falls apart above ~2x attack while a veteran with one barely notices
  'spore-king': { hpMult: 1.5, atkMult: 1.8, cooldownMult: 1, attackIntervalMult: 0.7 },
  // pace and damage up together; attack carries it
  'lava-colossus': { hpMult: 1.3, atkMult: 3.4, cooldownMult: 0.85, attackIntervalMult: 0.8 },
  // long fight, summons and chants come faster
  'flame-shaman': { hpMult: 1.3, atkMult: 2.95, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // attack and swing pace carry it
  'frost-yeti': { hpMult: 1.3, atkMult: 2.3, cooldownMult: 1, attackIntervalMult: 0.7 },
  // health and swing pace carry it; assault cannot win it, only iron-wall and renewal can
  'ice-lich': { hpMult: 2.3, atkMult: 2.05, cooldownMult: 1, attackIntervalMult: 0.7 },
  // heavy hits and faster calls; health stays modest so wins finish in time
  'abyss-gargoyle': { hpMult: 1.45, atkMult: 2.4, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // the owned floor collapses above this attack; the 0.7 interval is floored to 1.5 s (about 0.71x)
  'abyss-assassin': { hpMult: 1.3, atkMult: 2.3, cooldownMult: 1, attackIntervalMult: 0.7 },
  // long fight with heavy hits and faster hymns
  'temple-warden': { hpMult: 1.6, atkMult: 2.55, cooldownMult: 0.7, attackIntervalMult: 1 },
  // limits (24-run probes): attack 1.5x or hp 2x cuts the third star to ~8%, 1.6x removes it, and hp 2x passes the 210 s median (221 s); the 0.7 interval is floored to 1.5 s (about 0.83x)
  'storm-hawk-knight': { hpMult: 1, atkMult: 1.35, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // attack carries the difficulty
  'coral-crab': { hpMult: 1.6, atkMult: 2.7, cooldownMult: 0.7, attackIntervalMult: 0.7 },
  // attack carries it; seals keep their base pace so the third star stays reachable (its 1.5 s swing is already at the floor)
  'abyss-siren': { hpMult: 1, atkMult: 3.0, cooldownMult: 1, attackIntervalMult: 1 },
  // tuned with the balance tuner (ch7Hard profile, final fix pass): swings at the Normal pace (interval 1), so the party answers more
  // casts and the Valor gauge fills for an average player. The tuner scaled the boss by 1.15 / 0.75 on top of the old row and left
  // the leeches at the old 1.3 / 2.3, so the leeches keep those as their own multipliers.
  // Veteran win rate: 62% at 60 runs (test settings) but 49.5% at the spec's 200-run confirm (spec §3: a miss is written down with its real number). Not a chapter boss, so no transformation
  'bog-crocodile': { hpMult: 1.495, atkMult: 1.725, minionHpMult: 1.3, minionAtkMult: 2.3, cooldownMult: 0.85, attackIntervalMult: 1 },
  // tuned with the balance tuner (ch7Hard profile, 30-run grid, 200-run confirm): the row's attack went from 2.0 to 2.85 (x1.425) with hp unchanged; 200-run confirm: veteran win 51%, owned about 30%.
  // Attack has a steep edge here: x1.3 gives the owned party 87% wins and x1.5 gives it none, so the row sits just under x1.45 (49% at 200 runs) where the owned floor still wins. Not a chapter boss, so no transformation
  'sticky-slime': { hpMult: 1.3, atkMult: 2.85, cooldownMult: 0.85, attackIntervalMult: 1 },
  // tuned with the balance tuner (ch7Hard profile, 60-run grid, 200-run confirm): veteran win 42%, owned about 42%, three-star 30%, median win 119 s.
  // The multipliers sit on the tuned Normal base (hp 98400, attack 800). Half health she tears open her sacs, swings faster and touches again every 15 s (really 12.75 s),
  // and a rot bloom seals a plague onto the strongest attacker that cannot cleanse
  'plague-matron': {
    hpMult: 0.935, atkMult: 1.08, cooldownMult: 0.85, attackIntervalMult: 1,
    phases: [1, 0.5],
    phaseStats: { 2: { atkMult: 1.3, attackInterval: 2.0, abilities: { 'plague-touch': { every: 15 } } } },
    phaseHints: { 2: '' },
    abilities: [{
      // extra ability timers are scaled by cooldownMult: really every 15.3 s, first 4.25 s
      id: 'rot-bloom', phase: 2,
      trigger: { type: 'interval', every: 18, first: 5 },
      castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser',
      responds: ['cleanse'], effects: [PLAGUE_TOUCH_EFFECT],
    }],
  },
};
