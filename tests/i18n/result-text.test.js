import { afterEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { setLang } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { buildBattleReport } from '../../src/engine/result.js';
import { render, comboRowTexts, comboSummaryText, metricForTab } from '../../src/ui/screens/result.js';
import { GAME_URL, buildShareCardModel, cardStrings, shareText } from '../../src/ui/share/card-model.js';
import { drawShareCard } from '../../src/ui/share/card-draw.js';
import { FONT_STACK, cardFont } from '../../src/ui/share/card-layout.js';
import { shareCard } from '../../src/ui/share/share.js';
import { createShareButton } from '../../src/ui/share/share-button.js';
import { stubDom, unstubDom } from '../ui/fake-dom.js';

const CJK = /[一-鿿　-〿＀-￯]/;
const BOSS = BOSS_BY_ID['abyss-leviathan'];
const IDS = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'];
const STARS = [true, false, false];

function makeModel() {
  const heroStats = Object.fromEntries(IDS.map((id, i) => [id, { damage: (i + 1) * 1000 }]));
  const result = { outcome: 'win', partyIds: IDS, duration: 161, report: buildBattleReport(IDS, 161, heroStats) };
  return buildShareCardModel({ boss: BOSS, result, stars: STARS, coopMode: 'host' });
}

function recorder() {
  const calls = [];
  const state = { font: '10px sans-serif', fillStyle: '#000', strokeStyle: '#000' };
  const sizeNow = () => Number(/(\d+(?:\.\d+)?)px/.exec(state.font)?.[1] ?? 10);
  const methods = {
    measureText: (s) => ({ width: [...s].length * sizeNow() }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(state, {
    get(target, key) {
      if (key === 'calls') return calls;
      if (key in methods) return methods[key];
      if (key in target) return target[key];
      return (...args) => { calls.push({ name: key, args, font: target.font }); };
    },
    set(target, key, value) { target[key] = value; return true; },
  });
}

afterEach(() => { setLang('zh-Hant'); unstubDom(); });

describe('share card text', () => {
  it('cardFont puts Latin fonts first in English and keeps the CJK stack for Chinese', () => {
    expect(cardFont('en').startsWith('system-ui')).toBe(true);
    expect(cardFont('en')).toContain('"Noto Sans TC"');
    expect(cardFont('zh-Hant')).toBe(FONT_STACK);
  });

  it('the English card has no CJK, and Chinese stays verbatim', () => {
    setLang('en');
    const model = makeModel();
    const en = cardStrings(model);
    expect(Object.values(en).join(' ')).not.toMatch(CJK);
    expect(JSON.stringify(model)).not.toMatch(CJK);
    expect(en.headline).toBe('Defeated Abyss Leviathan!');
    setLang('zh-Hant');
    const zh = cardStrings(makeModel());
    expect(zh).toMatchObject({ brand: '勇氣小隊', brandSub: '魔王討伐', coopChip: '👥 組隊', footMain: '免費・手機直接玩', footSub: '最多 5 人連線組隊' });
    expect(zh.headline).toBe('打倒了 深海巨獸!');
    expect(zh.dare).toBe('我 2:41 打倒牠,你能更快嗎?');
  });

  it('draws English text in the Latin-first font and fits the card', () => {
    setLang('en');
    const ctx = recorder();
    drawShareCard(ctx, makeModel(), { background: null, boss: null, heroes: {} });
    const texts = ctx.calls.filter((c) => c.name === 'fillText');
    for (const call of texts) {
      expect(call.args[0]).not.toMatch(CJK);
      expect(call.font).toContain('system-ui');
      expect([...call.args[0]].length * Number(/(\d+)px/.exec(call.font)[1])).toBeLessThanOrEqual(call.args[3]);
    }
  });

  it('shareText follows the language', () => {
    setLang('en');
    const model = makeModel();
    expect(shareText(model)).not.toMatch(CJK);
    expect(shareText(model)).toContain('2:41');
    setLang('zh-Hant');
    expect(shareText(makeModel())).toContain('我在《勇氣小隊:魔王討伐》用 2:41 打倒了');
    expect(GAME_URL).toContain('http');
  });

  it('share toasts are resolved when they are shown', async () => {
    const env = (toast) => ({ download: () => {}, copyText: () => Promise.resolve(), toast });
    const payload = { file: {}, text: 'x', url: 'u' };
    const seen = [];
    setLang('en');
    await shareCard(payload, env((m) => seen.push(m)));
    setLang('zh-Hant');
    await shareCard(payload, env((m) => seen.push(m)));
    expect(seen[0]).not.toMatch(CJK);
    expect(seen[1]).toBe('已下載戰績圖,文字已複製');
  });
});

describe('result screen text', () => {
  const app = () => ({ music: { playStinger() {}, enterMenu() {} }, state: { save: null, slot: null }, coop: { subscribe: () => () => {} }, navigate() {}, toast() {} });
  const params = (outcome) => ({ bossId: BOSS.id, coopMode: 'host', summary: null, stars: STARS, result: { outcome } });

  it('star labels, titles and buttons follow a switch round-trip', () => {
    stubDom();
    setLang('en');
    const en = render(app(), params('win'));
    expect(en.el.textContent).not.toMatch(CJK);
    expect(en.el.textContent).toContain('No hero falls');
    expect(en.el.textContent).toContain('Victory!');
    expect(en.el.textContent).toContain('Leave Room');
    setLang('zh-Hant');
    const zh = render(app(), params('win'));
    expect(zh.el.textContent).toContain('沒有英雄倒下');
    expect(zh.el.textContent).toContain('勝利!');
    expect(zh.el.textContent).toContain('離開房間');
    setLang('en');
    expect(render(app(), params('win')).el.textContent).toContain('No hero falls');
    en.dispose(); zh.dispose();
  });

  it('share button labels follow the language', () => {
    stubDom();
    const deps = { renderShareCard: vi.fn(() => new Promise(() => {})), shareCard: vi.fn() };
    const input = { boss: BOSS, result: params('win').result, stars: STARS, coopMode: null };
    setLang('en');
    const btn = createShareButton({ toast() {} }, input, deps);
    expect(btn.el.textContent).not.toMatch(CJK);
    btn.el.click();
    expect(btn.el.textContent).toBe('Making card…');
    btn.dispose();
  });

  it('combo texts and report metrics are English with no CJK, Chinese unchanged', () => {
    setLang('en');
    const row = { damage: 900, dps: 12.34, damageShare: 0.5, maxCrit: 300, crits: 2, combos: 1, healing: 50, hps: 3, shielding: 10, cleanses: 1, supportTotal: 60, supportShare: 0.4, interrupts: 2, kills: 1, alive: false, damageTaken: 700, takenShare: 0.3 };
    const texts = [
      comboRowTexts({ totalDamage: 1200, uses: 2, maxCastDamage: 800, avgDamage: 600 }),
      comboRowTexts({ totalDamage: 0, uses: 3 }),
      comboSummaryText({ totalCombos: 2, totalComboDamage: 500 }, '10%'),
      ...['dps', 'hps', 'tank'].map((tab) => metricForTab(row, tab)),
    ];
    expect(JSON.stringify(texts)).not.toMatch(CJK);
    setLang('zh-Hant');
    expect(metricForTab(row, 'tank').detail).toBe('⚡ 打斷 2 次・擊殺 1・💀 倒下');
    expect(metricForTab(row, 'dps').primary).toBe('900 (12.3/秒)');
  });

  it('result and share sources hold no CJK string literals', () => {
    const files = ['screens/result.js', 'share/card-draw.js', 'share/card-model.js', 'share/share.js', 'share/share-button.js'];
    for (const f of files) {
      const code = readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8')
        .split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      expect(code, f).not.toMatch(CJK);
    }
  });
});
