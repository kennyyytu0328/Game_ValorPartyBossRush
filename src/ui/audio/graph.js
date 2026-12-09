// 音訊節點圖:音效匯流排、音樂匯流排(經 duck)→ 限幅器 → 總音量 → 輸出;
// 殘響(程式產生的 impulse)與回音(回授延遲)是共用的送出效果。

const LIMITER = { threshold: -6, knee: 3, ratio: 20, attack: 0.003, release: 0.15 };
const REVERB_SEC = 2;
const REVERB_DECAY = 3;
const ECHO_SEC = 0.32;
const ECHO_FEEDBACK = 0.35;
const ECHO_WET = 0.5;

export function makeImpulse(ctx, seconds, decayPower) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decayPower;
  }
  return buffer;
}

function buildReverb(ctx, limiter) {
  const reverbIn = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx, REVERB_SEC, REVERB_DECAY);
  reverbIn.connect(convolver);
  convolver.connect(limiter);
  return reverbIn;
}

function buildEcho(ctx, limiter) {
  const echoIn = ctx.createGain();
  const delay = ctx.createDelay(1);
  delay.delayTime.value = ECHO_SEC;
  const feedback = ctx.createGain();
  feedback.gain.value = ECHO_FEEDBACK;
  const wet = ctx.createGain();
  wet.gain.value = ECHO_WET;
  echoIn.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(limiter);
  return echoIn;
}

export function buildGraph(ctx) {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  for (const [name, value] of Object.entries(LIMITER)) limiter[name].value = value;
  limiter.connect(master);
  master.connect(ctx.destination);
  const sfxBus = ctx.createGain();
  sfxBus.connect(limiter);
  const duck = ctx.createGain();
  duck.connect(limiter);
  const musicBus = ctx.createGain();
  musicBus.connect(duck);
  const reverbIn = buildReverb(ctx, limiter);
  const echoIn = buildEcho(ctx, limiter);
  return { master, limiter, sfxBus, musicBus, duck, reverbIn, echoIn };
}
