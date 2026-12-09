import { describe, it, expect } from 'vitest';
import { HEROES } from '../../src/data/heroes.js';
import {
  PHONE_VIEWS, DESKTOP_VIEWS, SCREENS, findViolations, longestNameParty, diffRects, TOUCH_MIN_PX,
} from '../../tools/phone-check-rules.mjs';

const VIEW = { name: 'a52s', width: 915, height: 412, required: true };

function measurement(overrides = {}) {
  return {
    screen: 'map',
    page: { scrollWidth: 915, scrollHeight: 412, vw: 915, vh: 412 },
    wideElements: [],
    texts: [],
    names: [],
    primaries: [],
    ...overrides,
  };
}

const kinds = (list) => list.map((v) => v.kind);

describe('手機版面檢查規則', () => {
  it('元素超出容器可見範圍(被切掉或被固定按鈕蓋住)算 not-visible', () => {
    const box = { top: 4, bottom: 300 };
    const fit = (top, bottom) => ({ inner: '.formation-picker', outer: '.party-side', rect: { top, bottom }, box });
    expect(findViolations(measurement({ fits: [fit(100, 170)] }), VIEW)).toEqual([]);
    expect(kinds(findViolations(measurement({ fits: [fit(-20, 40)] }), VIEW))).toEqual(['not-visible']);
    expect(kinds(findViolations(measurement({ fits: [fit(260, 320)] }), VIEW))).toEqual(['not-visible']);
  });

  it('全部符合時沒有違規', () => {
    const m = measurement({
      texts: [{ selector: 'p', fontSize: 14, small: false }, { selector: '.tag', fontSize: 12, small: true }],
      names: [{ selector: '.name', scrollWidth: 80, clientWidth: 80 }],
      primaries: [{ selector: '.go', rect: { top: 300, left: 10, bottom: 350, right: 200 } }],
    });
    expect(findViolations(m, VIEW)).toEqual([]);
  });

  it('整頁比視窗高或寬都算整頁捲動', () => {
    expect(kinds(findViolations(measurement({ page: { scrollWidth: 915, scrollHeight: 493, vw: 915, vh: 412 } }), VIEW)))
      .toEqual(['page-overflow']);
    expect(kinds(findViolations(measurement({ page: { scrollWidth: 920, scrollHeight: 412, vw: 915, vh: 412 } }), VIEW)))
      .toEqual(['page-overflow']);
  });

  it('內部元素可左右捲動算 h-scroll', () => {
    const m = measurement({ wideElements: [{ selector: '.strip', scrollWidth: 300, clientWidth: 280 }] });
    expect(kinds(findViolations(m, VIEW))).toEqual(['h-scroll']);
  });

  it('一般文字至少 14px、小標籤至少 12px', () => {
    expect(kinds(findViolations(measurement({ texts: [{ selector: 'p', fontSize: 13, small: false }] }), VIEW)))
      .toEqual(['font']);
    expect(findViolations(measurement({ texts: [{ selector: '.tag', fontSize: 12, small: true }] }), VIEW)).toEqual([]);
    expect(kinds(findViolations(measurement({ texts: [{ selector: '.tag', fontSize: 11, small: true }] }), VIEW)))
      .toEqual(['font']);
  });

  it('名字被截斷算 truncated', () => {
    const m = measurement({ names: [{ selector: '.skill-name', scrollWidth: 90, clientWidth: 80 }] });
    expect(kinds(findViolations(m, VIEW))).toEqual(['truncated']);
  });

  it('主要按鈕超出視窗或不存在算 primary-offscreen', () => {
    const below = measurement({ primaries: [{ selector: '.go', rect: { top: 380, left: 10, bottom: 420, right: 200 } }] });
    expect(kinds(findViolations(below, VIEW))).toEqual(['primary-offscreen']);
    const missing = measurement({ primaries: [{ selector: '.go', rect: null }] });
    expect(kinds(findViolations(missing, VIEW))).toEqual(['primary-offscreen']);
  });

  it('主要按鈕被捲動區塊切掉一部分也算 primary-offscreen', () => {
    const clipped = measurement({ primaries: [{ selector: '.go', rect: { top: 300, left: 10, bottom: 350, right: 200 }, clipped: true }] });
    expect(kinds(findViolations(clipped, VIEW))).toEqual(['primary-offscreen']);
  });

  it('按鈕任一邊小於 44px 算 touch', () => {
    expect(TOUCH_MIN_PX).toBe(44);
    const m = measurement({ touch: [{ selector: '.ctl-btn', w: 48, h: 29 }, { selector: '.skill-btn', w: 59, h: 51 }] });
    expect(findViolations(m, VIEW)).toEqual([
      { screen: 'map', view: 'a52s', kind: 'touch', detail: '.ctl-btn 48×29 < 44px' },
    ]);
  });

  it('文字被別的元素蓋住算 covered', () => {
    const m = measurement({ covered: [{ selector: '.coach-text', by: 'div.b-skills' }] });
    expect(kinds(findViolations(m, VIEW))).toEqual(['covered']);
  });

  it('兩段文字互相重疊算 overlap', () => {
    const m = measurement({ overlaps: [{ a: '.cast-hint', b: '.cast-secs', px: 12 }] });
    expect(findViolations(m, VIEW)).toEqual([
      { screen: 'map', view: 'a52s', kind: 'overlap', detail: '.cast-hint overlaps .cast-secs by 12px' },
    ]);
  });

  it('違規帶有畫面與尺寸名稱', () => {
    const [v] = findViolations(measurement({ names: [{ selector: '.n', scrollWidth: 9, clientWidth: 8 }] }), VIEW);
    expect(v.screen).toBe('map');
    expect(v.view).toBe('a52s');
    expect(typeof v.detail).toBe('string');
  });

  it('longestNameParty 回傳名字最長的 5 隻英雄', () => {
    const party = longestNameParty(HEROES);
    expect(party).toHaveLength(5);
    const longest = Math.max(...HEROES.map((h) => [...h.name].length));
    const first = HEROES.find((h) => h.id === party[0]);
    expect([...first.name].length).toBe(longest);
    expect(party).toEqual(['ember-gunner', 'forest-guardian', 'moon-mystic', 'star-mage', 'thunder-valkyrie']);
  });

  it('diffRects 忽略 1px 以內的差異、列出變動與單邊的 key', () => {
    const base = { a: { x: 0, y: 0, w: 10, h: 10 } };
    expect(diffRects(base, { a: { x: 0, y: 0, w: 10.5, h: 10 } })).toEqual([]);
    expect(diffRects(base, { a: { x: 0, y: 0, w: 12, h: 10 } })).toEqual(['a']);
    expect(diffRects(base, { ...base, b: { x: 0, y: 0, w: 1, h: 1 } })).toEqual(['b']);
    expect(diffRects({ ...base, c: { x: 0, y: 0, w: 1, h: 1 } }, base)).toEqual(['c']);
  });

  it('尺寸清單含 A52s 螢幕縮放尺寸為必過、740×360 為盡量', () => {
    expect(PHONE_VIEWS.find((v) => v.width === 853 && v.height === 384)?.required).toBe(true);
    expect(PHONE_VIEWS.find((v) => v.width === 740 && v.height === 360)?.required).toBe(false);
    expect(PHONE_VIEWS.filter((v) => v.required)).toHaveLength(4);
    expect(DESKTOP_VIEWS.map((v) => v.height)).toEqual([768, 768, 685, 640, 595, 548]);
  });

  it('畫面清單涵蓋 10 個畫面', () => {
    expect(SCREENS.map((s) => s.id)).toEqual(
      ['home', 'saves', 'heroes', 'settings', 'coop', 'map', 'info', 'party', 'battle', 'result'],
    );
  });
});
