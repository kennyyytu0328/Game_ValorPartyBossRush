# Share Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `📤 分享戰績` button on the win screen that shares a 1080×1920 PNG card (with a scannable QR code) plus text and the game link through the phone's share menu.

**Architecture:** Four small modules under `src/ui/share/`: a pure data model (`card-model.js`), a canvas painter (`card-draw.js`), a QR wrapper over a vendored library (`qr.js` + `vendor/qrcode-generator.js`), and a share flow with injected browser APIs (`share.js`). `result.js` adds the button, pre-renders the card when the win screen opens, and hands the finished `File` to the share flow on tap.

**Tech Stack:** Vanilla ES modules, Canvas 2D, Web Share API, `qrcode-generator` (MIT, vendored with esbuild like PeerJS), vitest (node env, project fakes in `tests/ui/fake-*.js`), `jsqr` as a devDependency for decoding QR codes in tests.

**Spec:** `docs/superpowers/specs/2026-12-10-share-card-design.md`

## Global Constraints

- Card size: exactly 1080×1920 px, PNG.
- Game URL constant: `https://kennyyytu0328.github.io/Game_ValorPartyBossRush/` (never `location.href`). The QR code encodes exactly this string.
- Button text `📤 分享戰績`, class `btn`, first in `.result-actions`, **wins only** (solo, co-op host, co-op guest).
- Share text: `我在《勇氣小隊:魔王討伐》用 {m:ss} 打倒了{魔王名} {星數}!你能更快嗎?` where 星數 is three glyphs, `★` per earned star and `☆` per missing one.
- File name: `valor-party-{stage}.png`.
- Toasts: `已下載戰績圖,文字已複製` (fallback) and `分享失敗,已改為下載圖片` (unexpected error). Cancel (`AbortError`) shows nothing.
- Button states: `產生中…` (disabled), `點一下分享` (after `NotAllowedError`).
- Card text: brand `勇氣小隊` + `魔王討伐`; headline `打倒了 {魔王名}!`; chips `{stage}`, `⏱ {m:ss}`, plus `👥 組隊` in co-op; dare `我 {m:ss} 打倒牠,你能更快嗎?`; footer `免費・手機直接玩` / `最多 5 人連線組隊`.
- Colours from `styles/base.css`: brand gold `#ffb23e`, stars `#ffcf4a`, text `#eef1fb`, dim `#b3b7de`, border `#474b8c`, base gradient `#17173a` → `#0a0a1f`. Font: the `--font-body` stack `"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif`.
- Background `assets/title-bg.webp` on the top ~40%, fading into the base gradient; if it fails to load, plain gradient.
- Layout reference: right-hand card in `.superpowers/brainstorm/2722-1796878917/content/card-mix.html`, scaled ×4.6 (236 px wide → 1080).
- Text never overflows its box: shrink to a minimum size, then cut with `…`.
- No `console.log`; files < 400 lines; functions < 50 lines; `src/**/vendor/` is exempt from size rules.

## Review Focus

1. **Boss or hero names longer than expected** → shrink then `…`, never overlapping. Test in Task 3 (`fitText`).
2. **A party of fewer than 5 heroes, or a hero with 0 damage** → rows equal the party size; 0% bar draws empty, no NaN. Test in Task 2.
3. **Tapping share before pre-render finishes, or after leaving the screen** → `產生中…` then share; leaving cancels without errors. Test in Task 5.
4. **Browser refuses the share for lack of a recent tap (`NotAllowedError`)** → button becomes `點一下分享`, no download. Test in Task 4.
5. **Co-op guest whose `result.report` is missing** → model falls back to `buildBattleReport` like `buildCombatReport` does. Test in Task 2.

---

### Task 1: Vendored QR library and `qrMatrix`

**Files:**
- Create: `tools/build-qr-vendor.mjs` (copy the pattern of `tools/build-peerjs-vendor.mjs`; stdin `export { default as qrcode } from 'qrcode-generator';`, ESM, minified)
- Create: `src/ui/share/vendor/qrcode-generator.js` (generated output, committed)
- Create: `src/ui/share/qr.js`
- Modify: `package.json` (devDependencies `qrcode-generator`, `jsqr`; script `"qr-vendor": "node tools/build-qr-vendor.mjs"`)
- Test: `tests/ui/share-qr.test.js`

**Interfaces:**
- Produces: `qrMatrix(text: string) => { size: number, isDark(row: number, col: number): boolean }`. Error correction level `M`, type number `0` (auto).

- [ ] **Step 1:** `npm i -D qrcode-generator jsqr`, add the script, run `npm run qr-vendor`. Expected: `Built …/qrcode-generator.js (~20 KB)`.
- [ ] **Step 2: Write the failing test**

