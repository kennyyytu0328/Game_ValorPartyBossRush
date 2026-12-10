import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';
import { RESPONSE_LABEL, SEAL_TARGET } from '../data/vocab.js';

export const ADVICE_MINION_SECONDS = 30;

// 只有這些類別的招式,outcome 'hit' 才代表「沒人應對」
const HIT_MEANS_UNANSWERED = ['mitigate', 'interrupt'];
const HEAL_CLASSES = ['heal', 'cleanse'];
const MINION_ADVICE = '小怪留在場上太久了。點小怪集火,再用範圍技能清掉牠們!';

const CLEANSE_NEED = 'cleanse';

const PHASE_TWO = 2;
const FORMATION_ADVICE = '魔王變強後打得很痛,守一點的陣形會不會撐得住?';

const FALLBACK = '差一點點!再試一次,或先去升級技能。';

// 隊伍順序在前的英雄、小招在前,找出能應對該類別的技能
function findResponder(partyDefs, need) {
  for (const hero of partyDefs) {
    const skill = (hero?.skills ?? []).find((s) => s.responds?.includes(need));
    if (skill) return { hero, skill };
  }
  return null;
}

// 隊友被封印(自然解封)時的建議;招式名取自這隻王的封印招式,隊上沒人能解除就建議換人
function sealAdvice(bossDef, partyDefs) {
  const name = (bossDef?.abilities ?? []).find((a) => a.target === SEAL_TARGET)?.name ?? '封印';
  if (findResponder(partyDefs, CLEANSE_NEED)) return `隊友被【${name}】關住時,用解除狀態的技能把他救出來!`;
  const label = RESPONSE_LABEL[CLEANSE_NEED] ?? CLEANSE_NEED;
  return `這隻王的【${name}】需要${label}。換一隻會${label}的英雄上場吧!`;
}

// 最後一筆死亡之前(含同一時刻)沒被應對的讀條招式:取 hit 最多者,同數取 abilities 順序在前
function worstUnansweredAbility(result, bossDef) {
  const { deaths = [], abilityUses = [] } = result.log ?? {};
  const cutoff = deaths.length > 0 ? deaths[deaths.length - 1].time : Infinity;
  let best = null;
  for (const ability of bossDef?.abilities ?? []) {
    if (!(ability.castTime > 0) || ability.nuke === true || !HIT_MEANS_UNANSWERED.includes(ability.responds?.[0])) continue;
    const hits = abilityUses.filter((u) => u.abilityId === ability.id && u.outcome === 'hit' && u.time <= cutoff);
    if (hits.length > 0 && (best === null || hits.length > best.count)) {
      best = { ability, count: hits.length, firstTime: Math.min(...hits.map((u) => u.time)) };
    }
  }
  return best;
}

function abilityAdvice(found, partyDefs) {
  const { ability, firstTime } = found;
  const need = ability.responds[0];
  const label = RESPONSE_LABEL[need] ?? need;
  const responder = findResponder(partyDefs, need);
  if (responder) {
    return `第 ${Math.round(firstTime)} 秒的【${ability.name}】沒有被${label}。試著把${responder.hero.name}的【${responder.skill.name}】留到讀條出現再用!`;
  }
  return `這隻王的【${ability.name}】需要${label}。換一隻會${label}的英雄上場吧!`;
}

const hasHealSkill = (partyDefs) => partyDefs.some((h) => (h?.skills ?? []).some((s) => s.responds?.includes('heal')));

function lacksHealing(result, partyDefs) {
  const deaths = result.log?.deaths ?? [];
  const grind = deaths.filter((d) => d.cause === 'dot' || d.cause === 'attack').length;
  return deaths.length > 0 && grind * 2 >= deaths.length && !hasHealSkill(partyDefs);
}

function mostlyMinionDeaths(result) {
  const deaths = result.log?.deaths ?? [];
  return deaths.length > 0 && deaths.filter((d) => d.cause === 'minion').length * 2 >= deaths.length;
}

const isHealAbility = (ability) => (ability.responds ?? []).some((r) => HEAL_CLASSES.includes(r));

