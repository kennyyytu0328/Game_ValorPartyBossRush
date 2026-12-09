// 第三章 寒霜雪原:晶瑩剔透。帶回音的鐘琴琶音、高音弦樂,後半由弦樂唱出冰冷的旋律。
// 緊張時加入銅管與定音鼓。升 F 小調,120 bpm,32 小節。原創旋律。

import { MINOR as C, arp, barsOf, hold, line, pick, up } from './compose.js';

const FS3 = 185;
const LOW = -12;

const A = [C.i, C.bVII, C.bVI, C.bVII, C.i, C.iv, C.bVI, C.V];
const B = [C.bVI, C.bIII, C.bVII, C.i, C.iv, C.i, C.iiDim, C.V];

const CHIME = [[0, 0, 2], [2, 2, 2], [4, 4, 2], [6, 2, 2], [8, 3, 2], [10, 5, 2], [12, 4, 2], [14, 2, 2, 0.7]];
const CHIME_SLOW = [[0, 2, 4], [4, 4, 4], [8, 5, 4], [12, 3, 4, 0.7]];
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

function section(progression, pattern, tune) {
  return barsOf(progression, (chord, i) => ({
    chime: arp(chord, pattern, chord[0] > 6 ? 0 : 12),
    pad: hold(up(chord, 12), 16, 0, 0.6),
    bass: line([[0, lowRoot(chord) + LOW, 8, 0.8], [8, lowRoot(chord) + LOW + 7, 8, 0.6]]),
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
  layers: {
    chime: { instrument: 'bell', gain: 0.55, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.4, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.5, tier: 'base' },
    lead: { instrument: 'strings', gain: 0.5, tier: 'base' },
    brass: { instrument: 'brass', gain: 0.45, tier: 'intense' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
  },
  bars: [
    ...section(A, CHIME, []),
    ...section(A, CHIME, TUNE),
    ...section(B, CHIME_SLOW, []),
    ...section(B, CHIME, TUNE),
  ],
};
