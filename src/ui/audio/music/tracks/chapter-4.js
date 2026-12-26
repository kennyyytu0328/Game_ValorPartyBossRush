// 第四章 虛空深淵:詭異。低沉走音的嗡鳴、不協和的弦樂和聲、稀疏的鼓,帶回音的鐘聲飄在上面。
// 長笛遠遠地呼喚,吊鈸從黑暗裡湧出來。緊張時加入低音銅管重音與合唱。升 C 小調,104 bpm,32 小節。原創旋律。

import { barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine } from './arrange.js';

const CS3 = 138.59;
const LOW = -12;
const DRUM = -6;

// 不協和的和聲塊(相對升 C)
const H = {
  dark: [0, 3, 7], cluster: [0, 1, 7], tritone: [0, 6, 10], sink: [-1, 3, 6], lift: [1, 5, 8], hollow: [0, 7, 13],
};
const A = [H.dark, H.cluster, H.dark, H.tritone, H.dark, H.sink, H.lift, H.tritone];
const B = [H.hollow, H.sink, H.cluster, H.lift, H.hollow, H.tritone, H.sink, H.lift];

const RHYTHMS = {
  drum: {
    main: [[0, DRUM, 1], [10, DRUM, 1, 0.5]],
    alt: [[0, DRUM, 1], [7, DRUM, 1, 0.4], [10, DRUM, 1, 0.6]],
    fill: [[0, DRUM, 1], [5, DRUM, 1, 0.4], [8, DRUM + 6, 1, 0.5], [11, DRUM + 1, 1, 0.6], [13, DRUM, 1, 0.7], [14, DRUM, 1, 0.8]],
  },
  scrape: { main: [], alt: [[6, 18, 4, 0.7]], fill: [[2, 13, 4, 0.6], [12, 19, 4, 0.8]], sections: [1, 2, 3] },
  swell: { main: [], alt: [[8, 0, 8, 0.6]], fill: [[0, 0, 16]] },
};
const STABS = [[0, 0, 2], [3, 0, 2, 0.7], [6, 1, 3, 0.8]];

// 鐘聲(相對升 C4),三全音與小二度的飄忽線條
const WHISPER = [
  [[0, 19, 6], [10, 18, 6]],
  [],
  [[4, 24, 4], [8, 18, 8]],
  [[0, 13, 8]],
  [[0, 19, 4], [6, 22, 4], [12, 18, 4]],
  [],
  [[2, 25, 6], [8, 19, 8]],
  [[0, 18, 12]],
];

function section(progression, whisper, counter = []) {
  return barsOf(progression, (chord, i) => ({
    drone: hold([LOW, LOW + 7], 16, 0, 0.8),
    pad: hold(up(chord, 12), 16, 0, 0.55),
    flute: pick(counter, i),
    bell: line(pick(whisper, i)),
    stab: line(STABS.map(([s, semi, len, vel]) => [s, semi + chord[0], len, vel])),
    choir: hold(up(chord, 12), 16, 0, 0.75),
  }));
}

export const CHAPTER_4_TRACK = {
  id: 'chapter-4',
  bpm: 104,
  rootHz: CS3,
  loop: true,
  humanize: { time: 0.014, vel: 0.25 },
  layers: {
    drone: { instrument: 'drone', gain: 0.6, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.35, tier: 'base' },
    drum: { instrument: 'taiko', gain: 0.55, tier: 'base' },
    bell: { instrument: 'bell', gain: 0.45, tier: 'base' },
    flute: { instrument: 'flute', gain: 0.35, tier: 'base' },
    scrape: { instrument: 'anvil', gain: 0.3, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.55, tier: 'base' },
    stab: { instrument: 'brass', gain: 0.5, tier: 'intense' },
    choir: { instrument: 'choir', gain: 0.45, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, [], counterLine(A, { range: [6, 20], start: 12 })),
    ...section(A, WHISPER),
    ...section(B, [], counterLine(B, { range: [10, 25], start: 19 })),
    ...section(B, WHISPER),
  ], RHYTHMS),
};
