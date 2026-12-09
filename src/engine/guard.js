// 守護(guard):被守護的隊友受到傷害時,一部分改由施放的坦克(guardianId)承受。
// 這裡只決定「誰、分多少」;傷害怎麼拆在 damage.js 的 dealDamage。

import { GUARD_MAX_SHARE } from '../data/vocab.js';

export { GUARD_MAX_SHARE };
export const GUARD_KIND = 'guard';

// 目標身上最強的守護,且守護者還活著、不是目標自己;否則回傳 null
export function guardSplit(work, target) {
  if (target.side !== 'hero') return null;
  const best = target.statuses
    .filter((s) => s.kind === GUARD_KIND && s.guardianId !== target.id)
    .reduce((top, s) => (top === null || s.value > top.value ? s : top), null);
  if (!best) return null;
  const guardian = work.heroes.find((h) => h.id === best.guardianId);
  if (!guardian?.alive) return null;
  return { guardian, share: Math.min(best.value, GUARD_MAX_SHARE) };
}
