import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { listPrecache, swVersion, buildSw } from '../../tools/build-sw.mjs';

const ROOT = resolve('.');
const ORIGIN = 'https://example.github.io';
const SCOPE = `${ORIGIN}/Game_ValorPartyBossRush/`;

function walk(dir, keep) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return walk(rel, keep);
    return keep(e.name) ? [rel] : [];
  });
}

describe('預快取清單', () => {
  it('含遊戲執行需要的檔案,不含開發用的目錄與 sw.js 本身', async () => {
    const list = await listPrecache(ROOT);
    expect(list).toEqual(expect.arrayContaining(['./', 'index.html', 'manifest.webmanifest', 'src/main.js',
      'src/ui/3d/vendor/three-slim.js', 'styles/phone.css', 'assets/icon-192.png']));
    const bad = list.filter((p) => /^(tests|docs|dist|node_modules|tools)\//.test(p) || p === 'sw.js');
    expect(bad).toEqual([]);
  });

  it('src、styles、assets 中 git 追蹤的檔案一個不漏', async () => {
    const list = new Set(await listPrecache(ROOT));
    const tracked = new Set(execFileSync('git', ['ls-files', '--', 'src', 'styles', 'assets'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean));
    const expected = [
      ...walk('src', (n) => n.endsWith('.js')),
      ...walk('styles', (n) => n.endsWith('.css')),
      ...walk('assets', () => true),
    ].filter((p) => tracked.has(p));
    expect(expected.length).toBeGreaterThan(100);
    expect(expected.filter((p) => !list.has(p))).toEqual([]);
  });

  it('不含 git 沒有追蹤的檔案(GitHub Pages 上不存在,會讓整個預快取失敗)', async () => {
    const probe = join(ROOT, 'assets', 'untracked-probe.tmp');
    writeFileSync(probe, 'x');
    try {
      expect(await listPrecache(ROOT)).not.toContain('assets/untracked-probe.tmp');
    } finally {
      rmSync(probe, { force: true });
    }
  });

  it('清單已排序', async () => {
    const list = await listPrecache(ROOT);
    expect(list).toEqual([...list].sort());
  });
});

describe('swVersion', () => {
  it('同一清單得到同一版本,多一個檔案就改變', () => {
    const paths = ['./', 'index.html', 'src/main.js'];
    expect(swVersion(paths)).toBe(swVersion([...paths]));
    expect(swVersion([...paths, 'src/new.js'])).not.toBe(swVersion(paths));
    expect(swVersion(paths)).toMatch(/^[0-9a-z]{6,}$/);
  });
});

describe('sw.js', () => {
  it('repo 裡的 sw.js 是最新產物', async () => {
    const committed = readFileSync(join(ROOT, 'sw.js'), 'utf8').replace(/\r\n/g, '\n'); // git may check out CRLF on Windows
    expect(committed, 'sw.js 過期:請執行 npm run sw').toBe((await buildSw(ROOT)).replace(/\r\n/g, '\n'));
  });
});

// Load the built worker against fake self/caches/fetch.
async function loadWorker({ network }) {
  const listeners = {};
  const stores = new Map();
  const openStore = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name);
    return {
      addAll: vi.fn(async (urls) => { for (const u of urls) map.set(new URL(u, SCOPE).href, `cached:${u}`); }),
      put: vi.fn(async (req, res) => { map.set(typeof req === 'string' ? req : req.url, res); }),
      match: async (req) => map.get(typeof req === 'string' ? new URL(req, SCOPE).href : req.url),
    };
  };
  const caches = {
    open: vi.fn(async (name) => openStore(name)),
    keys: async () => [...stores.keys()],
    delete: vi.fn(async (name) => stores.delete(name)),
    match: async (req) => {
      for (const name of stores.keys()) {
        const hit = await openStore(name).match(req);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  const self = {
    location: new URL(`${SCOPE}sw.js`),
    registration: { scope: SCOPE },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const fetchFn = vi.fn(network);
  const source = await buildSw(ROOT);
  new Function('self', 'caches', 'fetch', 'URL', source)(self, caches, fetchFn, URL);
  const CACHE = source.match(/'vpbr-' \+ '([^']+)'|const CACHE = '([^']+)'/);
  return { listeners, stores, caches, self, fetchFn, openStore, cacheName: CACHE[1] ? `vpbr-${CACHE[1]}` : CACHE[2] };
}

async function runEvent(fn, event) {
  const waits = [];
  event.waitUntil = (p) => waits.push(p);
  fn(event);
  await Promise.all(waits);
}

function fetchEvent(url, { method = 'GET', mode = 'cors' } = {}) {
  const ev = { request: { url, method, mode }, respondWith: vi.fn() };
  return ev;
}

describe('service worker 行為', () => {
  it('install 預快取完整清單並 skipWaiting', async () => {
    const w = await loadWorker({ network: async () => ({ ok: true }) });
    await runEvent(w.listeners.install, {});
    const store = await w.caches.open.mock.results[0].value;
    expect(store.addAll).toHaveBeenCalledWith(await listPrecache(ROOT));
    expect(w.caches.open).toHaveBeenCalledWith(w.cacheName);
    expect(w.self.skipWaiting).toHaveBeenCalled();
  });

  it('activate 刪除舊版 vpbr- 快取,保留目前版本與其他快取', async () => {
    const w = await loadWorker({ network: async () => ({ ok: true }) });
    w.openStore('vpbr-old'); w.openStore(w.cacheName); w.openStore('other-app');
    await runEvent(w.listeners.activate, {});
    expect([...w.stores.keys()].sort()).toEqual([w.cacheName, 'other-app'].sort());
    expect(w.self.clients.claim).toHaveBeenCalled();
  });

  it('同源 GET 網路成功時回網路回應並寫入快取', async () => {
    const fresh = { ok: true, clone() { return 'copy'; } };
    const w = await loadWorker({ network: async () => fresh });
    const ev = fetchEvent(`${SCOPE}styles/phone.css`);
    w.listeners.fetch(ev);
    expect(await ev.respondWith.mock.calls[0][0]).toBe(fresh);
    await vi.waitFor(async () => expect(await w.openStore(w.cacheName).match(ev.request)).toBe('copy'));
  });

  it('網路失敗時回快取', async () => {
    const w = await loadWorker({ network: async () => { throw new TypeError('offline'); } });
    w.stores.set(w.cacheName, new Map([[`${SCOPE}styles/phone.css`, 'old-css']]));
    const ev = fetchEvent(`${SCOPE}styles/phone.css`);
    w.listeners.fetch(ev);
    expect(await ev.respondWith.mock.calls[0][0]).toBe('old-css');
  });

  it('導覽請求離線且沒有對應快取時回 index.html', async () => {
    const w = await loadWorker({ network: async () => { throw new TypeError('offline'); } });
    w.stores.set(w.cacheName, new Map([[`${SCOPE}index.html`, 'cached-index']]));
    const ev = fetchEvent(`${SCOPE}?join=ABCD`, { mode: 'navigate' });
    w.listeners.fetch(ev);
    expect(await ev.respondWith.mock.calls[0][0]).toBe('cached-index');
  });

  it('跨來源請求與 POST 不攔截', async () => {
    const w = await loadWorker({ network: async () => ({ ok: true }) });
    const cross = fetchEvent('https://0.peerjs.com/peerjs/id');
    const post = fetchEvent(`${SCOPE}api`, { method: 'POST' });
    w.listeners.fetch(cross);
    w.listeners.fetch(post);
    expect(cross.respondWith).not.toHaveBeenCalled();
    expect(post.respondWith).not.toHaveBeenCalled();
  });
});
