import { describe, it, expect, beforeAll } from 'vitest';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CATALOGS } from '../../src/i18n/index.js';
import { buildSingleFile, STYLESHEETS } from '../../tools/bundle.mjs';

let html;
beforeAll(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vpbr-'));
  const outFile = join(dir, 'out.html');
  await buildSingleFile({ rootDir: resolve('.'), outFile });
  html = await readFile(outFile, 'utf8');
}, 60000);

describe('單檔打包', () => {
  it('不再引用任何外部檔案', () => {
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+rel=["']stylesheet["']/i);
    expect(html).not.toMatch(/<link[^>]+rel=["']manifest["']/i);
    expect(html).not.toMatch(/<link[^>]+href=["']assets\//i);
    expect(html).not.toMatch(/\bimport\s*\(|from\s+["']\.\//);
  });
  it('內含樣式、程式與遊戲內容', () => {
    expect(html).toMatch(/<style>[\s\S]+<\/style>/);
    expect(html).toMatch(/<script>[\s\S]+<\/script>/);
    expect(html).toContain('聖盾騎士');
    expect(html).toContain(CATALOGS.en['hero.shield-knight.name']);
    expect(html).toContain('森林石巨人');
    expect(html).toContain('<div id="app">');
  });
  it('只有一個結尾的 </script>,內嵌程式不會提早結束', () => {
    expect(html.match(/<\/script>/gi)).toHaveLength(1);
  });
  it('index.html 載入的樣式檔與打包清單一致', async () => {
    const index = await readFile(resolve('index.html'), 'utf8');
    const linked = [...index.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]);
    expect(linked).toEqual(STYLESHEETS);
    expect(STYLESHEETS).toContain('styles/battle-fx.css');
    expect(STYLESHEETS).toContain('styles/battle-impacts.css');
    expect(STYLESHEETS.at(-1)).toBe('styles/phone.css');
  });
  it('單檔內含特效樣式', () => { expect(html).toContain('shake-heavy'); });
  it('圖片內嵌為 data URI,不留相對路徑', () => {
    expect(html).not.toMatch(/(\.\.\/)?assets\/[\w.-]+\.(webp|png|jpe?g)/i);
    expect(html).toContain('url("data:image/webp;base64,');
    const script = html.slice(html.indexOf('<script>'));
    expect(script).toMatch(/["'`]data:image\/webp;base64,[A-Za-z0-9+/=]+["'`]/);
  });
});
