import { SOUNDS } from './sounds.js';
import { makeNoiseBuffer, startLayers } from './voices.js';

export const VOLUME_GAIN = [0, 0.25, 0.55, 1];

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
    noiseBuffer ??= makeNoiseBuffer(ctx);
    const sources = startLayers(ctx, sound, { start: ctx.currentTime, rate, out: limiter, noiseBuffer });
    for (const source of sources) {
      active.add(source);
      source.onended = () => active.delete(source);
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
