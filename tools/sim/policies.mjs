import { nextRandom } from '../../src/engine/rng.js';
import { getNeeds, getCoachPrompt, getResponseSkills } from '../../src/game/coach.js';
import { getFocus } from '../../src/engine/targeting.js';
import { BOSS_ID } from '../../src/engine/constants.js';
import { isSealed } from '../../src/engine/statuses.js';
import { COMBOS, isComboUnlocked } from '../../src/data/combos.js';
import { canCastCombo } from '../../src/engine/skills.js';
import { canStrike, VALOR_DAMAGE_RATIO } from '../../src/engine/valor.js';
import { findUnit } from '../../src/engine/targeting.js';

// 全隊必殺(巨浪)的應對:第一個應對的機率、再加第二個應對的機率(規格 §5.1)
export const NUKE_FIRST_ANSWER = { skilled: 1, average: 0.9, beginner: 0.6 };
export const NUKE_SECOND_ANSWER = { skilled: 1, average: 0.5, beginner: 0 };

export const POLICIES = {
  skilled: { valorHold: 10, respondChance: 1, reactionDelay: 0.5, damageSkillDelay: 0.5, focusDelay: 0.5, nukeFirst: NUKE_FIRST_ANSWER.skilled, nukeSecond: NUKE_SECOND_ANSWER.skilled },
  average: { valorHold: 0, respondChance: 0.7, reactionDelay: 1.0, damageSkillDelay: 1.5, focusDelay: 1.5, nukeFirst: NUKE_FIRST_ANSWER.average, nukeSecond: NUKE_SECOND_ANSWER.average },
  beginner: { valorHold: 0, respondChance: 0.4, reactionDelay: 2.0, damageSkillDelay: 3.0, focusDelay: 3.0, nukeFirst: NUKE_FIRST_ANSWER.beginner, nukeSecond: NUKE_SECOND_ANSWER.beginner },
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

// 守護連攜(requiresUnlock)留給巨浪,不在轉好時就放
function comboCommands(state) {
  const heroIds = new Set(state.heroes.map((h) => h.id));
  return COMBOS
    .filter((combo) => !combo.requiresUnlock && combo.heroes.every((id) => heroIds.has(id)) && canCastCombo(state, combo.id))
    .map((combo) => ({ type: 'combo', comboId: combo.id }));
}

function activeNuke(state) {
  const { cast, def } = state.boss;
  const ability = cast ? def.abilities.find((a) => a.id === cast.abilityId) : null;
  return ability?.nuke ? ability : null;
}

// 一個全隊應對:先用已解鎖、轉好的守護連攜,否則從轉好的全隊減傷或補血技能裡隨便挑一個
// (孩子不一定知道哪一個能讓全隊都擋住)
function nukeAnswer(state, spentHeroes, roll) {
  const heroIds = new Set(state.heroes.map((h) => h.id));
  const combo = COMBOS.find((c) => c.requiresUnlock && isComboUnlocked(c, state.unlockedCombos ?? [])
    && c.heroes.every((id) => heroIds.has(id) && !spentHeroes.has(id)) && canCastCombo(state, c.id));
  if (combo) return { command: { type: 'combo', comboId: combo.id }, heroIds: combo.heroes };
  const options = getResponseSkills(state).filter(({ heroId, skillIndex }) => {
    const skill = state.heroes.find((h) => h.id === heroId).def.skills[skillIndex];
    return !spentHeroes.has(heroId) && skill.target === 'allAllies';
  });
  if (options.length === 0) return null;
  const pick = options[Math.min(options.length - 1, Math.floor(roll() * options.length))];
  return { command: { type: 'cast', ...pick }, heroIds: [pick.heroId] };
}

// 每次巨浪讀條開始時擲骰決定應對幾次(0–2),反應時間到了才開始,一個 tick 送一個
function createNukeResponder({ nukeFirst = 0, nukeSecond = 0, delayFor, roll }) {
  let castKey = null;
  let reaction = 0;
  let wanted = 0;
  let spent = new Set();
  return (state) => {
    const nuke = activeNuke(state);
    if (!nuke) { castKey = null; return []; }
    const key = `${nuke.id}@${(state.time + state.boss.cast.remaining).toFixed(2)}`;
    if (key !== castKey) {
      castKey = key;
      spent = new Set();
      reaction = delayFor();
      wanted = roll() < nukeFirst ? 1 + (roll() < nukeSecond ? 1 : 0) : 0;
    }
    const elapsed = state.boss.cast.total - state.boss.cast.remaining;
    if (wanted === 0 || elapsed + TIME_SLACK < reaction) return [];
    const answer = nukeAnswer(state, spent, roll);
    if (!answer) return [];
    wanted -= 1;
    answer.heroIds.forEach((id) => spent.add(id));
    return [answer.command];
  };
}

// Taps a minion only `focusDelay` seconds after a living minion appears without focus; returns boss focus when none live.
function createFocusControl({ delayFor, neverFocus }) {
  let waitingSince = null;
  let wait = 0;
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
    if (waitingSince === null) {
      waitingSince = state.time;
      wait = delayFor();
    }
    if (state.time - waitingSince + TIME_SLACK < wait) return [];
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
function createResponder({ respondChance, delayFor, neverFocus, roll }) {
  let lastNeeds = '';
  let pendingAt = null;
  return (state, casts, focusOut) => {
    if (activeNuke(state)) return; // 巨浪由 createNukeResponder 處理
    const key = getNeeds(state).join(',');
    if (key !== lastNeeds) {
      lastNeeds = key;
      pendingAt = key !== '' && roll() < respondChance ? state.time + delayFor() : null;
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
function createDamageCaster({ delayFor, useCombos }) {
  const readySince = new Map();
  const waits = new Map();
  return (state, casts) => {
    for (const hero of state.heroes) {
      hero.def.skills.forEach((skill, skillIndex) => {
        const id = `${hero.id}:${skillIndex}`;
        const held = useCombos && isHeldForCombo(state, hero, skillIndex);
        if (!hero.alive || hero.cooldowns[skillIndex] > 0 || !isDamageSkill(skill) || held) {
          readySince.delete(id);
          return;
        }
        if (!readySince.has(id)) {
          readySince.set(id, state.time);
          waits.set(id, delayFor());
        }
        if (state.time - readySince.get(id) + TIME_SLACK < waits.get(id)) return;
        readySince.delete(id);
        casts.set(id, { type: 'cast', heroId: hero.id, skillIndex });
      });
    }
  };
}

// Valor Strike (spec §6.5, simplified): a skilled player (valorHold > 0) does not trigger a transformation early, so the strike
// is held while the boss still has a later phase to enter (unless it would kill). Once the boss is in its last phase (or has no phases) it fires at once
// when the boss has a shield (the strike lands on it first, so it is never wasted) or when it would kill; otherwise it fires
// `valorHold` seconds after that moment (gauge full AND last phase). valorHold 0 (average, beginner) fires as soon as the gauge
// is full. The sim never needs a co-op confirm.
const inLastPhase = (state) => !state.boss.def.phases || state.boss.phase >= state.boss.def.phases.length;

function createValorCaster({ valorHold = 0 }) {
  let readySince = null;
  return (state) => {
    if (!canStrike(state)) return [];
    const boss = findUnit(state, BOSS_ID);
    const shieldHp = state.boss.shield?.hp ?? 0;
    const kills = boss.hp + shieldHp <= Math.round(boss.maxHp * VALOR_DAMAGE_RATIO);
    if (kills) return [{ type: 'valorStrike' }];
    if (valorHold > 0 && !inLastPhase(state)) return [];
    if (readySince === null) readySince = state.time;
    const held = state.time - readySince + TIME_SLACK >= valorHold;
    return shieldHp > 0 || held ? [{ type: 'valorStrike' }] : [];
  };
}

// reactionJitter > 0:每次等待的秒數從自己的種子亂數取 [delay - jitter/2, delay + jitter/2],不低於 0;為 0 時不抽亂數
const JITTER_SEED_OFFSET = 7919;

function createDelayMaker(seed, reactionJitter) {
  const jitterRoll = createRoller(seed + JITTER_SEED_OFFSET);
  return (base) => () => (reactionJitter > 0 ? Math.max(0, base + (jitterRoll() - 0.5) * reactionJitter) : base);
}

// 回傳一個有狀態的 (state) → Command[];所有隨機只來自 seed
export function createPolicy({
  respondChance, reactionDelay, damageSkillDelay, focusDelay = 0, neverFocus = false, useCombos = false, afterTransform = null, seed,
  nukeFirst = 0, nukeSecond = 0, reactionJitter = 0, valorHold = 0,
}) {
  const roll = createRoller(seed);
  const delayOf = createDelayMaker(seed, reactionJitter);
  const respond = createResponder({ respondChance, delayFor: delayOf(reactionDelay), neverFocus, roll });
  const braceForNuke = createNukeResponder({ nukeFirst, nukeSecond, delayFor: delayOf(reactionDelay), roll });
  const damage = createDamageCaster({ delayFor: delayOf(damageSkillDelay), useCombos });
  const focusFor = createFocusControl({ delayFor: delayOf(focusDelay), neverFocus });
  const switchFormation = createFormationSwitch(afterTransform);
  const strikeValor = createValorCaster({ valorHold });
  return (state) => {
    const casts = new Map();
    const pendingFocus = [];
    respond(state, casts, pendingFocus);
    damage(state, casts);
    const focus = pendingFocus.length ? pendingFocus : focusFor(state);
    return [...switchFormation(state), ...braceForNuke(state), ...(useCombos ? comboCommands(state) : []), ...focus, ...casts.values(), ...strikeValor(state)];
  };
}
