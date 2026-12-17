// Smart AI controller for unassigned hero slots in Co-op battles.
// Unlike basic single-player autoCast (which only casts auto small skills),
// Co-op AI uses both small skills and tactical ultimates so a 1-4 player squad still plays smoothly.

import { isSealed } from '../engine/statuses.js';
import { activeNuke, holdUltimateForNuke, isTeamSupport, nukePlan } from './coop-ai-nuke.js';

const SMALL_HEAL_BELOW = 0.88;
const ULTIMATE_HEAL_BELOW = 0.65;
const CLEANSE_HEAL_BELOW = 0.65;
const URGENT_CAST_REMAINING = 1.5;
const EXECUTE_BOSS_BELOW = 0.2;
const SMALL_SLOT = 0;
const ULTIMATE_SLOT = 1;
const MITIGATE_STATUS_KINDS = ['mitigate', 'immune'];

// Effects carry a `type` (damage, heal, shield, cleanse, interrupt, status); only a
// status effect also carries a `kind`.
function skillTraits(skill) {
  const effects = skill?.effects ?? [];
  const hasType = (type) => effects.some((e) => e.type === type);
  return {
    interrupt: hasType('interrupt'),
    cleanse: hasType('cleanse'),
    heal: hasType('heal'),
    shield: hasType('shield'),
    mitigate: effects.some((e) => e.type === 'status' && MITIGATE_STATUS_KINDS.includes(e.kind)),
    damage: hasType('damage'),
    castBonus: effects.some((e) => (e.bonusIfCasting ?? 0) > 1),
  };
}

function anyHeroBelow(state, ratio) {
  return state.heroes.some((h) => h.alive && h.hp / h.maxHp < ratio);
}

function anyHeroCleansable(state) {
  return state.heroes.some((h) => h.alive && h.statuses.some((s) => s.cleansable === true));
}

function activeBossAbility(state) {
  const { cast, def } = state.boss;
  if (!cast) return null;
  return def.abilities.find((a) => a.id === cast.abilityId) ?? null;
}

function bossBelow(state, ratio) {
  const boss = state.enemies[0];
  return Boolean(boss) && boss.hp / boss.maxHp < ratio;
}

function shouldHealOrShield(state, isUltimate) {
  if (!isUltimate) return anyHeroBelow(state, SMALL_HEAL_BELOW);
  if (anyHeroBelow(state, ULTIMATE_HEAL_BELOW)) return true;
  const ability = activeBossAbility(state);
  if (!ability) return false;
  return !ability.interruptible || state.boss.cast.remaining <= URGENT_CAST_REMAINING;
}

function bossCanEver(state, test) {
  return (state.boss.def.abilities ?? []).some(test);
}

function shouldCastSkill(state, skill, isUltimate) {
  const traits = skillTraits(skill);
  const ability = activeBossAbility(state);
  const supports = (traits.heal || traits.shield) && !traits.damage;
  // A small shield with no heal (moon-mystic's barrier) is a mitigation answer, not a heal.
  const barrier = supports && traits.shield && !traits.heal && !isUltimate;
  // Rules 1 and 4 hold a skill only if this boss can ever give it a moment to fire.
  if (traits.interrupt && bossCanEver(state, (a) => a.interruptible)) {
    return Boolean(ability?.interruptible);
  }
  if (traits.cleanse) {
    const cleanseNow = anyHeroCleansable(state) || (traits.heal && anyHeroBelow(state, CLEANSE_HEAL_BELOW));
    return cleanseNow || (supports && shouldHealOrShield(state, isUltimate));
  }
  if (supports && !(barrier && bossCanEver(state, (a) => a.responds?.includes('mitigate')))) {
    return shouldHealOrShield(state, isUltimate);
  }
  if ((traits.mitigate || barrier) && !traits.damage && bossCanEver(state, (a) => a.responds?.includes('mitigate'))) {
    return Boolean(ability?.responds?.includes('mitigate'));
  }
  if (traits.castBonus && isUltimate) return Boolean(ability) || bossBelow(state, EXECUTE_BOSS_BELOW);
  return true;
}

function shouldCastSlot(state, hero, slot, aiSet) {
  if (hero.cooldowns[slot] > 0) return false;
  const skill = hero.def.skills[slot];
  if (!skill) return false;
  // 巨浪讀條中的全隊防守技能由 nukePlan 決定(每波最多兩個)
  if (activeNuke(state) && isTeamSupport(skill)) return false;
  if (slot === ULTIMATE_SLOT && holdUltimateForNuke(state, hero, aiSet)) return false;
  return shouldCastSkill(state, skill, slot === ULTIMATE_SLOT);
}

export const AI_PLAYER_ID = 'ai';
const SOLO_HUMAN_MAX = 2;

// The AI answers a human's Valor prep only when fewer than two humans can still confirm it
// and only for a prep whose owner is still one of those humans (when the ids are known)
function valorConfirmCommands(state, humanCount, humanIds) {
  const prep = state.valor?.prep;
  if (!prep || humanCount >= SOLO_HUMAN_MAX) return [];
  if (humanIds && !humanIds.includes(prep.playerId)) return [];
  return [{ type: 'valorStrike', playerId: AI_PLAYER_ID }];
}

export function getCoopAiCommands(state, aiHeroIds, { humanCount = 1, humanIds = null } = {}) {
  const aiSet = aiHeroIds instanceof Set ? aiHeroIds : new Set(aiHeroIds);
  const plan = activeNuke(state) ? nukePlan(state, aiSet, URGENT_CAST_REMAINING) : { commands: [], used: new Set() };
  const commands = [...plan.commands, ...valorConfirmCommands(state, humanCount, humanIds)];
  for (const hero of state.heroes) {
    if (!hero.alive || isSealed(hero) || !aiSet.has(hero.id) || plan.used.has(hero.id)) continue;
    if (shouldCastSlot(state, hero, ULTIMATE_SLOT, aiSet)) {
      commands.push({ type: 'cast', heroId: hero.id, skillIndex: ULTIMATE_SLOT });
    } else if (shouldCastSlot(state, hero, SMALL_SLOT, aiSet)) {
      commands.push({ type: 'cast', heroId: hero.id, skillIndex: SMALL_SLOT });
    }
  }
  return commands;
}
