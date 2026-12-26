// 主選單主題:溫暖、安靜的「家鄉小鎮 / 酒館」氣氛。豎琴琶音 + 弦樂鋪底 + 柔和低音,後半加上魯特琴旋律。
// D 大調,76 bpm,32 小節(約 100 秒)才完整重複一次。原創旋律。

import { MAJOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';

const D3 = 146.83;

const A = [C.I, C.V, C.vi, C.IV, C.I, C.V, C.IV, C.V];
const B = [C.vi, C.IV, C.I, C.V, C.vi, C.ii, C.IV, C.V];
const D = [C.IV, C.I, C.ii, C.V, C.iii, C.vi, C.ii, C.V];

const ARP_FLOW = [[0, 0, 3], [2, 1, 3], [4, 2, 3], [6, 3, 3], [8, 4, 3], [10, 3, 3], [12, 2, 3], [14, 1, 2]];
const ARP_ROCK = [[0, 0, 4], [3, 2, 3], [6, 3, 4], [8, 1, 3], [11, 2, 3], [14, 4, 2, 0.7]];
const ARP_SPARSE = [[0, 0, 6], [4, 2, 4], [8, 3, 6], [12, 2, 4, 0.7]];

// 魯特琴旋律(相對 D4,單位:步)
const TUNE_A = [
  [[0, 16, 4], [4, 14, 2], [6, 12, 2], [8, 11, 6], [14, 9, 2]],
  [[0, 11, 4], [4, 14, 4], [8, 19, 8]],
  [[0, 21, 4], [4, 19, 2], [6, 16, 2], [8, 16, 8]],
  [[0, 17, 4], [4, 16, 2], [6, 14, 2], [8, 12, 4], [12, 9, 4]],
  [[0, 12, 2], [2, 14, 2], [4, 16, 4], [8, 19, 4], [12, 16, 4]],
  [[0, 14, 6], [6, 11, 2], [8, 7, 8]],
  [[0, 9, 4], [4, 12, 4], [8, 17, 4], [12, 16, 2], [14, 14, 2]],
  [[0, 14, 12, 0.8]],
];
const TUNE_D = [
  [[0, 17, 6], [6, 16, 2], [8, 14, 4], [12, 12, 4]],
  [[0, 12, 4], [4, 16, 4], [8, 19, 6], [14, 21, 2]],
  [[0, 21, 4], [4, 17, 4], [8, 14, 8]],
  [[0, 19, 4], [4, 17, 4], [8, 14, 4], [12, 11, 4]],
  [[0, 11, 6], [6, 14, 2], [8, 16, 8]],
  [[0, 16, 4], [4, 19, 4], [8, 21, 4], [12, 24, 4]],
  [[0, 21, 6], [6, 19, 2], [8, 17, 4], [12, 16, 4]],
  [[0, 14, 16, 0.75]],
];

function section(progression, pattern, tune, padVel) {
  return barsOf(progression, (chord, i) => ({
    pad: hold(up(chord, 12), 16, 0, padVel),
    harp: arp(chord, pattern, 12),
    bass: hold([chord[0] - 12], 14, 0, 0.8),
    lute: line(pick(tune, i), 0),
  }));
}

export const MENU_TRACK = {
  id: 'menu',
  bpm: 76,
  rootHz: D3,
  loop: true,
  humanize: { time: 0.014, vel: 0.2 },
  layers: {
    pad: { instrument: 'strings', gain: 0.45, tier: 'base' },
    harp: { instrument: 'harp', gain: 0.55, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.5, tier: 'base' },
    lute: { instrument: 'lute', gain: 0.6, tier: 'base' },
  },
  bars: [
    ...section(A, ARP_SPARSE, [], 0.7),
    ...section(A, ARP_FLOW, TUNE_A, 0.8),
    ...section(B, ARP_ROCK, [], 0.9),
    ...section(D, ARP_FLOW, TUNE_D, 0.85),
  ],
};
