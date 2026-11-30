import { RESPONSE_LABEL } from '../data/vocab.js';

export const ADVICE_MINION_SECONDS = 30;

const FALLBACK = '差一點點!再試一次,或先去升級技能。';

// 隊伍順序在前的英雄、小招在前,找出能應對該類別的技能
function findResponder(partyDefs, need) {
  for (const hero of partyDefs) {
    const skill = (hero?.skills ?? []).find((s) => s.responds?.includes(need));
    if (skill) return { hero, skill };
  }
  return null;
}

// 最後一筆死亡之前(含同一時刻)沒被應對的讀條招式:取 hit 最多者,同數取 abilities 順序在前
function worstUnansweredAbility(result, bossDef) {
  const { deaths = [], abilityUses = [] } = result.log ?? {};
  const cutoff = deaths.length > 0 ? deaths[deaths.length - 1].time : Infinity;
  let best = null;
  for (const ability of bossDef?.abilities ?? []) {
    if (!(ability.castTime > 0) || !(ability.responds?.length > 0)) continue;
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

function lacksHealing(result, partyDefs) {
  const deaths = result.log?.deaths ?? [];
  const grind = deaths.filter((d) => d.cause === 'dot' || d.cause === 'attack').length;
  const hasHeal = partyDefs.some((h) => (h?.skills ?? []).some((s) => s.responds?.includes('heal')));
  return deaths.length > 0 && grind * 2 >= deaths.length && !hasHeal;
}

export function getFailureAdvice(result, bossDef, partyDefs) {
  const party = partyDefs ?? [];
  const found = worstUnansweredAbility(result ?? {}, bossDef);
  if (found) return abilityAdvice(found, party);
  const log = result?.log ?? {};
  if (log.bossShieldsExpired > 0) return '魔王的護盾沒有及時打破。護盾出現時把大招一起放出來!';
  if (log.minionSeconds > ADVICE_MINION_SECONDS) return '小怪留在場上太久了。用範圍技能快點清掉牠們!';
  if (lacksHealing(result ?? {}, party)) return '隊伍的補血不夠。帶一隻會治療的英雄試試看!';
  return FALLBACK;
}
