import { describe, it, expect } from 'vitest';
import { simulateBattle, simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createNewSave } from '../../src/save/schema.js';
import { validateParty, partyCoverage } from '../../src/game/party.js';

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
  });
});
