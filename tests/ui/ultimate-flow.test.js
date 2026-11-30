import { describe, it, expect } from 'vitest';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { SOUNDS } from '../../src/ui/audio/sounds.js';
import { VISUALS } from '../../src/ui/battle/impact-table.js';
import { createCueTracker } from '../../src/ui/battle/cues.js';
import { planCue } from '../../src/ui/battle/plan.js';
import { battle, bossDef, run } from '../fixtures.js';

const ctx = { strong: true, heroDef: (id) => HERO_BY_ID[id], abilityDef: () => undefined };

describe('大招從引擎到演出計畫', () => {
  it.each(HEROES.map((hero) => [hero.id, hero]))('%s 的大招有聲音與畫面', (_id, hero) => {
    const start = battle({ heroes: [hero], boss: bossDef({ base: { hp: 100000 } }) });
    const { state, events } = run(start, 0.2, { 0: [{ type: 'cast', heroId: hero.id, skillIndex: 1 }] });
    const cues = createCueTracker().read(events, state).filter((c) => c.kind === 'ultimate');
    expect(cues).toHaveLength(1);
    const plan = planCue(cues[0], ctx);
    expect(SOUNDS).toHaveProperty(plan.sound);
    expect(VISUALS).toHaveProperty(plan.visual.name);
    if (plan.visual.zone === 'self' || plan.visual.zone === 'target') {
      expect(plan.visual.unitIds.length).toBeGreaterThan(0);
    }
  });
});
