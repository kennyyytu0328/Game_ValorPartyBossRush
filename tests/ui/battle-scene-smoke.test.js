import {
  afterAll, beforeAll, describe, expect, it, vi,
} from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

// Every scene the fake renderer was asked to draw, and the animation-frame callbacks the scene queued.
const renderedScenes = [];
const queuedFrames = [];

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

    render(scene) { renderedScenes.push(scene); }

    dispose() {}

    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const BOSS_ID = 'goblin-chief';
const MINION_ID = 'goblin';
const FRAME_MS = 16;
const HERO_IDS = ['shield-knight', 'dawn-priest'];

let createBattleScene;
let state;

beforeAll(async () => {
  stubCanvas();
  vi.stubGlobal('requestAnimationFrame', (callback) => queuedFrames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  ({ createBattleScene } = await import('../../src/ui/3d/battle-scene.js'));
  const { createBattle, createMinion } = await import('../../src/engine/state.js');
  const { BOSS_BY_ID } = await import('../../src/data/bosses.js');
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  state = createBattle({
    seed: 1,
    boss: BOSS_BY_ID[BOSS_ID],
    heroes: HERO_IDS.map((id) => ({ def: HERO_BY_ID[id], maxHp: HERO_BY_ID[id].base.hp, atk: HERO_BY_ID[id].base.atk })),
  });
  state.enemies.push(createMinion(BOSS_BY_ID[BOSS_ID].minions[MINION_ID], 'minion-1'));
});

afterAll(() => { unstubCanvas(); });

// A unit's root is the scene child that carries the shared base ring.
const unitRoots = (scene) => scene.children.filter((node) => node.children.some((child) => child.userData.sharedOverlay));

function runFrame() {
  const callback = queuedFrames.shift();
  callback(performance.now() + FRAME_MS);
}

describe('battle scene smoke (no WebGL)', () => {
  it('builds, adds the boss, the heroes and the minion on the first sync, draws frames, and disposes', () => {
    const container = { prepend() {}, clientWidth: 960, clientHeight: 540 };
    const battle = createBattleScene({ container, bossId: BOSS_ID });
    expect(battle.active).toBe(true);
    runFrame();
    const scene = renderedScenes.at(-1);
    expect(unitRoots(scene)).toHaveLength(0);

    expect(() => battle.syncState(state, { focusId: 'boss', bossTargetId: state.heroes[0].id })).not.toThrow();
    expect(unitRoots(scene)).toHaveLength(1 + HERO_IDS.length + 1);

    expect(() => battle.setPhase(2)).not.toThrow();

    const drawn = renderedScenes.length;
    expect(() => runFrame()).not.toThrow();
    expect(renderedScenes).toHaveLength(drawn + 1);
    expect(unitRoots(renderedScenes.at(-1))).toHaveLength(1 + HERO_IDS.length + 1);
    expect(() => battle.dispose()).not.toThrow();
  });
});
