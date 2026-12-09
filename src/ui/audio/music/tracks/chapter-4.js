// 第四章 虛空深淵:詭異。低沉走音的嗡鳴、不協和的弦樂和聲、稀疏的鼓,帶回音的鐘聲飄在上面。
// 緊張時加入低音銅管重音與合唱。升 C 小調,104 bpm,32 小節。原創旋律。

import { barsOf, hold, line, pick, up } from './compose.js';

const CS3 = 138.59;
const LOW = -12;
const DRUM = -6;

// 不協和的和聲塊(相對升 C)
const H = {
  dark: [0, 3, 7], cluster: [0, 1, 7], tritone: [0, 6, 10], sink: [-1, 3, 6], lift: [1, 5, 8], hollow: [0, 7, 13],
};
const A = [H.dark, H.cluster, H.dark, H.tritone, H.dark, H.sink, H.lift, H.tritone];
const B = [H.hollow, H.sink, H.cluster, H.lift, H.hollow, H.tritone, H.sink, H.lift];

const DRUM_SPARSE = [[0, DRUM, 1], [10, DRUM, 1, 0.5]];
const DRUM_LATE = [[0, DRUM, 1], [7, DRUM, 1, 0.4], [10, DRUM, 1, 0.6]];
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

function section(progression, drum, whisper) {
  return barsOf(progression, (chord, i) => ({
    drone: hold([LOW, LOW + 7], 16, 0, 0.8),
    pad: hold(up(chord, 12), 16, 0, 0.55),
    drum: line(drum),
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
  layers: {
    drone: { instrument: 'drone', gain: 0.6, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.35, tier: 'base' },
    drum: { instrument: 'drum', gain: 0.5, tier: 'base' },
    bell: { instrument: 'bell', gain: 0.45, tier: 'base' },
    stab: { instrument: 'brass', gain: 0.5, tier: 'intense' },
    choir: { instrument: 'choir', gain: 0.45, tier: 'intense' },
  },
  bars: [
    ...section(A, DRUM_SPARSE, []),
    ...section(A, DRUM_SPARSE, WHISPER),
    ...section(B, DRUM_LATE, []),
    ...section(B, DRUM_LATE, WHISPER),
  ],
};
