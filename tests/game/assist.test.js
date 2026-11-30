import { describe, it, expect } from 'vitest';
import { getAutoCastCommands } from '../../src/game/assist.js';
import { heroDef, battle } from '../fixtures.js';

const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, auto) => heroDef({ id, skills: [skill({ auto }), skill({ cooldown: 20 })] });

describe('getAutoCastCommands', () => {
  it('只自動施放 auto 的小招', () => {
    const s = battle({ heroes: [hero('a', true), hero('b', false)] });
    expect(getAutoCastCommands(s)).toEqual([{ type: 'cast', heroId: 'a', skillIndex: 0 }]);
  });
  it('冷卻中或英雄倒下時不施放', () => {
    const s = battle({ heroes: [hero('a', true), hero('c', true)] });
    const mixed = { ...s, heroes: [{ ...s.heroes[0], cooldowns: [3, 0] }, { ...s.heroes[1], hp: 0, alive: false }] };
    expect(getAutoCastCommands(mixed)).toEqual([]);
  });
});
