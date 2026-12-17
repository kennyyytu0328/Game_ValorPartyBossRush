import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createBattleView } from '../../src/ui/battle/render.js';
import { createBattle, createMinion } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { serializeState, hydrateState } from '../../src/net/protocol.js';
import { getMinionTarget, displayedMinionTarget } from '../../src/engine/targeting.js';
import { t } from '../../src/i18n/index.js';

vi.mock('../../src/ui/portrait.js', () => ({ portrait: () => document.createElement('div') }));

const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'aurora-oracle', 'star-mage'];
const EXTRAS = { speed: 1, paused: false, focusId: 'boss' };

function battle() {
  const config = buildBattleConfig({ save: createNewSave(1000), bossId: 'goblin-chief', partyIds: PARTY, inspireStacks: 0, seed: 3 });
  return createBattle(config);
}

function addMinion(state) {
  const key = Object.keys(state.boss.def.minions)[0];
  const minion = createMinion(state.boss.def.minions[key], `m${state.enemies.length}`, key);
  state.enemies.push(minion);
  return minion;
}

const marks = (view) => view.el.all((n) => typeof n.className === 'string' && n.className.split(' ').includes('minion-mark'));
const shown = (view) => marks(view).filter((n) => !n.className.includes('is-off'));

describe('displayedMinionTarget', () => {
  it('is null without minions', () => {
    expect(displayedMinionTarget(battle())).toBeNull();
  });
  it('equals getMinionTarget while a minion is alive', () => {
    const state = battle();
    addMinion(state);
    state.heroes[2].hp = 1;
    expect(displayedMinionTarget(state)).toBe(getMinionTarget(state));
    expect(displayedMinionTarget(state).id).toBe(state.heroes[2].id);
  });
  it('ignores dead minions', () => {
    const state = battle();
    addMinion(state).alive = false;
    expect(displayedMinionTarget(state)).toBeNull();
  });
});

describe('minion mark on hero cards', () => {
  beforeEach(() => stubDom());
  afterEach(() => unstubDom());

  it('shows on exactly one hero and hides when the minions die', () => {
    const state = battle();
    const minion = addMinion(state);
    state.heroes[1].hp = 1;
    const view = createBattleView({});
    view.update(state, EXTRAS);
    expect(marks(view)).toHaveLength(PARTY.length);
    expect(shown(view)).toHaveLength(1);
    expect(shown(view)[0].textContent).toBe(t('battle.minionTargeted'));
    minion.alive = false;
    view.update(state, EXTRAS);
    expect(shown(view)).toHaveLength(0);
  });

  it('works from a hydrated guest snapshot', () => {
    const state = battle();
    addMinion(state);
    state.heroes[3].hp = 1;
    const guest = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    const view = createBattleView({});
    view.update(guest, EXTRAS);
    expect(shown(view)).toHaveLength(1);
  });
});
