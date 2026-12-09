import { nextRandom } from '../../src/engine/rng.js';
import { getNeeds, getCoachPrompt } from '../../src/game/coach.js';
import { getFocus } from '../../src/engine/targeting.js';
import { BOSS_ID } from '../../src/engine/constants.js';
import { isSealed } from '../../src/engine/statuses.js';
import { COMBOS } from '../../src/data/combos.js';
import { canCastCombo } from '../../src/engine/skills.js';

export const POLICIES = {
  skilled: { respondChance: 1, reactionDelay: 0.5, damageSkillDelay: 0.5, focusDelay: 0.5 },
  average: { respondChance: 0.7, reactionDelay: 1.0, damageSkillDelay: 1.5, focusDelay: 1.5 },
  beginner: { respondChance: 0.4, reactionDelay: 2.0, damageSkillDelay: 3.0, focusDelay: 3.0 },
};

const TIME_SLACK = 1e-9;

// responds 為空,或只含 burst 的技能,視同輸出技能
const isDamageSkill = (skill) => skill.responds.every((r) => r === 'burst');

const lowestHp = (minions) => minions.reduce((low, m) => (m.hp < low.hp ? m : low));

const ULTIMATE_INDEX = 1;
const COMBO_HOLD_SECONDS = 8;
const SECOND_PHASE = 2;

// With useCombos, an ultimate is held back while its combo partner's ultimate is about to be ready, so the pair can fire together.
function isHeldForCombo(state, hero, skillIndex) {
  if (skillIndex !== ULTIMATE_INDEX) return false;
  const soon = (id) => {
    const mate = state.heroes.find((h) => h.id === id);
    return Boolean(mate?.alive) && !isSealed(mate) && mate.cooldowns[ULTIMATE_INDEX] <= COMBO_HOLD_SECONDS;
  };
  return COMBOS.some((combo) => combo.heroes.includes(hero.id) && combo.heroes.every(soon));
}

function comboCommands(state) {
  const heroIds = new Set(state.heroes.map((h) => h.id));
  return COMBOS
    .filter((combo) => combo.heroes.every((id) => heroIds.has(id)) && canCastCombo(state, combo.id))
    .map((combo) => ({ type: 'combo', comboId: combo.id }));
}

// Taps a minion only `focusDelay` seconds after a living minion appears without focus; returns boss focus when none live.
function createFocusControl({ focusDelay, neverFocus }) {
  let waitingSince = null;
  return (state) => {
    if (neverFocus) return [];
    const minions = state.enemies.filter((e) => e.kind === 'minion' && e.alive);
    if (minions.length === 0) {
      waitingSince = null;
      return state.focusId === BOSS_ID ? [] : [{ type: 'focus', enemyId: BOSS_ID }];
    }
    if (getFocus(state).kind === 'minion') {
      waitingSince = null;
      return [];
    }
    if (waitingSince === null) waitingSince = state.time;
    if (state.time - waitingSince + TIME_SLACK < focusDelay) return [];
    waitingSince = null;
    return [{ type: 'focus', enemyId: lowestHp(minions).id }];
  };
}

// 魔王進入第 2 階段時,只送出一次 setFormation;沒設定 afterTransform 就什麼都不送
function createFormationSwitch(afterTransform) {
  let sent = false;
  return (state) => {
    if (!afterTransform || sent || state.boss.phase < SECOND_PHASE) return [];
    sent = true;
    return [{ type: 'setFormation', formationId: afterTransform }];
  };
}

function createRoller(seed) {
  let rngSeed = seed;
  return () => {
    const r = nextRandom(rngSeed);
    rngSeed = r.seed;
    return r.value;
  };
}

// 需求改變時擲骰決定要不要回應;到了反應時間,照教練提示施放技能或點小怪
function createResponder({ respondChance, reactionDelay, neverFocus, roll }) {
  let lastNeeds = '';
  let pendingAt = null;
  return (state, casts, focusOut) => {
    const key = getNeeds(state).join(',');
    if (key !== lastNeeds) {
      lastNeeds = key;
      pendingAt = key !== '' && roll() < respondChance ? state.time + reactionDelay : null;
    }
    if (pendingAt === null || state.time + TIME_SLACK < pendingAt) return;
    const prompt = getCoachPrompt(state);
    if (!prompt) return;
    pendingAt = null;
    if (prompt.kind === 'focus') {
      if (!neverFocus) focusOut.push({ type: 'focus', enemyId: prompt.enemyId });
      return;
    }
    casts.set(`${prompt.heroId}:${prompt.skillIndex}`, { type: 'cast', heroId: prompt.heroId, skillIndex: prompt.skillIndex });
  };
}

// 輸出技能就緒滿 damageSkillDelay 秒才施放;useCombos 時大招會等連攜夥伴
function createDamageCaster({ damageSkillDelay, useCombos }) {
  const readySince = new Map();
  return (state, casts) => {
    for (const hero of state.heroes) {
      hero.def.skills.forEach((skill, skillIndex) => {
        const id = `${hero.id}:${skillIndex}`;
        const held = useCombos && isHeldForCombo(state, hero, skillIndex);
        if (!hero.alive || hero.cooldowns[skillIndex] > 0 || !isDamageSkill(skill) || held) {
          readySince.delete(id);
          return;
        }
        if (!readySince.has(id)) readySince.set(id, state.time);
        if (state.time - readySince.get(id) + TIME_SLACK < damageSkillDelay) return;
        readySince.delete(id);
        casts.set(id, { type: 'cast', heroId: hero.id, skillIndex });
      });
    }
  };
}

// 回傳一個有狀態的 (state) → Command[];所有隨機只來自 seed
export function createPolicy({
  respondChance, reactionDelay, damageSkillDelay, focusDelay = 0, neverFocus = false, useCombos = false, afterTransform = null, seed,
}) {
  const respond = createResponder({ respondChance, reactionDelay, neverFocus, roll: createRoller(seed) });
  const damage = createDamageCaster({ damageSkillDelay, useCombos });
  const focusFor = createFocusControl({ focusDelay, neverFocus });
  const switchFormation = createFormationSwitch(afterTransform);
  return (state) => {
    const casts = new Map();
    const pendingFocus = [];
    respond(state, casts, pendingFocus);
    damage(state, casts);
    const focus = pendingFocus.length ? pendingFocus : focusFor(state);
    return [...switchFormation(state), ...(useCombos ? comboCommands(state) : []), ...focus, ...casts.values()];
  };
}
