import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createBattleView, statusLabel } from '../../src/ui/battle/render.js';
import { plagueCardState } from '../../src/ui/battle/plague-view.js';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { serializeState, hydrateState } from '../../src/net/protocol.js';
import { nextPlagueTarget } from '../../src/engine/plague.js';
import { STYLESHEETS } from '../../tools/bundle.mjs';
import { t } from '../../src/i18n/index.js';

vi.mock('../../src/ui/portrait.js', () => ({ portrait: () => document.createElement('div') }));

const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'aurora-oracle', 'star-mage'];
const EXTRAS = { speed: 1, paused: false, focusId: 'boss' };
const EVERY = 6;

const plague = (spreadTimer, extra = {}) => ({
  kind: 'plague', value: 0.25, remaining: 0, cleansable: true, sourceAtk: 400, sourceId: 'boss', damageType: 'magic',
  spreadEvery: EVERY, spreadTimer, growth: 1.25, generation: 0, ...extra,
});

function battle() {
  return createBattle(buildBattleConfig({ save: createNewSave(1000), bossId: 'plague-matron', partyIds: PARTY, inspireStacks: 0, seed: 3 }));
}

const byClass = (view, cls) => view.el.all((n) => typeof n.className === 'string' && n.className.split(' ').includes(cls));
const shown = (view, cls) => byClass(view, cls).filter((n) => !n.className.includes('is-off'));
const heroCards = (view) => byClass(view, 'hero-card');
const unitOf = (card) => card.attrs['data-unit'];
const cardsShowing = (view, cls) => heroCards(view).filter((card) => shown({ el: card }, cls).length > 0).map(unitOf);
const progressOf = (node) => node.style.props['--plague-progress'];

describe('plagueCardState', () => {
  it('reads progress from the timer and marks the next target', () => {
    const state = battle();
    state.heroes[0].statuses.push(plague(3));
    state.heroes[2].hp = 1;
    expect(plagueCardState(state.heroes[0], state)).toEqual({ infected: true, progress: 0.5, next: false });
    expect(plagueCardState(state.heroes[2], state)).toEqual({ infected: false, progress: 0, next: true });
    expect(nextPlagueTarget(state).id).toBe(state.heroes[2].id);
  });
  it('shows nothing on a dead infected hero', () => {
    const state = battle();
    state.heroes[0].statuses.push(plague(3));
    state.heroes[0].alive = false;
    state.heroes[0].hp = 0;
    expect(plagueCardState(state.heroes[0], state)).toEqual({ infected: false, progress: 0, next: false });
  });
});

describe('plague on hero cards', () => {
  beforeEach(() => stubDom());
  afterEach(() => unstubDom());

  it('draws the ring on the carrier and the mark on the next target only', () => {
    const state = battle();
    state.heroes[0].statuses.push(plague(3));
    state.heroes[3].hp = 1;
    const view = createBattleView({});
    view.update(state, EXTRAS);
    expect(byClass(view, 'plague-ring')).toHaveLength(PARTY.length);
    expect(shown(view, 'plague-ring')).toHaveLength(1);
    expect(Number(progressOf(shown(view, 'plague-ring')[0]))).toBeCloseTo(0.5);
    expect(shown(view, 'plague-ring')[0].textContent).toBe('');
    expect(shown(view, 'plague-next')).toHaveLength(1);
    expect(shown(view, 'plague-next')[0].textContent).toBe(t('battle.plagueNext'));
    state.heroes[0].statuses = [];
    view.update(state, EXTRAS);
    expect(shown(view, 'plague-ring')).toHaveLength(0);
    expect(shown(view, 'plague-next')).toHaveLength(0);
  });

  it('shows no ring on a dead infected hero', () => {
    const state = battle();
    state.heroes[0].statuses.push(plague(3));
    state.heroes[0].alive = false;
    state.heroes[0].hp = 0;
    const view = createBattleView({});
    view.update(state, EXTRAS);
    expect(shown(view, 'plague-ring')).toHaveLength(0);
    expect(shown(view, 'plague-next')).toHaveLength(0);
  });

  it('keeps every plague field through the co-op round trip and renders the guest the same', () => {
    const state = battle();
    state.heroes[1].statuses.push(plague(1.5, { generation: 2, value: 0.39 }));
    state.heroes[4].hp = 1;
    const guest = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    expect(guest.heroes[1].statuses[0]).toEqual(state.heroes[1].statuses[0]);
    const host = createBattleView({});
    host.update(state, EXTRAS);
    const remote = createBattleView({});
    remote.update(guest, EXTRAS);
    expect(progressOf(shown(remote, 'plague-ring')[0])).toBe(progressOf(shown(host, 'plague-ring')[0]));
    expect(Number(progressOf(shown(remote, 'plague-ring')[0]))).toBeCloseTo(0.75);
    expect(cardsShowing(host, 'plague-next')).toEqual([state.heroes[4].id]); // the weakest uninfected hero carries the next mark
    expect(cardsShowing(remote, 'plague-next')).toEqual(cardsShowing(host, 'plague-next'));
    expect(cardsShowing(host, 'plague-ring')).toEqual([state.heroes[1].id]);
    expect(cardsShowing(remote, 'plague-ring')).toEqual(cardsShowing(host, 'plague-ring'));
  });

  it('labels the status chip', () => {
    expect(statusLabel('plague')).toBe(t('battle.status.plague'));
    expect(statusLabel('plague')).not.toBe('?');
  });
});

describe('plague styles', () => {
  it('plague.css is part of the bundle, before phone.css', () => {
    expect(STYLESHEETS).toContain('styles/plague.css');
    expect(STYLESHEETS.indexOf('styles/plague.css')).toBeLessThan(STYLESHEETS.indexOf('styles/phone.css'));
  });
});
