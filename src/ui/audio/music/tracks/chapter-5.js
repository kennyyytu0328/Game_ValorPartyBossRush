// 第五章 天空神殿:光輝。合唱鋪底、明亮的銅管號角動機、豎琴琶音。
// 緊張時加入定音鼓與全體銅管和弦。F 大調,116 bpm,32 小節。原創旋律。

import { MAJOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine, cycle } from './arrange.js';

const F3 = 174.61;
const LOW = -12;

const A = [C.I, C.IV, C.vi, C.V, C.I, C.iii, C.IV, C.V];
const B = [C.IV, C.V, C.iii, C.vi, C.ii, C.V, C.I, C.V];

const HARP_UP = [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 3, 2], [8, 4, 2], [10, 5, 2], [12, 4, 2], [14, 3, 2]];
const HARP_WAVE = [[0, 0, 3], [3, 2, 3], [6, 4, 2], [8, 3, 3], [11, 1, 3], [14, 2, 2]];
const HARP_FALL = [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 1, 2], [10, 2, 2], [12, 3, 4]];
const RISING = [HARP_UP, HARP_UP, HARP_WAVE, HARP_FALL];
const WAVING = [HARP_WAVE, HARP_FALL, HARP_WAVE, HARP_UP];

// 儀隊小鼓:後半段才加進來
const RHYTHMS = {
  snare: {
    main: [[4, 0, 1, 0.8], [7, 0, 1, 0.35], [10, 0, 1, 0.35], [12, 0, 1, 0.8], [14, 0, 1, 0.4]],
    alt: [[4, 0, 1, 0.8], [6, 0, 1, 0.35], [7, 0, 1, 0.4], [12, 0, 1, 0.8], [13, 0, 1, 0.35], [14, 0, 1, 0.45], [15, 0, 1, 0.5]],
    fill: [[4, 0, 1, 0.8], [8, 0, 1, 0.4], [9, 0, 1, 0.45], [10, 0, 1, 0.55], [11, 0, 1, 0.6], [12, 0, 1, 0.7], [13, 0, 1, 0.75], [14, 0, 1, 0.85], [15, 0, 1, 0.95]],
    sections: [1, 3],
  },
  drum: {
    main: [[0, LOW, 1], [8, LOW, 1, 0.8]],
    alt: [[0, LOW, 1], [6, LOW, 1, 0.5], [8, LOW, 1, 0.8]],
    sections: [1, 2, 3],
  },
  swell: { main: [], fill: [[4, 0, 12]] },
};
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

function section(progression, patterns, fanfare, counter = []) {
  return barsOf(progression, (chord, i) => ({
    choir: hold(up(chord, 12), 16, 0, 0.7),
    harp: arp(chord, cycle(patterns, i), chord[0] > 6 ? 0 : 12),
    bass: line([[0, lowRoot(chord) + LOW, 6], [8, lowRoot(chord) + LOW, 6, 0.8]]),
    violins: pick(counter, i),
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
  humanize: { time: 0.01, vel: 0.2 },
  layers: {
    choir: { instrument: 'choir', gain: 0.45, tier: 'base' },
    harp: { instrument: 'harp', gain: 0.55, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    fanfare: { instrument: 'brass', gain: 0.55, tier: 'base' },
    violins: { instrument: 'strings', gain: 0.5, tier: 'base' },
    snare: { instrument: 'snare', gain: 0.4, tier: 'base' },
    drum: { instrument: 'taiko', gain: 0.45, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.5, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
    tutti: { instrument: 'brass', gain: 0.4, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, RISING, [], counterLine(A, { range: [12, 28], start: 19 })),
    ...section(A, RISING, FANFARE),
    ...section(B, WAVING, [], counterLine(B, { range: [9, 26], start: 17 })),
    ...section(B, WAVING, FANFARE),
  ], RHYTHMS),
};