```js
import { qrMatrix } from '../../src/ui/share/qr.js';
import jsQR from 'jsqr';
const URL_ = 'https://kennyyytu0328.github.io/Game_ValorPartyBossRush/';

function toImageData(m, scale = 4, quiet = 4) { /* RGBA Uint8ClampedArray, white quiet zone, black dark modules */ }

it('encodes the game URL so a scanner reads it back', () => {
  const m = qrMatrix(URL_);
  const { data, width, height } = toImageData(m);
  expect(jsQR(data, width, height)?.data).toBe(URL_);
});
it('size is a valid QR size (21 + 4k)', () => {
  expect((qrMatrix(URL_).size - 21) % 4).toBe(0);
});
```

- [ ] **Step 3:** Run `npx vitest run tests/ui/share-qr.test.js` → FAIL (module not found).
- [ ] **Step 4:** Implement `qrMatrix` in `src/ui/share/qr.js` with `qrcode(0, 'M')`, `addData`, `make`, `getModuleCount`, `isDark`.
- [ ] **Step 5:** Re-run → PASS.
- [ ] **Step 6:** Commit `feat: vendor qrcode-generator and add qrMatrix`.

---

### Task 2: Card data model and share text

**Files:**
- Create: `src/ui/share/card-model.js`
- Test: `tests/ui/share-card-model.test.js`

**Interfaces:**
- Consumes: `BOSS_BY_ID`, `HERO_BY_ID`, `buildBattleReport` (same fallback expression as `buildCombatReport` in `src/ui/screens/result.js:213-216`).
- Produces:
  - `GAME_URL: string`
  - `formatClock(seconds: number) => string` (`m:ss`, floor seconds)
  - `starGlyphs(stars: boolean[]) => string`
  - `buildShareCardModel({ boss, result, stars, coopMode }) => { bossId, bossName, stage, clock, starText, coop: boolean, mvpId, heroes: [{ heroId, name, share: number /*0..1*/, isMvp }] }`, heroes sorted by damage desc.
  - `shareText(model) => string`
  - `shareFileName(model) => string`

- [ ] **Step 1: Write the failing tests** (use `tests/fixtures.js`-style minimal `result` objects)

```js
expect(formatClock(161.0)).toBe('2:41');
expect(formatClock(59.9)).toBe('0:59');
expect(starGlyphs([true, true, false])).toBe('★★☆');
// model: 5 heroes, sorted by damage desc, MVP flagged, shares sum ≈ 1
// party of 3 → heroes.length === 3; a hero with 0 damage → share === 0 (not NaN)
// result without .report but with partyIds/duration/log.heroStats → model still built (co-op guest path)
// coopMode 'guest' → coop === true
expect(shareText(model)).toBe('我在《勇氣小隊:魔王討伐》用 2:41 打倒了深海巨獸 ★★★!你能更快嗎?');
expect(shareFileName(model)).toBe('valor-party-6-3.png');
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/share-card-model.test.js` → FAIL.
- [ ] **Step 3:** Implement the exports above.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat: share card data model and share text`.

---

### Task 3: Canvas painter

**Files:**
- Create: `src/ui/share/card-draw.js` (split into `card-layout.js` for constants if it nears 400 lines)
- Test: `tests/ui/share-card-draw.test.js`

**Interfaces:**
- Consumes: `buildShareCardModel` output (Task 2), `qrMatrix` (Task 1), `HERO_ART`/`ENEMY_ART` SVG strings (`src/data/art/heroes.js`, `src/data/art/enemies.js`).
- Produces:
  - `CARD_W = 1080`, `CARD_H = 1920`
  - `fitText(ctx, text: string, maxWidth: number, size: number, minSize: number) => { text: string, size: number }` — shrink by 2 px steps to `minSize`, then trim characters and append `…` until it fits.
  - `loadCardImages(model, loadImage = defaultLoadImage) => Promise<{ background: Image|null, boss: Image|null, heroes: Record<heroId, Image|null> }>` — each failure becomes `null`, never rejects. SVGs load from `data:image/svg+xml;charset=utf-8,` + `encodeURIComponent(svg)`; background from `assets/title-bg.webp`.
  - `drawShareCard(ctx, model, images) => void` — draws everything in the layout reference; a `null` image draws a role-coloured rounded block instead; QR drawn white-backed with a 4-module quiet zone, ~300 px square, bottom right.
  - `renderShareCard(model, { signal }) => Promise<File>` — `await document.fonts.ready`, create canvas, load images, draw, `canvas.toBlob(…, 'image/png')`, wrap as `new File([blob], shareFileName(model), { type: 'image/png' })`. Rejects with `AbortError` if `signal` aborts.

- [ ] **Step 1: Write the failing tests** with a recording fake context whose `measureText(t)` returns `{ width: [...t].length * size }` (parse size from `ctx.font`):

```js
expect(fitText(ctx, '深海巨獸', 1000, 80, 40)).toEqual({ text: '深海巨獸', size: 80 });
const r = fitText(ctx, '非常非常非常非常長的魔王名字', 400, 80, 40);
expect(r.size).toBe(40); expect(r.text.endsWith('…')).toBe(true);
expect([...r.text].length * 40).toBeLessThanOrEqual(400);
// loadCardImages with a loadImage that rejects for the background → background null, heroes still loaded
// drawShareCard with all images null does not throw, and fillText calls include '勇氣小隊', '打倒了 深海巨獸!', '免費・手機直接玩'
// drawShareCard draws exactly qrMatrix(GAME_URL) dark-module count fillRect calls inside the QR box (count from the recorder)
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/share-card-draw.test.js` → FAIL.
- [ ] **Step 3:** Implement. Every text draw goes through `fitText` with its box width.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat: draw the 1080x1920 share card`.

