import { afterEach, describe, it, expect, vi } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { buildBattleReport } from '../../src/engine/result.js';
import { GAME_URL, buildShareCardModel } from '../../src/ui/share/card-model.js';
import {
  CARD_H, CARD_W, QR_INK, drawShareCard, fitText, loadCardImages, renderShareCard,
} from '../../src/ui/share/card-draw.js';
import { qrMatrix } from '../../src/ui/share/qr.js';

const IDS = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'];

function makeModel(bossName = '深海巨獸', ids = IDS) {
  const heroStats = Object.fromEntries(ids.map((id, i) => [id, { damage: (i + 1) * 1000 }]));
  const result = { outcome: 'win', partyIds: ids, duration: 161, report: buildBattleReport(ids, 161, heroStats) };
  const model = buildShareCardModel({ boss: BOSS_BY_ID['abyss-leviathan'], result, stars: [true, true, false], coopMode: null });
  return { ...model, bossName };
}

// Records every call; measureText is one font-size unit per character so widths are predictable.
function recorder() {
  const calls = [];
  const state = { font: '10px sans-serif', fillStyle: '#000', strokeStyle: '#000' };
  const sizeNow = () => Number(/(\d+(?:\.\d+)?)px/.exec(state.font)?.[1] ?? 10);
  const methods = {
    measureText: (t) => ({ width: [...t].length * sizeNow() }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(state, {
    get(target, key) {
      if (key === 'calls') return calls;
      if (key in methods) return methods[key];
      if (key in target) return target[key];
      return (...args) => { calls.push({ name: key, args, fillStyle: target.fillStyle, font: target.font }); };
    },
    set(target, key, value) { target[key] = value; return true; },
  });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('fitText', () => {
  it('keeps text that already fits at full size', () => {
    expect(fitText(recorder(), '深海巨獸', 1000, 80, 40)).toEqual({ text: '深海巨獸', size: 80 });
  });

  it('shrinks to the minimum, then cuts with an ellipsis', () => {
    const r = fitText(recorder(), '非常非常非常非常長的魔王名字', 400, 80, 40);
    expect(r.size).toBe(40);
    expect(r.text.endsWith('…')).toBe(true);
    expect([...r.text].length * 40).toBeLessThanOrEqual(400);
  });

  it('shrinks without cutting when a smaller size fits', () => {
    const r = fitText(recorder(), '一二三四五六', 400, 80, 40);
    expect(r).toEqual({ text: '一二三四五六', size: 66 });
  });
});

describe('loadCardImages', () => {
  it('turns a failed background into null and still loads the portraits', async () => {
    const loadImage = vi.fn((src) => (src.includes('title-bg') ? Promise.reject(new Error('404')) : Promise.resolve({ src })));
    const images = await loadCardImages(makeModel(), loadImage);
    expect(images.background).toBeNull();
    expect(images.boss).not.toBeNull();
    expect(Object.keys(images.heroes)).toHaveLength(5);
    expect(Object.values(images.heroes).every(Boolean)).toBe(true);
    expect(images.boss.src).toBe('assets/boss-abyss-leviathan.webp');
    expect(Object.values(images.heroes).every((x) => x.src.startsWith('data:image/svg+xml;charset=utf-8,'))).toBe(true);
  });
});

describe('drawShareCard', () => {
  const allNull = { background: null, boss: null, heroes: {} };

  it('draws the brand, headline and footer even with no images', () => {
    const ctx = recorder();
    expect(() => drawShareCard(ctx, makeModel(), allNull)).not.toThrow();
    const texts = ctx.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
    expect(texts).toEqual(expect.arrayContaining(['勇氣小隊', '魔王討伐', '打倒了 深海巨獸!', '免費・手機直接玩', '最多 5 人連線組隊', '我 2:41 打倒牠,你能更快嗎?', '6-3', '⏱ 2:41']));
    expect(texts.some((t) => t.startsWith('🏆 '))).toBe(true);
  });

  it('draws one square per dark QR module', () => {
    const ctx = recorder();
    drawShareCard(ctx, makeModel(), allNull);
    const m = qrMatrix(GAME_URL);
    let dark = 0;
    for (let r = 0; r < m.size; r += 1) for (let c = 0; c < m.size; c += 1) if (m.isDark(r, c)) dark += 1;
    const inked = ctx.calls.filter((c) => c.name === 'fillRect' && c.fillStyle === QR_INK);
    expect(inked).toHaveLength(dark);
  });

  it('puts QR modules on whole pixels so they stay sharp', () => {
    const ctx = recorder();
    drawShareCard(ctx, makeModel(), allNull);
    const inked = ctx.calls.filter((c) => c.name === 'fillRect' && c.fillStyle === QR_INK);
    expect(inked.every((c) => c.args.every(Number.isInteger))).toBe(true);
  });

  it('keeps every text inside the card for a very long boss name and a small party', () => {
    const ctx = recorder();
    drawShareCard(ctx, makeModel('這是一個非常非常非常非常非常長的魔王名字', IDS.slice(0, 3)), allNull);
    for (const call of ctx.calls.filter((c) => c.name === 'fillText')) {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(call.font)[1]);
      const maxWidth = call.args[3];
      expect(maxWidth).toBeDefined();
      expect([...call.args[0]].length * size).toBeLessThanOrEqual(maxWidth);
      expect(call.args[1]).toBeGreaterThanOrEqual(0);
      expect(call.args[1]).toBeLessThanOrEqual(CARD_W);
    }
    const heroRows = ctx.calls.filter((c) => c.name === 'fillText' && /%$/.test(c.args[0]));
    expect(heroRows).toHaveLength(3);
  });
});

describe('renderShareCard', () => {
  function stubBrowser() {
    const canvas = {
      width: 0,
      height: 0,
      sizeAtBlob: null,
      getContext: () => recorder(),
      toBlob(cb) {
        this.sizeAtBlob = [this.width, this.height];
        cb(new Blob(['png'], { type: 'image/png' }));
      },
    };
    vi.stubGlobal('document', { createElement: () => canvas, fonts: { ready: Promise.resolve() } });
    return canvas;
  }

  it('makes a 1080x1920 PNG file named after the stage', async () => {
    const canvas = stubBrowser();
    const file = await renderShareCard(makeModel(), { loadImage: () => Promise.resolve({}) });
    expect(canvas.sizeAtBlob).toEqual([CARD_W, CARD_H]);
    expect(file.name).toBe('valor-party-6-3.png');
    expect(file.type).toBe('image/png');
  });

  it('shrinks the canvas after the PNG is made so its pixel memory is freed', async () => {
    const canvas = stubBrowser();
    await renderShareCard(makeModel(), { loadImage: () => Promise.resolve({}) });
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });

  it('rejects with AbortError when aborted', async () => {
    stubBrowser();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(renderShareCard(makeModel(), { signal: ctrl.signal, loadImage: () => Promise.resolve({}) }))
      .rejects.toMatchObject({ name: 'AbortError' });
  });
});
