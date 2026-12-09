import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp, wantsMenuMusic } from '../../src/ui/app.js';
import { startResultMusic } from '../../src/ui/screens/result.js';
import { syncBattleMusic } from '../../src/ui/screens/battle.js';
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

describe('換畫面時的音樂', () => {
  it.each(['menu', 'map', 'party', 'heroes', 'settings', 'bossInfo', 'coop'])('非戰鬥畫面都進主選單音樂:%s', (screen) => {
    expect(wantsMenuMusic(screen)).toBe(true);
  });
  it.each(['battle', 'result'])('%s 自己決定音樂', (screen) => { expect(wantsMenuMusic(screen)).toBe(false); });
  it('navigate 到主選單與設定時呼叫 enterMenu', () => {
    const { app, music } = setup();
    app.navigate('menu');
    expect(music.enterMenu).toHaveBeenCalledTimes(1);
    app.openSlot(1, 'settings');
    expect(music.enterMenu).toHaveBeenCalledTimes(2);
  });
  it('沒有存檔時用預設音量播主選單音樂', () => {
    const { app, music } = setup();
    app.navigate('menu');
    expect(music.enterMenu).toHaveBeenCalled();
    expect(music.setLevel).not.toHaveBeenCalled();
  });
});

describe('結果畫面的音樂', () => {
  const result = (outcome) => ({ outcome });
  it('結果畫面依勝負播短曲', () => {
    const music = fakeMusic();
    startResultMusic(music, true, { result: result('win') });
    startResultMusic(music, true, { result: result('lose') });
    expect(music.playStinger.mock.calls).toEqual([['win'], ['lose']]);
  });
  it('合作客人結果畫面也有短曲', () => {
    const music = fakeMusic();
    startResultMusic(music, true, { coopMode: 'guest', summary: null, result: result('win') });
    expect(music.playStinger).toHaveBeenCalledWith('win');
  });
  it('結果參數不完整時回主選單音樂', () => {
    const music = fakeMusic();
    startResultMusic(music, false, {});
    startResultMusic(music, true, { result: null });
    expect(music.enterMenu).toHaveBeenCalledTimes(2);
    expect(music.playStinger).not.toHaveBeenCalled();
  });
});

describe('戰鬥畫面的音樂', () => {
  const boss = (hp, cast = null) => ({ enemies: [{ hp, maxHp: 100 }], boss: { cast } });
  it('暫停或結束時暫停戰鬥音樂', () => {
    const music = fakeMusic();
    syncBattleMusic(music, { paused: true, ended: false, state: boss(100) });
    syncBattleMusic(music, { paused: false, ended: true, state: boss(100) });
    syncBattleMusic(music, { paused: false, ended: false, state: boss(100) });
    expect(music.setPaused.mock.calls).toEqual([[true], [true], [false]]);
  });
  it('魔王血少或施法時變緊張', () => {
    const music = fakeMusic();
    syncBattleMusic(music, { paused: false, ended: false, state: boss(30) });
    syncBattleMusic(music, { paused: false, ended: false, state: boss(80, { remaining: 1, total: 2 }) });
    syncBattleMusic(music, { paused: false, ended: false, state: boss(80) });
    expect(music.setIntense.mock.calls).toEqual([[true], [true], [false]]);
  });
});
