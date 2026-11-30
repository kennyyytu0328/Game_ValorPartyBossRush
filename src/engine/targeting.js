import { ROLE_TARGET_PRIORITY } from '../data/vocab.js';
import { BOSS_ID } from './constants.js';

export function getBossTarget(state) {
  let best = null;
  for (const hero of state.heroes) {
    if (!hero.alive) continue;
    if (best === null || ROLE_TARGET_PRIORITY[hero.role] < ROLE_TARGET_PRIORITY[best.role]) best = hero;
  }
  return best;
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
