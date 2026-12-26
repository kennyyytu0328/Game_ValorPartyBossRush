// 把音色定義的每一層變成已經排好開始/結束時間的音源節點。
// tone:振盪器(可多聲部 unison + detune)→ [濾波器] → 包絡 → [聲像] → out
// noise:循環噪音(或 grain: 'crackle' 的爆裂顆粒)→ 濾波器 → 包絡 → [聲像] → out。
// pluck:撥弦取樣(程式算出來的弦振動)→ [濾波器] → 包絡 → [聲像] → out。
// send / echo 從最後一個節點分出去。讓音色「活起來」的選填欄位:
// vibrato { hz, cents }、fm { ratio, index: [起, 迄] }(金屬、鐘、電弧)、drive(飽和)、sweep(濾波器在幾秒內滑完)。

import { crackleBuffer, driveCurve, pluckBuffer } from './timbre.js';

export const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
export const FILTERS = ['lowpass', 'highpass', 'bandpass'];
export const MAX_UNISON = 4;

const ATTACK_SEC = 0.005;
const FLOOR_GAIN = 0.0001;
const NOISE_SEC = 1.5;
const TAIL_SEC = 0.02;
const MAX_VIBRATO_CENTS = 100;
const MAX_FM_INDEX = 20;
const MAX_DRIVE = 20;
const DEFAULT_BRIGHT = 0.5;

export function makeNoiseBuffer(ctx, seconds = NOISE_SEC) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope(ctx, layer, start) {
  const env = ctx.createGain();
  const end = start + layer.dur;
  const holdUntil = layer.release ? end - layer.release : null;
  const room = holdUntil === null ? layer.dur / 2 : holdUntil - start;
  const attack = Math.min(layer.attack ?? ATTACK_SEC, room);
  // GainNode 預設是 1:開始時間落在兩個取樣之間時,第一個取樣會用全音量漏出去,變成「喀」一聲
  env.gain.value = FLOOR_GAIN;
  env.gain.setValueAtTime(FLOOR_GAIN, start);
  env.gain.exponentialRampToValueAtTime(layer.gain, start + attack);
  if (holdUntil !== null) env.gain.setValueAtTime(layer.gain, holdUntil);
  env.gain.exponentialRampToValueAtTime(FLOOR_GAIN, end);
  return env;
}

function sweepFilter(ctx, layer, start, rate) {
  const { cutoff, q } = layer;
  const end = start + (layer.sweep ?? layer.dur);
  const filter = ctx.createBiquadFilter();
  filter.type = layer.filter;
  if (q !== undefined) filter.Q.value = q;
  filter.frequency.setValueAtTime(cutoff[0] * rate, start);
  // 固定的 cutoff 不排滑動,少一段每個取樣都要重算的自動化
  if (cutoff[1] !== cutoff[0]) filter.frequency.exponentialRampToValueAtTime(cutoff[1] * rate, end);
  return filter;
}

function addOutputs(ctx, layer, node, { out, reverbIn, echoIn }) {
  let last = node;
  if (layer.pan !== undefined) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = layer.pan;
    last.connect(panner);
    last = panner;
  }
  last.connect(out);
  for (const [amount, target] of [[layer.send, reverbIn], [layer.echo, echoIn]]) {
    if (!amount || !target) continue;
    const send = ctx.createGain();
    send.gain.value = amount;
    last.connect(send);
    send.connect(target);
  }
}

// 調變用的低頻或音頻振盪器:osc → 深度 → 目標參數
function modulator(ctx, hz, start) {
  const osc = ctx.createOscillator();
  const depth = ctx.createGain();
  depth.gain.value = 0;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hz, start);
  osc.connect(depth);
  return { osc, depth };
}

function toneModulators(ctx, layer, start, rate) {
  const mods = [];
  if (layer.vibrato) {
    const { osc, depth } = modulator(ctx, layer.vibrato.hz, start);
    // 抖音慢慢進來,像真人拉長音
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(layer.vibrato.cents, start + layer.dur / 2);
    mods.push({ osc, depth, target: 'detune' });
  }
  if (layer.fm) {
    const { ratio, index } = layer.fm;
    const { osc, depth } = modulator(ctx, layer.freq[0] * rate * ratio, start);
    osc.frequency.exponentialRampToValueAtTime(layer.freq[1] * rate * ratio, start + layer.dur);
    depth.gain.setValueAtTime(index[0] * layer.freq[0] * rate, start);
    depth.gain.exponentialRampToValueAtTime(index[1] * layer.freq[1] * rate, start + layer.dur);
    mods.push({ osc, depth, target: 'frequency' });
  }
  return mods;
}

function toneSources(ctx, layer, start, rate, input) {
  const count = layer.unison ?? 1;
  const spread = layer.detune ?? 0;
  const end = start + layer.dur;
  const mods = toneModulators(ctx, layer, start, rate);
  const sources = mods.map((mod) => mod.osc);
  for (let i = 0; i < count; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = layer.wave;
    osc.frequency.setValueAtTime(layer.freq[0] * rate, start);
    osc.frequency.exponentialRampToValueAtTime(layer.freq[1] * rate, end);
    osc.detune.value = count > 1 ? -spread / 2 + (spread * i) / (count - 1) : 0;
    for (const { depth, target } of mods) depth.connect(osc[target]);
    if (count > 1) {
      const voice = ctx.createGain();
      voice.gain.value = 1 / count;
      osc.connect(voice);
      voice.connect(input);
    } else {
      osc.connect(input);
    }
    sources.push(osc);
  }
  return sources;
}

