import { BOSS_ID, TIMER_EPSILON } from './constants.js';
import { applyEffects } from './effects.js';
import { findUnit } from './targeting.js';

// 魔王護盾吸收傷害;回傳護盾吸收後剩下要扣魔王血量的量。會修改 work
export function absorbWithBossShield(work, amount) {
  const shield = work.boss.shield;
  if (!shield || amount <= 0) return { remaining: amount, events: [] };
  const absorbed = Math.min(shield.hp, amount);
  const hp = shield.hp - absorbed;
  if (hp > 0) {
    work.boss.shield = { ...shield, hp };
    return { remaining: amount - absorbed, events: [] };
  }
  work.boss.shield = null;
  work.log.bossShieldsBroken += 1;
  return {
    remaining: amount - absorbed,
    events: [{ type: 'bossShieldBroken', time: work.time, targetId: BOSS_ID }],
  };
}

// 步驟 2:護盾倒數;時間到仍未打破,以魔王為來源對所有活著的英雄結算 onExpire
export function tickBossShield(work, dt) {
  const shield = work.boss.shield;
  const boss = findUnit(work, BOSS_ID);
  if (!shield || !boss.alive) return [];
  const remaining = shield.remaining - dt;
  if (remaining > TIMER_EPSILON) {
    work.boss.shield = { ...shield, remaining };
    return [];
  }
  work.boss.shield = null;
  work.log.bossShieldsExpired += 1;
  const expired = { type: 'bossShieldExpired', time: work.time, targetId: BOSS_ID };
  return [expired, ...applyEffects(work, {
    source: boss, targets: work.heroes.filter((h) => h.alive), effects: shield.onExpire, cause: shield.cause,
  })];
}
