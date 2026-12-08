import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const manifest = JSON.parse(readFileSync(resolve('manifest.webmanifest'), 'utf8'));
const indexHtml = readFileSync(resolve('index.html'), 'utf8');

// PNG width and height live in the IHDR chunk: bytes 16–23, big-endian.
function pngSize(path) {
  const buf = readFileSync(resolve(path));
  expect(buf.subarray(1, 4).toString('latin1')).toBe('PNG');
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

describe('安裝圖示與 manifest', () => {
  it('manifest 列出 192、512 與 maskable 的 PNG 圖示', () => {
    expect(manifest.icons).toEqual(expect.arrayContaining([
      { src: 'assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]));
  });

  it('每個 PNG 圖示的實際尺寸等於宣告的 sizes', () => {
    for (const icon of manifest.icons.filter((i) => i.type === 'image/png')) {
      expect(pngSize(icon.src)).toBe(icon.sizes);
    }
  });

  it('apple-touch-icon 指向 180×180 的 PNG', () => {
    const href = indexHtml.match(/<link[^>]+rel=["']apple-touch-icon["'][^>]+href=["']([^"']+)["']/i)?.[1];
    expect(href).toBe('assets/apple-touch-icon-180.png');
    expect(pngSize(href)).toBe('180x180');
  });

  it('manifest 的路徑都是相對路徑', () => {
    const paths = [manifest.start_url, manifest.scope, ...manifest.icons.map((i) => i.src)];
    expect(paths.filter((p) => p.startsWith('/'))).toEqual([]);
  });
});
