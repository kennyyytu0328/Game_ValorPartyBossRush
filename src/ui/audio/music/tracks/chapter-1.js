// 第一章 迷霧森林:林地氣氛。魯特琴撥弦琶音、柔和弦樂、輕手鼓,豎琴唱旋律。
// 長笛在沒有豎琴旋律的段落對唱,手鼓與沙鈴每句有變化和過門。緊張時(魔王血少或施法)加入銅管和定音鼓。E 小調,112 bpm,32 小節。原創旋律。

import { MINOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine, cycle } from './arrange.js';

const E3 = 164.81;
const DRUM = -10;
const LOW = -12;

const A = [C.i, C.bVI, C.bIII, C.bVII, C.i, C.bVI, C.iv, C.V];
const B = [C.iv, C.i, C.bVII, C.bIII, C.bVI, C.iv, C.V, C.V];

const PLUCK_RUN = [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 1, 2], [8, 3, 2], [10, 2, 2], [12, 1, 2], [14, 2, 2]];
const PLUCK_SKIP = [[0, 0, 3], [3, 2, 3], [6, 3, 2], [8, 1, 3], [11, 2, 3], [14, 4, 2]];
const PLUCK_TURN = [[0, 0, 2], [2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 3, 1], [9, 4, 1], [10, 2, 2], [12, 1, 4]];
const RUNS = [PLUCK_RUN, PLUCK_SKIP, PLUCK_RUN, PLUCK_TURN];
const SKIPS = [PLUCK_SKIP, PLUCK_RUN, PLUCK_SKIP, PLUCK_TURN];

const RHYTHMS = {
  drum: {
    main: [[0, DRUM, 1], [6, DRUM, 1, 0.5], [8, DRUM, 1, 0.8], [11, DRUM, 1, 0.45], [14, DRUM, 1, 0.6]],
    alt: [[0, DRUM, 1], [3, DRUM, 1, 0.5], [6, DRUM, 1, 0.7], [10, DRUM, 1, 0.8], [13, DRUM + 5, 1, 0.5], [14, DRUM + 5, 1, 0.6]],
    fill: [[0, DRUM, 1], [6, DRUM, 1, 0.6], [8, DRUM + 7, 1, 0.6], [10, DRUM + 5, 1, 0.7], [12, DRUM + 3, 1, 0.8], [13, DRUM + 3, 1, 0.6], [14, DRUM, 1, 0.9], [15, DRUM, 1, 0.7]],
  },
  shaker: {
    main: [[2, 0, 1, 0.5], [4, 0, 1], [6, 0, 1, 0.5], [10, 0, 1, 0.5], [12, 0, 1], [14, 0, 1, 0.6]],
    alt: [[2, 0, 1, 0.5], [4, 0, 1], [7, 0, 1, 0.5], [9, 0, 1, 0.4], [12, 0, 1], [13, 0, 1, 0.4], [14, 0, 1, 0.6]],
    sections: [1, 2, 3],
  },
  swell: { main: [], fill: [[8, 0, 8]] },
};
const TIMPANI_DRIVE = [[0, LOW, 2], [8, LOW, 2, 0.8], [12, LOW, 1, 0.6], [14, LOW, 1, 0.75]];

// 豎琴旋律(相對 E4)
const TUNE_A = [
  [[0, 19, 4], [4, 17, 2], [6, 15, 2], [8, 14, 6], [14, 12, 2]],
  [[0, 12, 4], [4, 15, 4], [8, 20, 8]],
  [[0, 19, 6], [6, 17, 2], [8, 15, 4], [12, 14, 4]],
  [[0, 14, 4], [4, 17, 4], [8, 22, 6], [14, 20, 2]],
  [[0, 19, 4], [4, 22, 4], [8, 24, 6], [14, 22, 2]],
  [[0, 20, 4], [4, 19, 2], [6, 17, 2], [8, 15, 8]],
  [[0, 17, 4], [4, 20, 4], [8, 24, 4], [12, 22, 4]],
  [[0, 23, 8], [8, 19, 8]],
];
const TUNE_B = [
  [[0, 17, 6], [6, 20, 2], [8, 24, 8]],
  [[0, 22, 4], [4, 19, 4], [8, 15, 8]],
  [[0, 14, 4], [4, 17, 4], [8, 22, 4], [12, 26, 4]],
  [[0, 27, 6], [6, 26, 2], [8, 22, 8]],
  [[0, 24, 4], [4, 20, 4], [8, 15, 4], [12, 20, 4]],
  [[0, 17, 6], [6, 20, 2], [8, 24, 8]],
  [[0, 23, 4], [4, 26, 4], [8, 23, 4], [12, 19, 4]],
  [[0, 23, 16, 0.8]],
];

function section(progression, patterns, tune, counter = []) {
  return barsOf(progression, (chord, i) => ({
    pluck: arp(chord, cycle(patterns, i), chord[0] > 6 ? 0 : 12),
    pad: hold(up(chord, 12), 16, 0, 0.7),
    bass: line([[0, chord[0] + LOW, 6], [8, chord[0] + LOW, 6, 0.8]]),
    flute: pick(counter, i),
    melody: line(pick(tune, i)),
    brass: [...hold(up(chord, 12), 3, 0, 0.8), ...hold(up(chord, 12), 3, 8, 0.7)],
    timpani: line(TIMPANI_DRIVE.map(([s, semi, len, vel]) => [s, semi + chord[0] - (chord[0] > 6 ? 12 : 0), len, vel])),
  }));
}

export const CHAPTER_1_TRACK = {
  id: 'chapter-1',
  bpm: 112,
  rootHz: E3,
  loop: true,
  humanize: { time: 0.012, vel: 0.22 },
  layers: {
    pluck: { instrument: 'lute', gain: 0.6, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.4, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    drum: { instrument: 'drum', gain: 0.45, tier: 'base' },
    melody: { instrument: 'harp', gain: 0.6, tier: 'base' },
    flute: { instrument: 'flute', gain: 0.5, tier: 'base' },
    shaker: { instrument: 'shaker', gain: 0.5, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.45, tier: 'base' },
    brass: { instrument: 'brass', gain: 0.5, tier: 'intense' },
    timpani: { instrument: 'timpani', gain: 0.55, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, RUNS, [], counterLine(A)),
    ...section(A, RUNS, TUNE_A),
    ...section(B, SKIPS, [], counterLine(B, { range: [12, 27], start: 20 })),
    ...section(B, SKIPS, TUNE_B, counterLine(B, { range: [3, 15], start: 8 })),
  ], RHYTHMS),
};
