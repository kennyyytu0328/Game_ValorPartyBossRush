# 手機版面與 PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 手機橫向(高度 ≤ 520px)時每個畫面都不用整頁捲動、字夠大、按鈕好按;遊戲有正確的 PNG 安裝圖示,裝好後可離線開啟玩單人。

**Architecture:** 先做一個 Playwright 版面檢查工具(`tools/phone-check.mjs`),把設計文件第 8 節的驗收條件變成可重跑的紅綠燈;再逐畫面在 `max-height: 520px` 斷點下改 CSS(新規則放新檔 `styles/phone.css`),每個畫面任務以檢查工具轉綠為完成。PWA 部分:由 SVG 產生 PNG 圖示;`sw.js` 由腳本產生(預快取清單 + 網路優先),`src/pwa/register.js` 負責註冊。

**Tech Stack:** 純 HTML/CSS/ES module、vitest(node 環境)、Playwright 1.65.2(用本機 Chrome,`channel: 'chrome'`)、esbuild(既有單檔版)。

**Spec:** `docs/superpowers/specs/2026-12-08-phone-layout-pwa-design.md`

## Global Constraints

- 手機斷點沿用 `@media (max-height: 520px)`;高度 > 520px 的版面(平板、筆電)不得有任何變化。
- 手機斷點字級變數:`--font-size-sm: 12px`、`--font-size-md: 14px`、`--font-size-lg: 18px`、`--font-size-xl: 24px`;`--touch-min: 44px`。
- 手機上一般文字 ≥ 14px;小標籤、徽章、血條數字 ≥ 12px。
- 每個畫面只有一個區塊可以自己捲動;主要按鈕永遠在視窗內、不在捲動區塊裡。
- 必過尺寸:915×412、853×384(以及 844×390、667×375);盡量:740×360。放不下時先收起選隊伍 3D 展示條,再壓矮戰鬥 3D 場景;字級與按鈕不讓步;不做分頁式技能列。
- 新的手機 CSS 放 `styles/phone.css`,不再加進 `styles/battle.css`(已 1,300 行)。`styles/screens.css`(1,801 行)也只減不增。
- 直向維持「請把裝置橫放」;遊戲內容、數值、3D 場景不動。
- service worker:網路優先;只處理同源 GET;快取名帶版本;`file://`、`127.0.0.1`、`localhost` 不註冊(網址帶 `?sw=1` 時例外,供測試)。
- 所有路徑用相對路徑(GitHub Pages 在 `/Game_ValorPartyBossRush/` 底下)。
- 單檔版 `dist/valor-party.html` 照常可開,不註冊 service worker。
- `background_example.jpg` 不得 commit。
- 分支:`feat/phone-layout`。commit 格式 `<type>: <description>`,結尾附 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。

## Review Focus

1. **A52s 調大「螢幕縮放」(853×384)**:必過尺寸,選隊伍與戰鬥在這裡最擠。→ Task 1 的尺寸清單含它,Task 6、7 以它為準。
2. **最長的英雄名、技能名**:名字在手機字級下被截斷或換行撐高。→ Task 1 的檢查用名字最長的 5 隻英雄組隊(`longestNameParty()`),Task 7 驗收。
3. **多人組隊大廳 5 人滿房、結算畫面輸掉時的長建議文字**:內容最多的狀態。→ Task 1 為這兩個畫面準備滿載狀態,Task 3 驗收。
4. **已安裝舊版後更新**:舊快取裡有已刪除的檔案、或新版多了檔案。→ Task 9 的測試:啟用新版時刪除舊版快取;預快取清單與實際檔案一致。
5. **離線時第一次開啟**(service worker 已安裝)與 **PeerJS 等外部請求**:外部請求不得被快取攔截。→ Task 9 的測試涵蓋跨來源與非 GET 直接放行。

---

### Task 1: 手機版面檢查工具

**Files:**
- Create: `tools/phone-check.mjs`(CLI:啟動瀏覽器、逐尺寸逐畫面量測、輸出報告、有違規時 exit 1)
- Create: `tools/phone-check-rules.mjs`(純函式與規則表,無瀏覽器依賴)
- Modify: `package.json`(devDependency `playwright@1.65.2`;script `"phone-check": "node tools/phone-check.mjs"`)
- Test: `tests/tools/phone-check-rules.test.js`

