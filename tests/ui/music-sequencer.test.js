import { describe, it, expect, vi } from 'vitest';
import { createSequencer } from '../../src/ui/audio/music/sequencer.js';

const voice = (freq, dur, vel) => ({ layers: [{ kind: 'tone', wave: 'sine', freq: [freq, freq], at: 0, dur, gain: vel }] });
const INSTRUMENTS = { pluck: { sustained: false, voice }, pad: { sustained: true, voice } };
const everyStep = (semi = 0) => Array.from({ length: 16 }, (_, step) => ({ step, semi, len: 1 }));

function makeTrack(overrides = {}) {
  return {
    id: 't', bpm: 120, rootHz: 220, loop: true,
    layers: { lead: { instrument: 'pluck', gain: 1, tier: 'base' } },
    bars: [{ lead: everyStep() }],
    ...overrides,
  };
}

function setup(options = {}) {
  let time = 0;
  let tickFn = null;
  const audio = { clock: vi.fn(() => time), schedule: vi.fn(() => true) };
  const timers = {
    setInterval: vi.fn((fn) => { tickFn = fn; return 1; }),
    clearInterval: vi.fn(() => { tickFn = null; }),
  };
  const seq = createSequencer({ audio, instruments: INSTRUMENTS, timers, ...options });
  const ticksTo = (target, stepSec = 0.025) => {
    while (time < target - 1e-9) {
      time = Math.min(target, time + stepSec);
      tickFn?.();
    }
  };
  return {
    seq, audio, timers, ticksTo,
    setTime: (t) => { time = t; },
    tick: () => tickFn?.(),
    hasTimer: () => tickFn !== null,
    ats: () => audio.schedule.mock.calls.map((c) => Math.round(c[1].at * 1000) / 1000),
    freqs: () => audio.schedule.mock.calls.map((c) => c[0].layers[0].freq[0]),
  };
}

