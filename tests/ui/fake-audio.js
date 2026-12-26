import { vi } from 'vitest';

const param = (value = 0) => ({
  value,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});

const baseNode = () => ({
  connectedTo: [],
  connect: vi.fn(function connect(dest) {
    this.connectedTo.push(dest);
    return dest;
  }),
  disconnect: vi.fn(function disconnect() {
    this.connectedTo = [];
  }),
});

function fakeBuffer(channels, length, sampleRate) {
  const data = Array.from({ length: channels }, () => new Float32Array(length));
  return { numberOfChannels: channels, length, sampleRate, getChannelData: (c) => data[c] };
}

function nodeFactories(ctx, created) {
  const make = (list, extra) => {
    const node = { ...baseNode(), ...extra };
    created[list].push(node);
    return node;
  };
  const source = (list, extra) => {
    const node = make(list, { ...extra, start: vi.fn(), stop: vi.fn(), onended: null });
    node.stop = vi.fn(() => {});
    return node;
  };
  return {
    createOscillator: () => source('oscillators', { type: 'sine', frequency: param(440), detune: param(0) }),
    createBufferSource: () => source('sources', { buffer: null, loop: false, playbackRate: param(1) }),
    createGain: () => make('gains', { gain: param(1) }),
    createBiquadFilter: () => make('filters', { type: 'lowpass', frequency: param(350), Q: param(1) }),
    createWaveShaper: () => make('shapers', { curve: null }),
    createDynamicsCompressor: () => make('compressors', {
      threshold: param(-24), knee: param(30), ratio: param(12), attack: param(0.003), release: param(0.25),
    }),
    createConvolver: () => make('convolvers', { buffer: null, normalize: true }),
    createDelay: () => make('delays', { delayTime: param(0) }),
    createStereoPanner: () => make('panners', { pan: param(0) }),
    createBuffer: (channels, length, rate = ctx.sampleRate) => fakeBuffer(channels, length, rate),
  };
}

export function createFakeContext({ state = 'running', rejectResume = false } = {}) {
  const created = {
    oscillators: [], sources: [], gains: [], filters: [], compressors: [], convolvers: [], delays: [], panners: [], shapers: [],
  };
  const ctx = {
    state,
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    created,
    resume: vi.fn(() => new Promise((resolve, reject) => {
      queueMicrotask(() => {
        if (rejectResume) {
          reject(new Error('resume blocked'));
          return;
        }
        ctx.state = 'running';
        resolve();
      });
    })),
    suspend: vi.fn(() => {
      ctx.state = 'suspended';
      return Promise.resolve();
    }),
    close: vi.fn(),
  };
  Object.assign(ctx, nodeFactories(ctx, created));
  return ctx;
}

// graph.js 依序建立 master、sfxBus、duck、musicBus 四個 GainNode(audio-graph.test.js 鎖住這個順序)。
export function graphNodes(ctx) {
  const [master, sfxBus, duck, musicBus] = ctx.created.gains;
  return { master, sfxBus, duck, musicBus, limiter: ctx.created.compressors[0] };
}
