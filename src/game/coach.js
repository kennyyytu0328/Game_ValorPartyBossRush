import { getFocus } from '../engine/targeting.js';
import { isSealed } from '../engine/statuses.js';

export const COACH_HP_DANGER = 0.35;
const FOCUS_TEXT = '點一下小怪,全隊先打牠!';

function castNeeds(state) {
  const { cast, def } = state.boss;
  if (!cast) return [];
  const ability = def.abilities.find((a) => a.id === cast.abilityId);
  return ability?.responds ?? [];
}

function conditionNeeds(state) {
  const aliveHeroes = state.heroes.filter((h) => h.alive);
  const needs = [];
  if (aliveHeroes.some((h) => h.hp / h.maxHp < COACH_HP_DANGER)) needs.push('heal');
  if (state.enemies.some((e) => e.kind === 'minion' && e.alive)) needs.push('aoe');
  if (state.boss.shield) needs.push('burst');
  if (aliveHeroes.some((h) => h.statuses.some((s) => s.cleansable))) needs.push('cleanse');
  return needs;
}

// 目前需要的應對類別,依優先順序、已去重
export function getNeeds(state) {
  return [...new Set([...castNeeds(state), ...conditionNeeds(state)])];
}

function usableSkills(state) {
  const out = [];
  for (const hero of state.heroes) {
    if (!hero.alive || isSealed(hero)) continue;
    hero.def.skills.forEach((skill, skillIndex) => {
      if (hero.cooldowns[skillIndex] === 0) out.push({ hero, skill, skillIndex });
    });
  }
  return out;
}

// 可用且對得上目前需求的技能(供按鈕發亮)
export function getResponseSkills(state) {
  const needs = getNeeds(state);
  return usableSkills(state)
    .filter(({ skill }) => skill.responds.some((r) => needs.includes(r)))
    .map(({ hero, skillIndex }) => ({ heroId: hero.id, skillIndex }));
}

function livingMinions(state) {
  return state.enemies.filter((e) => e.kind === 'minion' && e.alive);
}

// 沒有範圍技能可按、目前也沒有盯著小怪時,提示點小怪集火(血量最低者,同血量取先出現者)
function focusPrompt(state) {
  const minions = livingMinions(state);
  if (minions.length === 0 || getFocus(state)?.kind === 'minion') return null;
  const target = minions.reduce((low, m) => (m.hp < low.hp ? m : low));
  return { kind: 'focus', enemyId: target.id, need: 'aoe', text: FOCUS_TEXT };
}

// 依需求順序找第一個有可用技能的類別;同類別取隊伍順序在前的英雄、小招優先
export function getCoachPrompt(state) {
  const usable = usableSkills(state);
  for (const need of getNeeds(state)) {
    const match = usable.find(({ skill }) => skill.responds.includes(need));
    if (match) {
      const { hero, skill, skillIndex } = match;
      return { heroId: hero.id, skillIndex, need, text: `現在按${hero.name}的【${skill.name}】!` };
    }
    const focus = need === 'aoe' ? focusPrompt(state) : null;
    if (focus) return focus;
  }
  return null;
}

