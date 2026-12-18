// 合成音色表:所有聲音都由這張表合成,沒有音檔。
// tone:{ kind, wave, freq: [起始Hz, 結束Hz], at, dur, gain }
// noise:{ kind, filter, cutoff: [起始Hz, 結束Hz], at, dur, gain }
// at / dur 單位是秒;minGapMs 是同名聲音的最小間隔。

// 選填欄位(見 voices.js):attack、release、filter/cutoff/q、unison/detune、send(殘響)、echo(回音)、pan;
// duck: true 的聲音播放時會壓低音樂。
const tone = (wave, from, to, at, dur, gain, extra = {}) => ({ kind: 'tone', wave, freq: [from, to], at, dur, gain, ...extra });
const noise = (filter, from, to, at, dur, gain, extra = {}) => ({ kind: 'noise', filter, cutoff: [from, to], at, dur, gain, ...extra });

// 每一層都送一些到殘響(層自己有寫 send 的話保留)
const wet = (layers, send) => ({ layers: layers.map((l) => ({ send, ...l })) });
const big = (layers, send) => ({ duck: true, ...wet(layers, send) });
// 定音鼓式的低音重擊,讓大招跟管弦樂配在一起
const timpaniHit = (at) => tone('sine', 98, 62, at, 0.45, 0.55, { send: 0.4 });

export const SOUNDS = {
  preview: { layers: [tone('sine', 660, 660, 0, 0.18, 0.5)] },

  // 普攻:很短、很輕
  hit: { minGapMs: 80, layers: [tone('square', 320, 140, 0, 0.07, 0.12), noise('highpass', 2400, 1800, 0, 0.04, 0.1)] },
  hitCrit: { minGapMs: 80, layers: [tone('square', 520, 220, 0, 0.09, 0.2), noise('highpass', 3200, 2200, 0, 0.06, 0.18)] },
  hurt: { minGapMs: 100, layers: [tone('triangle', 150, 80, 0, 0.1, 0.25), noise('lowpass', 700, 300, 0, 0.08, 0.15)] },

  // 大招:殘響送出,播放時壓低音樂;沒有低頻的補一記定音鼓式的低音
  ultCharge: big([tone('sawtooth', 180, 900, 0, 0.35, 0.35), tone('sine', 360, 1800, 0, 0.35, 0.2), timpaniHit(0.3)], 0.35),
  ultShield: big([tone('triangle', 800, 1200, 0, 0.18, 0.4), tone('sine', 1200, 1800, 0.1, 0.3, 0.35), timpaniHit(0)], 0.45),
  ultFire: big([noise('bandpass', 600, 2400, 0, 0.45, 0.5), tone('sawtooth', 220, 60, 0.3, 0.3, 0.6), noise('lowpass', 3000, 400, 0.3, 0.3, 0.6)], 0.35),
  ultMeteor: big([
    tone('sawtooth', 1400, 120, 0, 0.25, 0.45),
    tone('sine', 110, 40, 0.17, 0.3, 0.7),
    tone('sine', 100, 38, 0.33, 0.3, 0.6),
    tone('sine', 90, 35, 0.5, 0.35, 0.5),
  ], 0.35),
  ultWind: big([noise('bandpass', 300, 3200, 0, 0.7, 0.45), noise('highpass', 800, 2400, 0.1, 0.6, 0.2), timpaniHit(0)], 0.4),
  ultSlash: big([noise('highpass', 5000, 9000, 0, 0.12, 0.45), tone('sawtooth', 1800, 900, 0, 0.1, 0.25), tone('sine', 140, 50, 0.1, 0.25, 0.65)], 0.3),
  // 祝福:鐘聲般的和弦,帶一點合唱色彩
  ultBless: big([
    tone('sine', 523, 523, 0, 0.3, 0.4, { echo: 0.3 }),
    tone('sine', 659, 659, 0.15, 0.3, 0.4, { echo: 0.3 }),
    tone('sine', 784, 784, 0.3, 0.5, 0.45, { echo: 0.3 }),
    tone('sine', 1444, 1444, 0.3, 0.4, 0.12),
    tone('sawtooth', 392, 392, 0, 0.8, 0.12, { unison: 2, detune: 10, filter: 'bandpass', cutoff: [700, 700], q: 4, attack: 0.2, release: 0.3 }),
  ], 0.55),
  ultNature: big([tone('sine', 392, 392, 0, 0.3, 0.35), tone('triangle', 587, 587, 0.18, 0.5, 0.35), timpaniHit(0)], 0.45),
  ultBlizzard: big([
    noise('highpass', 3000, 6000, 0, 0.7, 0.4),
    tone('sine', 3200, 3200, 0.1, 0.1, 0.2),
    tone('sine', 4200, 4200, 0.3, 0.1, 0.2),
    tone('sine', 3700, 3700, 0.5, 0.1, 0.2),
    timpaniHit(0),
  ], 0.45),
  ultGeneric: big([tone('sawtooth', 300, 120, 0, 0.25, 0.5), noise('bandpass', 1500, 600, 0, 0.2, 0.4), timpaniHit(0.05)], 0.35),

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
  heal: { minGapMs: 120, ...wet([tone('sine', 587, 880, 0, 0.14, 0.22), tone('triangle', 880, 1175, 0.08, 0.18, 0.18, { echo: 0.2 })], 0.35) },
  shield: { minGapMs: 120, ...wet([tone('triangle', 440, 660, 0, 0.14, 0.25), tone('sine', 880, 1320, 0.05, 0.2, 0.2)], 0.3) },
  shatter: { minGapMs: 150, layers: [noise('highpass', 4200, 8500, 0, 0.22, 0.45), tone('triangle', 1400, 380, 0, 0.24, 0.35)] },
  plagueSpread: { minGapMs: 200, layers: [tone('sine', 220, 150, 0, 0.18, 0.22), noise('lowpass', 1400, 500, 0, 0.16, 0.14)] },
  uiTap: { minGapMs: 50, layers: [tone('sine', 640, 820, 0, 0.05, 0.16)] },
};
