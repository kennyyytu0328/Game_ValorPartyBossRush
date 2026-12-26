import { SOUNDS } from './sounds.js';
import { buildGraph } from './graph.js';
import { makeNoiseBuffer, soundLength, startLayers } from './voices.js';
import { createChannel as buildChannel, createSendPair } from './channels.js';
import { createVoiceTracker } from './live-voices.js';
import { startAmbienceLoop } from './loops.js';

export const VOLUME_GAIN = [0, 0.25, 0.55, 1];
const DEFAULT_LEVEL = 2;
const DUCK_GAIN = 0.5;
const DUCK_ATTACK_SEC = 0.04;
const DUCK_RELEASE_SEC = 0.6;
const TIME_CONSTANTS_TO_SETTLE = 3;
const MUSIC_VOICE_LIMIT = 48;
const TOTAL_VOICE_LIMIT = 80;
// 大招、連攜、魔王大動作(duck)有自己的名額:全隊同時放招時不會沒聲音,也不會擠掉音樂和一般音效
// 最重的五個大招加蓄力聲是 89 個音源,之後的魔王警告也還要出得來
const BIG_VOICE_LIMIT = 90;
const LOOP_NOISE_SEC = 4.3;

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
const rawLength = (def) => Math.max(...def.layers.map((l) => l.at + l.dur));

function guarded(fn) {
  try {
    const result = fn();
    Promise.resolve(result).catch(() => {});
  } catch {
    // 瀏覽器拒絕暫停或恢復時維持現狀
  }
}

export function createAudio({
  createContext = defaultCreateContext, now = defaultNow, sounds = SOUNDS, doc = globalThis.document,
} = {}) {
  const levels = { sfx: DEFAULT_LEVEL, music: DEFAULT_LEVEL };
  const voices = createVoiceTracker();
  const loops = new Set();
  const lastPlayed = new Map();
  let ctx = null;
  let graph = null;
  let sends = null;
  let noise = null;
  let failed = false;
  let resuming = false;
  let hiddenSuspended = false;
  let duckUntil = 0;
  // 瀏覽器允許自動播放時,音訊裝置可能一建立就在執行;第一次手勢(unlock)之前仍然保持安靜
  let gestured = false;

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
      noise = { short: makeNoiseBuffer(created), loop: makeNoiseBuffer(created, LOOP_NOISE_SEC) };
      ctx = created;
      applyVolumes();
    } catch {
      failed = true;
      ctx = null;
      graph = null;
    }
    return ctx;
  }

  const isLive = () => gestured && Boolean(ctx) && (ctx.state === 'running' || resuming);
  const counts = () => {
    const music = voices.count('music', ctx.currentTime);
    return { music, total: music + voices.count('sfx', ctx.currentTime) };
  };

  const isFull = (sound) => (sound.duck
    ? voices.count('big', ctx.currentTime) >= BIG_VOICE_LIMIT
    : counts().total >= TOTAL_VOICE_LIMIT);

  function setLevel(bus, next) {
    if (!validLevel(next)) return;
    levels[bus] = next;
    applyVolumes();
  }

  function resume() {
    resuming = true;
    const settle = () => { resuming = false; };
    try {
      Promise.resolve(ctx.resume()).then(settle, settle);
    } catch {
      // 瀏覽器拒絕恢復時維持安靜,等下一次手勢再試
      settle();
    }
  }

  function unlock() {
    gestured = true;
    failed = false;
    if (levels.sfx === 0 && levels.music === 0 && !ctx) return;
    if (!ensureContext() || ctx.state === 'running') return;
    if (doc?.hidden) return;
    resume();
  }

  function duckMusic(sound) {
    const t = ctx.currentTime;
    const gain = graph.duck.gain;
    // 疊在一起的 duck 音效:等最後結束的那個播完,音樂才回來
    duckUntil = Math.max(duckUntil, t + rawLength(sound));
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(DUCK_GAIN, t, DUCK_ATTACK_SEC / TIME_CONSTANTS_TO_SETTLE);
    gain.setTargetAtTime(1, duckUntil, DUCK_RELEASE_SEC / TIME_CONSTANTS_TO_SETTLE);
  }

  function startSfx(sound, rate) {
    const start = ctx.currentTime;
    const opts = { start, rate, out: graph.sfxBus, noiseBuffer: noise.short, ...sends.sfx.inputs };
    voices.add(startLayers(ctx, sound, opts), start + soundLength(sound), sound.duck ? 'big' : 'sfx');
    if (sound.duck) duckMusic(sound);
  }

  function play(name, { rate = 1, jitter = 0 } = {}) {
    const sound = sounds[name];
    if (!sound || levels.sfx === 0) return false;
    if (!ensureContext() || !isLive()) return false;
    const at = now();
    const last = lastPlayed.get(name);
    if (sound.minGapMs && last !== undefined && at - last < sound.minGapMs) return false;
    if (isFull(sound)) return false;
    const finalRate = jitter > 0 ? rate * (1 + (Math.random() * 2 - 1) * jitter) : rate;
    try {
      startSfx(sound, finalRate);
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

  function schedule(def, { at, rate = 1, channel, sustained = false } = {}) {
    if (!channel || levels.music === 0 || !isLive()) return false;
    if (!sustained) {
      const { music, total } = counts();
      if (music >= MUSIC_VOICE_LIMIT || total >= TOTAL_VOICE_LIMIT) return false;
    }
    try {
      const sources = startLayers(ctx, def, { start: at, rate, noiseBuffer: noise.short, ...channel.outputs });
      voices.add(sources, at + soundLength(def), sustained ? 'sustained' : 'music');
    } catch {
      return false;
    }
    return true;
  }

  function startLoop(ambience, channel) {
    if (!channel || levels.music === 0 || !ctx) return null;
    try {
      const loop = startAmbienceLoop(ctx, ambience, channel.outputs.out, noise.loop);
      loops.add(loop);
      return {
        stop(fadeSec) {
          loops.delete(loop);
          loop.stop(fadeSec);
        },
      };
    } catch {
      return null;
    }
  }

  function onVisibility() {
    if (!ctx) return;
    if (doc.hidden) {
      if (ctx.state !== 'running') return;
      hiddenSuspended = true;
      guarded(() => ctx.suspend());
    } else if (hiddenSuspended) {
      hiddenSuspended = false;
      resume();
    }
  }
  doc?.addEventListener?.('visibilitychange', onVisibility);

  function dispose() {
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    voices.stop(['sfx', 'big', 'music', 'sustained']);
    for (const loop of loops) loop.stop(0);
    loops.clear();
    if (ctx) guarded(() => ctx.close());
    ctx = null;
    graph = null;
    noise = null;
    duckUntil = 0;
  }

  return {
    setVolume: (n) => setLevel('sfx', n),
    setMusicVolume: (n) => setLevel('music', n),
    unlock, play, clock, createChannel, schedule, startLoop,
    stopAll: () => voices.stop(['sfx', 'big']),
    dispose,
  };
}
