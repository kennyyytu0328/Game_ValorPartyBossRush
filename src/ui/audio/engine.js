import { SOUNDS } from './sounds.js';

export const VOLUME_GAIN = [0, 0.25, 0.55, 1];

const ATTACK_SEC = 0.005;
const FLOOR_GAIN = 0.0001;
const NOISE_SEC = 1.5;
const TAIL_SEC = 0.02;
const LIMITER = { threshold: -6, knee: 3, ratio: 20, attack: 0.003, release: 0.15 };

export const SILENT_AUDIO = {
  setVolume() {},
  unlock() {},
  play: () => false,
  stopAll() {},
  dispose() {},
};

function defaultCreateContext() {
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

const defaultNow = () => globalThis.performance.now();

function makeNoiseBuffer(ctx) {
  const length = Math.floor(ctx.sampleRate * NOISE_SEC);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function layerEnvelope(ctx, layer, start, out) {
  const gain = ctx.createGain();
  const attack = Math.min(ATTACK_SEC, layer.dur / 2);
  gain.gain.setValueAtTime(FLOOR_GAIN, start);
  gain.gain.exponentialRampToValueAtTime(layer.gain, start + attack);
  gain.gain.exponentialRampToValueAtTime(FLOOR_GAIN, start + layer.dur);
  gain.connect(out);
  return gain;
}

function buildTone(ctx, layer, start, rate, out) {
  const osc = ctx.createOscillator();
  osc.type = layer.wave;
  osc.frequency.setValueAtTime(layer.freq[0] * rate, start);
  osc.frequency.exponentialRampToValueAtTime(layer.freq[1] * rate, start + layer.dur);
  osc.connect(layerEnvelope(ctx, layer, start, out));
  return osc;
}

function buildNoise(ctx, layer, start, rate, out, buffer) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = layer.filter;
  filter.frequency.setValueAtTime(layer.cutoff[0] * rate, start);
  filter.frequency.exponentialRampToValueAtTime(layer.cutoff[1] * rate, start + layer.dur);
  src.connect(filter);
  filter.connect(layerEnvelope(ctx, layer, start, out));
  return src;
}

export function createAudio({ createContext = defaultCreateContext, now = defaultNow } = {}) {
  let level = 2;
  let ctx = null;
  let master = null;
  let limiter = null;
  let noiseBuffer = null;
  let failed = false;
  let resuming = false;
  const lastPlayed = new Map();
  const active = new Set();

  function applyVolume() {
    if (master) master.gain.value = VOLUME_GAIN[level];
  }

  function ensureContext() {
    if (ctx) return ctx;
    if (failed) return null;
    try {
      const created = createContext();
      if (!created) {
        failed = true;
        return null;
      }
      master = created.createGain();
      limiter = created.createDynamicsCompressor();
      for (const [name, value] of Object.entries(LIMITER)) limiter[name].value = value;
      limiter.connect(master);
      master.connect(created.destination);
      ctx = created;
      applyVolume();
    } catch {
      failed = true;
      ctx = null;
      master = null;
      limiter = null;
    }
    return ctx;
  }

  function schedule(sound, rate) {
    const base = ctx.currentTime;
    noiseBuffer ??= makeNoiseBuffer(ctx);
    for (const layer of sound.layers) {
      const start = base + layer.at;
      const source = layer.kind === 'tone'
        ? buildTone(ctx, layer, start, rate, limiter)
        : buildNoise(ctx, layer, start, rate, limiter, noiseBuffer);
      const end = start + layer.dur + TAIL_SEC;
      active.add(source);
      source.onended = () => active.delete(source);
      source.start(start);
      source.stop(end);
    }
  }

  function setVolume(next) {
    if (!Number.isInteger(next) || next < 0 || next >= VOLUME_GAIN.length) return;
    level = next;
    applyVolume();
  }

  function unlock() {
    failed = false;
    if (level === 0 && !ctx) return;
    if (!ensureContext()) return;
    if (ctx.state !== 'running') {
      resuming = true;
      const settle = () => { resuming = false; };
      try {
        Promise.resolve(ctx.resume()).then(settle, settle);
      } catch {
        // 瀏覽器拒絕恢復時維持安靜,等下一次手勢再試
        settle();
      }
    }
  }

  function play(name, { rate = 1, jitter = 0 } = {}) {
    const sound = SOUNDS[name];
    if (!sound || level === 0) return false;
    if (!ensureContext() || (ctx.state !== 'running' && !resuming)) return false;
    const at = now();
    const last = lastPlayed.get(name);
    if (sound.minGapMs && last !== undefined && at - last < sound.minGapMs) return false;
    const finalRate = jitter > 0 ? rate * (1 + (Math.random() * 2 - 1) * jitter) : rate;
    try {
      schedule(sound, finalRate);
    } catch {
      return false;
    }
    lastPlayed.set(name, at);
    return true;
  }

  function stopAll() {
    for (const source of active) {
      try {
        source.stop();
      } catch {
        // 已經停下來的來源再 stop 會丟例外,忽略
      }
    }
    active.clear();
  }

  function dispose() {
    stopAll();
    if (ctx) {
      try {
        ctx.close();
      } catch {
        // 關閉失敗不影響後續
      }
    }
    ctx = null;
    master = null;
    limiter = null;
    noiseBuffer = null;
  }

  return { setVolume, unlock, play, stopAll, dispose };
}
