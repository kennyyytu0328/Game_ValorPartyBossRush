// 管弦樂合成樂器:每個樂器把 (頻率, 長度秒, 力度) 變成一個音色定義(SoundDef)。
// 數值是用耳朵調的起點;持續型(sustained)樂器不受同時發聲上限影響。

const tone = (wave, from, to, at, dur, gain, extra = {}) => ({ kind: 'tone', wave, freq: [from, to], at, dur, gain, ...extra });
const noise = (filter, from, to, at, dur, gain, extra = {}) => ({ kind: 'noise', filter, cutoff: [from, to], at, dur, gain, ...extra });

const pluck = (freq, at, dur, gain, extra = {}) => ({ kind: 'pluck', freq: [freq, freq], at, dur, gain, ...extra });

const BELL_RATIO = 3.5;
const TIMPANI_DROP = 1.12;
const TIMPANI_FIFTH = 1.5;
const DRUM_DROP = 2;
const VIBRATO_MIN_SEC = 0.5;

// 用力時音色也變亮,不只是變大聲
const open = (vel) => 0.6 + 0.8 * vel;
// 短音不抖,長音才慢慢加抖音
const sing = (dur, hz, cents) => (dur >= VIBRATO_MIN_SEC ? { vibrato: { hz, cents } } : {});

function strings(freq, dur, vel) {
  const release = 0.4;
  return {
    layers: [tone('sawtooth', freq, freq, 0, dur + release, 0.17 * vel, {
      unison: 3, detune: 14, filter: 'lowpass', cutoff: [900 * open(vel), 2300 * open(vel)], attack: Math.min(0.25, dur / 2), release, send: 0.5,
      ...sing(dur, 5.2, 9),
    })],
  };
}

function brass(freq, dur, vel) {
  const release = 0.2;
  const total = dur + release;
  return {
    layers: [tone('sawtooth', freq, freq, 0, total, 0.18 * vel, {
      unison: 2, detune: 8, filter: 'lowpass', cutoff: [400, 3000 * open(vel)], sweep: Math.min(0.16, total), q: 1.2,
      attack: Math.min(0.05, dur / 2), release, send: 0.35,
    })],
  };
}

function flute(freq, dur, vel) {
  const release = 0.15;
  const attack = Math.min(0.07, dur / 2);
  return {
    layers: [
      tone('triangle', freq, freq, 0, dur + release, 0.2 * vel, { attack, release, send: 0.5, echo: 0.15, ...sing(dur, 5.4, 16) }),
      noise('bandpass', Math.min(freq * 2, 9000), Math.min(freq * 2, 9000), 0, dur + release, 0.07 * vel, { q: 3, attack, release, send: 0.4 }),
    ],
  };
}

function timpani(freq, dur, vel) {
  const ring = Math.min(0.9, dur + 0.35);
  return {
    layers: [
      tone('sine', freq * TIMPANI_DROP, freq, 0, ring, 0.42 * vel, { send: 0.4 }),
      tone('sine', freq * TIMPANI_FIFTH * TIMPANI_DROP, freq * TIMPANI_FIFTH, 0, ring * 0.6, 0.16 * vel, { send: 0.4 }),
      noise('lowpass', 1400, 140, 0, 0.13, 0.3 * vel, { send: 0.3 }),
    ],
  };
}

function choir(freq, dur, vel) {
  const release = 0.5;
  const vowel = (centre) => tone('sawtooth', freq, freq, 0, dur + release, 0.2 * vel, {
    unison: 2, detune: 10, filter: 'bandpass', cutoff: [centre, centre], q: 4, attack: Math.min(0.35, dur / 2), release, send: 0.6,
  });
  return { layers: [vowel(700), vowel(1150)] };
}

function harp(freq, dur, vel) {
  return { layers: [pluck(freq, 0, Math.min(dur + 0.6, 1.5), 0.36 * vel, { bright: 0.25, attack: 0.002, release: 0.05 + dur / 4, send: 0.35, echo: 0.2 })] };
}

function lute(freq, dur, vel) {
  return {
    layers: [
      pluck(freq, 0, Math.min(dur + 0.35, 1.2), 0.34 * vel, { bright: 0.75, attack: 0.002, release: 0.05 + dur / 4, send: 0.2 }),
      // 指尖碰到木頭琴身
      noise('bandpass', 420, 240, 0, 0.04, 0.1 * vel, { q: 2 }),
    ],
  };
}

