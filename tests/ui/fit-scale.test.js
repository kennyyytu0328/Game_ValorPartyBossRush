import { describe, it, expect, vi } from 'vitest';
import { FIT_HEIGHT, FIT_MIN, canvasPoint, fitScale, installFitScale } from '../../src/ui/fit-scale.js';

function fakeWindow(innerHeight, zoomSupported = true) {
  const listeners = {};
  return {
    innerHeight,
    listeners,
    CSS: { supports: () => zoomSupported },
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
}

function fakeRoot() {
  const props = {};
  return { props, style: { setProperty: (name, value) => { props[name] = value; } } };
}

describe('畫面太矮時縮小整個介面', () => {
  it('高度足夠的手機、平板與電腦不縮放', () => {
    for (const height of [FIT_HEIGHT, 384, 412, 768, 1080]) expect(fitScale(height)).toBe(1);
  });

  it('手機把畫面放大到只剩 295px 高時,縮到剛好放得下設計高度', () => {
    expect(295 / fitScale(295)).toBeCloseTo(FIT_HEIGHT, 0);
  });

  it('不會縮到看不清楚;量不到高度時不縮放', () => {
    expect(fitScale(120)).toBe(FIT_MIN);
    expect(fitScale(0)).toBe(1);
    expect(fitScale(undefined)).toBe(1);
  });

  it('啟動時套用,視窗大小改變時重算', () => {
    const win = fakeWindow(295);
    const root = fakeRoot();
    installFitScale({ win, root });
    expect(root.props['--fit']).toBe(String(fitScale(295)));
    win.innerHeight = 412;
    win.listeners.resize();
    expect(root.props['--fit']).toBe('1');
  });

  it('版面高度以 px 公布:縮小後剛好等於視窗高度,不受各瀏覽器視窗單位差異影響', () => {
    const win = fakeWindow(295);
    const root = fakeRoot();
    installFitScale({ win, root });
    expect(parseFloat(root.props['--view-h']) * Number(root.props['--fit'])).toBeCloseTo(295, 1);
    win.innerHeight = 400;
    win.listeners.resize();
    win.innerHeight = 412;
    win.listeners.resize();
    expect(root.props['--view-h']).toBe('412px');
  });

  it('瀏覽器不支援 zoom 時不縮放', () => {
    const root = fakeRoot();
    installFitScale({ win: fakeWindow(295, false), root });
    expect(root.props).toEqual({ '--fit': '1', '--view-h': '295px' });
  });

  it('高度沒變就不重寫樣式', () => {
    const win = fakeWindow(412);
    const root = fakeRoot();
    installFitScale({ win, root });
    const spy = vi.spyOn(root.style, 'setProperty');
    win.listeners.resize();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('縮小後點 3D 畫面仍然點得準', () => {
  const canvasWith = (rect, clientWidth) => ({ clientWidth, getBoundingClientRect: () => rect });

  it('量到的是螢幕尺寸時,直接換算', () => {
    const canvas = canvasWith({ left: 10, top: 20, width: 400, height: 200 }, 500);
    expect(canvasPoint(canvas, 210, 120, 0.8)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('舊版 Safari 量到的是縮小前的尺寸,點擊位置要先還原', () => {
    const canvas = canvasWith({ left: 0, top: 0, width: 500, height: 250 }, 500);
    expect(canvasPoint(canvas, 200, 100, 0.8)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('沒有縮放時照原本的算法;畫布沒有大小時回傳 null', () => {
    expect(canvasPoint(canvasWith({ left: 0, top: 0, width: 500, height: 250 }, 500), 250, 125, 1)).toEqual({ x: 0.5, y: 0.5 });
    expect(canvasPoint(canvasWith({ left: 0, top: 0, width: 0, height: 0 }, 0), 1, 1, 1)).toBeNull();
  });
});
