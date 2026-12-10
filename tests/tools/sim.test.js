import { describe, it, expect, vi } from 'vitest';
import { simulateBattle, simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { COMBOS } from '../../src/data/combos.js';
import { measureComboShares } from '../../tools/sim/combo-share.mjs';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createNewSave } from '../../src/save/schema.js';
import { validateParty, partyCoverage } from '../../src/game/party.js';
import { FORMATIONS } from '../../src/data/formations.js';

// Simulations are CPU-bound; under coverage or a busy machine the 5 s default is not enough.
vi.setConfig({ testTimeout: 30000 });

const RUNS = 60;
const sim = (boss, policy, extra = {}) => simulateMany({ runs: RUNS, seed: 1, bossId: boss.id, partyIds: DEFAULT_PARTIES[boss.id], level: boss.recommendedLevel, policy, ...extra });

describe('模擬工具', () => {
  it('同樣的種子得到同樣的結果', () => {
    const opts = { bossId: 'stone-golem', partyIds: DEFAULT_PARTIES['stone-golem'], level: 1, policy: POLICIES.average, seed: 5 };
    expect(simulateBattle(opts)).toEqual(simulateBattle(opts));
  });
  it('預設隊伍合法、只用起始英雄或已在更早關卡解鎖的英雄、涵蓋必備能力', () => {
    const unlocked = new Set(Object.values(HERO_BY_ID).filter((h) => h.starter).map((h) => h.id));
    for (const boss of BOSSES) {
      const ids = DEFAULT_PARTIES[boss.id];
      expect(new Set(ids).size).toBe(5);
      for (const id of ids) expect(unlocked.has(id), `${boss.id}:${id}`).toBe(true);
      expect(partyCoverage(ids, boss).missingRequired).toEqual([]);
      if (boss.rewards.unlockHero) unlocked.add(boss.rewards.unlockHero);
    }
    expect(validateParty(createNewSave(0), DEFAULT_PARTIES['stone-golem'])).toEqual({ ok: true });
  });
});

describe.each(BOSSES.map((b, i) => [b.name, b, i]))('平衡:%s', (_name, boss, index) => {
  it('一般玩家在建議等級約 2–4 次內可過,時間 90–150 秒', () => {
    const r = sim(boss, POLICIES.average);
    expect(r.winRate).toBeGreaterThanOrEqual(0.35);
    expect(r.winRate).toBeLessThanOrEqual(0.75);
    expect(r.medianWinDuration).toBeGreaterThanOrEqual(90);
    expect(r.medianWinDuration).toBeLessThanOrEqual(150);
  });
  it('熟練玩家幾乎都能過', () => { expect(sim(boss, POLICIES.skilled).winRate).toBeGreaterThanOrEqual(0.9); });
  it('新手加上鼓舞與技能提醒大多能過', () => {
    const coached = { ...POLICIES.beginner, respondChance: 1, reactionDelay: 1.5 };
    expect(sim(boss, coached, { inspireStacks: 3 }).winRate).toBeGreaterThanOrEqual(0.8);
  });
  it('建議等級是一路打來自然能達到的等級', () => {
    expect(boss.recommendedLevel).toBeLessThanOrEqual(expectedLevelOnArrival(index, 3));
  });
});

describe('配隊有意義', () => {
  it('蘑菇王不帶任何治療時很難過', () => {
    const noHeal = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
    const r = simulateMany({ runs: RUNS, seed: 1, bossId: 'spore-king', partyIds: noHeal, level: 2, policy: POLICIES.average });
    expect(r.winRate).toBeLessThanOrEqual(0.2);
  });
  it('大酋長不帶打斷時明顯比較難', () => {
    const boss = BOSSES[2];
    const noInterrupt = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'];
    const without = simulateMany({ runs: RUNS, seed: 1, bossId: boss.id, partyIds: noInterrupt, level: boss.recommendedLevel, policy: POLICIES.average });
    expect(without.winRate).toBeLessThan(sim(boss, POLICIES.average).winRate);
  }, 30000);
});