**Interfaces:**
- Produces(`tools/phone-check-rules.mjs`):
  - `export const PHONE_VIEWS: Array<{ name: string, width: number, height: number, required: boolean }>` —
    `[{name:'a52s',width:915,height:412,required:true},{name:'a52s-zoom',width:853,height:384,required:true},{name:'iphone-14',width:844,height:390,required:true},{name:'iphone-se',width:667,height:375,required:true},{name:'small-android',width:740,height:360,required:false}]`
  - `export const DESKTOP_VIEWS` — 1366×768、1024×768、1366×685、1366×640、1366×595、1366×548(name 自訂,`required: true`)
  - `export const SMALL_TEXT_SELECTORS: string[]` — 允許 12px 的元素(技能小標、角色徽章、血條數字、「已選」等徽章);實作者依實際 class 填入
  - `export const NAME_SELECTORS: string[]` — 不得截斷的英雄名、技能名、魔王名元素
  - `export const SCREENS: Array<{ id: string, primary: string[] }>` — id 為 `home`、`saves`、`heroes`、`settings`、`coop`、`map`、`info`、`party`、`battle`、`result`;`primary` 是該畫面必須在視窗內的主要按鈕 selector
  - `export function findViolations(m: Measurement, view): Violation[]`,其中
    `Measurement = { screen, page: {scrollWidth, scrollHeight, vw, vh}, wideElements: [{selector, scrollWidth, clientWidth}], texts: [{selector, fontSize, small: boolean}], names: [{selector, scrollWidth, clientWidth}], primaries: [{selector, rect: {top,left,bottom,right} | null}] }`,
    `Violation = { screen, view, kind: 'page-overflow'|'h-scroll'|'font'|'truncated'|'primary-offscreen', detail: string }`
  - `export function longestNameParty(heroes): string[]` — 名字字數最長的 5 隻英雄 id(同長依 id 排序)
  - `export function diffRects(before, after): string[]` — 比對兩份 `{ [key]: {x,y,w,h} }`,回傳差超過 1px 的 key
- Produces(CLI):`npm run phone-check -- [--views phone|desktop] [--base http://127.0.0.1:5173/] [--dump <file.json>] [--compare <before.json>]`;`--views desktop --dump` 產生所有可見元素的 rect 快照,`--compare` 與另一份快照比對。報告印出每個違規;`required: false` 的尺寸只警告不 exit 1。

- [ ] **Step 1: 寫失敗的測試** `tests/tools/phone-check-rules.test.js`
  - `findViolations` 對 `page.scrollHeight 493 / vh 412` 回傳一筆 `page-overflow`;`scrollWidth 920 / vw 915` 也回傳 `page-overflow`
  - `wideElements` 有一筆 `scrollWidth 300 > clientWidth 280` → 一筆 `h-scroll`
  - `texts` `{fontSize: 13, small: false}` → `font`;`{fontSize: 12, small: true}` → 無;`{fontSize: 11, small: true}` → `font`
  - `names` `{scrollWidth: 90, clientWidth: 80}` → `truncated`
  - `primaries` 有 `rect.bottom 420`(vh 412)或 `rect: null` → `primary-offscreen`
  - 全部符合時回傳 `[]`
  - `longestNameParty` 回傳 5 個 id,第一個是名字最長的英雄
  - `diffRects({a:{x:0,y:0,w:10,h:10}}, {a:{x:0,y:0,w:10.5,h:10}})` → `[]`;`w: 12` → `['a']`;key 只在一邊出現也列出
  - `PHONE_VIEWS` 含 853×384 且 `required: true`,740×360 為 `required: false`
