import { describe, it, expect, vi } from 'vitest';
import { SOUNDS as GAME_SOUNDS } from '../../src/ui/audio/sounds.js';
import { createAudio } from '../../src/ui/audio/engine.js';
import { createFakeContext, graphNodes } from './fake-audio.js';

const tone = (dur, gain = 0.3) => ({ kind: 'tone', wave: 'sine', freq: [440, 440], at: 0, dur, gain });
const SOUNDS = {
  big: { duck: true, layers: [tone(0.4), { ...tone(0.5), at: 0.3 }] },
  small: { layers: [tone(0.1)] },
  short: { duck: true, layers: [tone(0.1)] },
};
const NOTE = { layers: [tone(0.3)] };

function fakeDoc() {
  const listeners = new Map();
  return {
    hidden: false,
    addEventListener: vi.fn((type, fn) => listeners.set(type, fn)),
    removeEventListener: vi.fn((type) => listeners.delete(type)),
    fire(type) { listeners.get(type)?.(); },
    has: (type) => listeners.has(type),
  };
}

function setup({ ctx = createFakeContext(), doc } = {}) {
  const audio = createAudio({ createContext: () => ctx, now: () => 0, sounds: SOUNDS, doc });
  audio.unlock();
  return { audio, ctx };
}

describe('壓低音樂', () => {
  it('duck 的音效讓音樂壓低,播完後回來', () => {
    const { audio, ctx } = setup();
    audio.unlock();
    ctx.currentTime = 2;
    audio.play('big');
    const { duck } = graphNodes(ctx);
    const calls = duck.gain.setTargetAtTime.mock.calls;
    expect(calls[0][0]).toBe(0.5);
    expect(calls[0][1]).toBe(2);
    expect(calls[1][0]).toBe(1);
    expect(calls[1][1]).toBeCloseTo(2.8, 5);
  });
  it('長的 duck 音效中途再來一個短的,音樂等長的播完才回來', () => {
    const { audio, ctx } = setup();
    ctx.currentTime = 2;
    audio.play('big');
    ctx.currentTime = 2.1;
    audio.play('short');
    const releases = graphNodes(ctx).duck.gain.setTargetAtTime.mock.calls.filter((c) => c[0] === 1);
    expect(releases.at(-1)[1]).toBeCloseTo(2.8, 5);
  });
  it('一般音效不壓音樂', () => {
    const { audio, ctx } = setup();
    audio.play('small');
    expect(graphNodes(ctx).duck.gain.setTargetAtTime).not.toHaveBeenCalled();
  });
});

describe('同時發聲上限', () => {
  it('短音樂音超過上限時被跳過,持續音不受影響', () => {
    const { audio } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 48; i += 1) expect(audio.schedule(NOTE, { at: 0.1, channel })).toBe(true);
    expect(audio.schedule(NOTE, { at: 0.1, channel })).toBe(false);
    expect(audio.schedule(NOTE, { at: 0.1, channel, sustained: true })).toBe(true);
  });
  it('播完的音不再佔名額', () => {
    const { audio, ctx } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 48; i += 1) audio.schedule(NOTE, { at: 0.1, channel });
    ctx.currentTime = 1;
    expect(audio.schedule(NOTE, { at: 1.1, channel })).toBe(true);
  });
  it('音效只在總數超過 80 時才被擋', () => {
    const { audio } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 48; i += 1) audio.schedule(NOTE, { at: 0.1, channel });
    for (let i = 0; i < 32; i += 1) expect(audio.play('small')).toBe(true);
    expect(audio.play('small')).toBe(false);
  });
  it('大招(duck)在一般音效滿了以後還是出得了聲,但也有自己的上限', () => {
    const { audio } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 48; i += 1) audio.schedule(NOTE, { at: 0.1, channel });
    for (let i = 0; i < 32; i += 1) audio.play('small');
    for (let i = 0; i < 45; i += 1) expect(audio.play('big')).toBe(true);
    expect(audio.play('big')).toBe(false);
  });
  it('最重的五個大招和蓄力聲同時響,每一個都出得來,接著的魔王警告也是', () => {
    const ctx = createFakeContext();
    const audio = createAudio({ createContext: () => ctx, now: () => 0, sounds: GAME_SOUNDS, doc: fakeDoc() });
    audio.unlock();
    const sources = (name) => GAME_SOUNDS[name].layers.reduce((n, l) => n + (l.unison ?? 1) + (l.vibrato ? 1 : 0) + (l.fm ? 1 : 0), 0);
    const heaviest = Object.keys(GAME_SOUNDS).filter((n) => n.startsWith('ult-')).sort((a, b) => sources(b) - sources(a)).slice(0, 5);
    for (const name of ['ultCharge', ...heaviest, 'nukeWarning']) expect(audio.play(name), name).toBe(true);
  });
  it('疊很多大招時,音樂和一般音效不會被擠掉;stopAll 也會停掉大招', () => {
    const { audio, ctx } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 45; i += 1) audio.play('big');
    const bigSources = [...ctx.created.oscillators];
    for (let i = 0; i < 48; i += 1) expect(audio.schedule(NOTE, { at: 0.1, channel })).toBe(true);
    expect(audio.play('small')).toBe(true);
    const stops = bigSources.map((s) => s.stop.mock.calls.length);
    audio.stopAll();
    bigSources.forEach((s, i) => expect(s.stop.mock.calls.length).toBe(stops[i] + 1));
  });
});

