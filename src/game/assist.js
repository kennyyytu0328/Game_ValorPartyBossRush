import { isSealed } from '../engine/statuses.js';

// 輔助模式:每隻活著的英雄,小招 auto 且冷卻為 0 時自動施放
export function getAutoCastCommands(state) {
  return state.heroes
    .filter((h) => h.alive && !isSealed(h) && h.def.skills[0].auto === true && h.cooldowns[0] === 0)
    .map((h) => ({ type: 'cast', heroId: h.id, skillIndex: 0 }));
}
