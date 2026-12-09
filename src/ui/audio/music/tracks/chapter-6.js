// 第六章 深海遺跡:幽深。緩慢起伏的弦樂與低音、像水滴般的豎琴琶音和鐘聲,緊張時加入定音鼓與合唱。
// D 小調,92 bpm,32 小節。原創旋律。

import { MINOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';

const D3 = 146.83;
const LOW = -12;

const A = [C.i, C.bVI, C.iv, C.v, C.i, C.bIII, C.bVII, C.v];
const B = [C.bVI, C.bVII, C.i, C.iv, C.bVI, C.iv, C.v, C.i];

// 豎琴:像一串往上浮的水泡,第二種像漣漪來回
const BUBBLES = [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 1, 2], [8, 2, 2], [10, 3, 2], [12, 2, 2], [14, 1, 2]];
const RIPPLE = [[0, 0, 3], [3, 2, 3], [6, 1, 2], [8, 0, 3], [11, 2, 3], [14, 3, 2]];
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

function section(progression, pattern, drip) {
  return barsOf(progression, (chord, i) => ({
    pad: hold(up(chord, 12), 16, 0, 0.65),
    harp: arp(chord, pattern, chord[0] > 6 ? 0 : 12),
    bass: line([[0, lowRoot(chord) + LOW, 7], [8, lowRoot(chord) + LOW, 7, 0.75]]),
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
  layers: {
    pad: { instrument: 'strings', gain: 0.35, tier: 'base' },
    harp: { instrument: 'harp', gain: 0.5, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    bell: { instrument: 'bell', gain: 0.4, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
    choir: { instrument: 'choir', gain: 0.4, tier: 'intense' },
  },
  bars: [
    ...section(A, BUBBLES, []),
    ...section(A, BUBBLES, DRIP),
    ...section(B, RIPPLE, []),
    ...section(B, RIPPLE, DRIP),
  ],
};