function bell(freq, dur, vel) {
  const ring = Math.min(dur + 0.6, 2.5);
  return {
    layers: [tone('sine', freq, freq, 0, ring, 0.18 * vel, { fm: { ratio: BELL_RATIO, index: [1.4, 0.02] }, send: 0.45, echo: 0.3 })],
  };
}

function drum(freq, dur, vel) {
  return {
    layers: [
      tone('sine', freq * DRUM_DROP, freq, 0, 0.18, 0.4 * vel, { send: 0.15 }),
      noise('bandpass', 1800, 900, 0, 0.05, 0.12 * vel),
    ],
  };
}

// 大太鼓:皮面的低音衝擊 + 鼓棒聲
function taiko(freq, dur, vel) {
  return {
    layers: [
      tone('sine', freq * 1.9, freq, 0, Math.min(0.5, dur + 0.3), 0.5 * vel, { drive: 2.5, send: 0.25 }),
      noise('lowpass', 2600, 200, 0, 0.09, 0.32 * vel, { send: 0.2 }),
    ],
  };
}

function snare(freq, _dur, vel) {
  return {
    layers: [
      tone('triangle', freq * 1.3, freq, 0, 0.09, 0.2 * vel),
      noise('bandpass', 3400, 2200, 0, 0.15, 0.3 * vel, { q: 0.7, send: 0.2 }),
    ],
  };
}

// 鐵砧:不成整數比的調變,聽起來是金屬
function anvil(freq, dur, vel) {
  return { layers: [tone('sine', freq, freq, 0, Math.min(0.7, dur + 0.5), 0.14 * vel, { fm: { ratio: 1.41, index: [5, 0.3] }, send: 0.4 })] };
}

const shaker = (_freq, dur, vel) => ({ layers: [noise('highpass', 6000, 7500, 0, Math.min(0.09, dur + 0.03), 0.12 * vel, { attack: 0.015 })] });

const cymbal = (_freq, dur, vel) => ({ layers: [noise('highpass', 4200, 6800, 0, dur + 0.5, 0.16 * vel, { attack: 0.003, send: 0.4 })] });

// 吊鈸滾奏:越來越大聲,推進下一段
const swell = (_freq, dur, vel) => ({ layers: [noise('highpass', 3000, 6500, 0, dur + 0.1, 0.13 * vel, { attack: dur * 0.9, release: 0.1, send: 0.4 })] });

function drone(freq, dur, vel) {
  const release = 0.5;
  return {
    layers: [tone('sawtooth', freq, freq, 0, dur + release, 0.15 * vel, {
      unison: 3, detune: 18, filter: 'lowpass', cutoff: [220, 420], attack: Math.min(0.6, dur / 2), release, send: 0.4,
    })],
  };
}

function bass(freq, dur, vel) {
  const release = 0.12;
  return {
    layers: [
      tone('sawtooth', freq, freq, 0, dur + release, 0.2 * vel, {
        filter: 'lowpass', cutoff: [1100 * open(vel), 320], sweep: Math.min(0.25, dur + release), attack: 0.01, release,
      }),
      tone('sine', freq / 2, freq / 2, 0, dur + release, 0.15 * vel, { attack: 0.01, release }),
    ],
  };
}

export const INSTRUMENTS = {
  strings: { sustained: true, voice: strings },
  brass: { sustained: false, voice: brass },
  timpani: { sustained: false, voice: timpani },
  choir: { sustained: true, voice: choir },
  harp: { sustained: false, voice: harp },
  lute: { sustained: false, voice: lute },
  bell: { sustained: false, voice: bell },
  drum: { sustained: false, voice: drum },
  drone: { sustained: true, voice: drone },
  bass: { sustained: false, voice: bass },
  flute: { sustained: false, voice: flute },
  taiko: { sustained: false, voice: taiko },
  snare: { sustained: false, voice: snare },
  anvil: { sustained: false, voice: anvil },
  shaker: { sustained: false, voice: shaker },
  cymbal: { sustained: false, voice: cymbal },
  swell: { sustained: false, voice: swell },
};
