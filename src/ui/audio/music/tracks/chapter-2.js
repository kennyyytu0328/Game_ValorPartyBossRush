// 第二章 熔岩地穴:沉重。低音銅管的節奏型、重擊定音鼓、持續的低音。
// 大太鼓與鐵砧像地底的鍛爐,弦樂在前半段鋪一條低沉的副旋律。緊張時加入合唱與更密的定音鼓。C 小調,100 bpm,32 小節。原創旋律。

import { MINOR as C, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine, cycle } from './arrange.js';

const C3 = 130.81;
const LOW = -12;

const A = [C.i, C.i, C.bVI, C.bVII, C.i, C.i, C.iv, C.V];
const B = [C.bII, C.i, C.bVI, C.v, C.bII, C.i, C.iv, C.V];

const RIFF = [[0, 0, 3], [3, 0, 3], [6, 0, 2], [8, 3, 2], [10, 0, 2], [12, -2, 4]];
const RIFF_ANSWER = [[0, 0, 3], [3, 0, 3], [6, 0, 2], [8, 3, 2], [10, 5, 2], [12, 3, 4]];
const RIFF_TURN = [[0, 0, 3], [3, 0, 3], [6, 3, 2], [8, 5, 2], [10, 3, 2], [12, 0, 2], [14, -2, 2]];
const RIFF_B = [[0, 0, 2], [2, 0, 2], [4, 3, 2], [6, 0, 2], [8, 5, 3], [11, 3, 3], [14, 1, 2]];
const BOOM = [[0, LOW, 2], [3, LOW, 2, 0.6], [8, LOW, 2, 0.9], [11, LOW, 2, 0.6]];
const BOOM_ROLL = [[0, LOW, 2], [3, LOW, 2, 0.6], [8, LOW, 1, 0.6], [10, LOW, 1, 0.7], [12, LOW, 1, 0.8], [14, LOW, 1, 0.95]];

const RHYTHMS = {
  taiko: {
    main: [[0, LOW, 2], [6, LOW, 1, 0.6], [8, LOW, 2, 0.85], [14, LOW, 1, 0.5]],
    alt: [[0, LOW, 2], [4, LOW + 5, 1, 0.5], [6, LOW, 1, 0.7], [8, LOW, 2, 0.9], [11, LOW + 5, 1, 0.55], [14, LOW, 1, 0.7]],
    fill: [[0, LOW, 2], [6, LOW, 1, 0.7], [8, LOW + 7, 1, 0.6], [9, LOW + 7, 1, 0.5], [10, LOW + 5, 1, 0.7], [11, LOW + 5, 1, 0.6], [12, LOW, 1, 0.9], [13, LOW, 1, 0.7], [14, LOW, 1, 1]],
  },
  anvil: {
    main: [[4, 24, 2, 0.8], [12, 24, 2]],
    alt: [[4, 24, 2, 0.8], [10, 27, 1, 0.5], [12, 24, 2]],
    sections: [1, 2, 3],
  },
  swell: { main: [], fill: [[4, 0, 12]] },
};
const BOOM_FAST = [[4, LOW, 1, 0.6], [6, LOW, 1, 0.65], [12, LOW, 1, 0.7], [13, LOW, 1, 0.75], [14, LOW, 1, 0.8], [15, LOW, 1, 0.9]];

// 高音銅管主題(相對 C4),只在後半段出現
const THEME = [
  [[0, 12, 6], [6, 15, 2], [8, 19, 8]],
  [[0, 20, 4], [4, 19, 4], [8, 15, 8]],
  [[0, 20, 6], [6, 22, 2], [8, 24, 8]],
  [[0, 22, 4], [4, 20, 4], [8, 19, 8]],
  [[0, 13, 6], [6, 15, 2], [8, 17, 8]],
  [[0, 15, 4], [4, 13, 4], [8, 12, 8]],
  [[0, 17, 4], [4, 20, 4], [8, 24, 8]],
  [[0, 23, 8], [8, 19, 8]],
];

function section(progression, riffs, theme, counter = []) {
  return barsOf(progression, (chord, i) => ({
    riff: line(cycle(riffs, i).map(([s, semi, len, vel]) => [s, semi + chord[0], len, vel])),
    timpani: line((i % 4 === 3 ? BOOM_ROLL : BOOM).map(([s, semi, len, vel]) => [s, semi + chord[0] - (chord[0] > 6 ? 12 : 0), len, vel])),
    bass: line([[0, chord[0] + LOW, 4], [4, chord[0] + LOW, 4, 0.8], [8, chord[0] + LOW, 4], [12, chord[0] + LOW, 4, 0.8]]),
    pad: hold(chord, 16, 0, 0.6),
    counter: pick(counter, i),
    theme: line(pick(theme, i)),
    choir: hold(up(chord, 12), 16, 0, 0.8),
    rumble: line(BOOM_FAST.map(([s, semi, len, vel]) => [s, semi + chord[0] - (chord[0] > 6 ? 12 : 0), len, vel])),
  }));
}

export const CHAPTER_2_TRACK = {
  id: 'chapter-2',
  bpm: 100,
  rootHz: C3,
  loop: true,
  humanize: { time: 0.01, vel: 0.18 },
  layers: {
    riff: { instrument: 'brass', gain: 0.55, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.7, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.6, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.35, tier: 'base' },
    theme: { instrument: 'brass', gain: 0.5, tier: 'base' },
    counter: { instrument: 'strings', gain: 0.45, tier: 'base' },
    taiko: { instrument: 'taiko', gain: 0.6, tier: 'base' },
    anvil: { instrument: 'anvil', gain: 0.45, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.5, tier: 'base' },
    choir: { instrument: 'choir', gain: 0.5, tier: 'intense' },
    rumble: { instrument: 'timpani', gain: 0.55, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, [RIFF, RIFF_ANSWER, RIFF, RIFF_TURN], []),
    ...section(B, [RIFF_B, RIFF], [], counterLine(B, { range: [3, 20], start: 13 })),
    ...section(A, [RIFF, RIFF_TURN], THEME),
    ...section(B, [RIFF_B, RIFF_B, RIFF_TURN], THEME),
  ], RHYTHMS),
};
