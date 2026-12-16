import { describe, expect, it } from 'vitest';
import { battleSetup, isFirstAttempt, resultSetup } from '../../src/ui/screens/battle-setup.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { bossDefFromSnap, serializeState } from '../../src/net/protocol.js';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createEnemyModel } from '../../src/ui/3d/models.js';
import { createMinion } from '../../src/engine/state.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const ID = 'stone-golem';

function clearedLv30() {
  const save = createNewSave(0);
  return { ...save, teamLevel: 30, bosses: { ...save.bosses, [ID]: { ...save.bosses[ID], cleared: true } } };
}

describe('battleSetup', () => {
  it('hard params on an unlocked boss give the hard definition', () => {
    expect(battleSetup(clearedLv30(), { bossId: ID, difficulty: 'hard' }))
      .toEqual({ difficulty: 'hard', boss: resolveBossDef(BOSS_BY_ID[ID], { difficulty: 'hard', teamLevel: 30 }) });
  });

  it('hard params on a locked boss give normal', () => {
    const out = battleSetup(createNewSave(0), { bossId: ID, difficulty: 'hard' });
    expect(out.difficulty).toBe('normal');
    expect(out.boss).toBe(BOSS_BY_ID[ID]);
  });

  it('a guest takes the definition from the snapshot', () => {
    const save = clearedLv30();
    const state = createBattle(buildBattleConfig({
      save, bossId: ID, partyIds: ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'],
      inspireStacks: 0, seed: 1, difficulty: 'hard',
    }));
    const snap = serializeState(state);
    const out = battleSetup(null, { bossId: 'goblin-chief', coopMode: 'guest', initialSnap: snap });
    expect(out.boss).toBe(bossDefFromSnap(snap));
    expect(out.difficulty).toBe('hard');
  });

  it('a guest with a garbled snapshot has no boss', () => {
    expect(battleSetup(null, { coopMode: 'guest', initialSnap: null }).boss).toBeNull();
  });
});

describe('resultSetup', () => {
  it('a guest keeps the normal names and the difficulty the host reports', () => {
    const out = resultSetup(null, { bossId: ID, difficulty: 'hard', coopMode: 'guest' });
    expect(out).toEqual({ difficulty: 'hard', boss: BOSS_BY_ID[ID] });
  });

  it('a locked hard request resolves to normal', () => {
    expect(resultSetup(createNewSave(0), { bossId: ID, difficulty: 'hard' }).difficulty).toBe('normal');
  });
});

describe('resultSetup with an inherited boss id', () => {
  it('treats it as an unknown boss instead of throwing', () => {
    for (const bossId of ['constructor', '__proto__']) {
      const expected = { difficulty: 'normal', boss: undefined };
      expect(resultSetup(clearedLv30(), { bossId, difficulty: 'hard' })).toEqual(expected);
      expect(resultSetup(null, { bossId, difficulty: 'hard' })).toEqual(expected);
      expect(resultSetup(clearedLv30(), { bossId, difficulty: 'hard', coopMode: 'guest' })).toEqual(expected);
    }
  });
});

describe('battleSetup with an inherited boss id', () => {
  it('treats it as an unknown boss instead of throwing', () => {
    for (const bossId of ['constructor', '__proto__', 'toString']) {
      const expected = { difficulty: 'normal', boss: undefined };
      expect(battleSetup(clearedLv30(), { bossId, difficulty: 'hard' })).toEqual(expected);
      expect(battleSetup(null, { bossId, difficulty: 'hard' })).toEqual(expected);
    }
  });
});

describe('isFirstAttempt', () => {
  it('keys on the Normal attempts, so a first Hard attempt is never a first attempt', () => {
    const save = clearedLv30();
    save.bosses[ID] = { ...save.bosses[ID], attempts: 3, hard: { cleared: false, stars: [false, false, false], attempts: 0 } };
    expect(isFirstAttempt(save, ID, 'hard')).toBe(false);
    expect(isFirstAttempt(save, ID, 'normal')).toBe(false);
  });
});

describe('3D enemy model for a hard minion', () => {
  it('resolves a minion whose definition is a hard copy', () => {
    stubCanvas();
    try {
      const hard = resolveBossDef(BOSS_BY_ID['goblin-chief'], { difficulty: 'hard', teamLevel: 30 });
      const [minionId, def] = Object.entries(hard.minions)[0];
      expect(def).not.toBe(BOSS_BY_ID['goblin-chief'].minions[minionId]);
      const unit = createMinion(def, 'minion-1', minionId);
      expect(() => createEnemyModel(unit, 'goblin-chief')).not.toThrow();
    } finally {
      unstubCanvas();
    }
  });
});