// 死亡大多來自毒或補血類招式:回傳那個招式(找不到回傳 null)
function healDeathAbility(result, bossDef) {
  const deaths = result.log?.deaths ?? [];
  const healAbilities = (bossDef?.abilities ?? []).filter(isHealAbility);
  const matching = deaths.filter((d) => d.cause === 'dot' || healAbilities.some((a) => a.id === d.cause));
  if (deaths.length === 0 || matching.length * 2 < deaths.length) return null;
  const named = matching.map((d) => healAbilities.find((a) => a.id === d.cause)).find(Boolean);
  return named ?? healAbilities[0] ?? null;
}

function findHealResponder(partyDefs) {
  for (const hero of partyDefs) {
    const skill = (hero?.skills ?? []).find((s) => s.responds?.some((r) => HEAL_CLASSES.includes(r)));
    if (skill) return { hero, skill };
  }
  return null;
}

function healDeathAdvice(ability, partyDefs) {
  const responder = findHealResponder(partyDefs);
  if (responder) {
    return `【${ability.name}】之後血掉得太快。讀條一結束,馬上用${responder.hero.name}的【${responder.skill.name}】!`;
  }
  const label = RESPONSE_LABEL[ability.responds[0]] ?? ability.responds[0];
  return `這隻王的【${ability.name}】需要${label}。換一隻會${label}的英雄上場吧!`;
}

// 全隊必殺:只指方向(全隊一起防守),不點名技能或連攜
export const NUKE_ADVICE = '巨浪來的時候,全隊有一起防守嗎?';
const NUKE_DEATHS_FOR_ADVICE = 2;
const NUKE_DEATH_WINDOW = 1;

// 全隊必殺打中(hit)後 1 秒內倒下的人數
function nukeDeaths(result, bossDef) {
  const nukeIds = new Set((bossDef?.abilities ?? []).filter((a) => a.nuke === true).map((a) => a.id));
  const hits = (result.log?.abilityUses ?? []).filter((u) => nukeIds.has(u.abilityId) && u.outcome === 'hit');
  const soonAfter = (d) => hits.some((u) => d.time >= u.time && d.time - u.time <= NUKE_DEATH_WINDOW);
  return (result.log?.deaths ?? []).filter(soonAfter).length;
}

function baseAdvice(result, bossDef, partyDefs) {
  const party = partyDefs ?? [];
  const safe = result ?? {};
  if (mostlyMinionDeaths(safe)) return MINION_ADVICE;
  const found = worstUnansweredAbility(safe, bossDef);
  if (found) return abilityAdvice(found, party);
  if (nukeDeaths(safe, bossDef) >= NUKE_DEATHS_FOR_ADVICE) return NUKE_ADVICE;
  const log = safe.log ?? {};
  if (log.statusExpiries?.seal > 0) return sealAdvice(bossDef, party);
  if (log.bossShieldsExpired > 0) return '魔王的護盾沒有及時打破。護盾出現時把大招一起放出來!';
  if (log.minionSeconds > ADVICE_MINION_SECONDS) return MINION_ADVICE;
  const healAbility = healDeathAbility(safe, bossDef);
  if (healAbility) return healDeathAdvice(healAbility, party);
  if (lacksHealing(safe, party)) return '隊伍的補血不夠。帶一隻會治療的英雄試試看!';
  return FALLBACK;
}

// 變身之後才有人倒下:提示方向,但不點名任何陣形
function diedAfterTransform(result, bossDef) {
  const since = result?.phase2Time;
  if (!bossDef?.phases || !(result?.bossPhase >= PHASE_TWO) || typeof since !== 'number') return false;
  return (result.log?.deaths ?? []).some((d) => d.time > since);
}

// 目前陣形已經是少受傷或多回血的,就不再建議「守一點」;看資料,不看 id
function alreadyDefensive(formationId) {
  const mods = FORMATION_BY_ID[formationId]?.mods ?? {};
  return (mods.damageTaken ?? 1) < 1 || (mods.healingTaken ?? 1) > 1;
}

export function getFailureAdvice(result, bossDef, partyDefs, { formationsUnlocked = false, formationId = DEFAULT_FORMATION_ID } = {}) {
  const base = baseAdvice(result, bossDef, partyDefs);
  const suggest = formationsUnlocked && !alreadyDefensive(formationId) && diedAfterTransform(result, bossDef);
  return suggest ? `${base} ${FORMATION_ADVICE}` : base;
}