const NEW_HERO_IDS = ['moon-mystic', 'curse-breaker', 'void-walker'];
const NEW_COMBO_IDS = ['sun-moon', 'thorn-breaker', 'star-shadow'];
const WIN_FLOOR = 0.9;
const COMBO_SHARE_FLOOR = 2 / 3;
const COMBO_RUNS = 10;

const simAt = (bossId, partyIds, extra = {}) => simulateMany({
  runs: RUNS, seed: 1, bossId, partyIds, level: BOSS_BY_ID[bossId].recommendedLevel, policy: POLICIES.skilled, ...extra,
});
const cleansers = (partyIds) => partyIds.filter((id) => HERO_BY_ID[id].skills.some((s) => s.effects.some((e) => e.type === 'cleanse')));

const OLD_HERO_PARTIES = {
  'abyss-gargoyle': DEFAULT_PARTIES['abyss-gargoyle'],
  'abyss-assassin': ['glacier-paladin', 'shield-knight', 'thunder-valkyrie', 'storm-duelist', 'starlight-bard'],
  'void-mage': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'aurora-oracle', 'starlight-bard'],
};
const GARGOYLE_SECOND_PARTY = ['glacier-paladin', 'forest-guardian', 'star-mage', 'aurora-oracle', 'starlight-bard'];
const CURSE_BREAKER_ONLY = ['shield-knight', 'thunder-valkyrie', 'storm-duelist', 'curse-breaker', 'starlight-bard'];

