import { describe, it, expect, vi } from 'vitest';
import { SILENT_AUDIO, VOLUME_GAIN, createAudio } from '../../src/ui/audio/engine.js';
import { createFakeContext } from './fake-audio.js';

function setup({ state = 'running', level = 2 } = {}) {
  const ctx = createFakeContext({ state });
  let clock = 0;
  const createContext = vi.fn(() => ctx);
  const audio = createAudio({ createContext, now: () => clock });
  audio.setVolume(level);
  return { audio, ctx, createContext, advance: (ms) => { clock += ms; } };
}
const started = (ctx) => [...ctx.created.oscillators, ...ctx.created.sources].filter((n) => n.start.mock.calls.length > 0);

describe('createAudio', () => {
  it('第一次需要時才建立音訊裝置', () => {
    const { audio, createContext } = setup();
    expect(createContext).not.toHaveBeenCalled();
    expect(audio.play('bossBoom')).toBe(true);
    expect(createContext).toHaveBeenCalledTimes(1);
    audio.play('ultFire');
    expect(createContext).toHaveBeenCalledTimes(1);
  });
  it('音量為 0 時不出聲,也不建立任何東西', () => {
    const { audio, createContext } = setup({ level: 0 });
    expect(audio.play('bossBoom')).toBe(false);
    expect(createContext).not.toHaveBeenCalled();
  });
  it('總音量照等級設定,不合理的等級被忽略', () => {
    const { audio, ctx } = setup({ level: 3 });
    audio.play('preview');
    const master = ctx.created.gains[0];
    expect(master.gain.value).toBe(VOLUME_GAIN[3]);
    audio.setVolume(1);
    expect(master.gain.value).toBe(VOLUME_GAIN[1]);
    audio.setVolume(9);
    audio.setVolume(NaN);
    expect(master.gain.value).toBe(VOLUME_GAIN[1]);
  });
  it('不認得的名稱回 false', () => { expect(setup().audio.play('nope')).toBe(false); });
  it('還沒被允許出聲時不排程,unlock 會要求恢復,恢復期間就能出聲', async () => {
    const { audio, ctx } = setup({ state: 'suspended' });
    expect(audio.play('bossBoom')).toBe(false);
    expect(started(ctx)).toHaveLength(0);
    audio.unlock();
    expect(ctx.resume).toHaveBeenCalled();
    expect(ctx.state).toBe('suspended');
    expect(audio.play('bossBoom')).toBe(true);
    await ctx.resume.mock.results[0].value;
    expect(ctx.state).toBe('running');
    expect(audio.play('ultFire')).toBe(true);
  });
  it('恢復被拒絕時回到不出聲,也不丟例外', async () => {
    const ctx = createFakeContext({ state: 'suspended', rejectResume: true });
    const audio = createAudio({ createContext: () => ctx, now: () => 0 });
    audio.setVolume(2);
    expect(() => audio.unlock()).not.toThrow();
    expect(audio.play('bossBoom')).toBe(true);
    await ctx.resume.mock.results[0].value.catch(() => {});
    await Promise.resolve();
    expect(ctx.state).toBe('suspended');
    expect(audio.play('ultFire')).toBe(false);
  });
  it('建立失敗不會丟例外,下一次 unlock 再試', () => {
    const ctx = createFakeContext();
    const createContext = vi.fn().mockImplementationOnce(() => { throw new Error('blocked'); }).mockImplementation(() => ctx);
    const audio = createAudio({ createContext, now: () => 0 });
    audio.setVolume(2);
    expect(() => audio.play('bossBoom')).not.toThrow();
    expect(audio.play('bossBoom')).toBe(false);
    audio.unlock();
    expect(audio.play('bossBoom')).toBe(true);
  });
  it('瀏覽器不支援時永遠安靜,不丟例外', () => {
    const audio = createAudio({ createContext: () => null, now: () => 0 });
    audio.setVolume(3);
    audio.unlock();
    expect(audio.play('bossBoom')).toBe(false);
    expect(() => { audio.stopAll(); audio.dispose(); }).not.toThrow();
  });
  it('同一個聲音在最小間隔內只響一次', () => {
    const { audio, advance } = setup();
    expect(audio.play('hit')).toBe(true);
    advance(20);
    expect(audio.play('hit')).toBe(false);
    advance(200);
    expect(audio.play('hit')).toBe(true);
  });
  it('rate 會乘在頻率上', () => {
    const { audio, ctx } = setup();
    audio.play('preview', { rate: 2 });
    const osc = ctx.created.oscillators[0];
    const base = createFakeContext();
    const plain = createAudio({ createContext: () => base, now: () => 0 });
    plain.setVolume(2);
    plain.play('preview');
    const first = (o) => o.frequency.setValueAtTime.mock.calls[0][0];
    expect(first(osc)).toBeCloseTo(first(base.created.oscillators[0]) * 2, 5);
  });
  it('stopAll 讓所有正在響的聲音停下來', () => {
    const { audio, ctx } = setup();
    audio.play('bossBoom');
    audio.play('ultFire');
    audio.stopAll();
    for (const node of started(ctx)) expect(node.stop).toHaveBeenCalled();
  });
});

describe('輸出鏈', () => {
  it('音源先過限幅器,再過總音量,最後到輸出', () => {
    const { audio, ctx } = setup();
    audio.play('bossBoom');
    const [compressor] = ctx.created.compressors;
    const [master] = ctx.created.gains;
    expect(compressor.threshold.value).toBe(-6);
    expect(compressor.ratio.value).toBe(20);
    expect(compressor.connectedTo).toContain(master);
    expect(master.connectedTo).toContain(ctx.destination);
    expect(master.connectedTo).not.toContain(compressor);
    const voiceGains = ctx.created.gains.slice(1);
    expect(voiceGains.length).toBeGreaterThan(0);
    for (const gain of voiceGains) expect(gain.connectedTo).toContain(compressor);
  });
});

describe('SILENT_AUDIO', () => {
  it('什麼都不做', () => {
    expect(SILENT_AUDIO.play('hit')).toBe(false);
    expect(() => { SILENT_AUDIO.setVolume(2); SILENT_AUDIO.unlock(); SILENT_AUDIO.stopAll(); SILENT_AUDIO.dispose(); }).not.toThrow();
  });
});
