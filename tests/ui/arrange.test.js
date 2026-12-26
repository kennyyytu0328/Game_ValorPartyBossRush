import { describe, it, expect } from 'vitest';
import { MUSIC_TRACKS } from '../../src/ui/audio/music/tracks/index.js';
import { arrange, counterLine } from '../../src/ui/audio/music/tracks/arrange.js';
import { MINOR } from '../../src/ui/audio/music/tracks/compose.js';

const bars = (n) => Array.from({ length: n }, () => ({ lead: [{ step: 0, semi: 0, len: 4 }] }));
const steps = (bar) => bar.drum.map((ev) => ev.step);

describe('arrange', () => {
  const rhythm = { drum: { main: [[0, 0, 1]], alt: [[4, 0, 1]], fill: [[8, 0, 1]] } };
  it('主型、第 4 小節變化、第 8 小節過門', () => {
    expect(arrange(bars(8), rhythm).map(steps)).toEqual([[0], [0], [0], [4], [0], [0], [0], [8]]);
  });
  it('sections 沒列到的段落不出現', () => {
    const out = arrange(bars(16), { drum: { main: [[0, 0, 1]], sections: [1] } });
    expect(out.slice(0, 8).every((bar) => bar.drum.length === 0)).toBe(true);
    expect(out.slice(8).every((bar) => bar.drum.length === 1)).toBe(true);
  });
  it('力度在一句裡推進,不超過 1,也不改動原本的小節', () => {
    const input = bars(8);
    const vels = arrange(input, {}).map((bar) => bar.lead[0].vel);
    expect(vels[7]).toBeGreaterThan(vels[0]);
    expect(Math.max(...vels)).toBeLessThanOrEqual(1);
    expect(input[0].lead[0]).toEqual({ step: 0, semi: 0, len: 4 });
  });
});

describe('counterLine', () => {
  it('每個音都是當下和弦的音,在音域裡,而且不原地重複', () => {
    const progression = [MINOR.i, MINOR.bVI, MINOR.iv, MINOR.V];
    const line = counterLine(progression, { range: [7, 24], start: 15 });
    line.forEach((events, i) => {
      const classes = progression[i].map((s) => ((s % 12) + 12) % 12);
      for (const ev of events) {
        expect(classes).toContain(((ev.semi % 12) + 12) % 12);
        expect(ev.semi).toBeGreaterThanOrEqual(7);
        expect(ev.semi).toBeLessThanOrEqual(24);
      }
    });
    const semis = line.flat().map((ev) => ev.semi);
    semis.slice(1).forEach((s, i) => expect(s).not.toBe(semis[i]));
  });
});

describe('戰鬥曲不單調', () => {
  it.each(Object.entries(MUSIC_TRACKS.battle))('第 %s 章:連續兩小節不會完全一樣,節奏型至少三種,有人味的時間差', (_ch, track) => {
    // 只比音符,不比力度:力度每小節本來就不同,比了等於沒測
    const shape = (bar) => JSON.stringify(Object.entries(bar).map(([name, events]) => [name, events.map((ev) => [ev.step, ev.semi, ev.len])]));
    track.bars.slice(1).forEach((bar, i) => expect(shape(bar)).not.toBe(shape(track.bars[i])));
    const grooves = new Set(track.bars.map((bar) => JSON.stringify((bar.drum ?? bar.taiko).map((ev) => [ev.step, ev.semi]))));
    expect(grooves.size).toBeGreaterThanOrEqual(3);
    expect(track.humanize.time).toBeGreaterThan(0);
    expect(track.humanize.time).toBeLessThanOrEqual(0.02);
  });
});
