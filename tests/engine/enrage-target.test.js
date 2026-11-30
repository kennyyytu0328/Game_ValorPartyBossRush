import { describe, it, expect } from 'vitest';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

describe('soft enrage event', () => {
  it('is anchored on the boss so the 狂暴 text can be shown', () => {
    const sturdy = heroDef({ base: { hp: 9999999, attackInterval: 999 } });
    const { events } = run(battle({ heroes: [sturdy], boss: bossDef({ base: { hp: 9999999 } }) }), 245);
    expect(events.find((e) => e.type === 'enrage')).toMatchObject({ targetId: 'boss' });
  });
});
