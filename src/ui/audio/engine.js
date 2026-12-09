import { SOUNDS } from './sounds.js';
import { buildGraph } from './graph.js';
import { makeNoiseBuffer, startLayers } from './voices.js';
import { createChannel as buildChannel, createSendPair } from './channels.js';

export const VOLUME_GAIN = [0, 0.25, 0.55, 1];
const DEFAULT_LEVEL = 2;

export const SILENT_AUDIO = {
  setVolume() {},
  setMusicVolume() {},
  unlock() {},
  play: () => false,
  clock: () => null,
  createChannel: () => null,
  schedule: () => false,
  startLoop: () => null,
  stopAll() {},
  dispose() {},
};

function defaultCreateContext() {
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

const defaultNow = () => globalThis.performance.now();
const validLevel = (n) => Number.isInteger(n) && n >= 0 && n < VOLUME_GAIN.length;

function stopSources(sources) {
  for (const source of sources) {
    try {
      source.stop();
    } catch {
      // 已經停下來的來源再 stop 會丟例外,忽略
    }
  }
  sources.clear();
}

export function createAudio({ createContext = defaultCreateContext, now = defaultNow } = {}) {
  const levels = { sfx: DEFAULT_LEVEL, music: DEFAULT_LEVEL };
  let ctx = null;
  let graph = null;
  let sends = null;
  let noiseBuffer = null;
  let failed = false;
  let resuming = false;
  const lastPlayed = new Map();
  const sfxActive = new Set();
  const musicActive = new Set();

  function applyVolumes() {
    if (!graph) return;
    graph.sfxBus.gain.value = VOLUME_GAIN[levels.sfx];
    graph.musicBus.gain.value = VOLUME_GAIN[levels.music];
    sends.sfx.setLevel(VOLUME_GAIN[levels.sfx]);
    sends.music.setLevel(VOLUME_GAIN[levels.music]);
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
      graph = buildGraph(created);
      sends = { sfx: createSendPair(created, graph), music: createSendPair(created, graph) };
      ctx = created;
      applyVolumes();
    } catch {
      failed = true;
      ctx = null;
      graph = null;
    }
    return ctx;
  }

  const isLive = () => Boolean(ctx) && (ctx.state === 'running' || resuming);

  function track(set, sources) {
    for (const source of sources) {
      set.add(source);
      source.onended = () => set.delete(source);
    }
  }

  function setVolume(next) {
    if (!validLevel(next)) return;
    levels.sfx = next;
    applyVolumes();
  }

  function setMusicVolume(next) {
    if (!validLevel(next)) return;
    levels.music = next;
    applyVolumes();
  }

  function unlock() {
    failed = false;
    if (levels.sfx === 0 && levels.music === 0 && !ctx) return;
    if (!ensureContext()) return;
    if (ctx.state === 'running') return;
    resuming = true;
    const settle = () => { resuming = false; };
    try {
      Promise.resolve(ctx.resume()).then(settle, settle);
    } catch {
      // 瀏覽器拒絕恢復時維持安靜,等下一次手勢再試
      settle();
    }
  }

  function play(name, { rate = 1, jitter = 0 } = {}) {
    const sound = SOUNDS[name];
    if (!sound || levels.sfx === 0) return false;
    if (!ensureContext() || !isLive()) return false;
    const at = now();
    const last = lastPlayed.get(name);
    if (sound.minGapMs && last !== undefined && at - last < sound.minGapMs) return false;
    const finalRate = jitter > 0 ? rate * (1 + (Math.random() * 2 - 1) * jitter) : rate;
    try {
      noiseBuffer ??= makeNoiseBuffer(ctx);
      const opts = { start: ctx.currentTime, rate: finalRate, out: graph.sfxBus, noiseBuffer, ...sends.sfx.inputs };
      track(sfxActive, startLayers(ctx, sound, opts));
    } catch {
      return false;
    }
    lastPlayed.set(name, at);
    return true;
  }

  const clock = () => (isLive() ? ctx.currentTime : null);

  function createChannel() {
    if (levels.music === 0 || !ensureContext()) return null;
    return buildChannel(ctx, graph.musicBus, sends.music.inputs);
  }

  function schedule(def, { at, rate = 1, channel } = {}) {
    if (!channel || levels.music === 0 || !isLive()) return false;
    try {
      noiseBuffer ??= makeNoiseBuffer(ctx);
      track(musicActive, startLayers(ctx, def, { start: at, rate, noiseBuffer, ...channel.outputs }));
    } catch {
      return false;
    }
    return true;
  }

  function dispose() {
    stopSources(sfxActive);
    stopSources(musicActive);
    if (ctx) {
      try {
        ctx.close();
      } catch {
        // 關閉失敗不影響後續
      }
    }
    ctx = null;
    graph = null;
    noiseBuffer = null;
  }

  return {
    setVolume, setMusicVolume, unlock, play, clock, createChannel, schedule,
    startLoop: () => null,
    stopAll: () => stopSources(sfxActive),
    dispose,
  };
}
