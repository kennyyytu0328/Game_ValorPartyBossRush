// 合成音色表:所有聲音都由這張表合成,沒有音檔。
// tone:{ kind, wave, freq: [起始Hz, 結束Hz], at, dur, gain }
// noise:{ kind, filter, cutoff: [起始Hz, 結束Hz], at, dur, gain }
// at / dur 單位是秒;minGapMs 是同名聲音的最小間隔。

const tone = (wave, from, to, at, dur, gain) => ({ kind: 'tone', wave, freq: [from, to], at, dur, gain });
const noise = (filter, from, to, at, dur, gain) => ({ kind: 'noise', filter, cutoff: [from, to], at, dur, gain });

export const SOUNDS = {
  preview: { layers: [tone('sine', 660, 660, 0, 0.18, 0.5)] },

  // 普攻:很短、很輕
  hit: { minGapMs: 80, layers: [tone('square', 320, 140, 0, 0.07, 0.12), noise('highpass', 2400, 1800, 0, 0.04, 0.1)] },
  hitCrit: { minGapMs: 80, layers: [tone('square', 520, 220, 0, 0.09, 0.2), noise('highpass', 3200, 2200, 0, 0.06, 0.18)] },
  hurt: { minGapMs: 100, layers: [tone('triangle', 150, 80, 0, 0.1, 0.25), noise('lowpass', 700, 300, 0, 0.08, 0.15)] },

  // 大招
  ultCharge: { layers: [tone('sawtooth', 180, 900, 0, 0.35, 0.35), tone('sine', 360, 1800, 0, 0.35, 0.2)] },
  ultShield: { layers: [tone('triangle', 800, 1200, 0, 0.18, 0.4), tone('sine', 1200, 1800, 0.1, 0.3, 0.35)] },
  ultFire: {
    layers: [noise('bandpass', 600, 2400, 0, 0.45, 0.5), tone('sawtooth', 220, 60, 0.3, 0.3, 0.6), noise('lowpass', 3000, 400, 0.3, 0.3, 0.6)],
  },
  ultMeteor: {
    layers: [
      tone('sawtooth', 1400, 120, 0, 0.25, 0.45),
      tone('sine', 110, 40, 0.17, 0.3, 0.7),
      tone('sine', 100, 38, 0.33, 0.3, 0.6),
      tone('sine', 90, 35, 0.5, 0.35, 0.5),
    ],
  },
  ultWind: { layers: [noise('bandpass', 300, 3200, 0, 0.7, 0.45), noise('highpass', 800, 2400, 0.1, 0.6, 0.2)] },
  ultSlash: { layers: [noise('highpass', 5000, 9000, 0, 0.12, 0.45), tone('sawtooth', 1800, 900, 0, 0.1, 0.25), tone('sine', 140, 50, 0.1, 0.25, 0.65)] },
  ultBless: {
    layers: [tone('sine', 523, 523, 0, 0.3, 0.4), tone('sine', 659, 659, 0.15, 0.3, 0.4), tone('sine', 784, 784, 0.3, 0.5, 0.45)],
  },
  ultNature: { layers: [tone('sine', 392, 392, 0, 0.3, 0.35), tone('triangle', 587, 587, 0.18, 0.5, 0.35)] },
  ultBlizzard: {
    layers: [
      noise('highpass', 3000, 6000, 0, 0.7, 0.4),
      tone('sine', 3200, 3200, 0.1, 0.1, 0.2),
      tone('sine', 4200, 4200, 0.3, 0.1, 0.2),
      tone('sine', 3700, 3700, 0.5, 0.1, 0.2),
    ],
  },
  ultGeneric: { layers: [tone('sawtooth', 300, 120, 0, 0.25, 0.5), noise('bandpass', 1500, 600, 0, 0.2, 0.4)] },

  // 連攜絕招
  comboReady: {
    layers: [
      tone('triangle', 659, 880, 0, 0.14, 0.35),
      tone('sine', 988, 1319, 0.12, 0.22, 0.4),
    ],
  },
  comboBoom: {
    layers: [
      tone('sawtooth', 220, 660, 0, 0.22, 0.35),
      tone('sine', 130, 36, 0.16, 0.55, 0.85),
      noise('lowpass', 3600, 320, 0.16, 0.5, 0.65),
      tone('triangle', 523, 1046, 0.22, 0.38, 0.32),
    ],
  },
  comboSlash: {
    layers: [
      noise('highpass', 5200, 9200, 0, 0.1, 0.48),
      tone('sawtooth', 1900, 880, 0, 0.09, 0.28),
      noise('highpass', 5600, 9600, 0.13, 0.1, 0.52),
      tone('sawtooth', 2200, 960, 0.13, 0.09, 0.3),
      noise('highpass', 6000, 10000, 0.26, 0.14, 0.6),
      tone('sine', 160, 42, 0.26, 0.35, 0.78),
    ],
  },

  // 魔王
  bossBoom: { layers: [tone('sine', 120, 40, 0, 0.5, 0.9), noise('lowpass', 900, 150, 0, 0.3, 0.6)] },
  bossPoison: { layers: [tone('sine', 90, 60, 0, 0.4, 0.6), noise('highpass', 2500, 5000, 0.05, 0.45, 0.4)] },
  bossBlock: { layers: [tone('square', 1800, 1400, 0, 0.12, 0.45), tone('triangle', 2700, 2200, 0, 0.2, 0.35), noise('highpass', 5000, 5000, 0, 0.05, 0.3)] },
  bossInterrupt: { layers: [noise('highpass', 6000, 9000, 0, 0.3, 0.5), tone('triangle', 600, 1500, 0.05, 0.25, 0.4)] },
  bossRoar: { layers: [tone('sawtooth', 110, 70, 0, 0.8, 0.7), tone('sawtooth', 114, 74, 0, 0.8, 0.5), noise('lowpass', 800, 300, 0, 0.7, 0.35)] },
  bossHorn: { layers: [tone('sawtooth', 196, 196, 0, 0.45, 0.45), tone('sawtooth', 294, 294, 0.4, 0.7, 0.5)] },
  windup: { layers: [tone('sine', 90, 70, 0, 0.12, 0.35)] },

  // 輔助與互動回饋
  heal: { minGapMs: 120, layers: [tone('sine', 587, 880, 0, 0.14, 0.22), tone('triangle', 880, 1175, 0.08, 0.18, 0.18)] },
  shield: { minGapMs: 120, layers: [tone('triangle', 440, 660, 0, 0.14, 0.25), tone('sine', 880, 1320, 0.05, 0.2, 0.2)] },
  shatter: { minGapMs: 150, layers: [noise('highpass', 4200, 8500, 0, 0.22, 0.45), tone('triangle', 1400, 380, 0, 0.24, 0.35)] },
  uiTap: { minGapMs: 50, layers: [tone('sine', 640, 820, 0, 0.05, 0.16)] },

  // 輕量動態戰鬥節奏 BGM 合成音色
  bgmKick: { layers: [tone('sine', 110, 42, 0, 0.11, 0.12)] },
  bgmBass: { layers: [tone('triangle', 110, 108, 0, 0.18, 0.08)] },
  bgmArp: { layers: [tone('sine', 440, 440, 0, 0.14, 0.055)] },
};
