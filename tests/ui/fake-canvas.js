// Shared `document` stub for node-side 3D tests: canvases hand back a no-op 2D context.
import { vi } from 'vitest';

function fakeContext() {
  const fn = () => ({ addColorStop() {} });
  return new Proxy({}, { get: (_t, key) => (key === 'canvas' ? {} : fn), set: () => true });
}

export function stubCanvas() {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: fakeContext }),
  });
}

export function unstubCanvas() {
  vi.unstubAllGlobals();
}
