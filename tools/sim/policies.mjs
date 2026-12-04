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

const BACK_ROW_CAST_TARGET = 'lowestHpBack';
const TEAM_SKILL_TARGET = 'allAllies';
const SELF_ONLY_SKILL_TARGET = 'self';

function readyAnswers(state, need) {
  const answers = [];
  for (const hero of state.heroes) {
    if (!hero.alive || isSealed(hero)) continue;
    hero.def.skills.forEach((skill, skillIndex) => {
      if (hero.cooldowns[skillIndex] === 0 && skill.responds.includes(need)) answers.push({ hero, skill, skillIndex });
    });
  }
  return answers;
}

// A boss cast aimed at the weakest back-row hero is only certain to be covered by a team-wide skill; a self-only skill
// (e.g. the tank's own shield) can never reach that hero. A player presses a team skill first, then any skill that reaches
// an ally. Returns that prompt, or null to keep the coach's choice.
function backRowCastPrompt(state) {
  const { cast, def } = state.boss;
  const ability = cast && def.abilities.find((a) => a.id === cast.abilityId);
  if (ability?.target !== BACK_ROW_CAST_TARGET) return null;
  for (const need of ability.responds) {
    const answers = readyAnswers(state, need).filter(({ skill }) => skill.target !== SELF_ONLY_SKILL_TARGET);
    const pick = answers.find(({ skill }) => skill.target === TEAM_SKILL_TARGET) ?? answers[0];
    if (pick) return { kind: 'cast', heroId: pick.hero.id, skillIndex: pick.skillIndex };
  }
  return null;
}

const ULTIMATE_INDEX = 1;
const COMBO_HOLD_SECONDS = 8;

// With useCombos, an ultimate is held back while its combo partner's ultimate is about to be ready, so the pair can fire together.
function isHeldForCombo(state, hero, skillIndex) {
  if (skillIndex !== ULTIMATE_INDEX) return false;
  const soon = (id) => {
    const mate = state.heroes.find((h) => h.id === id);
    return Boolean(mate?.alive) && mate.cooldowns[ULTIMATE_INDEX] <= COMBO_HOLD_SECONDS;
  };
  return COMBOS.some((combo) => combo.heroes.includes(hero.id) && combo.heroes.every(soon));
}

function comboCommands(state) {
  const heroIds = new Set(state.heroes.map((h) => h.id));
  return COMBOS
    .filter((combo) => combo.heroes.every((id) => heroIds.has(id)) && canCastCombo(state, combo.id))
    .map((combo) => ({ type: 'combo', comboId: combo.id }));
}

const SEAL_CAST_TARGET = 'topAtkNonCleanser';

// A cast that seals one hero (void-cage) can only be answered once the seal has landed: pressing the cleanse during the
// cast removes nothing and leaves it on cooldown when the seal arrives. A player waits for the sealed hero, so the policy does too.
function isWaitingForSeal(state) {
  const { cast, def } = state.boss;
  const ability = cast && def.abilities.find((a) => a.id === cast.abilityId);
  return ability?.target === SEAL_CAST_TARGET;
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

// 回傳一個有狀態的 (state) → Command[];所有隨機只來自 seed
export function createPolicy({
  respondChance, reactionDelay, damageSkillDelay, focusDelay = 0, neverFocus = false, useCombos = false, seed,
}) {
  let rngSeed = seed;
  let lastNeeds = '';
  let pendingAt = null;
  const readySince = new Map();
  const focusFor = createFocusControl({ focusDelay, neverFocus });
  let pendingFocus = null;

  const roll = () => {
    const r = nextRandom(rngSeed);
    rngSeed = r.seed;
    return r.value;
  };

  function respond(state, casts) {
    if (isWaitingForSeal(state)) return;
    const key = getNeeds(state).join(',');
    if (key !== lastNeeds) {
      lastNeeds = key;
      pendingAt = key !== '' && roll() < respondChance ? state.time + reactionDelay : null;
    }
    if (pendingAt === null || state.time + TIME_SLACK < pendingAt) return;
    const prompt = backRowCastPrompt(state) ?? getCoachPrompt(state);
    if (!prompt) return;
    pendingAt = null;
    if (prompt.kind === 'focus') {
      if (!neverFocus) pendingFocus = { type: 'focus', enemyId: prompt.enemyId };
      return;
    }
    casts.set(`${prompt.heroId}:${prompt.skillIndex}`, { type: 'cast', heroId: prompt.heroId, skillIndex: prompt.skillIndex });
  }

  function damage(state, casts) {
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
  }

  return (state) => {
    const casts = new Map();
    respond(state, casts);
    damage(state, casts);
    const focus = pendingFocus ? [pendingFocus] : focusFor(state);
    pendingFocus = null;
    return [...(useCombos ? comboCommands(state) : []), ...focus, ...casts.values()];
  };
}
