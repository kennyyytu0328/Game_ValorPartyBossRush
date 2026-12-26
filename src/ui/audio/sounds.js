// 合成音色表:所有聲音都由這張表合成,沒有音檔。
// tone:{ kind, wave, freq: [起始Hz, 結束Hz], at, dur, gain }
// noise:{ kind, filter, cutoff: [起始Hz, 結束Hz], at, dur, gain }
// at / dur 單位是秒;minGapMs 是同名聲音的最小間隔。

// 選填欄位見 voices.js(包絡、濾波、抖音、調變、飽和、殘響、回音);
// duck: true 的聲音播放時會壓低音樂。英雄自己的招式聲音在 hero-sounds.js。

import { HERO_SOUNDS } from './hero-sounds.js';
import { big, blast, chime, clang, crackle, ice, noise, string, thud, tone, voices, wet, whoosh } from './sound-kit.js';

// 定音鼓式的低音重擊,讓大招跟管弦樂配在一起
const timpaniHit = (at) => tone('sine', 98, 62, at, 0.45, 0.55, { send: 0.4 });

export const SOUNDS = {
  preview: { layers: [tone('sine', 660, 660, 0, 0.18, 0.5)] },

  // 普攻:很短、很輕
  hit: { minGapMs: 80, layers: [tone('sine', 240, 95, 0, 0.08, 0.26), noise('bandpass', 2600, 1200, 0, 0.05, 0.22)] },
  hitCrit: { minGapMs: 80, layers: [tone('sine', 300, 85, 0, 0.11, 0.3, { drive: 3 }), noise('bandpass', 3600, 1500, 0, 0.07, 0.3), clang(0, 900, 0.12, 0.1)] },
  hurt: { minGapMs: 100, layers: [tone('triangle', 150, 80, 0, 0.1, 0.25), noise('lowpass', 700, 300, 0, 0.08, 0.15)] },

  // 按下大招:氣流往上吸,接著是英雄自己的大招聲音
  ultCharge: big([whoosh(0, 0.38, 400, 5200, 0.4), tone('sine', 220, 440, 0, 0.36, 0.22, { attack: 0.25, fm: { ratio: 2, index: [0.2, 2] } }), chime(0.26, 1760, 0.3, 0.1), timpaniHit(0.3)], 0.35),

  // 共用大招聲:連攜絕招、魔王冰系招式,以及沒有專屬聲音的英雄
  ultShield: big([thud(0, 58, 0.55), clang(0, 440, 0.8, 0.28), voices(0.05, 440, 0.9, 0.24), chime(0.12, 1319, 0.7, 0.14)], 0.45),
  ultBless: big([
    voices(0, 392, 1.1, 0.26), voices(0, 494, 1.1, 0.22),
    chime(0, 784, 0.7, 0.2), chime(0.15, 988, 0.7, 0.2), chime(0.3, 1175, 0.8, 0.2), timpaniHit(0),
  ], 0.55),
  ultNature: big([string(0, 196, 0.4), string(0.1, 294, 0.36), string(0.2, 392, 0.36), string(0.3, 587, 0.36), whoosh(0, 0.9, 900, 3000, 0.26), timpaniHit(0)], 0.45),
  ultBlizzard: big([
    whoosh(0, 0.9, 900, 4600, 0.5), ice(0.1, 2093, 0.18), ice(0.3, 2637, 0.17), ice(0.45, 1760, 0.18), crackle(0.4, 0.6, 4200, 0.7), timpaniHit(0),
  ], 0.45),
  ultGeneric: big([whoosh(0, 0.2, 600, 3000, 0.4), blast(0.08, 3600, 0.4, 0.5), thud(0.08, 50, 0.7), clang(0.08, 392, 0.5, 0.2)], 0.35),

  // 連攜絕招
  comboReady: wet([
    tone('triangle', 659, 880, 0, 0.14, 0.35),
    tone('sine', 988, 1319, 0.12, 0.22, 0.4),
  ], 0.35),
  comboBoom: big([
    tone('sawtooth', 220, 660, 0, 0.22, 0.35),
    tone('sine', 130, 36, 0.16, 0.55, 0.85),
    noise('lowpass', 3600, 320, 0.16, 0.5, 0.65),
    tone('triangle', 523, 1046, 0.22, 0.38, 0.32),
    timpaniHit(0.16),
  ], 0.4),
  comboSlash: big([
    noise('highpass', 5200, 9200, 0, 0.1, 0.48),
    tone('sawtooth', 1900, 880, 0, 0.09, 0.28),
    noise('highpass', 5600, 9600, 0.13, 0.1, 0.52),
    tone('sawtooth', 2200, 960, 0.13, 0.09, 0.3),
    noise('highpass', 6000, 10000, 0.26, 0.14, 0.6),
    tone('sine', 160, 42, 0.26, 0.35, 0.78),
  ], 0.3),

  // 魔王:咆哮與號角是銅管音色
  bossBoom: big([tone('sine', 120, 40, 0, 0.5, 0.9), noise('lowpass', 900, 150, 0, 0.3, 0.6)], 0.4),
  bossPoison: { layers: [tone('sine', 90, 60, 0, 0.4, 0.6), noise('highpass', 2500, 5000, 0.05, 0.45, 0.4)] },
  bossBlock: { layers: [tone('square', 1800, 1400, 0, 0.12, 0.45), tone('triangle', 2700, 2200, 0, 0.2, 0.35), noise('highpass', 5000, 5000, 0, 0.05, 0.3)] },
  bossInterrupt: { layers: [noise('highpass', 6000, 9000, 0, 0.3, 0.5), tone('triangle', 600, 1500, 0.05, 0.25, 0.4)] },
  bossRoar: big([
    tone('sawtooth', 110, 70, 0, 0.8, 0.7, { unison: 3, detune: 22, filter: 'lowpass', cutoff: [1600, 380], q: 2, attack: 0.05 }),
    tone('sawtooth', 55, 37, 0, 0.8, 0.35, { filter: 'lowpass', cutoff: [600, 200] }),
    noise('lowpass', 800, 300, 0, 0.7, 0.35),
  ], 0.4),
  bossHorn: big([
    tone('sawtooth', 196, 196, 0, 0.45, 0.45, { unison: 2, detune: 10, filter: 'lowpass', cutoff: [500, 2200], q: 1.5, attack: 0.05 }),
    tone('sawtooth', 294, 294, 0.4, 0.7, 0.5, { unison: 2, detune: 10, filter: 'lowpass', cutoff: [600, 2600], q: 1.5, attack: 0.06, release: 0.3 }),
  ], 0.45),
  nukeWarning: big([tone('sine', 70, 55, 0, 1.1, 0.7), noise('lowpass', 400, 900, 0, 1.0, 0.45), tone('triangle', 220, 330, 0.2, 0.8, 0.25)], 0.45),
  nukeCrash: big([tone('sine', 90, 30, 0, 0.9, 0.95), noise('lowpass', 2200, 200, 0, 0.8, 0.8), noise('bandpass', 900, 300, 0.1, 0.7, 0.5)], 0.5),
  valorStrike: big([
    tone('sawtooth', 220, 880, 0, 0.3, 0.4, { unison: 2, detune: 12 }),
    tone('sine', 110, 32, 0.12, 0.7, 0.9),
    noise('lowpass', 3200, 260, 0.12, 0.6, 0.7),
    tone('triangle', 659, 1318, 0.2, 0.45, 0.3),
  ], 0.45),
  windup: { layers: [tone('sine', 90, 70, 0, 0.12, 0.35)] },

  // 輔助與互動回饋
  heal: { minGapMs: 120, ...wet([chime(0, 880, 0.3, 0.12, { echo: 0.2 }), chime(0.07, 1319, 0.35, 0.09, { echo: 0.2 })], 0.35) },
  shield: { minGapMs: 120, ...wet([clang(0, 660, 0.25, 0.12), chime(0.03, 1175, 0.3, 0.1)], 0.3) },
  shatter: { minGapMs: 150, layers: [noise('highpass', 4200, 8500, 0, 0.22, 0.45), tone('triangle', 1400, 380, 0, 0.24, 0.35)] },
  plagueSpread: { minGapMs: 200, layers: [tone('sine', 220, 150, 0, 0.18, 0.22), noise('lowpass', 1400, 500, 0, 0.16, 0.14)] },
  uiTap: { minGapMs: 50, layers: [tone('sine', 640, 820, 0, 0.05, 0.16)] },

  ...HERO_SOUNDS,
};
