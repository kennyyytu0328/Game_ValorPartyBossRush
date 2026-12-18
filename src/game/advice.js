import { t } from '../i18n/index.js';
import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';
import { PLAGUE_KIND, RESPONSE_LABEL, SEAL_TARGET } from '../data/vocab.js';
import { DIFFICULTY_HARD } from '../data/hard.js';
import { HERO_BY_ID } from '../data/heroes.js';

export const ADVICE_MINION_SECONDS = 30;

// 只有這些類別的招式,outcome 'hit' 才代表「沒人應對」
const HIT_MEANS_UNANSWERED = ['mitigate', 'interrupt'];
const HEAL_CLASSES = ['heal', 'cleanse'];

// 持續傷害致死的 cause:毒('dot')與瘟疫('plague')
const DOT_CAUSES = ['dot', PLAGUE_KIND];

const CLEANSE_NEED = 'cleanse';
const PLAGUE_PEAK_FOR_ADVICE = 3;

const PHASE_TWO = 2;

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
  const name = (bossDef?.abilities ?? []).find((a) => a.target === SEAL_TARGET)?.name ?? t('advice.sealName');
  if (findResponder(partyDefs, CLEANSE_NEED)) return t('advice.sealCleanse', { name });
  const label = RESPONSE_LABEL[CLEANSE_NEED] ?? CLEANSE_NEED;
  return t('advice.sealSwap', { name, label });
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
    return t('advice.ability', { time: Math.round(firstTime), name: ability.name, label, hero: responder.hero.name, skill: responder.skill.name });
  }
  return t('advice.abilitySwap', { name: ability.name, label });
}

const hasHealSkill = (partyDefs) => partyDefs.some((h) => (h?.skills ?? []).some((s) => s.responds?.includes('heal')));

function lacksHealing(result, partyDefs) {
  const deaths = result.log?.deaths ?? [];
  const grind = deaths.filter((d) => DOT_CAUSES.includes(d.cause) || d.cause === 'attack').length;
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
  const matching = deaths.filter((d) => DOT_CAUSES.includes(d.cause) || healAbilities.some((a) => a.id === d.cause));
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
    return t('advice.healDeath', { name: ability.name, hero: responder.hero.name, skill: responder.skill.name });
  }
  const label = RESPONSE_LABEL[ability.responds[0]] ?? ability.responds[0];
  return t('advice.healDeathSwap', { name: ability.name, label });
}

// 全隊必殺:只指方向(全隊一起防守),不點名技能或連攜。
// 一般難度只有深淵巨獸的巨浪;困難模式的必殺各有名字,就點出打中的那一招
export const nukeAdvice = (ability, bossDef) => (bossDef?.difficulty === DIFFICULTY_HARD && ability?.name
  ? t('advice.nukeNamed', { name: ability.name })
  : t('advice.nuke'));
const NUKE_DEATHS_FOR_ADVICE = 2;
const NUKE_DEATH_WINDOW = 1;

// 全隊必殺打中(hit)後 1 秒內倒下的人數,與第一個造成倒地的必殺
function nukeDeaths(result, bossDef) {
  const nukes = (bossDef?.abilities ?? []).filter((a) => a.nuke === true);
  const nukeIds = new Set(nukes.map((a) => a.id));
  const hits = (result.log?.abilityUses ?? []).filter((u) => nukeIds.has(u.abilityId) && u.outcome === 'hit');
  const hitBefore = (d) => hits.find((u) => d.time >= u.time && d.time - u.time <= NUKE_DEATH_WINDOW);
  const fatal = (result.log?.deaths ?? []).map(hitBefore).filter(Boolean);
  const ability = fatal.length > 0 ? nukes.find((a) => a.id === fatal[0].abilityId) : null;
  return { count: fatal.length, ability };
}

// 瘟疫同時傳到三個人以上:只提醒要解掉,不點名技能、英雄或變體
export const plagueAdvice = () => t('advice.plague');

function baseAdvice(result, bossDef, partyDefs) {
  const party = partyDefs ?? [];
  const safe = result ?? {};
  if (mostlyMinionDeaths(safe)) return t('advice.minion');
  const found = worstUnansweredAbility(safe, bossDef);
  if (found) return abilityAdvice(found, party);
  if (safe.outcome !== 'win' && safe.log?.plaguePeak >= PLAGUE_PEAK_FOR_ADVICE) return plagueAdvice();
  const nuke = nukeDeaths(safe, bossDef);
  if (nuke.count >= NUKE_DEATHS_FOR_ADVICE) return nukeAdvice(nuke.ability, bossDef);
  const log = safe.log ?? {};
  if (log.statusExpiries?.seal > 0) return sealAdvice(bossDef, party);
  if (log.bossShieldsExpired > 0) return t('advice.bossShield');
  if (log.minionSeconds > ADVICE_MINION_SECONDS) return t('advice.minion');
  const healAbility = healDeathAbility(safe, bossDef);
  if (healAbility) return healDeathAdvice(healAbility, party);
  if (lacksHealing(safe, party)) return t('advice.noHealing');
  return t('advice.fallback');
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
  return suggest ? `${base} ${t('advice.formation')}` : base;
}

// The defs a battle actually ran with (a chosen variant included), in party order; a missing hero falls back to the base def.
export const battleDefsFor = (state, partyIds) => partyIds.map((id) => (state?.heroes ?? []).find((h) => h.id === id)?.def ?? HERO_BY_ID[id]);
