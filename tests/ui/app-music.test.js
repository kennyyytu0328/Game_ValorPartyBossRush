import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp, wantsMenuMusic } from '../../src/ui/app.js';
import { startResultMusic } from '../../src/ui/screens/result.js';
import { syncBattleMusic } from '../../src/ui/screens/battle.js';
import { createNewSave } from '../../src/save/schema.js';
import { createAudio } from '../../src/ui/audio/engine.js';
import { createMusicDirector } from '../../src/ui/audio/music/director.js';
import { createSequencer } from '../../src/ui/audio/music/sequencer.js';
import { MUSIC_TRACKS } from '../../src/ui/audio/music/tracks/index.js';
import { createFakeContext } from './fake-audio.js';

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
    const music = fakeMusic();
    const storage = { loadSlot: () => ({ status: 'empty' }), saveSlot: vi.fn(), deleteSlot: vi.fn() };
    const app = createApp(document.createElement('div'), { storage, now: () => 0, music, coop: {} });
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
  it('魔王變身或暴怒(第二階段以後)整段都維持緊張', () => {
    const music = fakeMusic();
    const raged = { enemies: [{ hp: 90, maxHp: 100 }], boss: { cast: null, phase: 2 } };
    syncBattleMusic(music, { paused: false, ended: false, state: raged });
    expect(music.setIntense.mock.calls).toEqual([[true]]);
  });
});

describe('標題畫面套用最近存檔的音量', () => {
  const storageWith = (settings) => {
    const save = { ...createNewSave(0), settings: { ...createNewSave(0).settings, ...settings } };
    return { loadSlot: vi.fn((n) => (n === 1 ? { status: 'ok', save } : { status: 'empty' })), saveSlot: vi.fn(() => ({ ok: true })), deleteSlot: vi.fn() };
  };
  it('存檔聲音全關時,標題畫面點擊後也不建立音訊裝置', () => {
    const createContext = vi.fn(() => createFakeContext());
    const audio = createAudio({ createContext, now: () => 0 });
    const music = createMusicDirector({ audio, tracks: MUSIC_TRACKS, createSequencer });
    const app = createApp(document.createElement('div'), { storage: storageWith({ sound: 0, music: 0 }), now: () => 0, audio, music, coop: {} });
    app.navigate('menu');
    audio.unlock();
    expect(createContext).not.toHaveBeenCalled();
    music.dispose();
  });
  it('標題畫面用最近存檔的音樂與音效等級', () => {
    const music = fakeMusic();
    const audio = { setVolume: vi.fn() };
    createApp(document.createElement('div'), { storage: storageWith({ sound: 1, music: 3 }), now: () => 0, audio, music, coop: {} });
    expect(music.setLevel).toHaveBeenCalledWith(3);
    expect(audio.setVolume).toHaveBeenCalledWith(1);
  });
  it('沒有存檔時不改預設等級', () => {
    const music = fakeMusic();
    const storage = { loadSlot: () => ({ status: 'empty' }), saveSlot: vi.fn(), deleteSlot: vi.fn() };
    createApp(document.createElement('div'), { storage, now: () => 0, music, coop: {} });
    expect(music.setLevel).not.toHaveBeenCalled();
  });
});
