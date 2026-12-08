import { describe, it, expect, vi } from 'vitest';
import { registerServiceWorker } from '../../src/pwa/register.js';

function fakeNavigator(register = vi.fn(() => Promise.resolve({}))) {
  return { serviceWorker: { register } };
}
const at = (href) => new URL(href);

describe('registerServiceWorker', () => {
  it('file: 開啟的單檔版不註冊', () => {
    const navigator = fakeNavigator();
    expect(registerServiceWorker({ location: at('file:///C:/game/valor-party.html'), navigator })).toBe(false);
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
  });

  it('https 且支援 service worker 時註冊 ./sw.js', () => {
    const navigator = fakeNavigator();
    expect(registerServiceWorker({ location: at('https://example.github.io/Game_ValorPartyBossRush/'), navigator })).toBe(true);
    expect(navigator.serviceWorker.register).toHaveBeenCalledWith('./sw.js');
  });

  it('瀏覽器沒有 serviceWorker 時不註冊', () => {
    expect(registerServiceWorker({ location: at('https://example.github.io/'), navigator: {} })).toBe(false);
  });

  it('本機開發伺服器預設不註冊', () => {
    const navigator = fakeNavigator();
    expect(registerServiceWorker({ location: at('http://127.0.0.1:5173/'), navigator })).toBe(false);
    expect(registerServiceWorker({ location: at('http://localhost:5173/'), navigator })).toBe(false);
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
  });

  it('本機網址帶 sw=1 時註冊', () => {
    const navigator = fakeNavigator();
    expect(registerServiceWorker({ location: at('http://127.0.0.1:5173/?sw=1'), navigator })).toBe(true);
    expect(navigator.serviceWorker.register).toHaveBeenCalledWith('./sw.js');
  });

  it('註冊失敗時不拋錯', async () => {
    const register = vi.fn(() => Promise.reject(new Error('blocked')));
    expect(() => registerServiceWorker({ location: at('https://example.github.io/'), navigator: fakeNavigator(register) })).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();
  });
});
