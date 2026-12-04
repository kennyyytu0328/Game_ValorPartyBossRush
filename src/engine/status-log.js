import { TIMER_EPSILON } from './constants.js';

// 逐次記錄的狀態種類(第三顆星 noStatusExpired 用得到的):每次中招一筆 log.statusRecords
const TRACKED_KINDS = ['seal'];

const isTracked = (unit, kind) => unit.kind === 'hero' && TRACKED_KINDS.includes(kind);
const isOpen = (r, heroId, kind) => r.heroId === heroId && r.kind === kind && r.outcome === undefined;

// 以下函式會修改傳入的 work;只用在 step 的工作副本上
// 英雄新中一個追蹤中的狀態(已經有同種狀態時是刷新,不另開一筆)
export function openStatusRecord(work, unit, kind, alreadyHad) {
  if (!isTracked(unit, kind) || alreadyHad) return;
  const records = work.log.statusRecords ?? [];
  work.log.statusRecords = [...records, { kind, heroId: unit.id, time: work.time, cleanseReady: false, hadCleanser: false }];
}

// outcome:cleansed(被解除,cleansedBy 記下是誰)、expired(自己到期)、died(中招時倒下)
export function closeStatusRecord(work, unit, kind, outcome, extra = {}) {
  if (!isTracked(unit, kind)) return;
  work.log.statusRecords = (work.log.statusRecords ?? []).map((r) => (
    isOpen(r, unit.id, kind) ? { ...r, outcome, endedAt: work.time, ...extra } : r
  ));
}

export function closeAllStatusRecords(work, unit, outcome) {
  for (const kind of TRACKED_KINDS) closeStatusRecord(work, unit, kind, outcome);
}

const cleanseSkillIndexes = (hero) => hero.def.skills
  .map((skill, i) => (skill.effects.some((e) => e.type === 'cleanse') ? i : -1))
  .filter((i) => i >= 0);

// 每步記下:中招期間隊上是否有人能解除(活著、沒被封印、帶解除技能),以及是否有解除技能轉好過
export function trackCleanseReadiness(work, isSealed) {
  const records = work.log.statusRecords ?? [];
  if (!records.some((r) => r.outcome === undefined)) return;
  const cleansers = work.heroes.filter((h) => h.alive && !isSealed(h) && cleanseSkillIndexes(h).length > 0);
  const ready = cleansers.some((h) => cleanseSkillIndexes(h).some((i) => h.cooldowns[i] <= TIMER_EPSILON));
  work.log.statusRecords = records.map((r) => (r.outcome !== undefined ? r : {
    ...r, hadCleanser: r.hadCleanser || cleansers.length > 0, cleanseReady: r.cleanseReady || ready,
  }));
}
