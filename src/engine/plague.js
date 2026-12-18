// 瘟疫(plague):沒有時限、會依 spreadEvery 傳給下一位英雄的狀態,只能靠解除或倒下結束。
// 傳染無視無敵;傳染對象永遠是血量比例最低、還沒中招的活英雄。
import { PLAGUE_KIND } from '../data/vocab.js';
import { TIMER_EPSILON } from './constants.js';
import { addStatus, hasStatus } from './statuses.js';

const isCarrier = (hero) => hero.alive && hasStatus(hero, PLAGUE_KIND);
const plagueOf = (hero) => hero.statuses.find((s) => s.kind === PLAGUE_KIND);

// 下一個會被傳染的英雄;沒有人帶病或全員已中招時為 null
export function nextPlagueTarget(state) {
  const living = state.heroes.filter((h) => h.alive);
  if (!living.some(isCarrier)) return null;
  let pick = null;
  for (const hero of living) {
    if (isCarrier(hero)) continue;
    if (pick === null || hero.hp / hero.maxHp < pick.hp / pick.maxHp) pick = hero;
  }
  return pick;
}

// 解除一個還沒傳染過的瘟疫(每次感染只算一次,傳染過的、非瘟疫的都不算);gainValor 把它當作一次完整應對
export function noteCleansedPlague(work, removed) {
  const answered = removed.filter((s) => s.kind === PLAGUE_KIND && !s.spreadFired).length;
  if (answered > 0) work.log.plagueAnswers = (work.log.plagueAnswers ?? 0) + answered;
}

// 目前同時中瘟疫的活英雄數;log.plaguePeak 記錄歷來最高
export function notePlaguePeak(work) {
  const infected = work.heroes.filter(isCarrier).length;
  work.log.plaguePeak = Math.max(work.log.plaguePeak ?? 0, infected);
}

function infect(work, carrier, target) {
  const from = plagueOf(carrier);
  addStatus(target, {
    kind: PLAGUE_KIND, value: from.value * from.growth, remaining: 0, cleansable: true,
    sourceAtk: from.sourceAtk, sourceId: from.sourceId, damageType: from.damageType,
    spreadEvery: from.spreadEvery, spreadTimer: from.spreadEvery, growth: from.growth, generation: from.generation + 1, spreadFired: false,
  });
  work.log.statusSpreads[PLAGUE_KIND] = (work.log.statusSpreads[PLAGUE_KIND] ?? 0) + 1;
  notePlaguePeak(work);
  return {
    type: 'plagueSpread', time: work.time, sourceId: carrier.id, targetId: target.id, generation: from.generation + 1,
  };
}

// 這一格開始時帶病的英雄各自倒數;剛被傳染的英雄這一格不倒數、也不傳染。
// 計時到了就傳給下一位(沒人可傳也照樣重置計時)
export function tickPlague(work, dt) {
  const events = [];
  for (const carrier of work.heroes.filter(isCarrier)) {
    const status = plagueOf(carrier);
    status.spreadTimer -= dt;
    if (status.spreadTimer > TIMER_EPSILON) continue;
    status.spreadFired = true;
    const target = nextPlagueTarget(work);
    if (target) events.push(infect(work, carrier, target));
    status.spreadTimer += status.spreadEvery;
  }
  return events;
}
