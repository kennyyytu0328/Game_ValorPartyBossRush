import { describe, it, expect, vi } from 'vitest';
import { SILENT_AUDIO, VOLUME_GAIN, createAudio } from '../../src/ui/audio/engine.js';
import { createFakeContext, graphNodes } from './fake-audio.js';

// gesture: 模擬玩家已經點過畫面(main.js 在第一次點擊時呼叫 unlock)
function setup({ state = 'running', level = 2, gesture = true } = {}) {
  const ctx = createFakeContext({ state });
  let clock = 0;
  const createContext = vi.fn(() => ctx);
  const audio = createAudio({ createContext, now: () => clock });
  audio.setVolume(level);
  if (gesture) audio.unlock();
  return { audio, ctx, createContext, advance: (ms) => { clock += ms; } };
}
const started = (ctx) => [...ctx.created.oscillators, ...ctx.created.sources].filter((n) => n.start.mock.calls.length > 0);

describe('createAudio', () => {
  it('第一次需要時才建立音訊裝置', () => {
    const { audio, createContext } = setup({ gesture: false });
    expect(createContext).not.toHaveBeenCalled();
    audio.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(audio.play('bossBoom')).toBe(true);
    audio.play('ult-flame-swordsman');
    expect(createContext).toHaveBeenCalledTimes(1);
  });
  it('音量為 0 時不出聲,也不建立任何東西', () => {
    const { audio, createContext } = setup({ level: 0, gesture: false });
    expect(audio.play('bossBoom')).toBe(false);
    expect(createContext).not.toHaveBeenCalled();
  });
  it('音效音量照等級設定在音效匯流排,不合理的等級被忽略', () => {
    const { audio, ctx } = setup({ level: 3 });
    audio.play('preview');
    const { sfxBus, master } = graphNodes(ctx);
    expect(sfxBus.gain.value).toBe(VOLUME_GAIN[3]);
    expect(master.gain.value).toBe(1);
    audio.setVolume(1);
    expect(sfxBus.gain.value).toBe(VOLUME_GAIN[1]);
    audio.setVolume(9);
    audio.setVolume(NaN);
    expect(sfxBus.gain.value).toBe(VOLUME_GAIN[1]);
  });
  it('音樂音量獨立', () => {
    const { audio, ctx } = setup({ level: 1 });
    audio.play('preview');
    audio.setMusicVolume(3);
    const { sfxBus, musicBus } = graphNodes(ctx);
    expect(musicBus.gain.value).toBe(VOLUME_GAIN[3]);
    expect(sfxBus.gain.value).toBe(VOLUME_GAIN[1]);
    audio.setMusicVolume(-1);
    expect(musicBus.gain.value).toBe(VOLUME_GAIN[3]);
  });
  it('兩個音量都是 0 時不建立音訊裝置;只有音樂大於 0 時 unlock 會建立', () => {
    const { audio, createContext } = setup({ level: 0, gesture: false });
    audio.setMusicVolume(0);
    audio.unlock();
    expect(audio.createChannel()).toBeNull();
    expect(createContext).not.toHaveBeenCalled();
    audio.setMusicVolume(2);
    audio.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
  });
  it('不認得的名稱回 false', () => { expect(setup().audio.play('nope')).toBe(false); });
  it('還沒被允許出聲時不排程,unlock 會要求恢復,恢復期間就能出聲', async () => {
    const { audio, ctx } = setup({ state: 'suspended', gesture: false });
    expect(audio.play('bossBoom')).toBe(false);
    expect(started(ctx)).toHaveLength(0);
    audio.unlock();
    expect(ctx.resume).toHaveBeenCalled();
    expect(ctx.state).toBe('suspended');
    expect(audio.play('bossBoom')).toBe(true);
    await ctx.resume.mock.results[0].value;
    expect(ctx.state).toBe('running');
    expect(audio.play('ult-flame-swordsman')).toBe(true);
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
    expect(audio.play('ult-flame-swordsman')).toBe(false);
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
    plain.unlock();
    plain.play('preview');
    const first = (o) => o.frequency.setValueAtTime.mock.calls[0][0];
    expect(first(osc)).toBeCloseTo(first(base.created.oscillators[0]) * 2, 5);
  });
  it('stopAll 讓所有正在響的聲音停下來', () => {
    const { audio, ctx } = setup();
    audio.play('bossBoom');
    audio.play('ult-flame-swordsman');
    audio.stopAll();
    for (const node of started(ctx)) expect(node.stop).toHaveBeenCalled();
  });
});