- [ ] **Step 2:** `npx vitest run tests/tools/phone-check-rules.test.js` → FAIL(模組不存在)
- [ ] **Step 3: 實作** `tools/phone-check-rules.mjs` 的規則表與純函式。
- [ ] **Step 4:** 同指令 → PASS
- [ ] **Step 5: 實作 CLI** `tools/phone-check.mjs`。以 `.superpowers/verify/lib.mjs` 的 `seed()` 為範本建立存檔(用 slot `vpbr.save.3`,跑完只刪自己建的 key),手機尺寸用 `isMobile: true, hasTouch: true, deviceScaleFactor: 2.625`。為每個 `SCREENS` 準備狀態:隊伍用 `longestNameParty()`;多人組隊大廳要有 5 個玩家位置填滿(可用假的大廳狀態或兩個 context);結算畫面要是「輸掉」且建議文字最長的那一種。`wideElements` 只收 `overflow-x` 不是 `hidden`/`clip` 且 `scrollWidth > clientWidth` 的元素;`texts` 收 `#app` 內有直接文字節點、可見的元素。
- [ ] **Step 6: 量測現況(預期 RED)** 啟動 `npm run dev`,執行 `npm run phone-check`。預期:`map`、`info`(iphone-se)、`party` 出現 `page-overflow`,多個畫面出現 `font`。把完整報告存到 `.superpowers/phone/baseline-report.txt`;把任何 `h-scroll` 的元素列在報告最前面(這是使用者實機看到的左右捲動的候選來源)。
- [ ] **Step 7: 平板/筆電基準快照** 在 `main` 上執行 `npm run phone-check -- --views desktop --dump .superpowers/phone/desktop-before.json`(每個畫面、每個 `DESKTOP_VIEWS` 尺寸)。
- [ ] **Step 8: Commit**
```bash
git add tools/phone-check.mjs tools/phone-check-rules.mjs tests/tools/phone-check-rules.test.js package.json package-lock.json
git commit -m "test: add phone layout checker"
```

### Task 2: 手機 CSS 基礎(字級變數、觸控尺寸、整頁不捲動)

**Files:**
- Create: `styles/phone.css`(所有內容都在 `@media (max-height: 520px)` 內)
- Modify: `styles/base.css:181-`(手機字級與 `--touch-min` 改成 Global Constraints 的值)
- Modify: `index.html`(在 `themes.css` 之後加 `<link rel="stylesheet" href="styles/phone.css">`)
- Modify: `tools/bundle.mjs`(`STYLESHEETS` 最後加 `'styles/phone.css'`)
- Test: `tests/tools/bundle.test.js`、Create `tests/tools/phone-css.test.js`

**Interfaces:**
- Consumes: Task 1 的 `npm run phone-check`
- Produces: `styles/phone.css` 是之後各畫面任務放手機規則的地方;每個畫面一個註解區段(`/* --- map --- */` 這種),依 Task 3–7 的順序排列。

- [ ] **Step 1: 寫失敗的測試**
  - `bundle.test.js`:`expect(STYLESHEETS).toContain('styles/phone.css')`,且是最後一個
  - `phone-css.test.js`:讀 `styles/*.css`,取出所有 `@media (max-height: 520px)` 區塊,區塊內每個 `font-size: <n>px` 的 n ≥ 12(`it('手機斷點內沒有小於 12px 的字')`);`styles/base.css` 手機區塊內 `--font-size-md` 為 `14px`、`--touch-min` 為 `44px`
- [ ] **Step 2:** `npx vitest run tests/tools/bundle.test.js tests/tools/phone-css.test.js` → FAIL
- [ ] **Step 3: 實作** 改 `base.css` 手機變數;既有各檔手機區塊中小於 12px 的寫死字級改為 ≥ 12px(這是「改」既有行,不增加檔案行數);`phone.css` 加入 `html, body { height: 100dvh; overflow: hidden; }` 與 `#app { height: 100dvh; overflow: hidden; }`(只在手機斷點),並加上 `env(safe-area-inset-*)` 左右留白沿用既有寫法。
- [ ] **Step 4:** 同指令 → PASS;`npm test` 全綠
- [ ] **Step 5:** `npm run phone-check` 存報告;確認首頁沒有新違規(其他畫面違規數在後續任務處理,這一步只記錄)。若 `#app overflow: hidden` 讓某畫面主要按鈕被切掉,那是預期的,記在報告裡給後續任務。
- [ ] **Step 6:** `npm run phone-check -- --views desktop --compare .superpowers/phone/desktop-before.json` → 無差異
- [ ] **Step 7: Commit** `feat: raise phone text and touch sizes and stop page scrolling`

### Task 3: 首頁、存檔、英雄圖鑑、設定、多人組隊、結算

**Files:**
- Modify: `styles/phone.css`(各畫面區段)
- Modify(只在 CSS 做不到時):`src/ui/screens/menu.js`、`heroes.js`、`settings.js`、`coop.js`、`result.js`

**Interfaces:**
- Consumes: Task 1 的 `SCREENS` id `home`、`saves`、`heroes`、`settings`、`coop`、`result`

