// 第五章 天空神殿:光輝。合唱鋪底、明亮的銅管號角動機、豎琴琶音。
// 緊張時加入定音鼓與全體銅管和弦。F 大調,116 bpm,32 小節。原創旋律。

import { MAJOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';

const F3 = 174.61;
const LOW = -12;

const A = [C.I, C.IV, C.vi, C.V, C.I, C.iii, C.IV, C.V];
const B = [C.IV, C.V, C.iii, C.vi, C.ii, C.V, C.I, C.V];

const HARP_UP = [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 3, 2], [8, 4, 2], [10, 5, 2], [12, 4, 2], [14, 3, 2]];
const HARP_WAVE = [[0, 0, 3], [3, 2, 3], [6, 4, 2], [8, 3, 3], [11, 1, 3], [14, 2, 2]];
const TIMPANI = [[0, LOW, 2], [8, LOW, 2, 0.8], [12, LOW + 7, 1, 0.6], [14, LOW + 7, 1, 0.7]];

// 銅管號角動機(相對 F4)
const FANFARE = [
  [[0, 12, 3], [3, 12, 1], [4, 16, 4], [8, 19, 8]],
  [[0, 17, 4], [4, 21, 4], [8, 24, 8]],
  [[0, 21, 6], [6, 19, 2], [8, 16, 8]],
  [[0, 19, 4], [4, 14, 4], [8, 11, 8]],
  [[0, 12, 3], [3, 12, 1], [4, 16, 4], [8, 19, 4], [12, 24, 4]],
  [[0, 23, 6], [6, 21, 2], [8, 19, 8]],
  [[0, 17, 4], [4, 21, 4], [8, 24, 4], [12, 26, 4]],
  [[0, 26, 8], [8, 23, 8]],
];

const lowRoot = (chord) => chord[0] - (chord[0] > 6 ? 12 : 0);

function section(progression, pattern, fanfare) {
  return barsOf(progression, (chord, i) => ({
    choir: hold(up(chord, 12), 16, 0, 0.7),
    harp: arp(chord, pattern, chord[0] > 6 ? 0 : 12),
    bass: line([[0, lowRoot(chord) + LOW, 6], [8, lowRoot(chord) + LOW, 6, 0.8]]),
    fanfare: line(pick(fanfare, i)),
    timpani: line(TIMPANI.map(([s, semi, len, vel]) => [s, semi + lowRoot(chord), len, vel])),
    tutti: [...hold(chord, 6, 0, 0.7), ...hold(chord, 6, 8, 0.6)],
  }));
}

export const CHAPTER_5_TRACK = {
  id: 'chapter-5',
  bpm: 116,
  rootHz: F3,
  loop: true,
  layers: {
    choir: { instrument: 'choir', gain: 0.45, tier: 'base' },
    harp: { instrument: 'harp', gain: 0.55, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    fanfare: { instrument: 'brass', gain: 0.55, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
    tutti: { instrument: 'brass', gain: 0.4, tier: 'intense' },
  },
  bars: [
    ...section(A, HARP_UP, []),
    ...section(A, HARP_UP, FANFARE),
    ...section(B, HARP_WAVE, []),
    ...section(B, HARP_WAVE, FANFARE),
  ],
};
