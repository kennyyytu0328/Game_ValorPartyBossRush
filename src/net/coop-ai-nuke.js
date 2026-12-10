// Co-op AI vs. a party-wide nuke (巨浪): cast a defense combo when the wave is about to land,
// otherwise at most two party-wide mitigate/heal skills per wave, and hold combo ultimates
// when the next wave is close. Stateless: everything is read from the battle state each tick.

import { availableCombos } from '../data/combos.js';
import { NUKE_ANSWER_WINDOW } from '../data/vocab.js';
import { isActive } from '../engine/boss.js';
import { canCastCombo, resolveSkill } from '../engine/skills.js';
import { hasStatus, isSealed } from '../engine/statuses.js';

export const NUKE_HOLD_SECONDS = 8;
export const NUKE_TEAM_SKILL_LIMIT = 2;
const TIMER_SLACK = 1e-6;
const TEAM_TARGET = 'allAllies';
const ANSWERS = ['mitigate', 'heal'];

export function activeNuke(state) {
  const { cast, def } = state.boss;
  if (!cast) return null;
  const ability = def.abilities.find((a) => a.id === cast.abilityId);
  return ability?.nuke ? ability : null;
}

export function isTeamSupport(skill) {
  return skill?.target === TEAM_TARGET && (skill.responds ?? []).some((r) => ANSWERS.includes(r));
}

const covered = (h) => (h.shield?.hp ?? 0) > 0 || ['mitigate', 'guard', 'immune'].some((k) => hasStatus(h, k));
const canAct = (h) => h.alive && !isSealed(h);

// 已解鎖、隊伍湊齊、兩位英雄都由 AI 控制的守護連攜
function aiDefenseCombos(state, aiSet) {
  return availableCombos(state.heroes.map((h) => h.id), state.unlockedCombos ?? [])
    .filter((c) => c.requiresUnlock && c.heroes.every((id) => aiSet.has(id)));
}

// 這次讀條開始後已經放出的全隊防守技能數(從冷卻剛開始推回來)
function teamCastsThisCast(state) {
  const { cast } = state.boss;
  const elapsed = cast.total - cast.remaining;
  let count = 0;
  for (const hero of state.heroes) {
    hero.def.skills.forEach((skill, i) => {
      if (!isTeamSupport(skill) || hero.cooldowns[i] <= 0) return;
      const full = resolveSkill(skill, hero.skillLevels?.[i] ?? 1).cooldown;
      if (full - hero.cooldowns[i] <= elapsed + TIMER_SLACK) count += 1;
    });
  }
  return count;
}

function readyTeamSlot(hero) {
  return hero.def.skills.findIndex((skill, i) => isTeamSupport(skill) && hero.cooldowns[i] <= 0);
}

// 巨浪讀條中:回傳要送的指令與已經用掉的英雄(其他規則跳過他們)
export function nukePlan(state, aiSet, urgentRemaining) {
  const plan = { commands: [], used: new Set() };
  if (state.heroes.filter((h) => h.alive).every(covered)) return plan;
  const combos = aiDefenseCombos(state, aiSet).filter((c) => canCastCombo(state, c.id));
  if (combos.length > 0) {
    // 連攜留到巨浪快打下來才放;在那之前搭檔先別亂用技能
    const [combo] = combos;
    combo.heroes.forEach((id) => plan.used.add(id));
    if (state.boss.cast.remaining <= urgentRemaining) plan.commands.push({ type: 'combo', comboId: combo.id });
    return plan;
  }
  if (state.boss.cast.remaining > NUKE_ANSWER_WINDOW + TIMER_SLACK) return plan;
  let budget = NUKE_TEAM_SKILL_LIMIT - teamCastsThisCast(state);
  for (const hero of state.heroes) {
    if (budget <= 0) break;
    if (!canAct(hero) || !aiSet.has(hero.id)) continue;
    const slot = readyTeamSlot(hero);
    if (slot < 0) continue;
    plan.commands.push({ type: 'cast', heroId: hero.id, skillIndex: slot });
    plan.used.add(hero.id);
    budget -= 1;
  }
  return plan;
}

// 目前階段還會來的定時巨浪中,最快到的一波還剩幾秒(血量觸發的最終巨浪沒有計時,不算)
function nextNukeDue(state) {
  const dues = state.boss.def.abilities
    .filter((a) => a.nuke && isActive(state, a) && state.boss.timers?.[a.id] !== undefined)
    .map((a) => state.boss.timers[a.id]);
  return dues.length > 0 ? Math.min(...dues) : undefined;
}

// 不在巨浪讀條中、下一波 8 秒內就到:屬於可用守護連攜的 AI 英雄先留著大招
export function holdUltimateForNuke(state, hero, aiSet) {
  if (state.boss.cast) return false;
  const due = nextNukeDue(state);
  if (due === undefined || due > NUKE_HOLD_SECONDS) return false;
  return aiDefenseCombos(state, aiSet).some((c) => c.heroes.includes(hero.id));
}