function noiseSource(ctx, layer, noiseBuffer) {
  const src = ctx.createBufferSource();
  src.buffer = layer.grain === 'crackle' ? crackleBuffer(ctx) : noiseBuffer;
  src.loop = true;
  return src;
}

function pluckSource(ctx, layer, start, rate) {
  const { buffer, rate: tuned } = pluckBuffer(ctx, layer.freq[0] * rate, layer.bright ?? DEFAULT_BRIGHT);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(tuned, start);
  if (layer.freq[1] !== layer.freq[0]) {
    src.playbackRate.exponentialRampToValueAtTime((tuned * layer.freq[1]) / layer.freq[0], start + layer.dur);
  }
  return src;
}

// 濾波器與飽和串在包絡前面,回傳音源該接的入口
function buildInput(ctx, layer, start, rate, env) {
  let input = env;
  if (layer.filter) {
    const filter = sweepFilter(ctx, layer, start, layer.kind === 'noise' ? rate : 1);
    filter.connect(input);
    input = filter;
  }
  if (layer.drive) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = driveCurve(ctx, layer.drive);
    shaper.connect(input);
    input = shaper;
  }
  return input;
}

function buildLayer(ctx, layer, start, opts) {
  const { rate, noiseBuffer } = opts;
  const env = envelope(ctx, layer, start);
  addOutputs(ctx, layer, env, opts);
  const input = buildInput(ctx, layer, start, rate, env);
  if (layer.kind === 'tone') return toneSources(ctx, layer, start, rate, input);
  const src = layer.kind === 'noise' ? noiseSource(ctx, layer, noiseBuffer) : pluckSource(ctx, layer, start, rate);
  src.connect(input);
  return [src];
}

export const soundLength = (def) => Math.max(...def.layers.map((l) => l.at + l.dur)) + TAIL_SEC;

export function startLayers(ctx, def, opts) {
  const all = [];
  for (const layer of def.layers) {
    const start = opts.start + layer.at;
    const sources = buildLayer(ctx, layer, start, opts);
    for (const source of sources) {
      source.start(start);
      source.stop(start + layer.dur + TAIL_SEC);
      all.push(source);
    }
  }
  return all;
}

const inRange = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const positivePair = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((hz) => inRange(hz, 1e-6, Infinity));

function optionalErrors(layer) {
  const errors = [];
  const check = (key, ok) => { if (layer[key] !== undefined && !ok(layer[key])) errors.push(`${key} is invalid`); };
  check('attack', (v) => inRange(v, 0, layer.dur));
  check('release', (v) => inRange(v, 1e-6, layer.dur));
  check('unison', (v) => Number.isInteger(v) && v >= 1 && v <= MAX_UNISON);
  check('detune', (v) => inRange(v, 0, 100));
  check('send', (v) => inRange(v, 0, 1));
  check('echo', (v) => inRange(v, 0, 1));
  check('pan', (v) => inRange(v, -1, 1));
  check('q', (v) => inRange(v, 1e-6, 100));
  check('sweep', (v) => inRange(v, 1e-6, layer.dur));
  check('drive', (v) => inRange(v, 1, MAX_DRIVE));
  check('bright', (v) => inRange(v, 0, 1));
  check('grain', (v) => v === 'crackle');
  check('vibrato', (v) => inRange(v?.hz, 0.1, 40) && inRange(v?.cents, 1, MAX_VIBRATO_CENTS));
  check('fm', (v) => inRange(v?.ratio, 0.01, 20) && positivePair(v?.index) && v.index.every((n) => n <= MAX_FM_INDEX));
  return errors;
}

function layerErrors(layer) {
  const errors = [];
  if (layer.kind === 'tone' || layer.kind === 'pluck') {
    if (layer.kind === 'tone' && !WAVES.includes(layer.wave)) errors.push('wave is invalid');
    if (!positivePair(layer.freq)) errors.push('freq is invalid');
    if (layer.filter !== undefined && (!FILTERS.includes(layer.filter) || !positivePair(layer.cutoff))) errors.push('filter is invalid');
  } else if (layer.kind === 'noise') {
    if (!FILTERS.includes(layer.filter)) errors.push('filter is invalid');
    if (!positivePair(layer.cutoff)) errors.push('cutoff is invalid');
  } else {
    errors.push('kind is invalid');
  }
  if (!inRange(layer.at, 0, Infinity)) errors.push('at is invalid');
  if (!inRange(layer.dur, 1e-6, Infinity)) errors.push('dur is invalid');
  if (!inRange(layer.gain, 1e-6, 1)) errors.push('gain is invalid');
  return [...errors, ...optionalErrors(layer)];
}

export function soundErrors(def) {
  if (!def || !Array.isArray(def.layers) || def.layers.length === 0) return ['layers must not be empty'];
  return def.layers.flatMap((layer, i) => layerErrors(layer).map((e) => `layer ${i + 1}: ${e}`));
}
