import { afterEach, describe, it, expect, vi } from 'vitest';
import { browserEnv, shareCard } from '../../src/ui/share/share.js';

const FILE = { name: 'valor-party-6-3.png', type: 'image/png' };
const TEXT = '我在《勇氣小隊:魔王討伐》用 2:41 打倒了深海巨獸 ★★★!你能更快嗎?';
const URL_ = 'https://kennyyytu0328.github.io/Game_ValorPartyBossRush/';
const PAYLOAD = { file: FILE, text: TEXT, url: URL_ };

function namedError(name) {
  const err = new Error(name);
  err.name = name;
  return err;
}

function makeEnv(overrides = {}) {
  return {
    share: vi.fn(() => Promise.resolve()),
    canShare: vi.fn(() => true),
    download: vi.fn(),
    copyText: vi.fn(() => Promise.resolve()),
    toast: vi.fn(),
    ...overrides,
  };
}

describe('shareCard', () => {
  it('shares the picture, text and link when files can be shared', async () => {
    const env = makeEnv();
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('shared');
    expect(env.canShare).toHaveBeenCalledWith({ files: [FILE] });
    expect(env.share).toHaveBeenCalledWith({ files: [FILE], text: TEXT, url: URL_ });
    expect(env.download).not.toHaveBeenCalled();
    expect(env.toast).not.toHaveBeenCalled();
  });

  it('shares only text and link when files cannot be shared', async () => {
    const env = makeEnv({ canShare: vi.fn(() => false) });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('shared');
    expect(env.share).toHaveBeenCalledWith({ text: TEXT, url: URL_ });
  });

  it('downloads and copies when there is no share API', async () => {
    const env = makeEnv({ share: undefined, canShare: undefined });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('downloaded');
    expect(env.download).toHaveBeenCalledWith(FILE);
    expect(env.copyText).toHaveBeenCalledWith(`${TEXT} ${URL_}`);
    expect(env.toast).toHaveBeenCalledWith('已下載戰績圖,文字已複製');
  });

  it('stays quiet when the player cancels the share menu', async () => {
    const env = makeEnv({ share: vi.fn(() => Promise.reject(namedError('AbortError'))) });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('cancelled');
    expect(env.toast).not.toHaveBeenCalled();
    expect(env.download).not.toHaveBeenCalled();
  });

  it('asks for another tap when the browser wants a fresh click', async () => {
    const env = makeEnv({ share: vi.fn(() => Promise.reject(namedError('NotAllowedError'))) });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('needsTap');
    expect(env.toast).not.toHaveBeenCalled();
    expect(env.download).not.toHaveBeenCalled();
  });

  it('downloads when the browser refuses even a share started straight from a tap', async () => {
    const env = makeEnv({ share: vi.fn(() => Promise.reject(namedError('NotAllowedError'))) });
    await expect(shareCard(PAYLOAD, env, { fromTap: true })).resolves.toBe('downloaded');
    expect(env.download).toHaveBeenCalledWith(FILE);
    expect(env.toast).toHaveBeenCalledWith('分享失敗,已改為下載圖片');
  });

  it('falls back to download on other errors, even if copying fails', async () => {
    const env = makeEnv({
      share: vi.fn(() => Promise.reject(new Error('boom'))),
      copyText: vi.fn(() => Promise.reject(new Error('no clipboard'))),
    });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('downloaded');
    expect(env.download).toHaveBeenCalledWith(FILE);
    expect(env.toast).toHaveBeenCalledWith('分享失敗,已改為下載圖片');
  });

  it('still downloads when copying fails without a share API', async () => {
    const env = makeEnv({ share: undefined, canShare: undefined, copyText: vi.fn(() => Promise.reject(new Error('x'))) });
    await expect(shareCard(PAYLOAD, env)).resolves.toBe('downloaded');
    expect(env.download).toHaveBeenCalledWith(FILE);
    expect(env.toast).toHaveBeenCalledWith('已下載戰績圖');
  });
});

describe('browserEnv download', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the file link alive long enough for Safari to save it', () => {
    vi.useFakeTimers();
    const link = { click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:card', revokeObjectURL });
    browserEnv().download(FILE);
    expect(link.click).toHaveBeenCalled();
    expect(link.download).toBe(FILE.name);
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });
});
