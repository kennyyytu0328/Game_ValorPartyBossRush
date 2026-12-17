// Balance knobs: a pure way to turn one boss definition into a tweaked copy for the tuner.
// Copies keep property descriptors, because boss text is attached as getters by src/i18n/boss-text.js.

import { HERO_BY_ID, smallSkill } from '../../src/data/heroes.js';
import { SMALL_SKILL_COOLDOWN } from '../../src/data/vocab.js';

const KNOB_SEPARATOR = ':';
const VARIANT_KNOBS = ['vpower', 'vcd'];

function copyWith(src, overrides = {}) {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(src));
  for (const [key, value] of Object.entries(overrides)) {
    Object.defineProperty(copy, key, { value, enumerable: true, writable: true, configurable: true });
  }
  return copy;
}

const scaled = (value, mult) => Math.round(value * mult);

function scaleBase(def, { hpMult = 1, atkMult = 1, attackIntervalMult = 1 }) {
  const { base } = def;
  return copyWith(def, {
    base: {
      ...base,
      hp: scaled(base.hp, hpMult),
      atk: scaled(base.atk, atkMult),
      attackInterval: base.attackInterval * attackIntervalMult,
    },
  });
}

function scaleMinions(def, { minionHpMult = 1, minionAtkMult = 1 }) {
  const minions = {};
  for (const [id, minion] of Object.entries(def.minions ?? {})) {
    minions[id] = copyWith(minion, { hp: scaled(minion.hp, minionHpMult), atk: scaled(minion.atk, minionAtkMult) });
  }
  return copyWith(def, { minions });
}

function mapAbility(def, abilityId, change) {
  if (!def.abilities.some((a) => a.id === abilityId)) throw new Error(`Unknown ability for knob: ${abilityId}`);
  return copyWith(def, { abilities: def.abilities.map((a) => (a.id === abilityId ? change(a) : copyWith(a))) });
}

const scalePower = (mult) => (ability) => copyWith(ability, {
  effects: ability.effects.map((e) => (e.type === 'damage' ? { ...e, power: e.power * mult } : { ...e })),
});

const setTrigger = (field, value) => (ability) => copyWith(ability, { trigger: { ...ability.trigger, [field]: value } });

// Scales every interval ability's `every` and `first` (what the Hard row's cooldownMult does), on top of the resolved boss.
function scaleCooldowns(def, { cooldownMult = 1 }) {
  const scaleTrigger = (trigger) => (trigger.type === 'interval'
    ? { ...trigger, every: trigger.every * cooldownMult, ...(trigger.first === undefined ? {} : { first: trigger.first * cooldownMult }) }
    : { ...trigger });
  return copyWith(def, { abilities: def.abilities.map((a) => copyWith(a, { trigger: scaleTrigger(a.trigger) })) });
}

const SCALARS = {
  cooldownMult: scaleCooldowns,
  hpMult: scaleBase,
  atkMult: scaleBase,
  attackIntervalMult: scaleBase,
  minionHpMult: scaleMinions,
  minionAtkMult: scaleMinions,
};

function applyOne(def, name, value) {
  const [kind, abilityId] = name.split(KNOB_SEPARATOR);
  if (kind === 'power' && abilityId) return mapAbility(def, abilityId, scalePower(value));
  if (kind === 'every' && abilityId) return mapAbility(def, abilityId, setTrigger('every', value));
  if (kind === 'first' && abilityId) return mapAbility(def, abilityId, setTrigger('first', value));
  if (name === 'star3Threshold') return copyWith(def, { star3: { ...def.star3, threshold: value } });
  if (SCALARS[name]) return SCALARS[name](def, { [name]: value });
  throw new Error(`Unknown knob: ${name}`);
}

// Which field carries an effect's strength: damage power, heal/shield percentMaxHp, status value.
const VARIANT_POWER_FIELD = { damage: 'power', heal: 'percentMaxHp', shield: 'percentMaxHp', status: 'value' };

function scaleVariantEffect(effect, mult) {
  const field = VARIANT_POWER_FIELD[effect.type];
  return field && typeof effect[field] === 'number' ? { ...effect, [field]: effect[field] * mult } : { ...effect };
}

function variantOf(heroId) {
  const variant = HERO_BY_ID[heroId]?.variant;
  if (!variant) throw new Error(`Hero has no variant for knob: ${heroId}`);
  return variant;
}

function withCooldown(skill, cooldown) {
  const { min, max } = SMALL_SKILL_COOLDOWN;
  if (!Number.isInteger(cooldown) || cooldown < min || cooldown > max) {
    throw new Error(`Variant cooldown must be an integer from ${min} to ${max} (got ${cooldown})`);
  }
  const { upgrades, ...spec } = skill;
  return smallSkill({ ...spec, cooldown });
}

// { 'vpower:<heroId>': mult, 'vcd:<heroId>': seconds } -> { [heroId]: variant skill }. New objects; HERO_BY_ID is untouched.
export function applyVariantKnobs(values) {
  const skills = {};
  for (const [name, value] of Object.entries(values)) {
    const [kind, heroId] = name.split(KNOB_SEPARATOR);
    const skill = skills[heroId] ?? { ...variantOf(heroId), effects: variantOf(heroId).effects.map((e) => ({ ...e })) };
    if (kind === 'vpower') skills[heroId] = { ...skill, effects: skill.effects.map((e) => scaleVariantEffect(e, value)) };
    else if (kind === 'vcd') skills[heroId] = withCooldown(skill, value);
    else throw new Error(`Unknown variant knob: ${name}`);
  }
  return skills;
}

const isVariantKnob = (name) => VARIANT_KNOBS.includes(name.split(KNOB_SEPARATOR)[0]) && name.includes(KNOB_SEPARATOR);

// Knobs that change the simulated battle, not the boss definition; the tuner passes them to the runner.
export const SIM_KNOBS = ['valorMax'];

export function splitKnobs(values) {
  const bossValues = {};
  const simOptions = {};
  const variantValues = {};
  for (const [name, value] of Object.entries(values)) {
    if (SIM_KNOBS.includes(name)) simOptions[name] = value;
    else if (isVariantKnob(name)) variantValues[name] = value;
    else bossValues[name] = value;
  }
  if (Object.keys(variantValues).length > 0) simOptions.variantDefs = applyVariantKnobs(variantValues);
  return { bossValues, simOptions };
}

export function applyKnobs(bossDef, values) {
  return Object.entries(values).reduce((def, [name, value]) => applyOne(def, name, value), copyWith(bossDef));
}
