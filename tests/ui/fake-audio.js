import { vi } from 'vitest';

const param = (value = 0) => ({
  value,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});

const baseNode = () => ({
  connectedTo: [],
  connect: vi.fn(function connect(dest) {
    this.connectedTo.push(dest);
    return dest;
  }),
  disconnect: vi.fn(),
});

export function createFakeContext({ state = 'running', rejectResume = false } = {}) {
  const created = { oscillators: [], sources: [], gains: [], filters: [], compressors: [] };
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
    close: vi.fn(),
    createOscillator: () => {
      const node = { ...baseNode(), type: 'sine', frequency: param(440), start: vi.fn(), stop: vi.fn() };
      created.oscillators.push(node);
      return node;
    },
    createBufferSource: () => {
      const node = { ...baseNode(), buffer: null, loop: false, start: vi.fn(), stop: vi.fn() };
      created.sources.push(node);
      return node;
    },
    createGain: () => {
      const node = { ...baseNode(), gain: param(1) };
      created.gains.push(node);
      return node;
    },
    createBiquadFilter: () => {
      const node = { ...baseNode(), type: 'lowpass', frequency: param(350), Q: param(1) };
      created.filters.push(node);
      return node;
    },
    createDynamicsCompressor: () => {
      const node = {
        ...baseNode(),
        threshold: param(-24),
        knee: param(30),
        ratio: param(12),
        attack: param(0.003),
        release: param(0.25),
      };
      created.compressors.push(node);
      return node;
    },
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return ctx;
}
