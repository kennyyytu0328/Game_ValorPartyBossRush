// 程式產生的音色素材:撥弦(Karplus-Strong 弦振動模型)、爆裂顆粒、飽和曲線。
// 每個 AudioContext 各有一份快取,第一次用到才計算;沒有任何音檔。

const PLUCK_SEC = 1.6;
const PLUCK_FADE_SEC = 0.15; // 取樣結尾收乾淨,低音弦還在響時不會「喀」一聲
const PLUCK_GRID = 4; // 每 4 個半音算一條弦,中間的音高用播放速度補
const PLUCK_REF_HZ = 440;
const PLUCK_POSITION = 0.17; // 撥弦點:在弦長 17% 的地方,少掉一部分泛音,比較像真的弦
const SEMITONES = 12;
const BRIGHT_STEPS = 4;
const CRACKLE_SEC = 1.5;
const CRACKLES_PER_SEC = 70;
const CRACKLE_DECAY_SEC = 0.004;
const CURVE_POINTS = 257;

const banks = new WeakMap();

function bankOf(ctx) {
  if (!banks.has(ctx)) banks.set(ctx, { plucks: new Map(), curves: new Map(), crackle: null });
  return banks.get(ctx);
}

function cached(map, key, build) {
  if (!map.has(key)) map.set(key, build());
  return map.get(key);
}

function excitation(period, bright, random) {
  const soft = 1 - bright;
  let last = 0;
  const raw = Array.from({ length: period }, () => {
    last = soft * last + (1 - soft * 0.9) * (random() * 2 - 1);
    return last;
  });
  const offset = Math.max(1, Math.round(period * PLUCK_POSITION));
  const shaped = raw.map((v, i) => v - raw[(i + period - offset) % period]);
  const mean = shaped.reduce((sum, v) => sum + v, 0) / period;
  return shaped.map((v) => v - mean);
}

function normalize(data) {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return;
  for (let i = 0; i < data.length; i += 1) data[i] /= peak;
}

// 回傳寫好的取樣與它真正的基頻;damp 越大高頻消失得越快
export function renderPluck(data, sampleRate, freq, bright, random = Math.random) {
  const damp = Math.min(0.5, Math.max(0.08, 150 / freq)) * (1 - 0.5 * bright);
  const period = Math.max(2, Math.round(sampleRate / freq - damp));
  const ringSec = Math.min(4, Math.max(1.2, 700 / freq));
  const loss = 10 ** (-3 / (freq * ringSec));
  data.set(excitation(period, bright, random).slice(0, data.length));
  for (let i = period; i < data.length; i += 1) {
    const older = i > period ? data[i - period - 1] : 0;
    data[i] = loss * ((1 - damp) * data[i - period] + damp * older);
  }
  const fade = Math.min(data.length, Math.floor(sampleRate * PLUCK_FADE_SEC));
  for (let i = 0; i < fade; i += 1) data[data.length - 1 - i] *= i / fade;
  normalize(data);
  return sampleRate / (period + damp);
}

// 給定音高,回傳 { buffer, rate }:播放速度已經修正到準確的音高
export function pluckBuffer(ctx, freq, bright) {
  const grid = Math.round((SEMITONES * Math.log2(freq / PLUCK_REF_HZ)) / PLUCK_GRID) * PLUCK_GRID;
  const step = Math.round(bright * BRIGHT_STEPS) / BRIGHT_STEPS;
  const string = cached(bankOf(ctx).plucks, `${grid}:${step}`, () => {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * PLUCK_SEC), ctx.sampleRate);
    const baseHz = renderPluck(buffer.getChannelData(0), ctx.sampleRate, PLUCK_REF_HZ * 2 ** (grid / SEMITONES), step);
    return { buffer, baseHz };
  });
  return { buffer: string.buffer, rate: freq / string.baseHz };
}

// 稀疏的小爆點:火焰劈啪、碎冰、電弧
export function crackleBuffer(ctx) {
  const bank = bankOf(ctx);
  if (bank.crackle) return bank.crackle;
  const { sampleRate } = ctx;
  const length = Math.floor(sampleRate * CRACKLE_SEC);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const fade = Math.exp(-1 / (sampleRate * CRACKLE_DECAY_SEC));
  let level = 0;
  for (let i = 0; i < length; i += 1) {
    level = Math.random() < CRACKLES_PER_SEC / sampleRate ? 0.3 + 0.7 * Math.random() : level * fade;
    data[i] = level * (Math.random() * 2 - 1);
  }
  bank.crackle = buffer;
  return buffer;
}

// tanh 飽和:amount 越大越粗、越有份量(峰值維持在 1)
export function driveCurve(ctx, amount) {
  return cached(bankOf(ctx).curves, amount, () => Float32Array.from({ length: CURVE_POINTS }, (_, i) => {
    const x = (i / (CURVE_POINTS - 1)) * 2 - 1;
    return Math.tanh(amount * x) / Math.tanh(amount);
  }));
}
