import { describe, it, expect } from 'vitest';
import { INSTRUMENTS } from '../../src/ui/audio/instruments.js';
import { soundErrors } from '../../src/ui/audio/voices.js';

const NAMES = ['strings', 'brass', 'timpani', 'choir', 'harp', 'lute', 'bell', 'drum', 'drone', 'bass',
  'flute', 'taiko', 'snare', 'anvil', 'shaker', 'cymbal', 'swell'];
const UNPITCHED = ['shaker', 'cymbal', 'swell'];
const SUSTAINED = ['strings', 'choir', 'drone'];
const FREQS = [55, 220, 880, 1760];
const DURS = [0.1, 0.5, 1.5, 4];
const VELS = [0.2, 0.6, 1];
const length = (def) => Math.max(...def.layers.map((l) => l.at + l.dur));
const combos = () => FREQS.flatMap((f) => DURS.flatMap((d) => VELS.map((v) => [f, d, v])));

describe('INSTRUMENTS', () => {
  it('樂器清單齊全,持續型標記正確', () => {
    expect(Object.keys(INSTRUMENTS).sort()).toEqual([...NAMES].sort());
    for (const name of NAMES) expect(INSTRUMENTS[name].sustained).toBe(SUSTAINED.includes(name));
  });
  it.each(NAMES)('%s 在 55–1760 Hz、0.1–4 秒、力度 0.2–1 的組合都通過 soundErrors', (name) => {
    for (const [f, d, v] of combos()) expect(soundErrors(INSTRUMENTS[name].voice(f, d, v))).toEqual([]);
  });
  it.each(NAMES.filter((n) => !UNPITCHED.includes(n)))('%s 音高跟著輸入走', (name) => {
    const first = (f) => INSTRUMENTS[name].voice(f, 0.5, 1).layers.find((l) => l.kind !== 'noise').freq[0];
    expect(first(440)).toBeCloseTo(first(220) * 2, 6);
  });
  it.each(NAMES)('%s 力度縮放音量,每層 gain ≤ 1', (name) => {
    const loud = INSTRUMENTS[name].voice(220, 0.5, 1);
    const soft = INSTRUMENTS[name].voice(220, 0.5, 0.5);
    loud.layers.forEach((layer, i) => {
      expect(layer.gain).toBeLessThanOrEqual(1);
      expect(soft.layers[i].gain).toBeCloseTo(layer.gain / 2, 6);
    });
  });
  it.each(NAMES)('%s 聲音長度不超過 dur + 0.6 秒的尾音', (name) => {
    for (const [f, d, v] of combos()) expect(length(INSTRUMENTS[name].voice(f, d, v))).toBeLessThanOrEqual(d + 0.6 + 1e-9);
  });
});
