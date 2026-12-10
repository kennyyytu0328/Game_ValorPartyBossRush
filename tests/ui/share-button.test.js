import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { buildBattleReport } from '../../src/engine/result.js';
import { render } from '../../src/ui/screens/result.js';
import { GAME_URL, buildShareCardModel, shareText } from '../../src/ui/share/card-model.js';
import { createShareButton } from '../../src/ui/share/share-button.js';
import { stubDom, unstubDom } from './fake-dom.js';

const BOSS = BOSS_BY_ID['abyss-leviathan'];
const IDS = ['shield-knight', 'star-mage', 'dawn-priest'];
const STARS = [true, true, true];
const FILE = { name: 'valor-party-6-3.png' };

function winResult() {
  const heroStats = Object.fromEntries(IDS.map((id, i) => [id, { damage: (i + 1) * 100 }]));
  return { outcome: 'win', partyIds: IDS, duration: 161, report: buildBattleReport(IDS, 161, heroStats) };
}

function input() {
  return { boss: BOSS, result: winResult(), stars: STARS, coopMode: null };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const flush = () => new Promise((r) => { setTimeout(r, 0); });
const app = { toast: vi.fn() };

function makeDeps(outcomes = ['shared']) {
  const render = deferred();
  const queue = [...outcomes];
  const deps = {
    renderShareCard: vi.fn(() => render.promise),
    shareCard: vi.fn(() => Promise.resolve(queue.shift() ?? 'shared')),
  };
  return { deps, render };
}

beforeEach(() => stubDom());
afterEach(() => unstubDom());

describe('createShareButton', () => {
  it('shares the ready picture with the text and link on tap', async () => {
    const { deps, render } = makeDeps();
    const btn = createShareButton(app, input(), deps);
    expect(btn.el.textContent).toBe('📤 分享戰績');
    render.resolve(FILE);
    await flush();
    btn.el.click();
    await flush();
    const model = buildShareCardModel(input());
    expect(deps.shareCard).toHaveBeenCalledTimes(1);
    expect(deps.shareCard.mock.calls[0][0]).toEqual({ file: FILE, text: shareText(model), url: GAME_URL });
    expect(btn.el.textContent).toBe('📤 分享戰績');
    expect(btn.el.disabled).toBe(false);
  });

  it('shows 產生中… while the picture is still being drawn, then shares', async () => {
    const { deps, render } = makeDeps();
    const btn = createShareButton(app, input(), deps);
    btn.el.click();
    expect(btn.el.textContent).toBe('產生中…');
    expect(btn.el.disabled).toBe(true);
    expect(deps.shareCard).not.toHaveBeenCalled();
    render.resolve(FILE);
    await flush();
    expect(deps.shareCard).toHaveBeenCalledTimes(1);
  });

  it('asks for one more tap when the browser refuses, then shares again', async () => {
    const { deps, render } = makeDeps(['needsTap', 'shared']);
    const btn = createShareButton(app, input(), deps);
    render.resolve(FILE);
    await flush();
    btn.el.click();
    await flush();
    expect(btn.el.textContent).toBe('點一下分享');
    expect(btn.el.disabled).toBe(false);
    btn.el.click();
    await flush();
    expect(deps.shareCard).toHaveBeenCalledTimes(2);
    expect(btn.el.textContent).toBe('📤 分享戰績');
  });

  it('dispose cancels the drawing and never shares', async () => {
    const { deps, render } = makeDeps();
    const btn = createShareButton(app, input(), deps);
    btn.el.click();
    btn.dispose();
    const { signal } = deps.renderShareCard.mock.calls[0][1];
    expect(signal.aborted).toBe(true);
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    render.reject(abort);
    await flush();
    expect(deps.shareCard).not.toHaveBeenCalled();
    expect(btn.el.removed).toBe(false);
  });

  it('tells the share flow whether the share came straight from a tap', async () => {
    const early = makeDeps();
    createShareButton(app, input(), early.deps).el.click();
    early.render.resolve(FILE);
    await flush();
    expect(early.deps.shareCard.mock.calls[0][2]).toEqual({ fromTap: false });

    const ready = makeDeps();
    const btn = createShareButton(app, input(), ready.deps);
    ready.render.resolve(FILE);
    await flush();
    btn.el.click();
    expect(ready.deps.shareCard.mock.calls[0][2]).toEqual({ fromTap: true });
  });

  it('says so when the picture fails after the player tapped', async () => {
    const toastApp = { toast: vi.fn() };
    const { deps, render } = makeDeps();
    const btn = createShareButton(toastApp, input(), deps);
    btn.el.click();
    render.reject(new Error('canvas broke'));
    await flush();
    expect(toastApp.toast).toHaveBeenCalledWith('戰績圖產生失敗,請稍後再試');
    expect(btn.el.removed).toBe(true);
  });

  it('removes itself when the picture cannot be drawn', async () => {
    const { deps, render } = makeDeps();
    const btn = createShareButton(app, input(), deps);
    render.reject(new Error('canvas broke'));
    await flush();
    expect(btn.el.removed).toBe(true);
  });
});

describe('result screen', () => {
  function screenApp() {
    return { music: { playStinger() {}, enterMenu() {} }, state: { save: null, slot: null }, coop: { subscribe: () => () => {} }, navigate() {}, toast() {} };
  }

  function actions(el) {
    return el.all((n) => n.className === 'result-actions')[0];
  }

  // No report and no partyIds keeps the analytics panel (and its SVG portraits) out of the fake DOM.
  const params = (outcome) => ({ bossId: BOSS.id, coopMode: 'host', summary: null, stars: STARS, result: { outcome } });

  it('puts the share button first on a win', () => {
    const screen = render(screenApp(), params('win'));
    const first = actions(screen.el).children[0];
    expect(first.textContent).toBe('📤 分享戰績');
    expect(first.className).toBe('btn');
    screen.dispose();
  });

  it('has no share button on a loss', () => {
    const screen = render(screenApp(), params('lose'));
    expect(actions(screen.el).children.some((b) => b.textContent === '📤 分享戰績')).toBe(false);
    screen.dispose();
  });
});
