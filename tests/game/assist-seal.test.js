import { describe, it, expect } from 'vitest';
import { getAutoCastCommands } from '../../src/game/assist.js';
import { heroDef, battle } from '../fixtures.js';

describe('getAutoCastCommands with seal', () => {
  it('skips a sealed hero', () => {
    const autoSkill = { name: 's', desc: '', cooldown: 8, target: 'focus', auto: true, responds: [], effects: [], upgrades: [{}, {}] };
    const def = (id) => heroDef({ id, skills: [autoSkill, { ...autoSkill, auto: false }] });
    const s = battle({ heroes: [def('a'), def('b')] });
    const sealed = { ...s, heroes: [{ ...s.heroes[0], statuses: [{ kind: 'seal', value: 0, remaining: 5, cleansable: true }] }, s.heroes[1]] };
    expect(getAutoCastCommands(sealed)).toEqual([{ type: 'cast', heroId: 'b', skillIndex: 0 }]);
  });
});
