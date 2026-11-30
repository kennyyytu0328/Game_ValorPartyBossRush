import { nextRandom } from '../../src/engine/rng.js';
import { getNeeds, getCoachPrompt } from '../../src/game/coach.js';
import { BOSS_ID } from '../../src/engine/constants.js';

export const POLICIES = {
  skilled: { respondChance: 1, reactionDelay: 0.5, damageSkillDelay: 0.5 },
  average: { respondChance: 0.7, reactionDelay: 1.0, damageSkillDelay: 1.5 },
  beginner: { respondChance: 0.4, reactionDelay: 2.0, damageSkillDelay: 3.0 },
};

const TIME_SLACK = 1e-9;

// responds 為空,或只含 burst 的技能,視同輸出技能
const isDamageSkill = (skill) => skill.responds.every((r) => r === 'burst');

function focusCommands(state) {
  const minions = state.enemies.filter((e) => e.kind === 'minion' && e.alive);
  const wanted = minions.length > 0
    ? minions.reduce((low, m) => (m.hp < low.hp ? m : low)).id
    : BOSS_ID;
  return state.focusId === wanted ? [] : [{ type: 'focus', enemyId: wanted }];
}

function needsBossFocus(state, prompt) {
  const hero = state.heroes.find((h) => h.id === prompt.heroId);
  const skill = hero.def.skills[prompt.skillIndex];
  return skill.target === 'focus' && skill.effects.some((e) => e.type === 'interrupt');
}

// 回傳一個有狀態的 (state) → Command[];所有隨機只來自 seed
export function createPolicy({ respondChance, reactionDelay, damageSkillDelay, seed }) {
  let rngSeed = seed;
  let lastNeeds = '';
  let pendingAt = null;
  const readySince = new Map();

  const roll = () => {
    const r = nextRandom(rngSeed);
    rngSeed = r.seed;
    return r.value;
  };

  function respond(state, casts) {
    const key = getNeeds(state).join(',');
    if (key !== lastNeeds) {
      lastNeeds = key;
      pendingAt = key !== '' && roll() < respondChance ? state.time + reactionDelay : null;
    }
    if (pendingAt === null || state.time + TIME_SLACK < pendingAt) return null;
    const prompt = getCoachPrompt(state);
    if (!prompt) return null;
    casts.set(`${prompt.heroId}:${prompt.skillIndex}`, { type: 'cast', heroId: prompt.heroId, skillIndex: prompt.skillIndex });
    pendingAt = null;
    return prompt;
  }

  function damage(state, casts) {
    for (const hero of state.heroes) {
      hero.def.skills.forEach((skill, skillIndex) => {
        const id = `${hero.id}:${skillIndex}`;
        if (!hero.alive || hero.cooldowns[skillIndex] > 0 || !isDamageSkill(skill)) {
          readySince.delete(id);
          return;
        }
        if (!readySince.has(id)) readySince.set(id, state.time);
        if (state.time - readySince.get(id) + TIME_SLACK < damageSkillDelay) return;
        readySince.delete(id);
        casts.set(id, { type: 'cast', heroId: hero.id, skillIndex });
      });
    }
  }

  return (state) => {
    const casts = new Map();
    const prompt = respond(state, casts);
    damage(state, casts);
    // 打斷只對集火目標有效:要打斷時先把集火切回魔王
    const interrupting = prompt !== null && needsBossFocus(state, prompt);
    const focus = interrupting ? [{ type: 'focus', enemyId: BOSS_ID }] : focusCommands(state);
    return [...focus, ...casts.values()];
  };
}
