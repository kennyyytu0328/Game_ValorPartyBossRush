import {
  afterAll, beforeAll, describe, expect, it, vi,
} from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

// A renderer with no GPU behind it: enough surface for createBattleScene to build and sync its scene.
vi.mock('../../src/ui/3d/vendor/three-slim.js', async (importOriginal) => {
  const actual = await importOriginal();
  class FakeRenderer {
    constructor() {
      this.shadowMap = {};
      this.info = { render: { calls: 0, triangles: 0 } };
      this.domElement = {
        style: {},
        addEventListener() {},
        removeEventListener() {},
        remove() {},
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
      };
    }

    getContext() { return {}; }

    setPixelRatio() {}

    setSize() {}

    render() {}

    dispose() {}

    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const BOSS_ID = 'stone-golem';
const HERO_IDS = ['shield-knight', 'dawn-priest'];

let createBattleScene;
let state;

beforeAll(async () => {
  stubCanvas();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  ({ createBattleScene } = await import('../../src/ui/3d/battle-scene.js'));
  const { createBattle } = await import('../../src/engine/state.js');
  const { BOSS_BY_ID } = await import('../../src/data/bosses.js');
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  state = createBattle({
    seed: 1,
    boss: BOSS_BY_ID[BOSS_ID],
    heroes: HERO_IDS.map((id) => ({ def: HERO_BY_ID[id], maxHp: HERO_BY_ID[id].base.hp, atk: HERO_BY_ID[id].base.atk })),
  });
});

afterAll(() => { unstubCanvas(); });

describe('battle scene smoke (no WebGL)', () => {
  it('builds, adds a boss and heroes on the first sync, and disposes', () => {
    const container = { prepend() {}, clientWidth: 960, clientHeight: 540 };
    const battle = createBattleScene({ container, bossId: BOSS_ID });
    expect(battle.active).toBe(true);
    expect(() => battle.syncState(state, { focusId: 'boss', bossTargetId: state.heroes[0].id })).not.toThrow();
    expect(() => battle.dispose()).not.toThrow();
  });
});