- [ ] **Step 1:** `npm run phone-check` → 列出這 6 個畫面的違規(RED)
- [ ] **Step 2: 實作** 依設計第 5 節通則:清單(英雄圖鑑的英雄格、存檔清單、結算建議、組隊玩家格)成為該畫面唯一的捲動區塊,主要按鈕固定在外。若 Task 1 Step 6 找到 `h-scroll` 來源在這些畫面,一併修正。
- [ ] **Step 3:** `npm run phone-check` → 這 6 個畫面在所有 `required` 尺寸 0 違規;740×360 的警告列出
- [ ] **Step 4:** desktop `--compare` → 無差異;`npm test` 全綠
- [ ] **Step 5: Commit** `feat: fit menu, heroes, settings, co-op and result screens on phones`

### Task 4: 地圖

**Files:** Modify `styles/phone.css`(map 區段);必要時 `src/ui/screens/map.js`

- [ ] **Step 1:** `npm run phone-check` → `map` 違規(RED,現況高 493)
- [ ] **Step 2: 實作** 章節分頁、三張魔王卡、返回鍵放進一個畫面:縮小魔王卡的 3D 展示區、卡片文字排成兩欄。各章(1–4)都要量:檢查工具對 `map` 逐章切分頁量測。
- [ ] **Step 3:** `npm run phone-check` → `map` 在所有 `required` 尺寸 0 違規
- [ ] **Step 4:** desktop `--compare` 無差異;`npm test` 全綠
- [ ] **Step 5: Commit** `feat: fit the chapter map on phones`

### Task 5: 魔王情報

**Files:** Modify `styles/phone.css`(info 區段);必要時 `src/ui/screens/boss-info.js`

- [ ] **Step 1:** `npm run phone-check` → `info` 違規(RED;iphone-se 高 416,字級違規)
- [ ] **Step 2: 實作** 手機上改左右兩欄:左欄魔王與招式;右欄三星條件與「選隊伍」按鈕。招式清單過長時是唯一捲動區塊。量測所有 12 隻魔王(招式最多的那隻最擠)。
- [ ] **Step 3:** `npm run phone-check` → `info` 0 違規(12 隻魔王 × 所有 `required` 尺寸)
- [ ] **Step 4:** desktop `--compare` 無差異;`npm test` 全綠
- [ ] **Step 5: Commit** `feat: two-column boss info on phones`

### Task 6: 選隊伍

**Files:** Modify `styles/phone.css`(party 區段);必要時 `src/ui/screens/party.js`、`src/ui/3d/showcase/party.js`(3D 展示條尺寸)

- [ ] **Step 1:** `npm run phone-check` → `party` 違規(RED;高 900)
- [ ] **Step 2: 實作** 3D 隊伍展示縮成矮條(保留拖曳旋轉);英雄清單在左側為唯一捲動區塊;右側「出戰隊伍」、推薦、連攜提示與「開始」按鈕固定。在 740×360 放不下時才收起 3D 展示條(用 `@media (max-height: 370px)` 之類的條件,實作者定值,但 384 以上不得收起)。3D canvas 尺寸改變後要確認 renderer 有跟著 resize,不是被 CSS 拉伸。
- [ ] **Step 3:** `npm run phone-check` → `party` 在所有 `required` 尺寸 0 違規,`longestNameParty()` 的名字不截斷
- [ ] **Step 4:** 截圖 853×384 與 915×412 的選隊伍畫面,確認 3D 條不是被拉伸變形;desktop `--compare` 無差異;`npm test` 全綠
- [ ] **Step 5: Commit** `feat: fit team select on phones`

### Task 7: 戰鬥

**Files:** Modify `styles/phone.css`(battle 區段);必要時 `src/ui/battle/render.js`(技能按鈕標記結構)

- [ ] **Step 1:** `npm run phone-check` → `battle` 違規(RED;9–10px 字、技能名被小標蓋住)
- [ ] **Step 2: 實作** 技能按鈕在手機上顯示完整技能名;盾/補/群控等小標移到名稱下方一列(或縮成小圖示),不覆蓋名稱;英雄名、血條數字達字級下限;連攜按鈕與頂部魔王列同樣達標。放不下時壓矮 3D 場景區域,不縮字、不做分頁。檢查要涵蓋:魔王正在讀條(施法條出現)時、有小怪時、連攜按鈕出現時。
- [ ] **Step 3:** `npm run phone-check` → `battle` 在所有 `required` 尺寸 0 違規,最長技能名不截斷
- [ ] **Step 4:** desktop `--compare` 無差異(含 685、640、595、548 高);`npm test` 全綠;用 `.superpowers/verify/battle.mjs` 打一場確認戰鬥可正常進行到結算
- [ ] **Step 5: Commit** `feat: readable battle HUD on phones`

