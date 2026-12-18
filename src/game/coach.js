import { t } from '../i18n/index.js';
import { getFocus, getLowestAlly } from '../engine/targeting.js';
import { isSealed } from '../engine/statuses.js';
import { BACK_ROW_TARGET, NUKE_ANSWER_WINDOW, PLAGUE_KIND, SEAL_TARGET } from '../data/vocab.js';

export const COACH_HP_DANGER = 0.35;

const TEAM_SKILL_TARGET = 'allAllies';
const ALLY_SKILL_TARGET = 'lowestAlly';
const CLEANSE = 'cleanse';

function currentAbility(state) {
  const { cast, def } = state.boss;
  return cast ? def.abilities.find((a) => a.id === cast.abilityId) : undefined;
}

// 虛空牢籠、瘟疫之觸讀條時狀態還沒上身,現在解除什麼都解不掉(解除還白白進冷卻);
// 等有人真的帶著狀態(conditionNeeds)再提示解除
const landsAtCastEnd = (ability) => (
  ability.target === SEAL_TARGET || ability.effects?.some((e) => e.type === 'status' && e.kind === PLAGUE_KIND)
);

function castNeeds(state) {
  const ability = currentAbility(state);
  const needs = ability?.responds ?? [];
  return ability && landsAtCastEnd(ability) ? needs.filter((need) => need !== CLEANSE) : needs;
}

// 技能實際碰得到被點名的後排英雄:全隊技能、剛好選中他的最低血量技能、或他自己的技能
function reachesTarget(state, hero, skill, targetId) {
  if (skill.target === TEAM_SKILL_TARGET) return true;
  if (skill.target === ALLY_SKILL_TARGET) return getLowestAlly(state)?.id === targetId;
  return hero.id === targetId;
}

const teamFirst = (entries) => {
  const team = (entry) => (entry.skill.target === TEAM_SKILL_TARGET ? 0 : 1);
  return [...entries].sort((x, y) => team(x) - team(y));
};

// 暗影突襲點名單一後排英雄:只留碰得到他的應對技能(全隊技能排前),避免提示坦克對自己開盾。
// 全隊必殺(巨浪)打全隊:全隊技能排前;讀條還長(最終巨浪)時先不提示防守,免得效果在打到前消失
function targetedCastSkills(state, usable) {
  const ability = currentAbility(state);
  if (ability?.nuke) {
    const early = state.boss.cast.remaining > NUKE_ANSWER_WINDOW;
    return teamFirst(early ? usable.filter(({ skill }) => !skill.responds.some((r) => ability.responds.includes(r))) : usable);
  }
  if (ability?.target !== BACK_ROW_TARGET) return usable;
  const [targetId] = state.boss.cast.targetIds;
  const answers = ability.responds;
  const fits = usable.filter(({ hero, skill }) => (
    !skill.responds.some((r) => answers.includes(r)) || reachesTarget(state, hero, skill, targetId)
  ));
  return teamFirst(fits);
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

// 活著、沒被封印的英雄的技能;cooling 決定取轉好的(冷卻 0)或還在冷卻的
function heroSkills(state, cooling) {
  const out = [];
  for (const hero of state.heroes) {
    if (!hero.alive || isSealed(hero)) continue;
    hero.def.skills.forEach((skill, skillIndex) => {
      if ((hero.cooldowns[skillIndex] > 0) === cooling) out.push({ hero, skill, skillIndex });
    });
  }
  return out;
}

const readySkills = (state) => heroSkills(state, false);

function usableSkills(state) {
  return targetedCastSkills(state, readySkills(state));
}

// 可用且對得上目前需求的技能(供按鈕發亮)
export function getResponseSkills(state) {
  const needs = getNeeds(state);
  return usableSkills(state)
    .filter(({ skill }) => skill.responds.some((r) => needs.includes(r)))
    .map(({ hero, skillIndex }) => ({ heroId: hero.id, skillIndex }));
}

// 魔王造成、有時限的狀況:有人中了可解除的壞狀態(例如虛空牢籠的封印)、魔王開了護盾
const TIMED_CONDITION_NEEDS = ['cleanse', 'burst'];

// 魔王讀條或上述狀況時「本來該按、但還在冷卻」的技能(供按鈕標示,讓玩家知道這招這時候該用)。
// 不看血量危險、小怪等一般狀況需求;碰不到被點名者的技能一樣排除
export function getCoolingResponseSkills(state) {
  const timed = conditionNeeds(state).filter((need) => TIMED_CONDITION_NEEDS.includes(need));
  const needs = [...new Set([...castNeeds(state), ...timed])];
  if (needs.length === 0) return [];
  return targetedCastSkills(state, heroSkills(state, true))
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
  return { kind: 'focus', enemyId: target.id, need: 'aoe', text: t('coach.focus') };
}

// 依需求順序找第一個有可用技能的類別;同類別取隊伍順序在前的英雄、小招優先
export function getCoachPrompt(state) {
  const usable = usableSkills(state);
  for (const need of getNeeds(state)) {
    const match = usable.find(({ skill }) => skill.responds.includes(need));
    if (match) {
      const { hero, skill, skillIndex } = match;
      return { heroId: hero.id, skillIndex, need, text: t('coach.press', { hero: hero.name, skill: skill.name }) };
    }
    const focus = need === 'aoe' ? focusPrompt(state) : null;
    if (focus) return focus;
  }
  return null;
}

