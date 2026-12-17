import { describe, it, expect } from 'vitest';
import { MUSIC_TRACKS } from '../../src/ui/audio/music/tracks/index.js';
import { INSTRUMENTS } from '../../src/ui/audio/instruments.js';
import { soundErrors } from '../../src/ui/audio/voices.js';
import { renderedNotes, trackErrors } from './track-check.js';

const all = () => [
  ['menu', MUSIC_TRACKS.menu],
  ...Object.entries(MUSIC_TRACKS.battle).map(([ch, t]) => [`battle ${ch}`, t]),
  ...Object.entries(MUSIC_TRACKS.stingers).map(([k, t]) => [`stinger ${k}`, t]),
];
const loops = () => all().filter(([, t]) => t.loop);
const stingers = () => all().filter(([, t]) => !t.loop);

describe('MUSIC_TRACKS', () => {
  it('有主選單與勝負短曲', () => {
    expect(MUSIC_TRACKS.menu).toBeDefined();
    expect(MUSIC_TRACKS.stingers.win).toBeDefined();
    expect(MUSIC_TRACKS.stingers.lose).toBeDefined();
  });
  it.each(all())('每首曲子的資料合法:%s', (_name, track) => { expect(trackErrors(track)).toEqual([]); });
  it.each(loops())('循環曲至少 32 小節:%s', (_name, track) => { expect(track.bars.length).toBeGreaterThanOrEqual(32); });
  it.each(stingers())('短曲不循環,長度 2–4 秒:%s', (_name, track) => {
    const end = Math.max(...renderedNotes(track).map((n) => n.end));
    expect(end).toBeGreaterThanOrEqual(2);
    expect(end).toBeLessThanOrEqual(4);
  });
  it.each(all())('每個音符的實際音色都通過 soundErrors:%s', (_name, track) => {
    for (const n of renderedNotes(track)) expect(soundErrors(INSTRUMENTS[n.instrument].voice(n.freq, n.dur, n.vel))).toEqual([]);
  });
  it.each([1, 2, 3, 4, 5, 6, 7])('第 %i 章有戰鬥曲', (ch) => { expect(MUSIC_TRACKS.battle[ch]).toBeDefined(); });
  it.each(Object.entries(MUSIC_TRACKS.battle))('戰鬥曲至少有一層 intense,而且真的有音:第 %s 章', (_ch, track) => {
    const notes = renderedNotes(track);
    expect(notes.some((n) => n.tier === 'intense')).toBe(true);
    expect(notes.some((n) => n.tier === 'base')).toBe(true);
  });
  it.each([1, 2, 3, 4, 5, 6, 7])('每章都有環境音,總音量 ≤ 0.3:第 %i 章', (ch) => {
    const amb = MUSIC_TRACKS.ambiences[ch];
    expect(amb.layers.length).toBeGreaterThan(0);
    expect(amb.layers.reduce((sum, l) => sum + l.gain, 0)).toBeLessThanOrEqual(0.3);
    for (const l of amb.layers) {
      expect(['lowpass', 'highpass', 'bandpass']).toContain(l.filter);
      expect(l.cutoff).toBeGreaterThanOrEqual(20);
      expect(l.cutoff).toBeLessThanOrEqual(12000);
      expect(l.q).toBeGreaterThan(0);
      expect(l.gain).toBeGreaterThan(0);
      expect(l.lfoHz).toBeGreaterThan(0);
      expect(l.lfoHz).toBeLessThanOrEqual(2);
      expect(l.lfoDepth).toBeGreaterThan(0);
      expect(l.lfoDepth).toBeLessThan(1);
    }
  });
  it('主選單沒有打擊樂', () => {
    const used = Object.values(MUSIC_TRACKS.menu.layers).map((l) => l.instrument);
    expect(used).not.toContain('drum');
    expect(used).not.toContain('timpani');
  });
});
