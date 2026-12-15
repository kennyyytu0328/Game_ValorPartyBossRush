import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { render as renderInfo } from '../../src/ui/screens/boss-info.js';
import { render as renderParty } from '../../src/ui/screens/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { t } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';

const BOSS = 'goblin-chief';

function cleared(save) {
  const rec = save.bosses[BOSS];
  return { ...save, teamLevel: 30, bosses: { ...save.bosses, [BOSS]: { ...rec, cleared: true } } };
}

function makeApp(save) {
  return { state: { save }, navigate: vi.fn() };
}

const find = (el, pred) => el.all(pred);
const byText = (el, text) => find(el, (n) => n.tag === 'button' && n.textContent === text)[0];
const hasClass = (cls) => (n) => (n.className ?? '').split(' ').includes(cls);

beforeEach(() => {
  stubDom();
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(unstubDom);

describe('boss info difficulty', () => {
  it('opens on normal even if hard is unlocked', () => {
    const app = makeApp(cleared(createNewSave(0)));
    const { el } = renderInfo(app, { bossId: BOSS });
    expect(el.attrs['data-difficulty']).toBeUndefined();
    expect(el.textContent).toContain(t('ui.recLevel', { level: BOSS_BY_ID[BOSS].recommendedLevel }));
  });

  it('switching to hard shows the hard level line, no low-level warning, the hard traits and a hard badge', () => {
    const app = makeApp(cleared(createNewSave(0)));
    const { el } = renderInfo(app, { bossId: BOSS });
    byText(el, t('difficulty.hard')).click();
    expect(app.navigate).toHaveBeenCalledWith('bossInfo', { bossId: BOSS, difficulty: 'hard' });

    const hardView = renderInfo(app, { bossId: BOSS, difficulty: 'hard' }).el;
    expect(hardView.attrs['data-difficulty']).toBe('hard');
    expect(find(hardView, hasClass('level-line'))[0].textContent).toBe(t('boss.hardLevel', { level: 30 }));
    expect(find(hardView, hasClass('warn'))).toHaveLength(0);
    expect(find(hardView, hasClass('difficulty-badge')).length).toBeGreaterThan(0);
    const def = resolveBossDef(BOSS_BY_ID[BOSS], { difficulty: 'hard', teamLevel: 30 });
    const hardTraits = t(`boss.${BOSS}.hard.traits`);
    expect(def.info.traits.slice(-hardTraits.length)).toEqual(hardTraits);
    for (const line of hardTraits) expect(hardView.textContent).toContain(line);
    expect(hardView.textContent).toContain(BOSS_BY_ID[BOSS].star3.label);
  });

  it('below the recommended level, normal warns but hard (which matches the team level) does not', () => {
    const low = { ...cleared(createNewSave(0)), teamLevel: 1 };
    expect(BOSS_BY_ID[BOSS].recommendedLevel).toBeGreaterThan(1);
    const app = makeApp(low);
    expect(find(renderInfo(app, { bossId: BOSS }).el, hasClass('warn')).length).toBeGreaterThan(0);
    expect(find(renderInfo(app, { bossId: BOSS, difficulty: 'hard' }).el, hasClass('warn'))).toHaveLength(0);
  });

  it('keeps hard locked and renders normal for a crafted hard param', () => {
    const app = makeApp(createNewSave(0));
    const { el } = renderInfo(app, { bossId: BOSS, difficulty: 'hard' });
    expect(el.attrs['data-difficulty']).toBeUndefined();
    expect(byText(el, t('difficulty.hard')).disabled).toBe(true);
  });

  it('"pick party" passes the difficulty on', () => {
    const app = makeApp(cleared(createNewSave(0)));
    const { el } = renderInfo(app, { bossId: BOSS, difficulty: 'hard' });
    byText(el, t('boss.pickParty')).click();
    expect(app.navigate).toHaveBeenCalledWith('party', { bossId: BOSS, difficulty: 'hard' });
  });
});

describe('party screen difficulty', () => {
  const full = () => {
    const save = cleared(createNewSave(0));
    return { ...save, bosses: { ...save.bosses, [BOSS]: { ...save.bosses[BOSS], lossStreak: 9 } } };
  };

  it('passes the difficulty to battle and back to boss info', () => {
    const app = makeApp(full());
    const { el } = renderParty(app, { bossId: BOSS, difficulty: 'hard' });
    expect(el.attrs['data-difficulty']).toBe('hard');
    expect(find(el, hasClass('difficulty-badge')).length).toBeGreaterThan(0);
    byText(el, t('party.backInfo')).click();
    expect(app.navigate).toHaveBeenCalledWith('bossInfo', { bossId: BOSS, difficulty: 'hard' });
  });

  it('shows no assist panel in hard, but does in normal after a loss streak', () => {
    const hard = renderParty(makeApp(full()), { bossId: BOSS, difficulty: 'hard' }).el;
    expect(find(hard, hasClass('assist-panel'))).toHaveLength(0);
    const normal = renderParty(makeApp(full()), { bossId: BOSS }).el;
    expect(find(normal, hasClass('assist-panel')).length).toBeGreaterThan(0);
  });

  it('a locked hard param is treated as normal (assists, badge, navigation)', () => {
    const locked = createNewSave(0);
    const save = { ...locked, bosses: { ...locked.bosses, [BOSS]: { ...locked.bosses[BOSS], lossStreak: 9 } } };
    const app = makeApp(save);
    const { el } = renderParty(app, { bossId: BOSS, difficulty: 'hard' });
    expect(el.attrs['data-difficulty']).toBeUndefined();
    expect(find(el, hasClass('difficulty-badge'))).toHaveLength(0);
    expect(find(el, hasClass('assist-panel')).length).toBeGreaterThan(0);
    byText(el, t('party.backInfo')).click();
    expect(app.navigate).toHaveBeenCalledWith('bossInfo', { bossId: BOSS, difficulty: 'normal' });
  });
});
