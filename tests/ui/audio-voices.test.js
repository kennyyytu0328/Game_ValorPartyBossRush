import { describe, it, expect } from 'vitest';
import { startLayers, makeNoiseBuffer, soundErrors } from '../../src/ui/audio/voices.js';
import { createFakeContext } from './fake-audio.js';

const tone = (extra = {}) => ({ kind: 'tone', wave: 'sine', freq: [440, 440], at: 0, dur: 1, gain: 0.5, ...extra });
const noise = (extra = {}) => ({ kind: 'noise', filter: 'lowpass', cutoff: [800, 400], at: 0, dur: 0.5, gain: 0.4, ...extra });

function run(layers, start = 2) {
  const ctx = createFakeContext();
  const out = ctx.createGain();
  const reverbIn = ctx.createGain();
  const echoIn = ctx.createGain();
  const before = ctx.created.gains.length;
  const sources = startLayers(ctx, { layers }, { start, rate: 1, out, reverbIn, echoIn, noiseBuffer: makeNoiseBuffer(ctx) });
  return { ctx, out, reverbIn, echoIn, sources, newGains: ctx.created.gains.slice(before) };
}

describe('startLayers', () => {
  it('沒有新欄位時和原本一樣', () => {
    const { ctx, sources, newGains, out } = run([tone()]);
    expect(ctx.created.oscillators).toHaveLength(1);
    expect(newGains).toHaveLength(1);
    const env = newGains[0].gain;
    expect(env.setValueAtTime).toHaveBeenCalledWith(0.0001, 2);
    expect(env.exponentialRampToValueAtTime.mock.calls).toEqual([[0.5, 2.005], [0.0001, 3]]);
    expect(newGains[0].connectedTo).toContain(out);
    expect(sources[0].start).toHaveBeenCalledWith(2);
    expect(sources[0].stop).toHaveBeenCalledWith(3.02);
  });
  it('unison 3、detune 20 建三個振盪器,detune 是 -10/0/10', () => {
    const { ctx, newGains } = run([tone({ unison: 3, detune: 20 })]);
    expect(ctx.created.oscillators).toHaveLength(3);
    const detunes = ctx.created.oscillators.map((o) => o.detune.value);
    expect(detunes).toEqual([-10, 0, 10]);
    const voiceGains = newGains.filter((g) => g.gain.value === 1 / 3);
    expect(voiceGains).toHaveLength(3);
    const env = newGains.find((g) => g.gain.exponentialRampToValueAtTime.mock.calls.length > 0);
    expect(env.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.5, expect.any(Number));
  });
  it('tone 有 filter 時中間串一個濾波器,cutoff 會從頭滑到尾', () => {
    const { ctx, newGains } = run([tone({ filter: 'lowpass', cutoff: [400, 2400], q: 2 })]);
    const [filter] = ctx.created.filters;
    expect(ctx.created.oscillators[0].connectedTo).toContain(filter);
    expect(filter.frequency.setValueAtTime).toHaveBeenCalledWith(400, 2);
    expect(filter.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(2400, 3);
    expect(filter.Q.value).toBe(2);
    expect(filter.connectedTo).toContain(newGains[0]);
  });
  it('cutoff 前後一樣時不排頻率滑動', () => {
    const { ctx } = run([tone({ filter: 'bandpass', cutoff: [700, 700] })]);
    const [filter] = ctx.created.filters;
    expect(filter.frequency.setValueAtTime).toHaveBeenCalledWith(700, 2);
    expect(filter.frequency.exponentialRampToValueAtTime).not.toHaveBeenCalled();
  });
  it('attack 與 release 改變包絡', () => {
    const { newGains } = run([tone({ attack: 0.2, release: 0.3 })]);
    const env = newGains[0].gain;
    expect(env.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.5, 2.2);
    expect(env.setValueAtTime).toHaveBeenCalledWith(0.5, 2.7);
    expect(env.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, 3);
  });
  it('send 0.5 接一個 0.5 的 gain 到 reverbIn;echo 同理到 echoIn;沒有就不接', () => {
    const { newGains, reverbIn, echoIn } = run([tone({ send: 0.5, echo: 0.3 })]);
    const toReverb = newGains.filter((g) => g.connectedTo.includes(reverbIn));
    const toEcho = newGains.filter((g) => g.connectedTo.includes(echoIn));
    expect(toReverb.map((g) => g.gain.value)).toEqual([0.5]);
    expect(toEcho.map((g) => g.gain.value)).toEqual([0.3]);
    const plain = run([tone()]);
    expect(plain.newGains.some((g) => g.connectedTo.includes(plain.reverbIn))).toBe(false);
  });
  it('pan 建 StereoPanner,值照設定', () => {
    const { ctx, out } = run([noise({ pan: -0.4 })]);
    expect(ctx.created.panners).toHaveLength(1);
    expect(ctx.created.panners[0].pan.value).toBe(-0.4);
    expect(ctx.created.panners[0].connectedTo).toContain(out);
  });
  it('noise 層用循環噪音源與濾波器', () => {
    const { ctx, sources } = run([noise()]);
    expect(ctx.created.sources).toHaveLength(1);
    expect(sources[0].loop).toBe(true);
    expect(ctx.created.filters[0].type).toBe('lowpass');
  });
});

describe('soundErrors', () => {
  it('合法的回空陣列', () => {
    expect(soundErrors({ layers: [tone({ unison: 2, detune: 10, send: 0.4, pan: 0.2, release: 0.3 }), noise()] })).toEqual([]);
  });
  it.each([
    ['wave', tone({ wave: 'organ' })],
    ['freq', tone({ freq: [0, 440] })],
    ['gain', tone({ gain: 1.2 })],
    ['unison low', tone({ unison: 0 })],
    ['unison high', tone({ unison: 5 })],
    ['send', tone({ send: 1.5 })],
    ['echo', tone({ echo: -0.1 })],
    ['pan', tone({ pan: 2 })],
    ['release', tone({ release: 2 })],
    ['filter', noise({ filter: 'notchy' })],
  ])('soundErrors 抓出不合法的欄位:%s', (_name, layer) => {
    expect(soundErrors({ layers: [layer] }).length).toBeGreaterThan(0);
  });
  it('沒有 layers 也是錯誤', () => { expect(soundErrors({}).length).toBeGreaterThan(0); });
});