### Task 8: PNG 安裝圖示

**Files:**
- Create: `tools/build-icons.mjs`(用 Playwright 開一個內嵌 `assets/icon.svg` 的頁面截圖)
- Create: `assets/icon-192.png`、`assets/icon-512.png`、`assets/icon-maskable-512.png`、`assets/apple-touch-icon-180.png`
- Modify: `manifest.webmanifest`、`index.html`(`apple-touch-icon` 改指 180 PNG)、`tools/dev-server.mjs`(`TYPES` 加 `'.png': 'image/png'`)、`package.json`(script `"icons": "node tools/build-icons.mjs"`)
- Test: Create `tests/tools/manifest.test.js`

**Interfaces:**
- Produces: `assets/*.png` 檔名如上;manifest `icons` 依序為 192 `any`、512 `any`、maskable 512 `maskable`、原 SVG `any`

- [ ] **Step 1: 寫失敗的測試** `tests/tools/manifest.test.js`
  - manifest 的 `icons` 含 `{src:'assets/icon-192.png', sizes:'192x192', type:'image/png', purpose:'any'}`、`512x512 any`、`{src:'assets/icon-maskable-512.png', sizes:'512x512', purpose:'maskable'}`
  - 每個 PNG 檔存在,且從 IHDR(檔頭第 16–23 byte)讀出的寬高等於宣告的 `sizes`
  - `index.html` 的 `apple-touch-icon` 指向 `assets/apple-touch-icon-180.png`,該檔 180×180
  - manifest 所有 `src`、`start_url`、`scope` 都是相對路徑(不以 `/` 開頭)
- [ ] **Step 2:** `npx vitest run tests/tools/manifest.test.js` → FAIL
- [ ] **Step 3: 實作** `build-icons.mjs`:maskable 版把圖案縮到中間 80% 安全區、四周補 `#12182b`;一般版與 apple 版背景同為 `#12182b`(iOS 不支援透明)。執行 `npm run icons` 產生 PNG。更新 manifest、index、dev server。
- [ ] **Step 4:** 同指令 → PASS;`npm test` 全綠(含 `bundle.test.js`:單檔版仍剝掉 manifest 與圖示連結)
- [ ] **Step 5:** 開 `http://127.0.0.1:5173/assets/icon-maskable-512.png` 截圖目視:圖案完整在圓形安全區內
- [ ] **Step 6: Commit** `feat: add PNG app icons`

### Task 9: Service worker 與註冊

**Files:**
- Create: `tools/build-sw.mjs`(讀 `tools/sw-template.js`,填入預快取清單與版本,寫出根目錄 `sw.js`)
- Create: `tools/sw-template.js`、`sw.js`(產生物,進 repo)
- Create: `src/pwa/register.js`
- Modify: `src/main.js`(呼叫 `registerServiceWorker()`)、`tools/dev-server.mjs`(`SERVED_ENTRIES` 加 `'sw.js'`)、`package.json`(script `"sw": "node tools/build-sw.mjs"`)
- Test: Create `tests/tools/sw.test.js`、`tests/ui/pwa-register.test.js`

**Interfaces:**
- Produces:
  - `tools/build-sw.mjs`:`export async function listPrecache(rootDir): Promise<string[]>` — 回傳排序後的相對路徑:`./`、`index.html`、`manifest.webmanifest`、`assets/` 下所有檔、`styles/` 下所有 `.css`、`src/` 下所有 `.js`(含 vendor);`export function swVersion(paths: string[]): string` — 路徑清單的短雜湊(只隨檔案增減改變);`export async function buildSw(rootDir): Promise<string>` — 回傳 `sw.js` 內容
  - `sw.js` 行為:`install` 以 `CACHE = 'vpbr-' + VERSION` 預快取清單並 `skipWaiting()`;`activate` 刪除所有以 `vpbr-` 開頭但不等於 `CACHE` 的快取並 `clients.claim()`;`fetch` 只處理同源 GET:先 `fetch(request)`,成功(`ok`)就寫入快取並回傳,失敗時回傳 `caches.match(request)`,導覽請求再退回快取的 `index.html`
  - `src/pwa/register.js`:`export function registerServiceWorker({ location = globalThis.location, navigator = globalThis.navigator } = {}): boolean` — 協定不是 `http:`/`https:`、沒有 `navigator.serviceWorker`、或 hostname 是 `127.0.0.1`/`localhost` 且網址沒有 `sw=1` 參數時回傳 `false`;否則呼叫 `navigator.serviceWorker.register('./sw.js')`(錯誤以 `.catch` 吞掉,不中斷遊戲)並回傳 `true`

