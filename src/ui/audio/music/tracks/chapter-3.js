// 第三章 寒霜雪原:晶瑩剔透。帶回音的鐘琴琶音、高音弦樂,後半由弦樂唱出冰冷的旋律。
// 長笛像風聲在沒有旋律的段落飄過,沙鈴像雪橇鈴。緊張時加入銅管與定音鼓。升 F 小調,120 bpm,32 小節。原創旋律。

import { MINOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine, cycle } from './arrange.js';

const FS3 = 185;
const LOW = -12;

const A = [C.i, C.bVII, C.bVI, C.bVII, C.i, C.iv, C.bVI, C.V];
const B = [C.bVI, C.bIII, C.bVII, C.i, C.iv, C.i, C.iiDim, C.V];

const CHIME = [[0, 0, 2], [2, 2, 2], [4, 4, 2], [6, 2, 2], [8, 3, 2], [10, 5, 2], [12, 4, 2], [14, 2, 2, 0.7]];
const CHIME_SLOW = [[0, 2, 4], [4, 4, 4], [8, 5, 4], [12, 3, 4, 0.7]];
const CHIME_FALL = [[0, 5, 2], [2, 4, 2], [4, 2, 2], [6, 3, 2], [8, 1, 4], [12, 2, 4, 0.7]];
const FAST = [CHIME, CHIME, CHIME_FALL, CHIME_SLOW];
const SLOW = [CHIME_SLOW, CHIME_FALL];

const RHYTHMS = {
  shaker: {
    main: [[0, 0, 1], [2, 0, 1, 0.4], [4, 0, 1, 0.7], [6, 0, 1, 0.4], [8, 0, 1], [10, 0, 1, 0.4], [12, 0, 1, 0.7], [14, 0, 1, 0.5]],
    alt: [[0, 0, 1], [3, 0, 1, 0.4], [4, 0, 1, 0.7], [8, 0, 1], [11, 0, 1, 0.4], [12, 0, 1, 0.7], [13, 0, 1, 0.4], [14, 0, 1, 0.6]],
    sections: [1, 3],
  },
  drum: {
    main: [[0, -8, 1], [10, -8, 1, 0.6]],
    alt: [[0, -8, 1], [7, -8, 1, 0.5], [10, -8, 1, 0.7]],
    fill: [[0, -8, 1], [8, -1, 1, 0.5], [10, -3, 1, 0.6], [12, -8, 1, 0.8], [14, -8, 1, 0.9]],
  },
  swell: { main: [], fill: [[4, 0, 12]] },
};
const TIMPANI = [[0, LOW, 2], [6, LOW, 1, 0.6], [8, LOW, 2, 0.85], [14, LOW, 1, 0.7]];

// 高音弦樂旋律(相對 F#4)
const TUNE = [
  [[0, 19, 8], [8, 17, 4], [12, 15, 4]],
  [[0, 14, 8], [8, 17, 8]],
  [[0, 15, 4], [4, 12, 4], [8, 20, 8]],
  [[0, 19, 12], [12, 22, 4]],
  [[0, 24, 8], [8, 22, 4], [12, 19, 4]],
  [[0, 20, 8], [8, 17, 8]],
  [[0, 15, 4], [4, 17, 4], [8, 20, 4], [12, 19, 4]],
  [[0, 23, 16]],
];

const lowRoot = (chord) => chord[0] - (chord[0] > 6 ? 12 : 0);

function section(progression, patterns, tune, counter = []) {
  return barsOf(progression, (chord, i) => ({
    chime: arp(chord, cycle(patterns, i), chord[0] > 6 ? 0 : 12),
    pad: hold(up(chord, 12), 16, 0, 0.6),
    bass: line([[0, lowRoot(chord) + LOW, 8, 0.8], [8, lowRoot(chord) + LOW + 7, 8, 0.6]]),
    flute: pick(counter, i),
    lead: line(pick(tune, i)),
    brass: [...hold(up(chord, 12), 4, 0, 0.75), ...hold(up(chord, 12), 2, 12, 0.6)],
    timpani: line(TIMPANI.map(([s, semi, len, vel]) => [s, semi + lowRoot(chord), len, vel])),
  }));
}

export const CHAPTER_3_TRACK = {
  id: 'chapter-3',
  bpm: 120,
  rootHz: FS3,
  loop: true,
  humanize: { time: 0.01, vel: 0.25 },
  layers: {
    chime: { instrument: 'bell', gain: 0.55, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.4, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.5, tier: 'base' },
    lead: { instrument: 'strings', gain: 0.5, tier: 'base' },
    flute: { instrument: 'flute', gain: 0.45, tier: 'base' },
    shaker: { instrument: 'shaker', gain: 0.5, tier: 'base' },
    drum: { instrument: 'taiko', gain: 0.4, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.5, tier: 'base' },
    brass: { instrument: 'brass', gain: 0.45, tier: 'intense' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, FAST, [], counterLine(A, { range: [12, 26], start: 19 })),
    ...section(A, FAST, TUNE),
    ...section(B, SLOW, [], counterLine(B, { range: [7, 24], start: 15 })),
    ...section(B, FAST, TUNE),
  ], RHYTHMS),
};
