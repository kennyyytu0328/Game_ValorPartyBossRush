import { ROLE_TARGET_PRIORITY, PICKED_TARGET_KINDS } from '../data/vocab.js';
import { BOSS_ID } from './constants.js';

export function getBossTarget(state) {
  let best = null;
  for (const hero of state.heroes) {
    if (!hero.alive) continue;
    if (best === null || ROLE_TARGET_PRIORITY[hero.role] < ROLE_TARGET_PRIORITY[best.role]) best = hero;
  }
  return best;
}

// 畫面上「被盯上」要標在誰身上:第四章的突襲 / 牢籠讀條打的是被點名的英雄,其餘情況與 getBossTarget 相同
export function displayedBossTarget(state) {
  const { cast, def } = state.boss;
  const ability = cast ? def.abilities.find((a) => a.id === cast.abilityId) : undefined;
  if (PICKED_TARGET_KINDS.includes(ability?.target)) {
    const picked = state.heroes.find((h) => h.id === cast.targetIds?.[0] && h.alive);
    if (picked) return picked;
  }
  return getBossTarget(state);
}

export function findUnit(state, id) {
  return state.heroes.find((u) => u.id === id) ?? state.enemies.find((u) => u.id === id) ?? null;
}

export function getFocus(state) {
  const focus = state.enemies.find((e) => e.id === state.focusId && e.alive);
  return focus ?? state.enemies.find((e) => e.id === BOSS_ID);
}

// 活著的英雄中 hp / maxHp 最低者;比例相同時取站位靠前(陣列順序)者
export function getLowestAlly(state) {
  let best = null;
  for (const hero of state.heroes) {
    if (!hero.alive) continue;
    if (best === null || hero.hp / hero.maxHp < best.hp / best.maxHp) best = hero;
  }
  return best;
}

function lowestRatio(units) {
  let best = null;
  for (const unit of units) {
    if (best === null || unit.hp / unit.maxHp < best.hp / best.maxHp) best = unit;
  }
  return best;
}

// 小怪攻擊:活著的英雄中血量比例最低者
export function getMinionTarget(state) {
  return lowestRatio(state.heroes.filter((h) => h.alive));
}

function canCleanse(hero) {
  return hero.def.skills.some((skill) => skill.effects.some((e) => e.type === 'cleanse'));
}

// 沒有解除技能的英雄中 atk 最高者(不含增益);全員都能解除時取全部中最高者;同值取站位靠前者
function topAtkNonCleanser(aliveHeroes) {
  const plain = aliveHeroes.filter((h) => !canCleanse(h));
  const pool = plain.length > 0 ? plain : aliveHeroes;
  let best = null;
  for (const hero of pool) {
    if (best === null || hero.atk > best.atk) best = hero;
  }
  return best;
}

// 魔王招式的目標;沒有後排英雄時,lowestHpBack 改取所有活著的英雄中最低者
export function resolveAbilityTargets(state, target) {
  const aliveHeroes = state.heroes.filter((h) => h.alive);
  switch (target) {
    case 'currentTarget': return [getBossTarget(state)].filter(Boolean);
    case 'allHeroes': return aliveHeroes;
    case 'lowestHpBack': {
      const back = aliveHeroes.filter((h) => h.row === 'back');
      return [lowestRatio(back.length > 0 ? back : aliveHeroes)].filter(Boolean);
    }
    case 'topAtkNonCleanser': return [topAtkNonCleanser(aliveHeroes)].filter(Boolean);
    case 'self': return [state.enemies.find((e) => e.id === BOSS_ID)];
    case 'allEnemies': return state.enemies.filter((e) => e.alive);
    default: return [];
  }
}

// 畫面上「小怪正追打誰」:沒有活著的小怪時為 null,否則就是 getMinionTarget
export function displayedMinionTarget(state) {
  const hasMinion = state.enemies.some((e) => e.kind === 'minion' && e.alive);
  return hasMinion ? getMinionTarget(state) : null;
}
