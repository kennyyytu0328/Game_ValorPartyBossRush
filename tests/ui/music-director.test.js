import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMusicDirector, SILENT_MUSIC } from '../../src/ui/audio/music/director.js';

const track = (id, loop = true) => ({ id, bpm: 120, rootHz: 220, loop, layers: {}, bars: [{}] });
const TRACKS = {
  menu: track('menu'),
  battle: { 1: track('b1'), 2: track('b2') },
  stingers: { win: track('win', false), lose: track('lose', false) },
  ambiences: { 1: { layers: [] }, 2: { layers: [] } },
};

function setup() {
  const channels = [];
  const loops = [];
  const sequencers = [];
  const audio = {
    setMusicVolume: vi.fn(),
    createChannel: vi.fn(() => {
      if (audio.muted) return null;
      const ch = { fadeTo: vi.fn(), dispose: vi.fn(() => { ch.disposed = true; }), disposed: false };
      channels.push(ch);
      return ch;
    }),
    startLoop: vi.fn((amb, channel) => {
      const loop = { amb, channel, stop: vi.fn() };
      loops.push(loop);
      return loop;
    }),
    muted: false,
  };
  const createSequencer = vi.fn(() => {
    const seq = {
      playing: false, track: null, channel: null, onEnd: null,
      play: vi.fn((t, ch, opts = {}) => { Object.assign(seq, { playing: true, track: t, channel: ch, onEnd: opts.onEnd }); }),
      stop: vi.fn(() => { seq.playing = false; }),
      pause: vi.fn(), resume: vi.fn(), setIntense: vi.fn(),
      isPlaying: () => seq.playing,
    };
    sequencers.push(seq);
    return seq;
  });
  const music = createMusicDirector({ audio, tracks: TRACKS, createSequencer });
  const playing = () => sequencers.filter((s) => s.playing);
  return { music, audio, channels, loops, sequencers, playing };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('createMusicDirector', () => {
  it('主選單音樂重複進入不會重播', () => {
    const t = setup();
    t.music.enterMenu();
    t.music.enterMenu();
    expect(t.sequencers).toHaveLength(1);
    expect(t.sequencers[0].track.id).toBe('menu');
    expect(t.channels[0].fadeTo).toHaveBeenCalledWith(1, 1);
  });
  it('進戰鬥時淡入戰鬥音樂與該章環境音,舊的淡出後釋放', () => {
    const t = setup();
    t.music.enterMenu();
    t.music.enterBattle(2);
    const [menuCh, battleCh] = t.channels;
    expect(menuCh.fadeTo).toHaveBeenLastCalledWith(0, 1);
    expect(t.sequencers[1].track.id).toBe('b2');
    expect(t.loops[0].amb).toBe(TRACKS.ambiences[2]);
    expect(t.loops[0].channel).toBe(battleCh);
    expect(menuCh.disposed).toBe(false);
    vi.advanceTimersByTime(1100);
    expect(menuCh.disposed).toBe(true);
    expect(t.sequencers[0].playing).toBe(false);
  });
  it('沒有音軌的章節用第一章', () => {
    const t = setup();
    t.music.enterBattle(6);
    expect(t.sequencers[0].track.id).toBe('b1');
    expect(t.loops[0].amb).toBe(TRACKS.ambiences[1]);
  });
  it('快速切換只留下一首在播', () => {
    const t = setup();
    t.music.enterMenu();
    vi.advanceTimersByTime(200);
    t.music.enterBattle(2);
    vi.advanceTimersByTime(200);
    t.music.enterMenu();
    vi.advanceTimersByTime(1500);
    expect(t.playing()).toHaveLength(1);
    expect(t.playing()[0].track.id).toBe('menu');
    expect(t.channels.filter((c) => !c.disposed)).toHaveLength(1);
    expect(t.loops[0].stop).toHaveBeenCalled();
  });
  it('勝利短曲中回地圖,短曲播完才接主選單音樂', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.playStinger('win');
    const stinger = t.sequencers[1];
    expect(stinger.track.id).toBe('win');
    expect(t.channels[0].fadeTo).toHaveBeenLastCalledWith(0, 0.4);
    t.music.enterMenu();
    expect(t.sequencers).toHaveLength(2);
    stinger.playing = false;
    stinger.onEnd();
    const menu = t.sequencers[2];
    expect(menu.track.id).toBe('menu');
    expect(t.channels[2].fadeTo).toHaveBeenCalledWith(1, 2);
  });
  it('短曲自然結束時最後的和弦淡出,不是直接切掉', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.playStinger('win');
    const stingerCh = t.channels[1];
    const stinger = t.sequencers[1];
    stinger.playing = false;
    stinger.onEnd();
    expect(stingerCh.disposed).toBe(false);
    expect(stingerCh.fadeTo).toHaveBeenLastCalledWith(0, 0.6);
    vi.advanceTimersByTime(700);
    expect(stingerCh.disposed).toBe(true);
    expect(t.playing().map((s) => s.track.id)).toEqual(['menu']);
  });
  it('短曲中進戰鬥,直接換戰鬥音樂', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.playStinger('lose');
    t.music.enterBattle(2);
    vi.advanceTimersByTime(1500);
    expect(t.playing().map((s) => s.track.id)).toEqual(['b2']);
    t.sequencers[1].onEnd?.();
    expect(t.playing().map((s) => s.track.id)).toEqual(['b2']);
  });
  it('暫停只影響戰鬥音樂,恢復後接著播', () => {
    const t = setup();
    t.music.enterMenu();
    t.music.setPaused(true);
    expect(t.sequencers[0].pause).not.toHaveBeenCalled();
    t.music.enterBattle(1);
    const battle = t.sequencers[1];
    const ch = t.channels[1];
    t.music.setPaused(true);
    t.music.setPaused(true);
    expect(battle.pause).toHaveBeenCalledTimes(1);
    expect(ch.fadeTo).toHaveBeenLastCalledWith(0, 0.15);
    t.music.setPaused(false);
    expect(battle.resume).toHaveBeenCalledTimes(1);
    expect(ch.fadeTo).toHaveBeenLastCalledWith(1, 0.3);
  });
  it('暫停中重開同一章戰鬥,音樂恢復', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.setPaused(true);
    t.music.enterBattle(1);
    expect(t.sequencers).toHaveLength(1);
    expect(t.sequencers[0].resume).toHaveBeenCalledTimes(1);
    expect(t.channels[0].fadeTo).toHaveBeenLastCalledWith(1, 0.3);
    expect(t.sequencers[0].setIntense).toHaveBeenLastCalledWith(false);
  });
  it('setIntense 只轉給戰鬥音序器,新戰鬥重設為不緊張', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.setIntense(true);
    expect(t.sequencers[0].setIntense).toHaveBeenLastCalledWith(true);
    t.music.enterMenu();
    t.music.enterBattle(2);
    expect(t.sequencers[2].setIntense).toHaveBeenLastCalledWith(false);
  });
  it('音量 0 時停掉所有計時器與環境音', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.setLevel(0);
    expect(t.audio.setMusicVolume).toHaveBeenLastCalledWith(0);
    expect(t.playing()).toHaveLength(0);
    expect(t.loops[0].stop).toHaveBeenCalled();
    expect(t.channels.every((c) => c.disposed)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('音樂從關打開時立刻播目前該播的', () => {
    const t = setup();
    t.music.setLevel(0);
    t.audio.muted = true;
    t.music.enterMenu();
    expect(t.playing()).toHaveLength(0);
    t.audio.muted = false;
    t.music.setLevel(2);
    expect(t.playing().map((s) => s.track.id)).toEqual(['menu']);
  });
  it('短曲被靜音打斷,打開後接主選單音樂', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.playStinger('win');
    t.music.setLevel(0);
    t.music.setLevel(3);
    expect(t.playing().map((s) => s.track.id)).toEqual(['menu']);
  });
  it('暫停中的戰鬥從關打開時保持暫停', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.setPaused(true);
    t.music.setLevel(0);
    t.music.setLevel(2);
    const battle = t.sequencers.at(-1);
    expect(battle.track.id).toBe('b1');
    expect(battle.pause).toHaveBeenCalled();
  });
  it('沒有 setLevel 時用預設等級 2', () => {
    const t = setup();
    t.music.enterMenu();
    expect(t.audio.setMusicVolume).not.toHaveBeenCalled();
    expect(t.playing()).toHaveLength(1);
  });
  it('dispose 停掉一切', () => {
    const t = setup();
    t.music.enterBattle(1);
    t.music.dispose();
    expect(t.playing()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('SILENT_MUSIC 什麼都不做也不丟例外', () => {
    expect(() => {
      SILENT_MUSIC.enterMenu();
      SILENT_MUSIC.enterBattle(1);
      SILENT_MUSIC.setIntense(true);
      SILENT_MUSIC.setPaused(true);
      SILENT_MUSIC.playStinger('win');
      SILENT_MUSIC.setLevel(2);
      SILENT_MUSIC.dispose();
    }).not.toThrow();
  });
});