---

### Task 4: Share flow with fallbacks

**Files:**
- Create: `src/ui/share/share.js`
- Test: `tests/ui/share-flow.test.js`

**Interfaces:**
- Consumes: `GAME_URL`, `shareText` (Task 2).
- Produces: `shareCard({ file: File, text: string, url: string }, env = browserEnv()) => Promise<'shared' | 'cancelled' | 'needsTap' | 'downloaded'>` where `env = { share?, canShare?, download(file), copyText(text): Promise<void>, toast(msg) }`.
  Order: `canShare({ files:[file] })` → `share({ files, text, url })`; else `share` exists → `share({ text, url })`; else download + copy + toast `已下載戰績圖,文字已複製`. `AbortError` → `'cancelled'`, no toast. `NotAllowedError` → `'needsTap'`, no toast, no download. Any other error → download + copy + toast `分享失敗,已改為下載圖片` → `'downloaded'`. A failing `copyText` must not stop the download.

- [ ] **Step 1: Write the failing tests**, one per branch above with fake `env` spies (6 tests: file share, text-only share, no share API, AbortError, NotAllowedError, other error + copyText rejecting).
- [ ] **Step 2:** Run `npx vitest run tests/ui/share-flow.test.js` → FAIL.
- [ ] **Step 3:** Implement `shareCard` and `browserEnv()` (download via a temporary `<a download>` + `URL.createObjectURL`, revoked after click; `copyText` via `navigator.clipboard.writeText`).
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat: share flow with download and clipboard fallback`.

---

### Task 5: Result-screen button, pre-render, offline cache

**Files:**
- Create: `src/ui/share/share-button.js`
- Modify: `src/ui/screens/result.js` (`render`: build button when `won`, put it first in `buttons`; `dispose` also calls the button's `dispose`)
- Modify: `sw.js` (regenerate via `npm run sw` after `git add` of new `src/ui/share/**` files)
- Test: `tests/ui/share-button.test.js`

**Interfaces:**
- Consumes: `buildShareCardModel`, `shareText`, `GAME_URL` (Task 2), `renderShareCard` (Task 3), `shareCard` (Task 4).
- Produces: `createShareButton(app, { boss, result, stars, coopMode }, deps = { renderShareCard, shareCard }) => { el: HTMLButtonElement, dispose(): void }`. Starts rendering immediately with an `AbortController`; label `📤 分享戰績`. Tap while rendering → label `產生中…`, disabled, shares when ready. Result `'needsTap'` → label `點一下分享`, enabled; next tap shares again. After `'shared' | 'cancelled' | 'downloaded'` → label back to `📤 分享戰績`. `dispose()` aborts; an `AbortError` from rendering is swallowed. A non-abort render failure means there is no picture to share, so the button removes itself (`el.remove()`).

- [ ] **Step 1: Write the failing tests** using `tests/ui/fake-dom.js` and injected `deps`:

```js
// render resolves → click → shareCard called once with { file, text: shareText(model), url: GAME_URL }
// click before render resolves → textContent '產生中…' and disabled; after resolve, shareCard called
// shareCard returns 'needsTap' → textContent '點一下分享', enabled; second click calls shareCard again
// dispose() before render resolves → render's signal.aborted === true, no unhandled rejection, shareCard never called
// render rejects with a non-abort Error → button removed
// result.js: render() of a win contains a button with text '📤 分享戰績' first in .result-actions; a loss has none
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/share-button.test.js` → FAIL.
- [ ] **Step 3:** Implement `createShareButton` and wire it into `result.js` (keep `render` and new helpers < 50 lines).
- [ ] **Step 4:** Re-run → PASS. Then `git add src/ui/share` and `npm run sw`; run `npx vitest run tests/tools` → PASS (sw precache test).
- [ ] **Step 5:** Commit `feat: share button on the win screen`.

---

### Task 6: Real-browser check

**Files:**
- Create: `.superpowers/verify/share-card.mjs` (not committed; `.superpowers/` is git-ignored)

- [ ] **Step 1:** Playwright script: start `npm run dev`, open the game, build a model for 6-3 深海巨獸 with five heroes, call `renderShareCard` in the page, save the PNG to `.superpowers/verify/share-card.png`, and decode the QR region with `jsqr` in Node. Expected: decoded text equals `GAME_URL`; PNG is 1080×1920.
- [ ] **Step 2:** Repeat with a 3-hero party and a 12-character boss name; expected no overflow (inspect the PNG).
- [ ] **Step 3:** Show both PNGs to the user.
- [ ] **Step 4:** Full suite `npm test` → all green; `npm run bundle` → succeeds.
