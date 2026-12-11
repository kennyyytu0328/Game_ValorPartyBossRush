import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';
import { setLang, t } from '../../src/i18n/index.js';

let store;

function setup() {
  const save = createNewSave(0);
  const storage = {
    available: true,
    loadSlot: vi.fn(() => ({ status: 'ok', save })),
    saveSlot: vi.fn(() => ({ ok: true })),
    deleteSlot: vi.fn(),
  };
  const coop = {
    getState: () => ({ status: 'idle' }),
    subscribe: () => () => {},
    hostRoom: vi.fn(),
    joinRoom: vi.fn(),
    leave: vi.fn(),
  };
  const root = document.createElement('div');
  const app = createApp(root, { storage, now: () => 0, coop });
  return { app, root, coop };
}

const button = (root, text) => root.all((n) => n.tag === 'button' && n.textContent === text)[0];
const nameInput = (root) => root.all((n) => n.tag === 'input' && n.className.includes('coop-input') && !n.className.includes('code'))[0];

beforeEach(() => {
  stubDom();
  store = { data: {}, setItem(k, v) { this.data[k] = v; }, getItem(k) { return this.data[k] ?? null; } };
  vi.stubGlobal('localStorage', store);
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  document.documentElement = {};
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => unstubDom());

describe('co-op player name', () => {
  it('does not save the default name that was shown in the active language', () => {
    setLang('en');
    const { app, root, coop } = setup();
    app.state.slot = 1;
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    expect(coop.hostRoom.mock.calls[0][0].name).toBe(t('coop.defaultName.hero'));
    expect(Object.keys(store.data).filter((k) => k !== 'vpbr.lang')).toEqual([]);
  });

  it('saves a name the player typed', () => {
    setLang('en');
    const { app, root, coop } = setup();
    app.state.slot = 1;
    app.navigate('coop');
    nameInput(root).listeners.input({ target: { value: 'Mira' } });
    button(root, t('coop.host.button')).click();
    expect(coop.hostRoom.mock.calls[0][0].name).toBe('Mira');
    expect(Object.values(store.data)).toContain('Mira');
  });

  it.each(['勇者', 'Hero', '房主', 'Host', '隊友', 'Teammate'])('treats a saved default name %s as not typed', (legacy) => {
    store.data['vpbr_coop_name'] = legacy;
    setLang('en');
    const { app, root, coop } = setup();
    app.state.slot = 1;
    app.navigate('coop');
    button(root, t('coop.host.button')).click();
    expect(coop.hostRoom.mock.calls[0][0].name).toBe('Hero');
  });
});