describe('輸出鏈', () => {
  it('音效先進音效匯流排,經限幅器與總音量到輸出', () => {
    const { audio, ctx } = setup();
    audio.play('bossBoom');
    const { sfxBus, limiter, master } = graphNodes(ctx);
    expect(sfxBus.connectedTo).toContain(limiter);
    expect(limiter.connectedTo).toContain(master);
    expect(master.connectedTo).toContain(ctx.destination);
    const envelopes = ctx.created.gains.filter((g) => g.gain.exponentialRampToValueAtTime.mock.calls.length > 0);
    expect(envelopes.length).toBeGreaterThan(0);
    for (const env of envelopes) expect(env.connectedTo).toContain(sfxBus);
  });
});

const NOTE = { layers: [{ kind: 'tone', wave: 'triangle', freq: [220, 220], at: 0, dur: 0.3, gain: 0.3 }] };

describe('音樂播放', () => {
  it('schedule 在指定的音訊時間開始', () => {
    const { audio, ctx } = setup();
    const channel = audio.createChannel();
    expect(audio.schedule(NOTE, { at: 1.5, channel })).toBe(true);
    expect(ctx.created.oscillators[0].start).toHaveBeenCalledWith(1.5);
    const { musicBus } = graphNodes(ctx);
    const channelGain = ctx.created.gains.find((g) => g.connectedTo.includes(musicBus));
    expect(channelGain).toBeDefined();
  });
  it('schedule 在音樂關掉或沒有 channel 時回 false', () => {
    const { audio } = setup();
    const channel = audio.createChannel();
    expect(audio.schedule(NOTE, { at: 1, channel: null })).toBe(false);
    audio.setMusicVolume(0);
    expect(audio.schedule(NOTE, { at: 1, channel })).toBe(false);
  });
  it('stopAll 只停音效,不停音樂', () => {
    const { audio, ctx } = setup();
    const channel = audio.createChannel();
    audio.schedule(NOTE, { at: 0.5, channel });
    const [musicOsc] = ctx.created.oscillators;
    musicOsc.stop.mockClear();
    audio.play('bossBoom');
    audio.stopAll();
    expect(musicOsc.stop).not.toHaveBeenCalled();
    for (const node of started(ctx).filter((n) => n !== musicOsc)) expect(node.stop).toHaveBeenCalled();
  });
  it('channel 的 fadeTo 從目前值線性滑到目標;dispose 斷開 channel', () => {
    const { audio, ctx } = setup();
    ctx.currentTime = 3;
    const channel = audio.createChannel();
    const { musicBus } = graphNodes(ctx);
    const gain = ctx.created.gains.find((g) => g.connectedTo.includes(musicBus));
    expect(gain.gain.value).toBe(0);
    channel.fadeTo(1, 2);
    expect(gain.gain.cancelScheduledValues).toHaveBeenCalledWith(3);
    expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0, 3);
    expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 5);
    channel.dispose();
    expect(gain.disconnect).toHaveBeenCalled();
  });
  it('clock 在暫停狀態回 null,執行中回音訊時間', async () => {
    const ctx = createFakeContext({ state: 'suspended', rejectResume: true });
    const audio = createAudio({ createContext: () => ctx, now: () => 0 });
    audio.unlock();
    await ctx.resume.mock.results[0].value.catch(() => {});
    await Promise.resolve();
    expect(audio.clock()).toBeNull();
    ctx.state = 'running';
    ctx.currentTime = 4;
    expect(audio.clock()).toBe(4);
  });
});

describe('SILENT_AUDIO', () => {
  it('什麼都不做', () => {
    expect(SILENT_AUDIO.play('hit')).toBe(false);
    expect(() => { SILENT_AUDIO.setVolume(2); SILENT_AUDIO.setMusicVolume(2); SILENT_AUDIO.unlock(); SILENT_AUDIO.stopAll(); SILENT_AUDIO.dispose(); }).not.toThrow();
    expect(SILENT_AUDIO.clock()).toBeNull();
    expect(SILENT_AUDIO.createChannel()).toBeNull();
    expect(SILENT_AUDIO.schedule(NOTE, { at: 0 })).toBe(false);
    expect(SILENT_AUDIO.startLoop({ layers: [] }, null)).toBeNull();
  });
});
