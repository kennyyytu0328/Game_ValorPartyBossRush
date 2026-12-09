// 勝負短曲:結果畫面播一次就結束(不循環)。原創旋律。
// 勝利:C 大調銅管號角 + 定音鼓滾奏 + 弦樂,約 3 秒。
// 失敗:A 小調,低沉弦樂與合唱,一路往下走,約 3.75 秒。

import { MAJOR, MINOR, hold, line, up } from './compose.js';

const C4 = 261.63;
const A3 = 220;

export const WIN_STINGER = {
  id: 'stinger-win',
  bpm: 120,
  rootHz: C4,
  loop: false,
  layers: {
    brass: { instrument: 'brass', gain: 0.85, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.8, tier: 'base' },
    strings: { instrument: 'strings', gain: 0.55, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.6, tier: 'base' },
  },
  bars: [
    {
      brass: line([[0, 7, 2], [2, 7, 1], [3, 7, 1], [4, 12, 4], [8, 16, 2], [10, 14, 2], [12, 19, 4]]),
      timpani: line([[0, -17, 1, 0.7], [12, -24, 1, 0.5], [13, -24, 1, 0.6], [14, -24, 1, 0.7], [15, -24, 1, 0.8]]),
      strings: hold(MAJOR.I, 12, 4, 0.7),
    },
    {
      brass: line([[0, 24, 8]]).concat(hold(up(MAJOR.I, 12), 8, 0, 0.6)),
      timpani: line([[0, -24, 2, 1]]),
      strings: hold([...MAJOR.I, 12], 8, 0, 0.9),
      bass: line([[0, -24, 8]]),
    },
  ],
};

export const LOSE_STINGER = {
  id: 'stinger-lose',
  bpm: 80,
  rootHz: A3,
  loop: false,
  layers: {
    strings: { instrument: 'strings', gain: 0.6, tier: 'base' },
    choir: { instrument: 'choir', gain: 0.5, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.5, tier: 'base' },
  },
  bars: [
    {
      strings: [...hold(MINOR.i, 8, 0, 0.8), ...hold(up(MINOR.bVI, -12), 4, 8, 0.75)],
      choir: line([[0, 12, 4], [4, 10, 4], [8, 8, 4], [12, 7, 4]]),
      bass: line([[0, -12, 8], [8, -16, 4], [12, -17, 4]]),
      timpani: line([[0, -24, 2, 0.6]]),
    },
    {
      strings: hold(up(MINOR.V, -12), 4, 0, 0.7),
      choir: line([[0, 4, 4, 0.8]]),
      bass: line([[0, -17, 4, 0.8]]),
    },
  ],
};