- [ ] **Step 1: 寫失敗的測試**
  - `tests/tools/sw.test.js`:
    - `listPrecache(root)` 含 `index.html`、`src/main.js`、`src/ui/3d/vendor/three-slim.js`、`styles/phone.css`、`assets/icon-192.png`;不含 `tests/`、`docs/`、`dist/`、`node_modules/`、`sw.js` 本身
    - `listPrecache` 與 `src/`、`styles/`、`assets/` 的實際檔案逐一比對,沒有漏檔
    - `swVersion` 對同一清單穩定;清單多一個路徑時改變
    - repo 裡的 `sw.js` 等於 `await buildSw(root)`(過期就失敗,訊息提示執行 `npm run sw`)
    - 把 `sw.js` 以 `new Function` 載入假的 `self`/`caches`/`fetch`:install 時 `cache.addAll` 收到完整清單;activate 刪除 `vpbr-old` 但保留目前 `CACHE` 與非 `vpbr-` 的快取;同源 GET 網路成功 → 回網路回應且寫入快取;網路失敗 → 回快取;導覽請求網路失敗且無對應快取 → 回快取的 `index.html`;跨來源請求(例如 PeerJS 伺服器)與 POST → 不呼叫 `respondWith`
  - `tests/ui/pwa-register.test.js`:`file:` → false;`https:` + 有 `serviceWorker` → true 且 `register` 收到 `'./sw.js'`;沒有 `serviceWorker` → false;`http://127.0.0.1:5173/` → false;`http://127.0.0.1:5173/?sw=1` → true;`register` 回傳 rejected promise 時不拋錯
- [ ] **Step 2:** `npx vitest run tests/tools/sw.test.js tests/ui/pwa-register.test.js` → FAIL
- [ ] **Step 3: 實作** `register.js`、`sw-template.js`、`build-sw.mjs`;執行 `npm run sw` 產生 `sw.js`;`main.js` 在 `app.navigate` 之後呼叫 `registerServiceWorker()`。
- [ ] **Step 4:** 同指令 → PASS;`npm test` 全綠(含 `bundle.test.js`;單檔版在 `file://` 下 `registerServiceWorker` 回傳 false)
- [ ] **Step 5: 瀏覽器實測** Playwright 開 `http://127.0.0.1:5173/?sw=1`,等 `navigator.serviceWorker.ready`,`context.setOffline(true)` 後重新整理:首頁出現,進一場單人戰鬥能開打;`setOffline(false)` 後改動一個 CSS 值重新整理,畫面拿到新值(網路優先)。改完把 CSS 還原。
- [ ] **Step 6: Commit** `feat: add offline service worker`

### Task 10: 總驗收與交付

**Files:** Modify `README.md`(「What's in the game」加一行:可安裝到主畫面、離線單人);記憶檔更新

- [ ] **Step 1:** `npm test` 全綠;`npm run test:coverage` 回報數字(門檻 80%)
- [ ] **Step 2:** `npm run phone-check` → 所有畫面在 4 個 `required` 手機尺寸 0 違規;740×360 的警告列在交付說明
- [ ] **Step 3:** `npm run phone-check -- --views desktop --compare .superpowers/phone/desktop-before.json` → 無差異
- [ ] **Step 4:** `npm run bundle`,以臨時 127.0.0.1 伺服器開 `dist/valor-party.html`:首頁、地圖、打一場戰鬥正常,console 無錯誤
- [ ] **Step 5:** Chrome DevTools(或 Lighthouse)對 `?sw=1` 頁面:manifest 無錯誤、可安裝、圖示顯示 PNG
- [ ] **Step 6:** 整支分支審查(見 dev-flow 審查模型),修完後依使用者指示合併、push 到 GitHub Pages
- [ ] **Step 7:** 交給使用者:在 A52s 上**先移除舊的已安裝 App**,從正式網址重新安裝;確認不用捲動、字看得清楚、圖示正確、開飛航模式仍能開啟。若仍有左右捲動,請使用者截圖
- [ ] **Step 8: Commit** `docs: note installable offline play`