describe('startLoop', () => {
  const AMBIENCE = { layers: [{ filter: 'bandpass', cutoff: 800, q: 2, gain: 0.1, lfoHz: 0.2, lfoDepth: 0.3 }] };
  it('startLoop 每層一個循環噪音源加 LFO,stop 會淡出後停止', () => {
    const { audio, ctx } = setup();
    const channel = audio.createChannel();
    const loop = audio.startLoop(AMBIENCE, channel);
    const [src] = ctx.created.sources;
    expect(src.loop).toBe(true);
    expect(src.start).toHaveBeenCalled();
    const lfo = ctx.created.oscillators.at(-1);
    expect(lfo.frequency.value).toBe(0.2);
    const filter = ctx.created.filters.at(-1);
    expect(filter.type).toBe('bandpass');
    expect(filter.frequency.value).toBe(800);
    const lfoGain = ctx.created.gains.find((g) => g.connectedTo.includes(filter.frequency));
    expect(lfoGain.gain.value).toBeCloseTo(240, 5);
    ctx.currentTime = 5;
    loop.stop(1);
    const layerGain = ctx.created.gains.find((g) => g.gain.value === 0.1);
    expect(layerGain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 6);
    expect(src.stop).toHaveBeenCalledWith(6);
    expect(lfo.stop).toHaveBeenCalledWith(6);
  });
  it('沒有 channel 或音樂關掉時回 null', () => {
    const { audio } = setup();
    expect(audio.startLoop(AMBIENCE, null)).toBeNull();
    const channel = audio.createChannel();
    audio.setMusicVolume(0);
    expect(audio.startLoop(AMBIENCE, channel)).toBeNull();
  });
  it('持續音不被上限擋', () => {
    const { audio } = setup();
    const channel = audio.createChannel();
    for (let i = 0; i < 48; i += 1) audio.schedule(NOTE, { at: 0.1, channel });
    expect(audio.startLoop(AMBIENCE, channel)).not.toBeNull();
  });
});

describe('分頁隱藏', () => {
  it('分頁隱藏時暫停音訊裝置,回來時恢復', () => {
    const doc = fakeDoc();
    const { audio, ctx } = setup({ doc });
    audio.unlock();
    doc.hidden = true;
    doc.fire('visibilitychange');
    expect(ctx.suspend).toHaveBeenCalled();
    doc.hidden = false;
    doc.fire('visibilitychange');
    expect(ctx.resume).toHaveBeenCalled();
  });
  it('恢復被拒絕時不丟例外', async () => {
    const doc = fakeDoc();
    const ctx = createFakeContext({ rejectResume: true });
    const { audio } = setup({ ctx, doc });
    audio.unlock();
    doc.hidden = true;
    doc.fire('visibilitychange');
    doc.hidden = false;
    expect(() => doc.fire('visibilitychange')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();
  });
  it('沒有音訊裝置時隱藏分頁什麼都不做', () => {
    const doc = fakeDoc();
    createAudio({ createContext: () => null, now: () => 0, sounds: SOUNDS, doc }).unlock();
    doc.hidden = true;
    expect(() => doc.fire('visibilitychange')).not.toThrow();
  });
  it('dispose 移除 visibilitychange 監聽', () => {
    const doc = fakeDoc();
    const { audio } = setup({ doc });
    expect(doc.has('visibilitychange')).toBe(true);
    audio.dispose();
    expect(doc.has('visibilitychange')).toBe(false);
  });
});

describe('第一次手勢之前', () => {
  it('unlock 前即使音訊裝置已在執行也不出聲、不排音樂', () => {
    const ctx = createFakeContext({ state: 'running' });
    const audio = createAudio({ createContext: () => ctx, now: () => 0, sounds: SOUNDS });
    const channel = audio.createChannel();
    expect(audio.clock()).toBeNull();
    expect(audio.play('small')).toBe(false);
    expect(audio.schedule(NOTE, { at: 0.1, channel })).toBe(false);
    audio.unlock();
    expect(audio.clock()).toBe(0);
    expect(audio.play('small')).toBe(true);
  });
});
