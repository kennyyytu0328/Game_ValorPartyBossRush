function pickLeader(rows, valueFn, minVal = 1) {
  let best = null;
  let bestVal = minVal - 1e-9;
  for (const row of rows) {
    const val = valueFn(row);
    if (val > bestVal) {
      bestVal = val;
      best = row;
    }
  }
  return best;
}

function aggregateCombos(comboUses, totalDamage) {
  const byId = new Map();
  for (const use of comboUses ?? []) {
    let entry = byId.get(use.comboId);
    if (!entry) {
      entry = {
        comboId: use.comboId,
        heroIds: [...use.heroIds],
        uses: 0,
        totalDamage: 0,
        maxCastDamage: 0,
        maxHit: 0,
      };
      byId.set(use.comboId, entry);
    }
    const dmg = use.damage ?? 0;
    entry.uses += 1;
    entry.totalDamage += dmg;
    if (dmg > entry.maxCastDamage) entry.maxCastDamage = dmg;
    if ((use.maxHit ?? 0) > entry.maxHit) entry.maxHit = use.maxHit;
  }
  return [...byId.values()]
    .map((c) => ({
      ...c,
      avgDamage: c.uses > 0 ? Math.round(c.totalDamage / c.uses) : 0,
      damageShare: totalDamage > 0 ? c.totalDamage / totalDamage : 0,
    }))
    .sort((a, b) => b.totalDamage - a.totalDamage || b.uses - a.uses);
}

export function buildBattleReport(partyIds, duration, heroStats = {}, aliveMap = null, comboUses = []) {
  const secs = Math.max(1, Number(duration) || 1);
  const rows = partyIds.map((heroId) => {
    const s = heroStats[heroId] ?? {};
    const damage = s.damage ?? 0;
    const healing = s.healing ?? 0;
    const shielding = s.shielding ?? 0;
    const supportTotal = healing + shielding;
    const damageTaken = s.damageTaken ?? 0;
    const deaths = s.deaths ?? 0;
    const alive = aliveMap ? Boolean(aliveMap[heroId]) : deaths === 0;
    return {
      heroId,
      damage,
      dps: Math.round((damage / secs) * 10) / 10,
      maxHit: s.maxHit ?? 0,
      maxCrit: s.maxCrit ?? 0,
      crits: s.crits ?? 0,
      healing,
      hps: Math.round((healing / secs) * 10) / 10,
      shielding,
      supportTotal,
      damageTaken,
      interrupts: s.interrupts ?? 0,
      cleanses: s.cleanses ?? 0,
      combos: s.combos ?? 0,
      kills: s.kills ?? 0,
      deaths,
      alive,
      damageShare: 0,
      supportShare: 0,
      takenShare: 0,
      score: 0,
      badges: [],
    };
  });

  const totalDamage = rows.reduce((sum, r) => sum + r.damage, 0);
  const totalHealing = rows.reduce((sum, r) => sum + r.healing, 0);
  const totalShielding = rows.reduce((sum, r) => sum + r.shielding, 0);
  const totalSupport = totalHealing + totalShielding;
  const totalDamageTaken = rows.reduce((sum, r) => sum + r.damageTaken, 0);
  const totalInterrupts = rows.reduce((sum, r) => sum + r.interrupts, 0);
  const combos = aggregateCombos(comboUses, totalDamage);
  const totalCombos = combos.reduce((sum, c) => sum + c.uses, 0);
  const totalComboDamage = combos.reduce((sum, c) => sum + c.totalDamage, 0);

  for (const r of rows) {
    r.damageShare = totalDamage > 0 ? r.damage / totalDamage : 0;
    r.supportShare = totalSupport > 0 ? r.supportTotal / totalSupport : 0;
    r.takenShare = totalDamageTaken > 0 ? r.damageTaken / totalDamageTaken : 0;
    // Composite contribution score: fair across DPS, Healers/Supports, Tanks, and Utility!
    r.score = Math.round(
      r.damageShare * 100
      + r.supportShare * 95
      + r.takenShare * 55
      + r.interrupts * 18
      + r.cleanses * 6
      + r.combos * 8
      + (r.alive ? 10 : -10),
    );
  }

  const mvp = pickLeader(rows, (r) => r.score, 1);
  if (mvp) mvp.badges.push({ id: 'mvp', label: '👑 MVP', tone: 'gold' });

  const topDps = pickLeader(rows, (r) => r.damage, 1);
  if (topDps) topDps.badges.push({ id: 'dps', label: '⚔ 輸出王', tone: 'red' });

  const topSupport = pickLeader(rows, (r) => r.supportTotal, 1);
  if (topSupport) topSupport.badges.push({ id: 'support', label: '💚 補盾王', tone: 'green' });

  const topTank = pickLeader(rows, (r) => (r.alive ? r.damageTaken : 0), 1)
    ?? pickLeader(rows, (r) => r.damageTaken, 1);
  if (topTank) topTank.badges.push({ id: 'tank', label: '🛡 鋼鐵坦', tone: 'blue' });

  const topInt = pickLeader(rows, (r) => r.interrupts, 1);
  if (topInt) topInt.badges.push({ id: 'interrupt', label: '⚡ 打斷王', tone: 'purple' });

  const topCrit = pickLeader(rows, (r) => r.maxCrit, 1);
  if (topCrit) topCrit.badges.push({ id: 'crit', label: '💥 暴擊王', tone: 'amber' });

  return {
    duration: secs,
    totalDamage,
    totalHealing,
    totalShielding,
    totalSupport,
    totalDamageTaken,
    totalInterrupts,
    totalCombos,
    totalComboDamage,
    combos,
    mvpId: mvp?.heroId ?? null,
    heroes: rows,
  };
}

const PHASE_TWO = 2;

// 每段陣形的結束時間 = 下一段的開始;最後一段到戰鬥結束
function formationSegments(state) {
  const segments = state.log.formation ?? [];
  return segments.map((seg, i) => ({ ...seg, to: segments[i + 1]?.from ?? state.time }));
}

export function summarize(state) {
  const partyIds = state.heroes.map((h) => h.id);
  const aliveMap = Object.fromEntries(state.heroes.map((h) => [h.id, h.alive]));
  return {
    bossId: state.boss.def.id,
    outcome: state.outcome,
    duration: state.time,
    heroesDowned: state.heroes.filter((h) => !h.alive).length,
    partyIds,
    log: state.log,
    formation: formationSegments(state),
    bossPhase: state.boss.phase,
    phase2Time: state.log.phaseTimes?.[PHASE_TWO] ?? null,
    report: buildBattleReport(partyIds, state.time, state.log.heroStats, aliveMap, state.log.comboUses),
  };
}
