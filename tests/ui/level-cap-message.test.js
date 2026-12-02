import { describe, it, expect } from 'vitest';
import { levelCapMessage } from '../../src/ui/view-models.js';
import { createNewSave } from '../../src/save/schema.js';
import { levelCap } from '../../src/game/progression.js';

const withBoss = (cleared, level) => {
  const save = createNewSave(0);
  return {
    ...save,
    teamLevel: level ?? save.teamLevel,
    bosses: {
      ...save.bosses,
      'goblin-chief': { ...save.bosses['goblin-chief'], cleared },
      'magma-dragon': { ...save.bosses['magma-dragon'], cleared },
    },
  };
};

describe('levelCapMessage', () => {
  it('is null below the cap', () => { expect(levelCapMessage(withBoss(false, 3))).toBeNull(); });
  it('says defeating the chapter boss lifts the cap while it is not cleared', () => {
    const save = withBoss(false, 1);
    expect(levelCapMessage({ ...save, teamLevel: levelCap(save) })).toBe('打贏本章魔王可以繼續升級');
  });
  it('says the level is at its highest once the chapter boss is cleared', () => {
    const save = withBoss(true, 1);
    expect(levelCapMessage({ ...save, teamLevel: levelCap(save) })).toBe('已經是目前的最高等級');
  });
});
