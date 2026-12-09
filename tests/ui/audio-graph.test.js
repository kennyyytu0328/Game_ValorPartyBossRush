import { describe, it, expect } from 'vitest';
import { buildGraph, makeImpulse } from '../../src/ui/audio/graph.js';
import { createFakeContext, graphNodes } from './fake-audio.js';

const reaches = (node, target, seen = new Set()) => {
  if (node === target) return true;
  if (seen.has(node)) return false;
  seen.add(node);
  return (node.connectedTo ?? []).some((next) => reaches(next, target, seen));
};

describe('buildGraph', () => {
  it('音效匯流排與音樂匯流排都接到限幅器,限幅器接總音量再到輸出', () => {
    const ctx = createFakeContext();
    const g = buildGraph(ctx);
    expect(g.sfxBus.connectedTo).toContain(g.limiter);
    expect(g.musicBus.connectedTo).toContain(g.duck);
    expect(g.duck.connectedTo).toContain(g.limiter);
    expect(g.limiter.connectedTo).toContain(g.master);
    expect(g.master.connectedTo).toContain(ctx.destination);
    expect(g.limiter.threshold.value).toBe(-6);
    expect(g.limiter.ratio.value).toBe(20);
  });
  it('殘響與回音的輸出接到限幅器', () => {
    const ctx = createFakeContext();
    const g = buildGraph(ctx);
    const [convolver] = ctx.created.convolvers;
    expect(g.reverbIn.connectedTo).toContain(convolver);
    expect(convolver.buffer).not.toBeNull();
    expect(reaches(convolver, g.limiter)).toBe(true);
    const [delay] = ctx.created.delays;
    expect(reaches(g.echoIn, delay)).toBe(true);
    expect(reaches(delay, g.limiter)).toBe(true);
  });
  it('回音有回授但小於 1', () => {
    const ctx = createFakeContext();
    buildGraph(ctx);
    const [delay] = ctx.created.delays;
    const feedback = delay.connectedTo.find((n) => n.connectedTo?.includes(delay));
    expect(feedback).toBeDefined();
    expect(feedback.gain.value).toBeGreaterThan(0);
    expect(feedback.gain.value).toBeLessThan(1);
  });
});

describe('建立順序', () => {
  it('graphNodes 依建立順序找到同一批節點', () => {
    const ctx = createFakeContext();
    const g = buildGraph(ctx);
    const found = graphNodes(ctx);
    for (const key of ['master', 'sfxBus', 'duck', 'musicBus', 'limiter']) expect(found[key]).toBe(g[key]);
  });
});

describe('makeImpulse', () => {
  it('殘響 impulse 是兩聲道、長度 = sampleRate × 秒數', () => {
    const ctx = createFakeContext();
    const buffer = makeImpulse(ctx, 2, 3);
    expect(buffer.numberOfChannels).toBe(2);
    expect(buffer.length).toBe(88200);
    for (let c = 0; c < 2; c += 1) {
      const data = buffer.getChannelData(c);
      expect(Math.max(...data.map(Math.abs))).toBeLessThanOrEqual(1);
      expect(data.some((v) => v !== 0)).toBe(true);
    }
  });
});
