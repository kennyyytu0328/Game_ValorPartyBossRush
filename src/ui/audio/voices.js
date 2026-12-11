// 把音色定義的每一層變成已經排好開始/結束時間的音源節點。
// tone:振盪器(可多聲部 unison + detune)→ [濾波器] → 包絡 → [聲像] → out
// noise:循環噪音 → 濾波器 → 包絡 → [聲像] → out;send / echo 從最後一個節點分出去。

export const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
export const FILTERS = ['lowpass', 'highpass', 'bandpass'];
export const MAX_UNISON = 4;

const ATTACK_SEC = 0.005;
const FLOOR_GAIN = 0.0001;
const NOISE_SEC = 1.5;
const TAIL_SEC = 0.02;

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
  env.gain.setValueAtTime(FLOOR_GAIN, start);
  env.gain.exponentialRampToValueAtTime(layer.gain, start + attack);
  if (holdUntil !== null) env.gain.setValueAtTime(layer.gain, holdUntil);
  env.gain.exponentialRampToValueAtTime(FLOOR_GAIN, end);
  return env;
}

function sweepFilter(ctx, type, cutoff, q, start, end, rate) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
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

function toneSources(ctx, layer, start, rate, input) {
  const count = layer.unison ?? 1;
  const spread = layer.detune ?? 0;
  const end = start + layer.dur;
  const sources = [];
  for (let i = 0; i < count; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = layer.wave;
    osc.frequency.setValueAtTime(layer.freq[0] * rate, start);
    osc.frequency.exponentialRampToValueAtTime(layer.freq[1] * rate, end);
    osc.detune.value = count > 1 ? -spread / 2 + (spread * i) / (count - 1) : 0;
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

function buildLayer(ctx, layer, start, opts) {
  const { rate, noiseBuffer } = opts;
  const end = start + layer.dur;
  const env = envelope(ctx, layer, start);
  addOutputs(ctx, layer, env, opts);
  if (layer.kind === 'noise') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = sweepFilter(ctx, layer.filter, layer.cutoff, layer.q, start, end, rate);
    src.connect(filter);
    filter.connect(env);
    return [src];
  }
  let input = env;
  if (layer.filter) {
    input = sweepFilter(ctx, layer.filter, layer.cutoff, layer.q, start, end, 1);
    input.connect(env);
  }
  return toneSources(ctx, layer, start, rate, input);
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
  return errors;
}

function layerErrors(layer) {
  const errors = [];
  if (layer.kind === 'tone') {
    if (!WAVES.includes(layer.wave)) errors.push('wave is invalid');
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
