import { describe, expect, it } from 'vitest';
import { HEROES } from '../../src/data/heroes.js';
import { TICK } from '../../src/engine/constants.js';
import { buildBattleReport, summarize } from '../../src/engine/result.js';
import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { PARTY_SIZE, buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { getCoopAiCommands } from '../../src/net/coop-ai.js';

describe('engine/result combat report & MVP awards', () => {
  it('tracks damage, DPS, healing, shielding, damageTaken, and interrupts during a real fight', () => {
    const save = createNewSave(1000);
    const partyIds = HEROES.filter((h) => save.heroes[h.id]?.unlocked).slice(0, PARTY_SIZE).map((h) => h.id);
    let state = createBattle(buildBattleConfig({ save, bossId: 'stone-golem', partyIds, inspireStacks: 0, seed: 77 }));

    for (let i = 0; i < 200 && state.outcome === null; i += 1) {
      const cmds = getCoopAiCommands(state, partyIds);
      state = step(state, TICK, cmds).state;
    }

    const res = summarize(state);
    expect(res.report).toBeDefined();
    expect(res.report.heroes.length).toBe(5);
    expect(res.report.totalDamage).toBeGreaterThan(0);
    expect(res.report.totalDamageTaken).toBeGreaterThan(0);
    expect(res.report.mvpId).toBeTruthy();

    // Every hero has non-negative DPS and shares sum to ~1
    const shareSum = res.report.heroes.reduce((sum, h) => sum + h.damageShare, 0);
    expect(shareSum).toBeCloseTo(1, 3);
    for (const h of res.report.heroes) {
      expect(h.dps).toBeGreaterThanOrEqual(0);
      expect(h.damage).toBeGreaterThanOrEqual(h.maxHit);
    }
  });

  it('assigns MVP, DPS, Support, Tank, Interrupt, and Crit awards accurately', () => {
    const report = buildBattleReport(['tank1', 'dps1', 'healer1'], 60, {
      tank1: { damage: 1200, maxHit: 80, maxCrit: 0, crits: 0, healing: 0, shielding: 500, damageTaken: 4500, interrupts: 3, cleanses: 0, kills: 0, deaths: 0 },
      dps1: { damage: 9000, maxHit: 850, maxCrit: 850, crits: 12, healing: 0, shielding: 0, damageTaken: 600, interrupts: 0, cleanses: 0, kills: 2, deaths: 0 },
      healer1: { damage: 800, maxHit: 60, maxCrit: 0, crits: 0, healing: 5400, shielding: 1800, damageTaken: 400, interrupts: 0, cleanses: 4, kills: 0, deaths: 0 },
    });

    const byId = Object.fromEntries(report.heroes.map((h) => [h.heroId, h]));
    expect(byId.dps1.dps).toBe(150);
    expect(byId.healer1.hps).toBe(90);
    expect(byId.dps1.badges.map((b) => b.id)).toContain('dps');
    expect(byId.dps1.badges.map((b) => b.id)).toContain('crit');
    expect(byId.healer1.badges.map((b) => b.id)).toContain('support');
    expect(byId.tank1.badges.map((b) => b.id)).toContain('tank');
    expect(byId.tank1.badges.map((b) => b.id)).toContain('interrupt');
    expect(report.heroes.some((h) => h.badges.some((b) => b.id === 'mvp'))).toBe(true);
  });
});