describe('createSequencer', () => {
  it('音符照音訊時鐘排程,每個音只排一次', () => {
    const t = setup();
    t.seq.play(makeTrack(), 'ch');
    t.ticksTo(0.4);
    expect(t.ats().slice(0, 4)).toEqual([0.05, 0.175, 0.3, 0.425]);
    expect(new Set(t.ats()).size).toBe(t.ats().length);
    expect(t.audio.schedule.mock.calls[0][1].channel).toBe('ch');
  });
  it('音高 = rootHz × 2^(semi/12),和弦陣列排多個音', () => {
    const t = setup();
    t.seq.play(makeTrack({ bars: [{ lead: [{ step: 0, semi: 12, len: 2 }, { step: 1, semi: [0, 4, 7], len: 1 }] }] }), 'ch');
    t.ticksTo(0.1);
    const f = t.freqs();
    expect(f[0]).toBeCloseTo(440, 6);
    expect(f.slice(1)).toEqual([220, 220 * 2 ** (4 / 12), 220 * 2 ** (7 / 12)]);
    expect(t.audio.schedule.mock.calls[0][0].layers[0].dur).toBeCloseTo(0.25, 6);
  });
  it('humanize 讓短音稍晚、稍輕;持續音照譜的時間', () => {
    const t = setup({ random: () => 0.5 });
    const layers = { lead: { instrument: 'pluck', gain: 1, tier: 'base' }, bed: { instrument: 'pad', gain: 1, tier: 'base' } };
    const one = [{ step: 0, semi: 0, len: 1 }];
    t.seq.play(makeTrack({ layers, humanize: { time: 0.02, vel: 0.2 }, bars: [{ lead: one, bed: one }] }), 'ch');
    const [lead, bed] = t.audio.schedule.mock.calls;
    expect(lead[1].at).toBeCloseTo(0.06, 6);
    expect(lead[0].layers[0].gain).toBeCloseTo(0.9, 6);
    expect(bed[1].at).toBeCloseTo(0.05, 6);
  });
  it('力度與層音量相乘', () => {
    const t = setup();
    const track = makeTrack({ layers: { lead: { instrument: 'pluck', gain: 0.5, tier: 'base' } }, bars: [{ lead: [{ step: 0, semi: 0, len: 1, vel: 0.6 }] }] });
    t.seq.play(track, 'ch');
    t.ticksTo(0.05);
    expect(t.audio.schedule.mock.calls[0][0].layers[0].gain).toBeCloseTo(0.3, 6);
  });
  it('intense 層在下一個小節線才進來,也在小節線才離開', () => {
    const t = setup();
    const track = makeTrack({
      layers: { lead: { instrument: 'pluck', gain: 1, tier: 'base' }, hot: { instrument: 'pluck', gain: 1, tier: 'intense' } },
      bars: [{ lead: [{ step: 0, semi: 0, len: 1 }], hot: everyStep(12) }],
    });
    t.seq.play(track, 'ch');
    t.ticksTo(0.5);
    t.seq.setIntense(true);
    t.ticksTo(2.0);
    const hotAts = () => t.audio.schedule.mock.calls.filter((c) => c[0].layers[0].freq[0] > 300).map((c) => c[1].at);
    expect(hotAts().length).toBeGreaterThan(0);
    expect(Math.min(...hotAts())).toBeCloseTo(2.05, 6);
    t.seq.setIntense(false);
    t.ticksTo(4.2);
    expect(Math.max(...hotAts())).toBeLessThan(4.05);
    expect(Math.max(...hotAts())).toBeGreaterThan(3.9);
  });
  it('loop 播完回到第一小節', () => {
    const t = setup();
    const track = makeTrack({ bars: [{ lead: [{ step: 0, semi: 0, len: 1 }] }, { lead: [{ step: 0, semi: 12, len: 1 }] }] });
    t.seq.play(track, 'ch');
    t.ticksTo(4.1);
    expect(t.freqs()).toEqual([220, 440, 220]);
  });
  it('不 loop 的播完呼叫 onEnd 一次並停止', () => {
    const t = setup();
    const onEnd = vi.fn();
    t.seq.play(makeTrack({ loop: false, bars: [{ lead: [{ step: 0, semi: 0, len: 4 }] }] }), 'ch', { onEnd });
    t.ticksTo(1.5);
    expect(onEnd).not.toHaveBeenCalled();
    t.ticksTo(2.2);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(t.seq.isPlaying()).toBe(false);
    expect(t.hasTimer()).toBe(false);
    expect(t.audio.schedule).toHaveBeenCalledTimes(1);
  });
  it('時鐘是 null 時不排程,恢復後從現在開始', () => {
    const t = setup();
    t.audio.clock.mockReturnValue(null);
    t.seq.play(makeTrack(), 'ch');
    t.tick();
    expect(t.audio.schedule).not.toHaveBeenCalled();
    t.audio.clock.mockReturnValue(10);
    t.tick();
    expect(t.ats()[0]).toBeCloseTo(10.05, 6);
  });
  it('時鐘跳很遠時不補播漏掉的音', () => {
    const t = setup();
    t.seq.play(makeTrack(), 'ch');
    t.ticksTo(1);
    const before = t.audio.schedule.mock.calls.length;
    t.setTime(300);
    t.tick();
    const added = t.ats().slice(before);
    expect(Math.min(...added)).toBeGreaterThanOrEqual(300);
    expect(added.length).toBeLessThanOrEqual(2);
  });
  it('pause 停止排程,在小節線暫停時 resume 接著下一小節播', () => {
    const t = setup();
    const track = makeTrack({ bars: [{ lead: everyStep(0) }, { lead: everyStep(12) }] });
    t.seq.play(track, 'ch');
    t.ticksTo(1.7);
    t.seq.pause();
    expect(t.hasTimer()).toBe(false);
    const count = t.audio.schedule.mock.calls.length;
    t.setTime(50);
    t.seq.resume();
    const next = t.audio.schedule.mock.calls[count];
    expect(next[1].at).toBeCloseTo(50.05, 6);
    expect(count).toBe(16);
    expect(next[0].layers[0].freq[0]).toBe(440);
  });
  it('resume 從目前小節的開頭重來,持續音(鋪底)不會缺', () => {
    const t = setup();
    const track = makeTrack({
      layers: { lead: { instrument: 'pluck', gain: 1, tier: 'base' }, pad: { instrument: 'pad', gain: 1, tier: 'base' } },
      bars: [{ lead: everyStep(0), pad: [{ step: 0, semi: 7, len: 16 }] }],
    });
    t.seq.play(track, 'ch');
    t.ticksTo(1);
    t.seq.pause();
    const count = t.audio.schedule.mock.calls.length;
    t.setTime(20);
    t.seq.resume();
    const sustainedAfter = t.audio.schedule.mock.calls.slice(count).filter((c) => c[1].sustained);
    expect(sustainedAfter).toHaveLength(1);
    expect(sustainedAfter[0][1].at).toBeCloseTo(20.05, 6);
  });
  it('短暫停後恢復,小節還沒播完時不重觸發持續音', () => {
    const t = setup();
    const track = makeTrack({
      layers: { lead: { instrument: 'pluck', gain: 1, tier: 'base' }, pad: { instrument: 'pad', gain: 1, tier: 'base' } },
      bars: [{ lead: everyStep(0), pad: [{ step: 0, semi: 7, len: 16 }] }],
    });
    t.seq.play(track, 'ch');
    t.ticksTo(0.6);
    t.seq.pause();
    t.seq.resume();
    t.seq.pause();
    const count = t.audio.schedule.mock.calls.length;
    t.setTime(1.1);
    t.seq.resume();
    t.ticksTo(1.5);
    const sustainedAfter = t.audio.schedule.mock.calls.slice(count).filter((c) => c[1].sustained);
    expect(sustainedAfter).toHaveLength(0);
    expect(t.audio.schedule.mock.calls.length).toBeGreaterThan(count);
  });
  it('預排時間至少 0.25 秒,手機主執行緒卡一下也不掉音', () => {
    const t = setup();
    t.seq.play(makeTrack(), 'ch');
    expect(t.ats()).toEqual([0.05, 0.175]);
  });
  it('stop 清掉計時器', () => {
    const t = setup();
    t.seq.play(makeTrack(), 'ch');
    expect(t.seq.isPlaying()).toBe(true);
    t.seq.stop();
    expect(t.timers.clearInterval).toHaveBeenCalled();
    expect(t.seq.isPlaying()).toBe(false);
  });
  it('持續型樂器用 sustained: true 排程', () => {
    const t = setup();
    const track = makeTrack({ layers: { lead: { instrument: 'pad', gain: 1, tier: 'base' } }, bars: [{ lead: [{ step: 0, semi: 0, len: 16 }] }] });
    t.seq.play(track, 'ch');
    t.ticksTo(0.05);
    expect(t.audio.schedule.mock.calls[0][1].sustained).toBe(true);
  });
});
