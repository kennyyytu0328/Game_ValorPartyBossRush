// 事件 → cue:把引擎事件整理成「該演什麼」的描述。純函式,不碰 DOM 與音訊。
import { ULTIMATE_INDEX, isDamaging } from './impact-table.js';

// The spread line shows at most once per this many seconds; the sound and the 3D line play every time.
export const PLAGUE_CUE_GAP = 4;

const unique = (ids) => [...new Set(ids)];

function ultimateCue(event, events) {
  const hitIds = events
    .filter((e) => e.type === 'damage' && e.time === event.time && e.sourceId === event.sourceId)
    .map((e) => e.targetId);
  return { kind: 'ultimate', heroId: event.sourceId, hitIds: unique(hitIds) };
}

// 小技能:只有聲音;不蓋掉同一格的普攻聲,招式打中的那一下還是聽得到
function skillCue(event, state) {
  const hero = state.heroes.find((h) => h.id === event.sourceId);
  return { kind: 'skill', heroId: event.sourceId, variant: Boolean(hero?.skillVariant) };
}

function comboCue(event, events) {
  const sources = new Set(event.heroIds ?? []);
  const hitIds = events
    .filter((e) => e.type === 'damage' && e.time === event.time && sources.has(e.sourceId))
    .map((e) => e.targetId);
  return { kind: 'combo', comboId: event.comboId, heroIds: event.heroIds ?? [], hitIds: unique(hitIds) };
}

function landingCue(event, state, castTargets) {
  const use = (state.log?.abilityUses ?? []).find((u) => u.abilityId === event.abilityId && u.time === event.time);
  const def = (state.boss?.def?.abilities ?? []).find((a) => a.id === event.abilityId);
  return {
    kind: 'landing',
    abilityId: event.abilityId,
    outcome: use?.outcome ?? 'hit',
    damaging: def ? isDamaging(def) : false,
    targetIds: castTargets.get(event.abilityId) ?? [],
  };
}

function isAudibleDamage(e) {
  return e.type === 'damage' && e.amount > 0 && !e.immune && Boolean(e.sourceId);
}

function basicCues(events, state) {
  const heroIds = new Set(state.heroes.map((h) => h.id));
  const damages = events.filter(isAudibleDamage);
  const cues = [];
  const hits = damages.filter((e) => !heroIds.has(e.targetId));
  if (hits.length > 0) cues.push({ kind: 'hit', crit: hits.some((e) => Boolean(e.crit)) });
  if (damages.some((e) => heroIds.has(e.targetId))) cues.push({ kind: 'hurt' });
  return cues;
}

export function createCueTracker() {
  const castTargets = new Map();
  let lastPlagueLine = -Infinity;

  function plagueCue(event) {
    const line = event.time - lastPlagueLine >= PLAGUE_CUE_GAP;
    if (line) lastPlagueLine = event.time;
    return { kind: 'plagueSpread', sourceId: event.sourceId, targetId: event.targetId, line };
  }

  function read(events, state) {
    const main = [];
    for (const event of events) {
      if (event.type === 'castStart') {
        castTargets.set(event.abilityId, event.targetIds ?? []);
        if (event.nuke) main.push({ kind: 'nukeWarning', abilityId: event.abilityId });
      } else if (event.type === 'comboUsed') {
        main.push(comboCue(event, events));
      } else if (event.type === 'valorStrike') {
        main.push({ kind: 'valorStrike', amount: event.amount });
      } else if (event.type === 'skillUsed' && event.skillIndex === ULTIMATE_INDEX) {
        main.push(ultimateCue(event, events));
      } else if (event.type === 'skillUsed') {
        main.push(skillCue(event, state));
      } else if (event.type === 'castEnd') {
        main.push(event.interrupted
          ? { kind: 'interrupted', abilityId: event.abilityId }
          : landingCue(event, state, castTargets));
      } else if (event.type === 'phase') {
        main.push({ kind: 'phase', phase: event.phase, hint: state.boss?.def?.phaseHints?.[event.phase] ?? null });
      } else if (event.type === 'plagueSpread') {
        main.push(plagueCue(event));
      } else if (event.type === 'abilityUsed') {
        main.push({ kind: 'instant', abilityId: event.abilityId });
      }
    }
    const suppress = main.some((c) => c.kind === 'combo' || c.kind === 'ultimate' || c.kind === 'landing' || c.kind === 'instant' || c.kind === 'valorStrike');
    return suppress ? main : [...main, ...basicCues(events, state)];
  }

  return { read };
}
