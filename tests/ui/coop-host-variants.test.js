import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';
import { createCoopSession } from '../../src/net/coop.js';
import { setLang, t } from '../../src/i18n/index.js';
import { createMockPeerNetwork, flush } from '../net/coop-helpers.js';

const KNIGHT = 'shield-knight';

function variantSave() {
  const save = createNewSave(0);
  save.features = { ...save.features, skillVariants: true };
  save.heroes[KNIGHT] = { ...save.heroes[KNIGHT], unlocked: true, useVariant: true, skillLevels: [1, 1] };
  return save;
}

function setup(save, coop) {
  const storage = {
    available: true,
    loadSlot: vi.fn(() => ({ status: 'ok', save })),
    saveSlot: vi.fn(() => ({ ok: true })),
    deleteSlot: vi.fn(),
  };
  const root = document.createElement('div');
  const app = createApp(root, { storage, now: () => 0, coop });
  app.state.slot = 1;
  return { app, root };
}

const button = (root, text) => root.all((n) => n.tag === 'button' && n.textContent === text)[0];

beforeEach(() => {
  stubDom();
  vi.stubGlobal('localStorage', { setItem() {}, getItem: () => null });
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  document.documentElement = {};
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => unstubDom());

describe('co-op lobby opens with the host save variants', () => {
  it('the host button opens a room whose variantHeroIds holds the chosen, unlocked variant', async () => {
    setLang('en');
    const MockPeer = createMockPeerNetwork();
    const session = createCoopSession({ PeerClass: MockPeer });
    const { app, root } = setup(variantSave(), session);
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    await flush();
    expect(session.getState().room.variantHeroIds).toContain(KNIGHT);
  });

  it('drawing the lobby again picks up a variant chosen since the room opened', async () => {
    setLang('en');
    const MockPeer = createMockPeerNetwork();
    const session = createCoopSession({ PeerClass: MockPeer });
    const save = variantSave();
    save.heroes[KNIGHT] = { ...save.heroes[KNIGHT], useVariant: false };
    const { app, root } = setup(save, session);
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    await flush();
    expect(session.getState().room.variantHeroIds).not.toContain(KNIGHT);
    app.updateSave((s) => ({ ...s, heroes: { ...s.heroes, [KNIGHT]: { ...s.heroes[KNIGHT], useVariant: true } } }));
    app.navigate('coop');
    await flush();
    expect(session.getState().room.variantHeroIds).toContain(KNIGHT);
  });
});

function guestLobby(variantHeroIds) {
  const room = {
    code: 'ABCDE', hostId: 'h', players: [{ id: 'h', name: 'Host', color: '#fff', isHost: true }, { id: 'g', name: 'Guest', color: '#000', isHost: false }],
    bossId: 'stone-golem', partyIds: [KNIGHT, 'flame-swordsman'], assignments: {}, status: 'lobby', hostTeamLevel: 1, difficulty: 'normal',
    formationId: null, unlockedCombos: [], variantHeroIds,
  };
  const state = { role: 'guest', status: 'connected', errorText: '', myId: 'g', myName: 'Guest', isHost: false, isGuest: true, active: true, room };
  let listener = () => {};
  const base = { getState: () => state, subscribe: (fn) => { listener = fn; return () => {}; } };
  const coop = new Proxy(base, { get: (target, key) => (key in target ? target[key] : () => {}) });
  return { coop, redraw: () => listener({ type: 'roomUpdate' }) };
}

function openKnightTip(variantHeroIds) {
  setLang('en');
  const { coop, redraw } = guestLobby(variantHeroIds);
  const { app, root } = setup(createNewSave(0), coop);
  app.navigate('coop');
  root.all((n) => n.tag === 'button' && n.className.includes('coop-hero-slot'))[0].click();
  redraw();
  return root;
}

const tipText = (root) => root.all((n) => (n.className ?? '').includes('coop-hero-tip'))[0].textContent;

describe('co-op lobby hero tip for a guest', () => {
  it('shows no variant line when the host kept the original skill', () => {
    const text = tipText(openKnightTip([]));
    expect(text).not.toContain('Original:');
    expect(text).not.toContain('Variant:');
  });

  it('shows the chosen skill, and its tags, when the host picked the variant', () => {
    const root = openKnightTip([KNIGHT]);
    const text = tipText(root);
    expect(text).toContain('Variant:');
    const heading = root.all((n) => n.tag === 'strong' && n.textContent.includes('Good at'))[0].textContent;
    expect(heading).toContain('Cleanse');
  });
});

const lobbyCount = (root) => root.all((n) => (n.className ?? '') === 'coop-body')[0].children.length;

describe('co-op lobby draws once', () => {
  it('after the sync that changes the variants', async () => {
    setLang('en');
    const session = createCoopSession({ PeerClass: createMockPeerNetwork() });
    const save = variantSave();
    save.heroes[KNIGHT] = { ...save.heroes[KNIGHT], useVariant: false };
    const { app, root } = setup(save, session);
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    await flush();
    app.updateSave((s) => ({ ...s, heroes: { ...s.heroes, [KNIGHT]: { ...s.heroes[KNIGHT], useVariant: true } } }));
    app.navigate('coop');
    await flush();
    expect(session.getState().room.variantHeroIds).toContain(KNIGHT);
    expect(lobbyCount(root)).toBe(1);
  });

  it('when an outdated guest leaves, and the list comes back from the host save', async () => {
    setLang('en');
    const Net = createMockPeerNetwork();
    const session = createCoopSession({ PeerClass: Net });
    const save = variantSave();
    save.heroes[KNIGHT] = { ...save.heroes[KNIGHT], useVariant: false };
    const { app, root } = setup(save, session);
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    await flush();
    const raw = new Net();
    const conn = raw.connect(`vpbr-${session.getState().room.code}`);
    conn.on('open', () => conn.send({ type: 'hello', name: 'Old', v: 3 }));
    await flush();
    await new Promise((r) => setTimeout(r, 200));
    expect(session.getState().room.players).toHaveLength(2);
    app.updateSave((s) => ({ ...s, heroes: { ...s.heroes, [KNIGHT]: { ...s.heroes[KNIGHT], useVariant: true } } }));
    session.hostSetVariants(app.state.save);
    expect(session.getState().room.variantHeroIds).toEqual([]);
    conn.close();
    await flush();
    expect(session.getState().room.players).toHaveLength(1);
    expect(session.getState().room.variantHeroIds).toContain(KNIGHT);
    expect(lobbyCount(root)).toBe(1);
  });
});