describe('第四章配隊', () => {
  it.each(Object.entries(OLD_HERO_PARTIES))('%s 不帶任何新英雄也能過', (bossId, partyIds) => {
    expect(partyIds.filter((id) => NEW_HERO_IDS.includes(id))).toEqual([]);
    expect(partyCoverage(partyIds, BOSS_BY_ID[bossId]).missingRequired).toEqual([]);
    expect(simAt(bossId, partyIds).winRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  });
  it('深淵石像鬼有兩種不同隊伍都能三星', () => {
    const partyIds = [DEFAULT_PARTIES['abyss-gargoyle'], GARGOYLE_SECOND_PARTY];
    expect(partyIds.flat().filter((id) => NEW_HERO_IDS.includes(id))).toEqual([]);
    expect(new Set(partyIds.map((p) => [...p].sort().join())).size).toBe(2);
    for (const party of partyIds) expect(simAt('abyss-gargoyle', party).threeStarRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  }, 30000);
  it('深淵暗殺者有兩種不同隊伍都能三星', () => {
    const partyIds = [DEFAULT_PARTIES['abyss-assassin'], OLD_HERO_PARTIES['abyss-assassin']];
    expect(new Set(partyIds.map((p) => [...p].sort().join())).size).toBe(2);
    for (const party of partyIds) expect(simAt('abyss-assassin', party).threeStarRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  }, 30000);
  it('虛空法師有兩種不同隊伍都能三星,其中一隊只有破魔弓手能解除', () => {
    expect(cleansers(CURSE_BREAKER_ONLY)).toEqual(['curse-breaker']);
    const partyIds = [DEFAULT_PARTIES['void-mage'], CURSE_BREAKER_ONLY];
    expect(new Set(partyIds.map((p) => [...p].sort().join())).size).toBe(2);
    for (const party of partyIds) expect(simAt('void-mage', party).threeStarRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  });
});

describe('連攜絕招的傷害占比', () => {
  it('新連攜的占比不低於既有連攜最低者的三分之二', () => {
    const shares = measureComboShares({ runs: COMBO_RUNS });
    // 守護連攜(requiresUnlock)不打人,不算傷害占比
    const existing = COMBOS.filter((c) => !NEW_COMBO_IDS.includes(c.id) && !c.requiresUnlock).map((c) => shares[c.id]);
    const floor = Math.min(...existing) * COMBO_SHARE_FLOOR;
    expect(Math.min(...existing)).toBeGreaterThan(0);
    for (const id of NEW_COMBO_IDS) expect(shares[id], id).toBeGreaterThanOrEqual(floor);
  });
});

const CH5 = ['temple-warden', 'storm-hawk-knight', 'fallen-angel'];
const CH4_COUNTERPART = { 'temple-warden': 'abyss-gargoyle', 'storm-hawk-knight': 'abyss-assassin', 'fallen-angel': 'void-mage' };
const CH5_SECOND_PARTIES = {
  'temple-warden': ['shield-knight', 'flame-swordsman', 'star-mage', 'shadow-blade', 'dawn-priest'],
  'storm-hawk-knight': ['glacier-paladin', 'ember-gunner', 'star-mage', 'frost-queen', 'aurora-oracle'],
  'fallen-angel': ['glacier-paladin', 'forest-guardian', 'storm-duelist', 'shadow-blade', 'aurora-oracle'],
};
const CLEAR_RATE = 0.5;
const CLEARLY_BETTER = 0.1;
const THREE_STAR_BAND = 0.15;
const WIN_RATE_BAND = 0.25;
const MAX_FORMATION_LEAD = 0.2;
const LONG_RUNS = 200;
const ATK_SWING = 0.1;
const SIM_TIMEOUT = 60000;
const ANGEL = 'fallen-angel';
const AFTER_TRANSFORM = ['iron-wall', 'renewal'];
const FORMATION_IDS = FORMATIONS.map((f) => f.id);
const simAverage = (bossId, { runs = RUNS, ...extra } = {}) => simulateMany({
  runs, seed: 1, bossId, partyIds: DEFAULT_PARTIES[bossId], level: BOSS_BY_ID[bossId].recommendedLevel, policy: POLICIES.average, ...extra,
});
const betterThan = (a, b) => a.winRate - b.winRate >= CLEARLY_BETTER - 1e-9 || a.threeStarRate - b.threeStarRate >= CLEARLY_BETTER - 1e-9;
// 勝率最高者最好,同分比勝場中位數時間較短
const bestFormation = (rows) => rows.reduce((best, row) => (
  row.r.winRate > best.r.winRate || (row.r.winRate === best.r.winRate && row.r.medianWinDuration < best.r.medianWinDuration) ? row : best
));

describe('第五章配隊', () => {
  it.each(CH5)('%s 的三星率與第四章同位置的王落在相近範圍', (bossId) => {
    const mine = simAverage(bossId);
    const theirs = simAverage(CH4_COUNTERPART[bossId]);
    expect(Math.abs(mine.threeStarRate - theirs.threeStarRate)).toBeLessThanOrEqual(THREE_STAR_BAND);
    expect(Math.abs(mine.winRate - theirs.winRate)).toBeLessThanOrEqual(WIN_RATE_BAND);
  }, SIM_TIMEOUT);
  it('預設隊伍不帶聖翼天使,5-3 也是', () => {
    for (const id of CH5) expect(DEFAULT_PARTIES[id]).not.toContain('seraph-healer');
  });
  it.each(CH5)('%s 有兩種不同隊伍都能三星,且有一隊完全不帶新英雄', (bossId) => {
    const parties = [DEFAULT_PARTIES[bossId], CH5_SECOND_PARTIES[bossId]];
    expect(new Set(parties.map((p) => [...p].sort().join())).size).toBe(2);
    for (const party of parties) {
      expect(partyCoverage(party, BOSS_BY_ID[bossId]).missingRequired).toEqual([]);
      expect(simAt(bossId, party).threeStarRate, party.join()).toBeGreaterThanOrEqual(WIN_FLOOR);
    }
  }, SIM_TIMEOUT);
  it.each(CH5)('%s 不帶聖翼天使、不帶任何新英雄也能過', (bossId) => {
    const party = CH5_SECOND_PARTIES[bossId];
    expect(party.filter((id) => [...NEW_HERO_IDS, 'seraph-healer'].includes(id))).toEqual([]);
    expect(simAt(bossId, party).winRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  }, SIM_TIMEOUT);
});

describe('陣形', () => {
  const rows = {};
  const rowsFor = (bossId) => {
    rows[bossId] ??= FORMATION_IDS.map((id) => ({ id, r: simAverage(bossId, { formation: { start: id } }) }));
    return rows[bossId];
  };
  const cases = CH5.flatMap((bossId) => FORMATION_IDS.map((id) => [bossId, id]));
  it.each(cases)('%s 用 %s 開局,一般玩家也能過', (bossId, id) => {
    expect(simAverage(bossId, { formation: { start: id } }).winRate).toBeGreaterThanOrEqual(CLEAR_RATE);
  }, SIM_TIMEOUT);
  it('沒有任何一個陣形在第五章三關都是最好的', () => {
    const best = CH5.map((bossId) => bestFormation(rowsFor(bossId)).id);
    expect(new Set(best).size, best.join()).toBeGreaterThan(1);
  }, SIM_TIMEOUT);
  it.each([RUNS, LONG_RUNS])('5-2 回春陣明顯贏過鐵壁陣(差距不是平手),%i 場', (runs) => {
    const renewal = simAverage('storm-hawk-knight', { runs, formation: { start: 'renewal' } });
    const ironWall = simAverage('storm-hawk-knight', { runs, formation: { start: 'iron-wall' } });
    expect(renewal.winRate - ironWall.winRate).toBeGreaterThanOrEqual(CLEARLY_BETTER - 1e-9);
  }, SIM_TIMEOUT);
  const nonBalanced = CH5.flatMap((bossId) => FORMATION_IDS.filter((id) => id !== 'balanced').map((id) => [bossId, id]));
  it.each(nonBalanced)('%s %s 不會比均衡好太多(不是必選)', (bossId, id) => {
    const lead = simAverage(bossId, { formation: { start: id } }).winRate - simAverage(bossId, { formation: { start: 'balanced' } }).winRate;
    expect(lead).toBeLessThanOrEqual(MAX_FORMATION_LEAD);
  }, SIM_TIMEOUT);
  // 10 個百分點的差距在 60 場的樣本裡會被雜訊蓋過(同一組數字 60 場與 200 場可差 14 點),所以用 LONG_RUNS
  const angelAt = (formation) => simAverage(ANGEL, { runs: LONG_RUNS, formation });
  it('5-3 第一階段進攻、變身後換守方或補血型,明顯比任何一種全程不換的陣形好打', () => {
    const fixed = FORMATION_IDS.map((id) => ({ id, r: angelAt({ start: id }) }));
    const switched = AFTER_TRANSFORM.map((afterTransform) => ({
      afterTransform, r: angelAt({ start: 'assault', afterTransform }),
    }));
    const beatsAll = switched.filter(({ r }) => fixed.every((f) => betterThan(r, f.r)));
    expect(beatsAll.length, JSON.stringify({ fixed, switched })).toBeGreaterThan(0);
  }, SIM_TIMEOUT);
  it('5-3 勝場中位數時間在 90–150 秒', () => {
    const r = simAverage(ANGEL);
    expect(r.medianWinDuration).toBeGreaterThanOrEqual(90);
    expect(r.medianWinDuration).toBeLessThanOrEqual(150);
  }, SIM_TIMEOUT);
  it('5-3 第一階段進攻、變身後換守方或補血型,明顯比全程均衡好打,且不比該陣形全程使用差', () => {
    const balanced = angelAt({ start: 'balanced' });
    const switched = AFTER_TRANSFORM.map((afterTransform) => ({
      afterTransform, r: angelAt({ start: 'assault', afterTransform }),
    }));
    expect(switched.some(({ r }) => betterThan(r, balanced)), JSON.stringify({ balanced, switched })).toBe(true);
    for (const { afterTransform, r } of switched.filter(({ r: row }) => betterThan(row, balanced))) {
      const fixed = angelAt({ start: afterTransform });
      expect(r.winRate, afterTransform).toBeGreaterThanOrEqual(fixed.winRate);
    }
  }, SIM_TIMEOUT);
  it('5-2 的第三星在魔王攻擊力上下 10% 內,熟練玩家仍然拿得到', () => {
    const boss = BOSS_BY_ID['storm-hawk-knight'];
    const before = structuredClone(boss);
    for (const swing of [1 - ATK_SWING, 1 + ATK_SWING]) {
      const bossDef = { ...structuredClone(boss), base: { ...boss.base, atk: Math.round(boss.base.atk * swing) } };
      expect(simAt(boss.id, DEFAULT_PARTIES[boss.id], { bossDef }).threeStarRate, `atk x${swing}`).toBeGreaterThanOrEqual(WIN_FLOOR);
    }
    expect(BOSS_BY_ID['storm-hawk-knight']).toEqual(before);
  }, SIM_TIMEOUT);
  it('5-3 不換陣形的均衡打法也拿得到三星(三星不靠陣形)', () => {
    expect(simAt(ANGEL, DEFAULT_PARTIES[ANGEL], { formation: { start: 'balanced' } }).threeStarRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  }, SIM_TIMEOUT);
  it('另一組隊伍與陣形的組合也能三星', () => {
    const r = simAt(ANGEL, CH5_SECOND_PARTIES[ANGEL], { formation: { start: 'assault', afterTransform: 'iron-wall' } });
    expect(r.threeStarRate).toBeGreaterThanOrEqual(WIN_FLOOR);
  }, SIM_TIMEOUT);
});

describe('模擬器', () => {
  const pin = (policy, extra) => simulateMany({ runs: 10, seed: 7, bossId: 'fallen-angel', partyIds: DEFAULT_PARTIES['fallen-angel'], level: 24, policy, ...extra });
  it('同一個種子的結果固定(重構前後一致)', () => {
    expect(pin(POLICIES.average, { formation: { start: 'assault', afterTransform: 'iron-wall' } }))
      .toEqual({ winRate: 0.9, medianWinDuration: 104.3, threeStarRate: 0.5 });
    expect(pin({ ...POLICIES.skilled, useCombos: true })).toEqual({ winRate: 1, medianWinDuration: 94.9, threeStarRate: 1 });
    expect(simulateMany({ runs: 10, seed: 3, bossId: 'goblin-chief', partyIds: DEFAULT_PARTIES['goblin-chief'], level: 4, policy: POLICIES.average }))
      .toEqual({ winRate: 1, medianWinDuration: 134, threeStarRate: 0 });
  }, SIM_TIMEOUT);
  it('bossDef 覆寫只影響這次模擬,不改共用的魔王資料', () => {
    const boss = BOSS_BY_ID['goblin-chief'];
    const before = structuredClone(boss);
    const bossDef = { ...structuredClone(boss), base: { ...boss.base, atk: boss.base.atk * 20 } };
    const r = simulateMany({ runs: 5, seed: 3, bossId: boss.id, bossDef, partyIds: DEFAULT_PARTIES[boss.id], level: 4, policy: POLICIES.average });
    expect(r.winRate).toBe(0);
    expect(BOSS_BY_ID['goblin-chief']).toEqual(before);
  }, SIM_TIMEOUT);
});

const CH6 = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
const CH5_COUNTERPART = { 'coral-crab': 'temple-warden', 'abyss-siren': 'storm-hawk-knight', 'abyss-leviathan': 'fallen-angel' };
const LEVIATHAN = 'abyss-leviathan';
// 使用者 2026-12-10:暴怒加最終巨浪後,不帶守護連攜的隊伍至少 35%(反目標:不靠連攜也能過)
const NO_COMBO_FLOOR = 0.35;
const DEFENSE_COMBO_IDS = COMBOS.filter((c) => c.requiresUnlock).map((c) => c.id);
const ONE_SUPPORT = ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'];
const DEFENSE_HEAVY = ['shield-knight', 'dawn-priest', 'glacier-paladin', 'aurora-oracle', 'thunder-valkyrie'];
const SECOND_DEFENSE_PARTY = ['seraph-healer', 'shield-knight', 'forest-guardian', 'starlight-bard', 'thunder-valkyrie'];

describe('第六章配隊', () => {
  it.each(CH6)('%s 的勝率、時間、三星率與第五章同位置的王相近', (bossId) => {
    const mine = simAverage(bossId);
    const theirs = simAverage(CH5_COUNTERPART[bossId]);
    expect(mine.winRate).toBeGreaterThanOrEqual(0.35);
    expect(mine.winRate).toBeLessThanOrEqual(0.75);
    expect(mine.medianWinDuration).toBeGreaterThanOrEqual(90);
    expect(mine.medianWinDuration).toBeLessThanOrEqual(150);
    expect(Math.abs(mine.threeStarRate - theirs.threeStarRate)).toBeLessThanOrEqual(THREE_STAR_BAND);
  }, SIM_TIMEOUT);
  const formationCases = CH6.flatMap((bossId) => FORMATION_IDS.map((id) => [bossId, id]));
  it.each(formationCases)('%s 用 %s 開局,一般玩家也能過,且不會比均衡好太多', (bossId, id) => {
    const r = simAverage(bossId, { formation: { start: id } });
    expect(r.winRate).toBeGreaterThanOrEqual(CLEAR_RATE);
    expect(r.winRate - simAverage(bossId, { formation: { start: 'balanced' } }).winRate).toBeLessThanOrEqual(MAX_FORMATION_LEAD);
  }, SIM_TIMEOUT);
  const leviathan = (partyIds, unlockedCombos) => simAverage(LEVIATHAN, { partyIds, unlockedCombos });
  it('6-3 只帶一位輔助、沒有任何守護連攜也能過', () => {
    expect(ONE_SUPPORT.filter((id) => HERO_BY_ID[id].role === 'support')).toHaveLength(1);
    expect(partyCoverage(ONE_SUPPORT, BOSS_BY_ID[LEVIATHAN]).missingRequired).toEqual([]);
    expect(leviathan(ONE_SUPPORT, []).winRate).toBeGreaterThanOrEqual(NO_COMBO_FLOOR);
  }, SIM_TIMEOUT);
  it('6-3 是章節王:一般玩家的勝率比 6-1、6-2 都低', () => {
    const rate = (bossId) => simAverage(bossId, { runs: LONG_RUNS }).winRate;
    const final = rate(LEVIATHAN);
    expect(final).toBeLessThan(rate('coral-crab'));
    expect(final).toBeLessThan(rate('abyss-siren'));
  }, SIM_TIMEOUT);
  it('6-3 開守護連攜明顯比不開好打;多帶守護角色的隊伍明顯比只帶一位輔助好打', () => {
    const none = leviathan(ONE_SUPPORT, []);
    expect(betterThan(leviathan(ONE_SUPPORT, DEFENSE_COMBO_IDS), none)).toBe(true);
    expect(partyCoverage(DEFENSE_HEAVY, BOSS_BY_ID[LEVIATHAN]).missingRequired).toEqual([]);
    expect(betterThan(leviathan(DEFENSE_HEAVY, DEFENSE_COMBO_IDS), none)).toBe(true);
  }, SIM_TIMEOUT);
  it('6-3 用不同守護連攜的兩支隊伍都能三星', () => {
    const combosOf = (party) => COMBOS.filter((c) => c.requiresUnlock && c.heroes.every((id) => party.includes(id))).map((c) => c.id);
    expect(combosOf(DEFENSE_HEAVY)).not.toEqual(combosOf(SECOND_DEFENSE_PARTY));
    for (const party of [DEFENSE_HEAVY, SECOND_DEFENSE_PARTY]) {
      expect(partyCoverage(party, BOSS_BY_ID[LEVIATHAN]).missingRequired, party.join()).toEqual([]);
      expect(simAt(LEVIATHAN, party, { unlockedCombos: DEFENSE_COMBO_IDS }).threeStarRate, party.join()).toBeGreaterThanOrEqual(WIN_FLOOR);
    }
  }, SIM_TIMEOUT);
  it('第六章預設隊伍都不帶潮汐守衛也能過', () => {
    for (const id of CH6) expect(DEFAULT_PARTIES[id]).not.toContain('tide-warden');
  });
});
