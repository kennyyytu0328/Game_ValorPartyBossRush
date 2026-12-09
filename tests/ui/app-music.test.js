import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';

function fakeMusic() {
  return {
    calls: [],
    enterMenu: vi.fn(), enterBattle: vi.fn(), setIntense: vi.fn(), setPaused: vi.fn(),
    playStinger: vi.fn(), setLevel: vi.fn(), dispose: vi.fn(),
  };
}

function setup({ settings = {} } = {}) {
  const save = { ...createNewSave(0), settings: { ...createNewSave(0).settings, ...settings } };
  const storage = { loadSlot: vi.fn(() => ({ status: 'ok', save })), saveSlot: vi.fn(() => ({ ok: true })), deleteSlot: vi.fn() };
  const root = document.createElement('div');
  const music = fakeMusic();
  const app = createApp(root, { storage, now: () => 0, music, coop: {} });
  return { app, music };
}

beforeEach(() => stubDom());
afterEach(() => unstubDom());

describe('app 與音樂', () => {
  it('app.music 是傳進來的音樂總監', () => {
    const { app, music } = setup();
    expect(app.music).toBe(music);
  });
  it('開檔時套用音樂等級', () => {
    const { app, music } = setup({ settings: { music: 1 } });
    app.openSlot(1, 'settings');
    expect(music.setLevel).toHaveBeenCalledWith(1);
  });
  it('改設定存檔時套用音樂等級', () => {
    const { app, music } = setup();
    app.openSlot(1, 'settings');
    app.updateSave((save) => ({ ...save, settings: { ...save.settings, music: 3 } }));
    expect(music.setLevel).toHaveBeenLastCalledWith(3);
  });
});
