// Smart AI controller for unassigned hero slots in Co-op battles.
// Unlike basic single-player autoCast (which only casts auto small skills),
// Co-op AI uses both small skills and tactical ultimates so a 1-4 player squad still plays smoothly.

const HARMFUL_STATUSES = new Set(['dot', 'slow', 'freeze', 'vulnerable']);

function hasEffect(skill, kinds) {
  return (skill?.effects ?? []).some((e) => kinds.includes(e.kind));
}

function hasBonusIfCasting(skill) {
  return (skill?.effects ?? []).some((e) => (e.bonusIfCasting ?? 0) > 1);
}

function anyHeroBelow(state, ratio) {
  return state.heroes.some((h) => h.alive && h.hp / h.maxHp < ratio);
}

function anyHeroDebuffed(state) {
  return state.heroes.some((h) => h.alive && h.statuses.some((s) => HARMFUL_STATUSES.has(s.kind)));
}

function activeBossAbility(state) {
  const { cast, def } = state.boss;
  if (!cast) return null;
  return def.abilities.find((a) => a.id === cast.abilityId) ?? null;
}

function shouldCastSmall(state, hero) {
  if (hero.cooldowns[0] > 0) return false;
  const skill = hero.def.skills[0];
  if (!skill) return false;
  if (hasEffect(skill, ['cleanse'])) return anyHeroDebuffed(state);
  if (hasEffect(skill, ['heal', 'hot']) && !hasEffect(skill, ['damage'])) {
    return anyHeroBelow(state, 0.88);
  }
  return true;
}

function shouldCastUltimate(state, hero) {
  if (hero.cooldowns[1] > 0) return false;
  const skill = hero.def.skills[1];
  if (!skill) return false;
  const bossAbility = activeBossAbility(state);
  const cast = state.boss.cast;

  // Interrupt ultimates wait specifically for an interruptible boss cast.
  if (hasEffect(skill, ['interrupt'])) {
    return Boolean(bossAbility?.interruptible);
  }

  // Cleanse ultimates trigger whenever anyone has a harmful debuff.
  if (hasEffect(skill, ['cleanse']) && !hasEffect(skill, ['damage'])) {
    return anyHeroDebuffed(state) || anyHeroBelow(state, 0.65);
  }

  // Defensive / healing ultimates trigger during dangerous casts or low HP.
  if (hasEffect(skill, ['heal', 'shield', 'mitigate', 'immune']) && !hasEffect(skill, ['damage'])) {
    if (anyHeroBelow(state, 0.65)) return true;
    if (bossAbility && (!bossAbility.interruptible || (cast && cast.remaining <= 1.5))) return true;
    return false;
  }

  // Assassin cast-bonus ultimates prefer casting windows (or execute when boss is low).
  if (hasBonusIfCasting(skill)) {
    const boss = state.enemies[0];
    return Boolean(bossAbility) || (boss && boss.hp / boss.maxHp < 0.2);
  }

  // Offensive / AoE / buff ultimates fire when ready.
  return true;
}

export function getCoopAiCommands(state, aiHeroIds) {
  const aiSet = aiHeroIds instanceof Set ? aiHeroIds : new Set(aiHeroIds);
  const commands = [];
  for (const hero of state.heroes) {
    if (!hero.alive || !aiSet.has(hero.id)) continue;
    if (shouldCastUltimate(state, hero)) {
      commands.push({ type: 'cast', heroId: hero.id, skillIndex: 1 });
    } else if (shouldCastSmall(state, hero)) {
      commands.push({ type: 'cast', heroId: hero.id, skillIndex: 0 });
    }
  }
  return commands;
}
