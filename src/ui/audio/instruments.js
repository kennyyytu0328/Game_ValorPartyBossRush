// 管弦樂合成樂器:每個樂器把 (頻率, 長度秒, 力度) 變成一個音色定義(SoundDef)。
// 數值是用耳朵調的起點;持續型(sustained)樂器不受同時發聲上限影響。

const tone = (wave, from, to, at, dur, gain, extra = {}) => ({ kind: 'tone', wave, freq: [from, to], at, dur, gain, ...extra });
const noise = (filter, from, to, at, dur, gain, extra = {}) => ({ kind: 'noise', filter, cutoff: [from, to], at, dur, gain, ...extra });

const BELL_PARTIAL = 2.76;
const TIMPANI_DROP = 1.12;
const DRUM_DROP = 2;

function strings(freq, dur, vel) {
  const release = 0.4;
  return {
    layers: [tone('sawtooth', freq, freq, 0, dur + release, 0.15 * vel, {
      unison: 3, detune: 14, filter: 'lowpass', cutoff: [1700, 1900], attack: Math.min(0.25, dur / 2), release, send: 0.5,
    })],
  };
}

function brass(freq, dur, vel) {
  const release = 0.2;
  return {
    layers: [tone('sawtooth', freq, freq, 0, dur + release, 0.17 * vel, {
      unison: 2, detune: 8, filter: 'lowpass', cutoff: [450, 2400], q: 1.5, attack: Math.min(0.06, dur / 2), release, send: 0.35,
    })],
  };
}

function timpani(freq, dur, vel) {
  const ring = Math.min(1, dur + 0.5);
  return {
    layers: [
      tone('sine', freq * TIMPANI_DROP, freq, 0, ring, 0.45 * vel, { send: 0.4 }),
      noise('lowpass', 600, 120, 0, 0.15, 0.25 * vel, { send: 0.3 }),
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
  return { layers: [tone('triangle', freq, freq, 0, Math.min(dur + 0.5, 2), 0.22 * vel, { send: 0.3, echo: 0.3 })] };
}

function lute(freq, dur, vel) {
  return {
    layers: [tone('square', freq, freq, 0, Math.min(dur + 0.2, 0.8), 0.1 * vel, {
      filter: 'lowpass', cutoff: [freq * 4, freq * 1.5], send: 0.2,
    })],
  };
}

function bell(freq, dur, vel) {
  const ring = Math.min(dur + 0.6, 2.5);
  return {
    layers: [
      tone('sine', freq, freq, 0, ring, 0.17 * vel, { send: 0.45, echo: 0.35 }),
      tone('sine', freq * BELL_PARTIAL, freq * BELL_PARTIAL, 0, ring * 0.6, 0.07 * vel, { send: 0.45, echo: 0.35 }),
    ],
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

function drone(freq, dur, vel) {
  const release = 0.5;
  return {
    layers: [tone('sawtooth', freq, freq, 0, dur + release, 0.15 * vel, {
      unison: 3, detune: 18, filter: 'lowpass', cutoff: [300, 300], attack: Math.min(0.6, dur / 2), release, send: 0.4,
    })],
  };
}

function bass(freq, dur, vel) {
  const release = 0.12;
  return {
    layers: [
      tone('triangle', freq, freq, 0, dur + release, 0.22 * vel, { attack: 0.01, release }),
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
};
