// 第六章 深海遺跡:幽深。緩慢起伏的弦樂與低音、像水滴般的豎琴琶音和鐘聲,長笛與悶悶的大鼓像遠處的潮聲,緊張時加入定音鼓與合唱。
// D 小調,92 bpm,32 小節。原創旋律。

import { MINOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine, cycle } from './arrange.js';

const D3 = 146.83;
const LOW = -12;

const A = [C.i, C.bVI, C.iv, C.v, C.i, C.bIII, C.bVII, C.v];
const B = [C.bVI, C.bVII, C.i, C.iv, C.bVI, C.iv, C.v, C.i];

// 豎琴:像一串往上浮的水泡,第二種像漣漪來回
const BUBBLES = [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 1, 2], [8, 2, 2], [10, 3, 2], [12, 2, 2], [14, 1, 2]];
const RIPPLE = [[0, 0, 3], [3, 2, 3], [6, 1, 2], [8, 0, 3], [11, 2, 3], [14, 3, 2]];
const DROPLETS = [[0, 3, 3], [3, 1, 3], [6, 4, 4], [10, 2, 2], [12, 0, 4]];
const RISING = [BUBBLES, BUBBLES, RIPPLE, DROPLETS];
const DRIFTING = [RIPPLE, DROPLETS, RIPPLE, BUBBLES];

const RHYTHMS = {
  drum: {
    main: [[0, LOW, 2, 0.9], [8, LOW, 1, 0.45]],
    alt: [[0, LOW, 2, 0.9], [6, LOW, 1, 0.4], [11, LOW, 1, 0.5]],
    fill: [[0, LOW, 2, 0.9], [8, LOW + 7, 1, 0.5], [10, LOW + 5, 1, 0.55], [12, LOW + 3, 1, 0.65], [14, LOW, 1, 0.8]],
  },
  shaker: { main: [[4, 0, 2, 0.6], [12, 0, 2, 0.8]], alt: [[4, 0, 2, 0.6], [10, 0, 1, 0.4], [12, 0, 2, 0.8]], sections: [1, 3] },
  swell: { main: [], alt: [[8, 0, 8, 0.6]], fill: [[2, 0, 14]] },
};
const TIMPANI = [[0, LOW, 2], [10, LOW, 2, 0.7], [14, LOW + 7, 1, 0.6]];

// 鐘聲旋律(相對 D4):緩慢下沉的線條,像光從水面慢慢落下
const DRIP = [
  [[0, 12, 4], [6, 10, 2], [8, 7, 8]],
  [[0, 8, 6], [8, 7, 8]],
  [[0, 5, 4], [4, 7, 4], [8, 10, 8]],
  [[0, 14, 8], [8, 12, 8]],
  [[0, 12, 4], [6, 10, 2], [8, 7, 4], [12, 3, 4]],
  [[0, 5, 8], [8, 7, 8]],
  [[0, 10, 4], [4, 12, 4], [8, 14, 4], [12, 12, 4]],
  [[0, 7, 16]],
];

const lowRoot = (chord) => chord[0] - (chord[0] > 6 ? 12 : 0);

function section(progression, patterns, drip, counter = []) {
  return barsOf(progression, (chord, i) => ({
    pad: hold(up(chord, 12), 16, 0, 0.65),
    harp: arp(chord, cycle(patterns, i), chord[0] > 6 ? 0 : 12),
    bass: line([[0, lowRoot(chord) + LOW, 7], [8, lowRoot(chord) + LOW, 7, 0.75]]),
    flute: pick(counter, i),
    bell: line(pick(drip, i)),
    timpani: line(TIMPANI.map(([s, semi, len, vel]) => [s, semi + lowRoot(chord), len, vel])),
    choir: hold(up(chord, 12), 16, 0, 0.7),
  }));
}

export const CHAPTER_6_TRACK = {
  id: 'chapter-6',
  bpm: 92,
  rootHz: D3,
  loop: true,
  humanize: { time: 0.014, vel: 0.22 },
  layers: {
    pad: { instrument: 'strings', gain: 0.35, tier: 'base' },
    harp: { instrument: 'harp', gain: 0.5, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    bell: { instrument: 'bell', gain: 0.4, tier: 'base' },
    flute: { instrument: 'flute', gain: 0.42, tier: 'base' },
    drum: { instrument: 'taiko', gain: 0.45, tier: 'base' },
    shaker: { instrument: 'shaker', gain: 0.45, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.55, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
    choir: { instrument: 'choir', gain: 0.4, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, RISING, [], counterLine(A, { range: [7, 24], start: 15 })),
    ...section(A, RISING, DRIP),
    ...section(B, DRIFTING, [], counterLine(B, { range: [8, 26], start: 20 })),
    ...section(B, DRIFTING, DRIP),
  ], RHYTHMS),
};
