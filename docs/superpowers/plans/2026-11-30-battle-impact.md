# 戰鬥打擊感:大招演出與音效 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 英雄大招與魔王招式有登場演出、招式專屬畫面、畫面震動與合成音效,並可在設定裡調音量與關掉強烈特效。

**Architecture:** 引擎(`src/engine/`)完全不動。畫面層分三段:(1) 純函式把引擎事件轉成「提示(cue)」,再轉成「要播什麼(plan)」,在 Node 裡測試;(2) 很薄的 DOM / Web Audio 執行層照 plan 播放;(3) 戰鬥迴圈新增「停住(hold)」:停住期間不前進任何一步,排入的指令在停住結束後的第一步才套用,所以有演出與沒演出的戰鬥結果相同。

**Tech Stack:** 原生 ES modules、CSS 動畫(只用 `transform` 與 `opacity`)、Web Audio API(程式合成,沒有音檔)、Vitest 5(Node 環境)、esbuild(單檔打包)。不新增任何套件。

**Spec:** `docs/superpowers/specs/2026-11-30-battle-impact-design.md`(以下稱「規格」)。實作者兩份都要讀;畫面與聲音的描述以規格 5.1、5.2 的表格為準,本計畫不重抄。

## 決策檢查點結論

1. **問題本質:** 表面是「加特效與音效」,根本是「大招與魔王招式跟普攻分不出來」。完成標準:8 個大招與 4 個魔王招式各有可辨識的畫面與聲音;擋住、打斷、被打中三種結果的回饋不同;開關演出不改變戰鬥結果。
2. **被挑戰的假設:** 「演出要扣住施放指令,所以需要一個演出狀態機」。迴圈本來就會把指令留到下一步才套用,所以只要讓迴圈能停住,指令自然延後,不需要另一個狀態機。保留的假設:不用 Canvas、不用音檔(單檔版與授權)。
3. **方案:** 迴圈加 `hold(ms)`;事件 → cue → plan 兩段純函式;合成音效用宣告式的音色表(參數集中一處,方便試聽後調整)。沒有引入新工具。
4. **風險與驗證:** 聲音質感只能由使用者試聽(預期調一輪);低階平板掉幀靠節點上限與「強烈特效:關」;「結果不變」靠 Task 2 的等價測試與 Task 10 確認引擎無差異。

## Global Constraints

- 不修改 `src/engine/`、`src/game/`、`src/data/`、`tools/sim/`、`tools/balance-sim.mjs` 裡的任何檔案。
- 不新增任何 `dependencies` / `devDependencies`;不新增任何音檔或圖檔。
- 新增的 CSS 動畫(`@keyframes`)只能改 `transform` 與 `opacity`。
- 特效圖層一律 `pointer-events: none`;不可以遮住 `.b-top`、`.b-cast` 裡的讀條文字、`.coach-text`、`.b-skills`。
- 畫面震動只作用在 `.b-arena`;幅度:`light` 3px、`medium` 6px、`heavy` / `heavy-v` 12px;長度都不超過 400ms。
- 登場演出 400ms、重擊停頓 120ms,都是現實時間,不受 1x / 1.5x 影響。
- 單一畫面演出的節點數不超過 12,長度不超過 900ms,結束後移除節點。
- 全區閃光一次演出最多一次,不透明度不超過 0.35。
- 來自存檔的內容只能用 `textContent` 輸出;`innerHTML` 不可使用。
- 介面文字為繁體中文短句。新增文字只有:`音效`、`關`、`小`、`中`、`大`、`強烈特效`、`開`、`關掉後不會有畫面震動、閃光和大招登場畫面。`、`擋住了!`。
- 模組頂層不可碰 `document` / `window` / `AudioContext`(Node 測試會匯入這些模組)。
- 狀態更新建立新物件;檔案 200–400 行(上限 800)、函式小於 50 行、巢狀不超過 4 層;不留 `console.log`;數值用具名常數。
- UI 風格禁用:米白或奶油色背景、標題斜體強調、「01 / 02 / 03」式編號、等寬字標籤、膠囊形按鈕。
- 在新分支 `feat/battle-impact` 上工作(Task 1 第一步建立);每個 task 結束在本機 commit,不 push。Commit 格式 `<type>: <description>`,訊息結尾加一行 `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`。
- 測試指令:單檔 `npx vitest run <檔案>`;全部 `npm test`。

## Review Focus

規格沒有明講、但實際玩一定會遇到的情況。每一項的測試已放進對應的任務:

1. **在魔王讀條的最後一刻點護盾大招** → 仍然算擋住(與沒有演出時相同),第三顆星不受影響。(Task 2:讀條剩 0.1 秒時排入指令並停住,結果為 `mitigated`)
2. **演出中連點別的大招、按暫停、切分頁** → 不疊第二條橫幅、不延長停住;暫停立刻解除停住。(Task 2:`pause` 清除停住;Task 5:`planUltimateTap`)
3. **瀏覽器沒有 Web Audio、還沒點擊所以音訊被擋、建立音訊裝置時丟例外** → 遊戲照常,沒有錯誤,之後的點擊再試。(Task 3)
4. **五個英雄加三隻小怪同時攻擊,或 1.5 倍速** → 普攻聲不會變成連續噪音。(Task 3:每個音色的最小間隔;Task 5:每個影格最多一個 `hit`、一個 `hurt`)
5. **新增的樣式檔忘了加進單檔打包** → 單檔版沒有特效。(Task 6:`index.html` 的樣式清單與 `STYLESHEETS` 必須一致)

---

## File Structure

```
src/save/schema.js              修改:settings 新增 sound、strongFx
src/ui/fx-settings.js           新增:強烈特效的判定、設定畫面選項(純函式)
src/ui/battle/loop.js           修改:hold / isHolding / consumeHold
src/ui/audio/sounds.js          新增:音色表(宣告式資料)
src/ui/audio/engine.js          新增:Web Audio 播放器、SILENT_AUDIO
src/ui/battle/impact-table.js   新增:大招與魔王招式對應的畫面、聲音、震動(資料與查表)
src/ui/battle/cues.js           新增:引擎事件 → cue(不碰 DOM)
src/ui/battle/plan.js           新增:cue → plan(純函式)
src/ui/battle/render.js         修改:.b-arena 包住敵人區與英雄區,加特效圖層
src/ui/battle/cutin.js          新增:登場橫幅(DOM)
src/ui/battle/impact.js         新增:招式專屬畫面的節點(DOM)
src/ui/battle/stage.js          新增:照 plan 播放(DOM + 音效 + 迴圈停住)
src/ui/battle/fx.js             修改:匯出 layerOf
src/ui/screens/battle.js        修改:接上 tracker 與 stage
src/ui/screens/settings.js      修改:音效、強烈特效兩個區塊
src/ui/app.js                   修改:接收 audio,進入存檔時套用音量
src/main.js                     修改:建立 audio,在點擊時解鎖
styles/battle.css               修改:.b-arena 版面
styles/battle-fx.css            新增:圖層、震動、閃光、暗角、橫幅、格擋、碎裂、小怪彈入
styles/battle-impacts.css       新增:每個招式專屬畫面
index.html, tools/bundle.mjs    修改:載入與打包兩個新樣式檔
tests/ui/*.test.js, tests/save/schema.test.js, tests/tools/bundle.test.js
```

相依:Task 1、2、3、6 彼此獨立;Task 4 需要 3;Task 5 需要 4;Task 7 需要 4、6;Task 8 需要 1、3;Task 9 需要全部;Task 10 最後。

---

### Task 1: 存檔設定欄位與強烈特效判定

**Files:**
- Modify: `src/save/schema.js`
- Create: `src/ui/fx-settings.js`
- Test: `tests/save/schema.test.js`(修改)、`tests/save/code.test.js`(新增一則)、`tests/ui/fx-settings.test.js`(新增)

**Interfaces:**
- Produces:
  - `save.settings = { speed, autoCast, sound: 0|1|2|3, strongFx: 'auto'|'on'|'off' }`,預設 `sound: 2`、`strongFx: 'auto'`。`SAVE_VERSION` 維持 1。
  - `schema.js` 匯出 `SOUND_LEVELS = [0, 1, 2, 3]`、`STRONG_FX_MODES = ['auto', 'on', 'off']`。
  - `fx-settings.js`:`resolveStrongFx(mode, reducedMotion) → boolean`;`prefersReducedMotion() → boolean`(在函式內讀 `globalThis.matchMedia`,沒有時回 `false`)。

- [ ] **Step 1: 建立分支並提交設計文件與計畫**

```bash
git checkout -b feat/battle-impact
git add docs/superpowers/specs/2026-11-30-battle-impact-design.md docs/superpowers/plans/2026-11-30-battle-impact.md
git commit -m "docs: battle impact design and plan"
```

- [ ] **Step 2: 寫失敗的測試**

`tests/save/schema.test.js`:把兩處 `toEqual({ speed: 1, autoCast: false })` 改成 `toEqual({ speed: 1, autoCast: false, sound: 2, strongFx: 'auto' })`,並新增:

```js
it('音效與強烈特效:合格的值保留,不合格的值用預設', () => {
  const keep = clean({ ...fresh(), settings: { speed: 1.5, autoCast: true, sound: 0, strongFx: 'off' } }).save;
  expect(keep.settings).toEqual({ speed: 1.5, autoCast: true, sound: 0, strongFx: 'off' });
  for (const sound of [7, -1, 1.5, '2', null]) {
    expect(clean({ ...fresh(), settings: { sound } }).save.settings.sound).toBe(2);
  }
  for (const strongFx of ['yes', true, 1, null]) {
    expect(clean({ ...fresh(), settings: { strongFx } }).save.settings.strongFx).toBe('auto');
  }
});
```

`tests/save/code.test.js` 新增:

```js
it('音效與強烈特效設定跟著存檔碼走', () => {
  const custom = { ...save(), settings: { speed: 1, autoCast: false, sound: 0, strongFx: 'off' } };
  expect(importCode(exportCode(custom), 1).save.settings).toEqual(custom.settings);
});
```

`tests/ui/fx-settings.test.js`:

```js
import { describe, it, expect, afterEach, vi } from 'vitest';
import { prefersReducedMotion, resolveStrongFx } from '../../src/ui/fx-settings.js';

afterEach(() => { vi.unstubAllGlobals(); });

describe('resolveStrongFx', () => {
  it('玩家選過就照玩家的', () => {
    expect(resolveStrongFx('on', true)).toBe(true);
    expect(resolveStrongFx('off', false)).toBe(false);
  });
  it('沒選過時看系統的減少動態效果', () => {
    expect(resolveStrongFx('auto', false)).toBe(true);
    expect(resolveStrongFx('auto', true)).toBe(false);
    expect(resolveStrongFx(undefined, false)).toBe(true);
  });
});

describe('prefersReducedMotion', () => {
  it('沒有 matchMedia 時回 false', () => { expect(prefersReducedMotion()).toBe(false); });
  it('讀系統設定', () => {
    vi.stubGlobal('matchMedia', (q) => ({ matches: q === '(prefers-reduced-motion: reduce)' }));
    expect(prefersReducedMotion()).toBe(true);
  });
});
```

- [ ] **Step 3: 跑測試確認失敗**

Run: `npx vitest run tests/save tests/ui/fx-settings.test.js`
Expected: FAIL(settings 形狀不符、找不到 `fx-settings.js`)

- [ ] **Step 4: 實作**

`schema.js`:`createNewSave` 的 settings 加兩個預設值;`sanitizeSettings` 用 `SOUND_LEVELS.includes` 與 `STRONG_FX_MODES.includes` 驗證,不合格用 `base` 的值。`tests/save/hardening.test.js` 若有斷言 settings 的完整形狀,同樣補上兩個欄位。
`fx-settings.js`:依 Interfaces。

- [ ] **Step 5: 跑測試確認通過**

Run: `npx vitest run tests/save tests/ui/fx-settings.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/save/schema.js src/ui/fx-settings.js tests/save tests/ui/fx-settings.test.js
git commit -m "feat: add sound and strong-effects settings to the save"
```

---

### Task 2: 戰鬥迴圈的停住(hold)

**Files:**
- Modify: `src/ui/battle/loop.js`
- Test: `tests/ui/loop.test.js`、`tests/ui/loop-runtime.test.js`

**Interfaces:**
- Produces:
  - `consumeHold(holdMs, frameMs) → { holdMs, playMs }`(匯出的純函式):先用影格時間抵掉停住,剩下的才是可前進的時間。非有限或負數的輸入當 0。
  - 迴圈物件新增 `hold(ms)`、`isHolding() → boolean`。
  - 行為:停住期間每個影格仍呼叫 `onUpdate(state, [])` 並繼續排程,但不呼叫 `step`、不累積時間;`queue()` 進來的指令留到停住結束後的第一步。重複呼叫 `hold` 取剩餘時間較長者,不相加。`pause()` 把停住歸零。暫停中或已 `dispose` 時呼叫 `hold` 無效。`ms` 非有限或 ≤ 0 時無效。
  - `frame()` 內的順序:先把影格時間夾到 `MAX_FRAME_MS`,再 `consumeHold`,再把 `playMs` 交給 `computeSteps`。

- [ ] **Step 1: 寫失敗的測試**

`tests/ui/loop.test.js` 新增:

```js
describe('consumeHold', () => {
  it('停住的時間先被抵掉,剩下的才前進', () => {
    expect(consumeHold(400, 100)).toEqual({ holdMs: 300, playMs: 0 });
    expect(consumeHold(100, 250)).toEqual({ holdMs: 0, playMs: 150 });
    expect(consumeHold(0, 80)).toEqual({ holdMs: 0, playMs: 80 });
  });
  it('不合理的輸入當作 0', () => {
    expect(consumeHold(NaN, 100)).toEqual({ holdMs: 0, playMs: 100 });
    expect(consumeHold(200, -5)).toEqual({ holdMs: 200, playMs: 0 });
  });
});
```

`tests/ui/loop-runtime.test.js` 新增(沿用檔案裡的 `tickFrame`、`makeLoop`;另從 `../fixtures.js` 匯入 `heroDef`):

```js
const last = (updates) => updates[updates.length - 1];
const ULT = { type: 'cast', heroId: 'hero', skillIndex: 1 };

describe('hold', () => {
  it('停住期間時間不前進,但每個影格仍會更新畫面', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(400);
    expect(loop.isHolding()).toBe(true);
    tickFrame(200);
    tickFrame(200);
    expect(updates).toHaveLength(3);
    expect(last(updates).state.time).toBe(0);
    expect(last(updates).events).toEqual([]);
    expect(loop.isHolding()).toBe(false);
    tickFrame(100);
    expect(last(updates).state.time).toBeCloseTo(0.1, 5);
  });

  it('影格比停住長時,多出來的時間照常前進', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(100);
    tickFrame(250);
    expect(last(updates).state.time).toBeCloseTo(0.1, 5);
  });

  it('重複停住取較長者;不合理的值、暫停中都無效', () => {
    const { loop } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(400);
    loop.hold(120);
    tickFrame(300);
    expect(loop.isHolding()).toBe(true);
    tickFrame(100);
    expect(loop.isHolding()).toBe(false);
    loop.hold(NaN);
    loop.hold(-5);
    expect(loop.isHolding()).toBe(false);
    loop.pause();
    loop.hold(400);
    expect(loop.isHolding()).toBe(false);
  });

  it('暫停會解除停住,指令在恢復後的第一步生效', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.queue(ULT);
    loop.hold(400);
    loop.pause();
    expect(loop.isHolding()).toBe(false);
    loop.resume();
    tickFrame(0);
    expect(last(updates).events.some((e) => e.type === 'skillUsed')).toBe(true);
  });

  it('有停住與沒停住,同樣的指令得到同樣的戰鬥狀態', () => {
    const play = (withHold) => {
      const { loop, updates } = makeLoop();
      loop.start();
      tickFrame(0);
      for (let i = 0; i < 3; i += 1) tickFrame(100);
      loop.queue(ULT);
      if (withHold) {
        loop.hold(400);
        for (let i = 0; i < 4; i += 1) tickFrame(100);
      }
      for (let i = 0; i < 5; i += 1) tickFrame(100);
      return last(updates).state;
    };
    expect(play(true)).toEqual(play(false));
  });

  it('讀條剩最後 0.1 秒時點護盾大招並停住,仍然算擋住', () => {
    const hero = heroDef({});
    hero.skills[1] = { ...hero.skills[1], target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.5, duration: 5 }] };
    const boss = bossDef({
      base: { hp: 100000 },
      abilities: [{
        id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 0.5 },
        castTime: 1, interruptible: false, target: 'currentTarget', responds: ['mitigate'],
        effects: [{ type: 'damage', power: 2 }],
      }],
    });
    const { loop, updates } = makeLoop({ initialState: battle({ heroes: [hero], boss }) });
    loop.start();
    tickFrame(0);
    const cast = () => last(updates).state.boss.cast;
    for (let i = 0; i < 40 && !(cast() && cast().remaining <= 0.1 + 1e-6); i += 1) tickFrame(100);
    expect(cast()).not.toBeNull();
    loop.queue(ULT);
    loop.hold(400);
    for (let i = 0; i < 4; i += 1) tickFrame(100);
    expect(cast()).not.toBeNull();
    for (let i = 0; i < 3; i += 1) tickFrame(100);
    expect(last(updates).state.log.abilityUses).toEqual([expect.objectContaining({ abilityId: 'smash', outcome: 'mitigated' })]);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/ui/loop.test.js tests/ui/loop-runtime.test.js`
Expected: FAIL(`consumeHold` 不存在、`loop.hold is not a function`)

- [ ] **Step 3: 實作 `consumeHold`、`hold`、`isHolding`,並在 `pause()` 歸零**

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/ui/loop.test.js tests/ui/loop-runtime.test.js`
Expected: PASS(既有測試也全部通過)

- [ ] **Step 5: Commit**

```bash
git add src/ui/battle/loop.js tests/ui/loop.test.js tests/ui/loop-runtime.test.js
git commit -m "feat: add a hold to the battle loop that defers queued commands"
```

---

### Task 3: 合成音效播放器與音色表

**Files:**
- Create: `src/ui/audio/sounds.js`、`src/ui/audio/engine.js`
- Test: `tests/ui/fake-audio.js`(測試輔助)、`tests/ui/sounds.test.js`、`tests/ui/audio-engine.test.js`

**Interfaces:**
- Produces:
  - `sounds.js`:`SOUNDS = { [name]: { layers: Layer[], minGapMs?: number } }`。
    - `Layer` 兩種:`{ kind: 'tone', wave: 'sine'|'square'|'sawtooth'|'triangle', freq: [起始Hz, 結束Hz], at: 秒, dur: 秒, gain: 0–1 }`;`{ kind: 'noise', filter: 'lowpass'|'highpass'|'bandpass', cutoff: [起始Hz, 結束Hz], at, dur, gain }`。
    - 必須有的名稱:`preview`、`hit`、`hitCrit`、`hurt`、`ultCharge`、`ultShield`、`ultFire`、`ultMeteor`、`ultWind`、`ultSlash`、`ultBless`、`ultNature`、`ultBlizzard`、`ultGeneric`、`bossBoom`、`bossPoison`、`bossBlock`、`bossInterrupt`、`bossRoar`、`bossHorn`、`windup`。
  - `engine.js`:
    - `VOLUME_GAIN = [0, 0.25, 0.55, 1]`
    - `createAudio({ createContext, now } = {}) → { setVolume(level), unlock(), play(name, { rate = 1 } = {}) → boolean, stopAll(), dispose() }`。`createContext` 預設在函式內讀 `globalThis.AudioContext ?? globalThis.webkitAudioContext`,沒有時回 `null`;`now` 預設 `() => globalThis.performance.now()`。
    - `SILENT_AUDIO`:同樣的五個方法,全部不做事,`play` 回 `false`。
  - 行為:
    - 音訊裝置在第一次 `unlock()` 或 `play()` 時才建立。音量為 0 時 `play` 回 `false`,不建立任何東西。
    - `createContext` 丟例外或回 `null`:`play` 回 `false`、不丟例外;下一次 `unlock()` 再試一次建立。
    - 裝置的 `state` 不是 `'running'` 時 `play` 回 `false`(不排程,避免恢復時一次爆出來);`unlock()` 會呼叫 `resume()`。
    - 同一個名稱在 `minGapMs` 內再播,回 `false`。
    - 聲音路徑:每個 layer 的來源 → 自己的 GainNode(5ms 起音,指數衰減到結束)→ 總音量 GainNode(`VOLUME_GAIN[level]`)→ `DynamicsCompressorNode` → `destination`。
    - `rate` 乘在 tone 的頻率與 noise 的 cutoff 上。tone 的起始頻率用 `frequency.setValueAtTime(起始Hz * rate, 開始時間)` 設定(測試會讀這個呼叫的第一個參數)。
    - `stopAll()` 對所有還在響的來源呼叫 `stop()`。`setVolume` 收到不在 0–3 的整數時忽略。

音色的方向(參數由實作者決定,都要符合測試裡的限制):

| 名稱 | 聽起來 |
|---|---|
| `hit` / `hitCrit` | 很短的敲擊(≤ 0.12 秒);暴擊音調較高、稍大聲 |
| `hurt` | 較低、較悶的短聲 |
| `ultCharge` | 0.35 秒左右往上滑的蓄力聲 |
| `ultShield` | 清脆的護盾聲,尾音往上 |
| `ultFire` | 噪音呼嘯加一聲爆裂 |
| `ultMeteor` | 下墜的滑音加幾聲悶爆 |
| `ultWind` | 由低到高的風聲(濾過的噪音) |
| `ultSlash` | 短促高頻的出鞘聲加低頻重擊 |
| `ultBless` | 上行的三個音 |
| `ultNature` | 柔和的上行兩個音 |
| `ultBlizzard` | 高頻噪音的冷風加細碎的高音 |
| `ultGeneric` | 中性的短爆發聲 |
| `bossBoom` | 低沉的重擊,頻率由約 120Hz 滑到 40Hz |
| `bossPoison` | 低沉的悶響加噴氣的嘶聲 |
| `bossBlock` | 清脆的金屬格擋聲 |
| `bossInterrupt` | 玻璃碎裂的高頻噪音加一個上行音 |
| `bossRoar` | 粗糙的低頻鋸齒波吼聲 |
| `bossHorn` | 兩個音的號角 |
| `windup` | 很短的低沉脈衝(≤ 0.15 秒) |
| `preview` | 一個乾淨的短音,給設定畫面試聽 |

- [ ] **Step 1: 寫測試輔助 `tests/ui/fake-audio.js`**

匯出 `createFakeContext({ state = 'running' } = {})`,回傳的物件有:`state`、`currentTime: 0`、`sampleRate: 44100`、`destination: {}`、`created: { oscillators: [], sources: [], gains: [], filters: [] }`、`resume`(`vi.fn`,會把 `state` 設成 `'running'` 並回傳 resolved Promise)、`close`(`vi.fn`)、`createOscillator`、`createBufferSource`、`createGain`、`createBiquadFilter`、`createDynamicsCompressor`、`createBuffer(channels, length)`(回 `{ getChannelData: () => new Float32Array(length) }`)。每個節點有 `connect(dest)`(回傳 `dest`)、`disconnect()`;來源節點另有 `start`、`stop`(`vi.fn`);每個參數(`frequency`、`gain`、`Q` 等)是 `{ value, setValueAtTime, linearRampToValueAtTime, exponentialRampToValueAtTime }`,三個方法都是 `vi.fn`。建立的節點依種類推進 `created`。

- [ ] **Step 2: 寫失敗的測試**

`tests/ui/sounds.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../../src/ui/audio/sounds.js';

const NAMES = ['preview', 'hit', 'hitCrit', 'hurt', 'ultCharge', 'ultShield', 'ultFire', 'ultMeteor', 'ultWind', 'ultSlash',
  'ultBless', 'ultNature', 'ultBlizzard', 'ultGeneric', 'bossBoom', 'bossPoison', 'bossBlock', 'bossInterrupt', 'bossRoar',
  'bossHorn', 'windup'];
const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
const FILTERS = ['lowpass', 'highpass', 'bandpass'];
const length = (sound) => Math.max(...sound.layers.map((l) => l.at + l.dur));

describe('音色表', () => {
  it('需要的音色都有', () => { expect(Object.keys(SOUNDS).sort()).toEqual([...NAMES].sort()); });
  it.each(Object.entries(SOUNDS))('%s 的參數在合理範圍', (_name, sound) => {
    expect(sound.layers.length).toBeGreaterThanOrEqual(1);
    expect(sound.layers.length).toBeLessThanOrEqual(6);
    expect(length(sound)).toBeLessThanOrEqual(1.5);
    for (const layer of sound.layers) {
      expect(layer.at).toBeGreaterThanOrEqual(0);
      expect(layer.dur).toBeGreaterThan(0);
      expect(layer.gain).toBeGreaterThan(0);
      expect(layer.gain).toBeLessThanOrEqual(1);
      const range = layer.kind === 'tone' ? layer.freq : layer.cutoff;
      expect(layer.kind === 'tone' ? WAVES : FILTERS).toContain(layer.kind === 'tone' ? layer.wave : layer.filter);
      for (const hz of range) {
        expect(hz).toBeGreaterThanOrEqual(20);
        expect(hz).toBeLessThanOrEqual(12000);
      }
    }
  });
  it('普攻的聲音很短、很輕,而且有最小間隔', () => {
    for (const name of ['hit', 'hitCrit', 'hurt']) {
      expect(length(SOUNDS[name])).toBeLessThanOrEqual(0.15);
      expect(SOUNDS[name].minGapMs).toBeGreaterThanOrEqual(60);
      expect(SOUNDS[name].minGapMs).toBeLessThanOrEqual(150);
      for (const layer of SOUNDS[name].layers) expect(layer.gain).toBeLessThanOrEqual(0.3);
    }
  });
  it('大招與魔王重擊比普攻大聲', () => {
    const peak = (name) => Math.max(...SOUNDS[name].layers.map((l) => l.gain));
    expect(peak('bossBoom')).toBeGreaterThan(peak('hit') * 2);
    expect(peak('ultFire')).toBeGreaterThan(peak('hit') * 2);
  });
});
```

`tests/ui/audio-engine.test.js`:

```js
import { describe, it, expect, vi } from 'vitest';
import { SILENT_AUDIO, VOLUME_GAIN, createAudio } from '../../src/ui/audio/engine.js';
import { createFakeContext } from './fake-audio.js';

function setup({ state = 'running', level = 2 } = {}) {
  const ctx = createFakeContext({ state });
  let clock = 0;
  const createContext = vi.fn(() => ctx);
  const audio = createAudio({ createContext, now: () => clock });
  audio.setVolume(level);
  return { audio, ctx, createContext, advance: (ms) => { clock += ms; } };
}
const started = (ctx) => [...ctx.created.oscillators, ...ctx.created.sources].filter((n) => n.start.mock.calls.length > 0);

describe('createAudio', () => {
  it('第一次需要時才建立音訊裝置', () => {
    const { audio, createContext } = setup();
    expect(createContext).not.toHaveBeenCalled();
    expect(audio.play('bossBoom')).toBe(true);
    expect(createContext).toHaveBeenCalledTimes(1);
    audio.play('ultFire');
    expect(createContext).toHaveBeenCalledTimes(1);
  });
  it('音量為 0 時不出聲,也不建立任何東西', () => {
    const { audio, createContext } = setup({ level: 0 });
    expect(audio.play('bossBoom')).toBe(false);
    expect(createContext).not.toHaveBeenCalled();
  });
  it('總音量照等級設定,不合理的等級被忽略', () => {
    const { audio, ctx } = setup({ level: 3 });
    audio.play('preview');
    const master = ctx.created.gains[0];
    expect(master.gain.value).toBe(VOLUME_GAIN[3]);
    audio.setVolume(1);
    expect(master.gain.value).toBe(VOLUME_GAIN[1]);
    audio.setVolume(9);
    audio.setVolume(NaN);
    expect(master.gain.value).toBe(VOLUME_GAIN[1]);
  });
  it('不認得的名稱回 false', () => { expect(setup().audio.play('nope')).toBe(false); });
  it('還沒被允許出聲時不排程,unlock 會要求恢復', () => {
    const { audio, ctx } = setup({ state: 'suspended' });
    expect(audio.play('bossBoom')).toBe(false);
    expect(started(ctx)).toHaveLength(0);
    audio.unlock();
    expect(ctx.resume).toHaveBeenCalled();
    expect(audio.play('bossBoom')).toBe(true);
  });
  it('建立失敗不會丟例外,下一次 unlock 再試', () => {
    const ctx = createFakeContext();
    const createContext = vi.fn().mockImplementationOnce(() => { throw new Error('blocked'); }).mockImplementation(() => ctx);
    const audio = createAudio({ createContext, now: () => 0 });
    audio.setVolume(2);
    expect(() => audio.play('bossBoom')).not.toThrow();
    expect(audio.play('bossBoom')).toBe(false);
    audio.unlock();
    expect(audio.play('bossBoom')).toBe(true);
  });
  it('瀏覽器不支援時永遠安靜,不丟例外', () => {
    const audio = createAudio({ createContext: () => null, now: () => 0 });
    audio.setVolume(3);
    audio.unlock();
    expect(audio.play('bossBoom')).toBe(false);
    expect(() => { audio.stopAll(); audio.dispose(); }).not.toThrow();
  });
  it('同一個聲音在最小間隔內只響一次', () => {
    const { audio, advance } = setup();
    expect(audio.play('hit')).toBe(true);
    advance(20);
    expect(audio.play('hit')).toBe(false);
    advance(200);
    expect(audio.play('hit')).toBe(true);
  });
  it('rate 會乘在頻率上', () => {
    const { audio, ctx } = setup();
    audio.play('preview', { rate: 2 });
    const osc = ctx.created.oscillators[0];
    const base = createFakeContext();
    const plain = createAudio({ createContext: () => base, now: () => 0 });
    plain.setVolume(2);
    plain.play('preview');
    const first = (o) => o.frequency.setValueAtTime.mock.calls[0][0];
    expect(first(osc)).toBeCloseTo(first(base.created.oscillators[0]) * 2, 5);
  });
  it('stopAll 讓所有正在響的聲音停下來', () => {
    const { audio, ctx } = setup();
    audio.play('bossBoom');
    audio.play('ultFire');
    audio.stopAll();
    for (const node of started(ctx)) expect(node.stop).toHaveBeenCalled();
  });
});

describe('SILENT_AUDIO', () => {
  it('什麼都不做', () => {
    expect(SILENT_AUDIO.play('hit')).toBe(false);
    expect(() => { SILENT_AUDIO.setVolume(2); SILENT_AUDIO.unlock(); SILENT_AUDIO.stopAll(); SILENT_AUDIO.dispose(); }).not.toThrow();
  });
});
```

(`preview` 必須至少有一個 tone layer,而且第一個 layer 是 tone,「rate」那則測試才成立。)

- [ ] **Step 3: 跑測試確認失敗**

Run: `npx vitest run tests/ui/sounds.test.js tests/ui/audio-engine.test.js`
Expected: FAIL(找不到模組)

- [ ] **Step 4: 實作 `sounds.js` 與 `engine.js`**

噪音來源:建立一次 1.5 秒的白噪音緩衝區並重複使用。總音量 GainNode 必須是建立裝置後第一個建立的 GainNode(測試用 `created.gains[0]` 取它)。

- [ ] **Step 5: 跑測試確認通過**

Run: `npx vitest run tests/ui/sounds.test.js tests/ui/audio-engine.test.js`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/ui/audio tests/ui/fake-audio.js tests/ui/sounds.test.js tests/ui/audio-engine.test.js
git commit -m "feat: add a synthesized sound player and sound table"
```

---

### Task 4: 招式對應表

**Files:**
- Create: `src/ui/battle/impact-table.js`
- Test: `tests/ui/impact-table.test.js`

**Interfaces:**
- Consumes: `SOUNDS`(Task 3)、`HEROES`、`BOSSES`。
- Produces:
  - 常數:`ULTIMATE_INDEX = 1`、`CUTIN_MS = 400`、`HIT_STOP_MS = 120`。
  - `SHAKES = { light: { px: 3, ms: 200, rank: 1 }, medium: { px: 6, ms: 300, rank: 2 }, heavy: { px: 12, ms: 400, rank: 3 }, 'heavy-v': { px: 12, ms: 400, rank: 3 } }`
  - `VISUALS = { [name]: { parts: 節點數, ms: 長度 } }`,名稱:`dome`、`fire-sweep`、`meteors`、`wind`、`slash`、`light-wave`、`leaf-wave`、`blizzard`、`burst`、`fist`、`poison-cloud`、`shockwave`、`boss-wave`。
  - `ULTIMATE_FX`(以英雄 id 為鍵)與 `ABILITY_FX`(以招式 id 為鍵),每筆 `{ visual, zone, sound, shake }`:

| 鍵 | visual | zone | sound | shake |
|---|---|---|---|---|
| `shield-knight` | `dome` | `heroes` | `ultShield` | `none` |
| `flame-swordsman` | `fire-sweep` | `enemies` | `ultFire` | `medium` |
| `star-mage` | `meteors` | `enemies` | `ultMeteor` | `medium` |
| `gale-ranger` | `wind` | `self` | `ultWind` | `none` |
| `shadow-blade` | `slash` | `target` | `ultSlash` | `medium` |
| `dawn-priest` | `light-wave` | `heroes` | `ultBless` | `none` |
| `forest-guardian` | `leaf-wave` | `heroes` | `ultNature` | `none` |
| `frost-queen` | `blizzard` | `enemies` | `ultBlizzard` | `light` |
| `earth-smash` | `fist` | `target` | `bossBoom` | `heavy-v` |
| `spore-burst` | `poison-cloud` | `heroes` | `bossPoison` | `heavy` |
| `war-cry` | `shockwave` | `boss` | `bossRoar` | `light` |
| `call-goblins` | `none` | `none` | `bossHorn` | `light` |

  - `isDamaging(def) → boolean`:`def.effects` 裡有 `type === 'damage'`。
  - `ultimateFx(heroDef) → entry`:表裡有就用表裡的;沒有時看 `heroDef.skills[1]`:有傷害 → `{ visual: 'burst', zone: target 為 'focus' 時 'target' 否則 'enemies', sound: 'ultGeneric', shake: 'medium' }`;有 `shield` 效果或 `mitigate` 狀態 → `shield-knight` 那一筆;有 `heal` 或 `cleanse` → `dawn-priest` 那一筆;其餘 → `gale-ranger` 那一筆。
  - `abilityFx(abilityDef) → entry`:表裡有就用表裡的;沒有時:有 `summon` 效果 → `call-goblins` 那一筆;有傷害且 `target === 'currentTarget'` → `earth-smash` 那一筆;有傷害的其他情況 → `{ visual: 'boss-wave', zone: 'heroes', sound: 'bossBoom', shake: 'heavy' }`;其餘 → `war-cry` 那一筆。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { SOUNDS } from '../../src/ui/audio/sounds.js';
import {
  ABILITY_FX, SHAKES, ULTIMATE_FX, VISUALS, abilityFx, isDamaging, ultimateFx,
} from '../../src/ui/battle/impact-table.js';
import { heroDef } from '../fixtures.js';

const ZONES = ['heroes', 'enemies', 'self', 'target', 'boss', 'none'];
const abilities = BOSSES.flatMap((b) => b.abilities);
function expectValid(entry) {
  expect(entry.visual === 'none' || entry.visual in VISUALS).toBe(true);
  expect(ZONES).toContain(entry.zone);
  expect(entry.sound in SOUNDS).toBe(true);
  expect(entry.shake === 'none' || entry.shake in SHAKES).toBe(true);
}

describe('招式對應表', () => {
  it('每個英雄的大招都有專屬設定', () => {
    for (const hero of HEROES) {
      expect(ULTIMATE_FX[hero.id], hero.id).toBeDefined();
      expectValid(ULTIMATE_FX[hero.id]);
    }
  });
  it('每個魔王招式都有專屬設定', () => {
    for (const ability of abilities) {
      expect(ABILITY_FX[ability.id], ability.id).toBeDefined();
      expectValid(ABILITY_FX[ability.id]);
    }
  });
  it('不會造成傷害的魔王招式不用強烈震動', () => {
    for (const ability of abilities.filter((a) => !isDamaging(a))) {
      expect(['none', 'light']).toContain(abilityFx(ability).shake);
    }
  });
  it('畫面的節點數與長度有上限,震動不超過規定', () => {
    for (const v of Object.values(VISUALS)) {
      expect(v.parts).toBeGreaterThanOrEqual(1);
      expect(v.parts).toBeLessThanOrEqual(12);
      expect(v.ms).toBeLessThanOrEqual(900);
    }
    expect(SHAKES).toMatchObject({ light: { px: 3 }, medium: { px: 6 }, heavy: { px: 12 }, 'heavy-v': { px: 12 } });
    for (const s of Object.values(SHAKES)) expect(s.ms).toBeLessThanOrEqual(400);
  });
  it('沒有專屬設定的新英雄依大招類型套用通用畫面', () => {
    const withUlt = (ult) => { const d = heroDef({ id: 'new-hero' }); d.skills[1] = { ...d.skills[1], ...ult }; return d; };
    expect(ultimateFx(withUlt({}))).toMatchObject({ visual: 'burst', zone: 'target', sound: 'ultGeneric' });
    expect(ultimateFx(withUlt({ target: 'allEnemies' }))).toMatchObject({ visual: 'burst', zone: 'enemies' });
    expect(ultimateFx(withUlt({ target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }))).toEqual(ULTIMATE_FX['shield-knight']);
    expect(ultimateFx(withUlt({ target: 'allAllies', effects: [{ type: 'cleanse' }] }))).toEqual(ULTIMATE_FX['dawn-priest']);
    expect(ultimateFx(withUlt({ target: 'self', effects: [{ type: 'status', kind: 'haste', value: 1, duration: 6 }] }))).toEqual(ULTIMATE_FX['gale-ranger']);
  });
  it('沒有專屬設定的新魔王招式依類型套用通用畫面', () => {
    const ability = (extra) => ({ id: 'new-move', target: 'allHeroes', effects: [{ type: 'damage', power: 1 }], ...extra });
    expect(abilityFx(ability({}))).toMatchObject({ visual: 'boss-wave', zone: 'heroes', shake: 'heavy' });
    expect(abilityFx(ability({ target: 'currentTarget' }))).toEqual(ABILITY_FX['earth-smash']);
    expect(abilityFx(ability({ target: 'self', effects: [{ type: 'summon', unitId: 'x', count: 2 }] }))).toEqual(ABILITY_FX['call-goblins']);
    expect(abilityFx(ability({ target: 'allEnemies', effects: [{ type: 'status', kind: 'atkUp', value: 1, duration: 5 }] }))).toEqual(ABILITY_FX['war-cry']);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/ui/impact-table.test.js`
Expected: FAIL(找不到模組)

- [ ] **Step 3: 實作 `impact-table.js`**

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/ui/impact-table.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/battle/impact-table.js tests/ui/impact-table.test.js
git commit -m "feat: map each ultimate and boss ability to its effects"
```

---

### Task 5: 事件 → cue → plan

**Files:**
- Create: `src/ui/battle/cues.js`、`src/ui/battle/plan.js`
- Test: `tests/ui/cues.test.js`、`tests/ui/plan.test.js`

**Interfaces:**
- Consumes: Task 4 的 `ULTIMATE_INDEX`、`CUTIN_MS`、`HIT_STOP_MS`、`ultimateFx`、`abilityFx`、`isDamaging`;`BOSS_ID`(`src/engine/constants.js`)。
- Produces:
  - `createCueTracker() → { read(events, state) → Cue[] }`。tracker 只記一件事:`castStart` 事件的 `targetIds`(以 `abilityId` 為鍵)。
  - Cue 種類:
    - `{ kind: 'ultimate', heroId, hitIds }`:`skillUsed` 且 `skillIndex === ULTIMATE_INDEX`。`hitIds` 是同一批事件中、`time` 相同、`sourceId === heroId` 的 `damage` 事件的 `targetId`(去重、保持順序)。
    - `{ kind: 'landing', abilityId, outcome, damaging, targetIds }`:`castEnd` 且 `interrupted` 為假。`outcome` 取 `state.log.abilityUses` 裡 `abilityId` 與 `time` 都相同的那筆,找不到時為 `'hit'`;`damaging` 取 `isDamaging(state.boss.def.abilities 裡的定義)`;`targetIds` 取先前記下的,沒有時為 `[]`。
    - `{ kind: 'interrupted', abilityId }`:`castEnd` 且 `interrupted` 為真。
    - `{ kind: 'instant', abilityId }`:`abilityUsed`。
    - `{ kind: 'hit', crit }`、`{ kind: 'hurt' }`:來自 `amount > 0`、沒有 `immune`、有 `sourceId` 的 `damage` 事件;目標是英雄(`state.heroes` 裡有這個 id)為 `hurt`,否則為 `hit`。**每次 `read` 最多各一個**(`hit` 只要有一筆暴擊就 `crit: true`);該次 `read` 只要有 `ultimate`、`landing`、`instant` 任何一個,就不產生 `hit` 與 `hurt`。
    - 順序:先依事件順序列出前四種,最後才是 `hit`、`hurt`。`castStart` 不產生 cue。
  - `planCue(cue, ctx) → Plan`,`ctx = { strong: boolean, heroDef(id), abilityDef(id) }`。
    - `Plan = { sound, rate, shake, holdMs, flash, visual, soft, callout, sparks, shatter }`;沒提到的欄位用預設:`sound: null, rate: 1, shake: 'none', holdMs: 0, flash: false, visual: null, soft: false, callout: null, sparks: [], shatter: false`。
    - `visual = { name, zone, unitIds }`;`zone` 為 `self` → `unitIds: [heroId]`;`target` → 大招用 `hitIds`、魔王招式用 `targetIds`;`boss` → `[BOSS_ID]`;`heroes` / `enemies` → `[]`。表裡 `visual` 為 `'none'` 時 `visual: null`。
    - 規則(`fx` 是查表結果):

| cue | sound | shake(strong 才有) | holdMs | flash | visual | 其他 |
|---|---|---|---|---|---|---|
| `ultimate` | `fx.sound` | `fx.shake` | 0 | 否 | 依 `fx` | |
| `landing`,`damaging` 且 `hit` | `fx.sound` | `fx.shake` | strong 時 `HIT_STOP_MS` | strong 時是 | 依 `fx` | |
| `landing`,`damaging` 且 `mitigated` | `bossBlock` | `light` | 0 | 否 | 無 | `callout: '擋住了!'`、`sparks: targetIds` |
| `landing`,不造成傷害 | `fx.sound` | `fx.shake` | 0 | 否 | 依 `fx` | |
| `interrupted` | `bossInterrupt` | 無 | 0 | 否 | 無 | `shatter: true` |
| `instant` | `fx.sound` | `fx.shake` | 0 | 否 | 依 `fx` | |
| `hit` | `hit` 或 `hitCrit` | 無 | 0 | 否 | 無 | |
| `hurt` | `hurt` | 無 | 0 | 否 | 無 | |

    - `strong` 為假:`shake` 一律 `'none'`、`holdMs` 0、`flash` 否,有 `visual` 的 plan `soft: true`。聲音不受影響。
  - `planUltimateTap({ strong, paused, cutInActive }) → { banner, holdMs, sound }`:`banner = strong && !paused && !cutInActive`;`banner` 為真時 `holdMs: CUTIN_MS`、`sound: 'ultCharge'`,否則 `holdMs: 0`、`sound: null`。
  - `windupPulse(progress) → { gapMs, rate }`:`progress` 夾在 0–1;`gapMs = 600 - 350 * progress`;`rate = 1 + 0.6 * progress`。
  - `BLOCKED_TEXT = '擋住了!'`。

- [ ] **Step 1: 寫失敗的測試**

`tests/ui/cues.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { createCueTracker } from '../../src/ui/battle/cues.js';
import { battle, bossDef, heroDef, run } from '../fixtures.js';

const state = (abilityUses = []) => ({
  heroes: [{ id: 'h1' }, { id: 'h2' }],
  boss: { def: { abilities: [
    { id: 'smash', effects: [{ type: 'damage', power: 2 }] },
    { id: 'cry', effects: [{ type: 'status', kind: 'atkUp', value: 1, duration: 5 }] },
  ] } },
  log: { abilityUses },
});
const dmg = (sourceId, targetId, extra = {}) => ({ type: 'damage', time: 1, sourceId, targetId, amount: 50, ...extra });

describe('createCueTracker', () => {
  it('大招產生 ultimate,附上被打到的目標,而且不再另外產生普攻聲', () => {
    const cues = createCueTracker().read([
      { type: 'skillUsed', time: 1, sourceId: 'h1', skillIndex: 1 },
      dmg('h1', 'boss'), dmg('h1', 'minion-1'), dmg('h1', 'boss'),
      { type: 'heal', time: 1, sourceId: 'h1', targetId: 'h1', amount: 20 },
    ], state());
    expect(cues).toEqual([{ kind: 'ultimate', heroId: 'h1', hitIds: ['boss', 'minion-1'] }]);
  });
  it('小技能不算大招', () => {
    const cues = createCueTracker().read([{ type: 'skillUsed', time: 1, sourceId: 'h1', skillIndex: 0 }, dmg('h1', 'boss')], state());
    expect(cues).toEqual([{ kind: 'hit', crit: false }]);
  });
  it('讀條結束產生 landing,目標來自先前的 castStart,結果來自戰鬥紀錄', () => {
    const tracker = createCueTracker();
    expect(tracker.read([{ type: 'castStart', time: 2, abilityId: 'smash', targetIds: ['h1'] }], state())).toEqual([]);
    const cues = tracker.read(
      [{ type: 'castEnd', time: 3, abilityId: 'smash', interrupted: false }, { ...dmg('boss', 'h1'), time: 3 }],
      state([{ abilityId: 'smash', time: 3, outcome: 'mitigated' }]),
    );
    expect(cues).toEqual([{ kind: 'landing', abilityId: 'smash', outcome: 'mitigated', damaging: true, targetIds: ['h1'] }]);
  });
  it('紀錄裡找不到時當作打中;沒有傷害的招式 damaging 為 false', () => {
    const cues = createCueTracker().read([{ type: 'castEnd', time: 3, abilityId: 'cry', interrupted: false }], state());
    expect(cues).toEqual([{ kind: 'landing', abilityId: 'cry', outcome: 'hit', damaging: false, targetIds: [] }]);
  });
  it('打斷與沒有讀條的招式', () => {
    const tracker = createCueTracker();
    expect(tracker.read([{ type: 'castEnd', time: 3, abilityId: 'cry', interrupted: true }], state())).toEqual([{ kind: 'interrupted', abilityId: 'cry' }]);
    expect(tracker.read([{ type: 'abilityUsed', time: 4, abilityId: 'cry' }], state())).toEqual([{ kind: 'instant', abilityId: 'cry' }]);
  });
  it('很多次普攻在同一個影格只產生一個 hit 與一個 hurt', () => {
    const cues = createCueTracker().read([
      dmg('h1', 'boss'), dmg('h2', 'boss', { crit: true }), dmg('h1', 'minion-1'), dmg('boss', 'h1'), dmg('minion-1', 'h2'),
    ], state());
    expect(cues).toEqual([{ kind: 'hit', crit: true }, { kind: 'hurt' }]);
  });
  it('沒有傷害、免疫、持續傷害(沒有來源)都不出聲', () => {
    const cues = createCueTracker().read([
      dmg('h1', 'boss', { amount: 0 }), dmg('h1', 'boss', { immune: true, amount: 0 }), dmg(undefined, 'h1'),
    ], state());
    expect(cues).toEqual([]);
  });
  it('用真的引擎跑一次:讀條招式落下時得到 landing', () => {
    const boss = bossDef({
      base: { hp: 100000 },
      abilities: [{
        id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 0.5 },
        castTime: 1, interruptible: false, target: 'currentTarget', responds: ['mitigate'],
        effects: [{ type: 'damage', power: 2 }],
      }],
    });
    const result = run(battle({ heroes: [heroDef()], boss }), 3);
    const landing = createCueTracker().read(result.events, result.state).find((c) => c.kind === 'landing');
    expect(landing).toEqual({ kind: 'landing', abilityId: 'smash', outcome: 'hit', damaging: true, targetIds: ['hero'] });
  });
});
```

`tests/ui/plan.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { BLOCKED_TEXT, planCue, planUltimateTap, windupPulse } from '../../src/ui/battle/plan.js';

const ABILITY_BY_ID = Object.fromEntries(BOSSES.flatMap((b) => b.abilities).map((a) => [a.id, a]));
const ctx = (strong) => ({ strong, heroDef: (id) => HERO_BY_ID[id], abilityDef: (id) => ABILITY_BY_ID[id] });
const ult = (heroId, hitIds = ['boss']) => ({ kind: 'ultimate', heroId, hitIds });
const landing = (abilityId, outcome, damaging) => ({ kind: 'landing', abilityId, outcome, damaging, targetIds: ['shield-knight'] });

describe('planCue', () => {
  it('英雄大招:聲音、震動與專屬畫面', () => {
    expect(planCue(ult('flame-swordsman'), ctx(true))).toMatchObject({
      sound: 'ultFire', shake: 'medium', holdMs: 0, flash: false, soft: false,
      visual: { name: 'fire-sweep', zone: 'enemies', unitIds: [] },
    });
    expect(planCue(ult('shadow-blade', ['minion-1']), ctx(true)).visual).toEqual({ name: 'slash', zone: 'target', unitIds: ['minion-1'] });
    expect(planCue(ult('gale-ranger', []), ctx(true))).toMatchObject({ shake: 'none', visual: { name: 'wind', zone: 'self', unitIds: ['gale-ranger'] } });
  });
  it('魔王傷害招式打中:重擊、閃光、停頓', () => {
    expect(planCue(landing('earth-smash', 'hit', true), ctx(true))).toMatchObject({
      sound: 'bossBoom', shake: 'heavy-v', holdMs: 120, flash: true,
      visual: { name: 'fist', zone: 'target', unitIds: ['shield-knight'] },
    });
  });
  it('魔王傷害招式被擋住:格擋聲、火花與字,沒有重擊', () => {
    expect(planCue(landing('earth-smash', 'mitigated', true), ctx(true))).toMatchObject({
      sound: 'bossBlock', shake: 'light', holdMs: 0, flash: false, visual: null, callout: BLOCKED_TEXT, sparks: ['shield-knight'],
    });
    expect(BLOCKED_TEXT).toBe('擋住了!');
  });
  it('不造成傷害的招式完成時不套用重擊那一套', () => {
    expect(planCue(landing('war-cry', 'hit', false), ctx(true))).toMatchObject({
      sound: 'bossRoar', shake: 'light', holdMs: 0, flash: false, visual: { name: 'shockwave', zone: 'boss', unitIds: ['boss'] },
    });
    expect(planCue({ kind: 'instant', abilityId: 'call-goblins' }, ctx(true))).toMatchObject({ sound: 'bossHorn', shake: 'light', visual: null });
  });
  it('打斷:碎裂與成功音', () => {
    expect(planCue({ kind: 'interrupted', abilityId: 'war-cry' }, ctx(true))).toMatchObject({ sound: 'bossInterrupt', shatter: true, shake: 'none', visual: null });
  });
  it('普攻只有聲音', () => {
    expect(planCue({ kind: 'hit', crit: false }, ctx(true))).toMatchObject({ sound: 'hit', shake: 'none', visual: null });
    expect(planCue({ kind: 'hit', crit: true }, ctx(true)).sound).toBe('hitCrit');
    expect(planCue({ kind: 'hurt' }, ctx(true)).sound).toBe('hurt');
  });
  it('關掉強烈特效:沒有震動、停頓、閃光,畫面變淡,聲音照舊', () => {
    for (const cue of [ult('flame-swordsman'), landing('earth-smash', 'hit', true), landing('earth-smash', 'mitigated', true), landing('war-cry', 'hit', false)]) {
      const strong = planCue(cue, ctx(true));
      const weak = planCue(cue, ctx(false));
      expect(weak).toMatchObject({ shake: 'none', holdMs: 0, flash: false, sound: strong.sound });
      if (weak.visual) expect(weak.soft).toBe(true);
    }
  });
});

describe('planUltimateTap', () => {
  it('平常點大招:出橫幅、停住 400 毫秒、蓄力聲', () => {
    expect(planUltimateTap({ strong: true, paused: false, cutInActive: false })).toEqual({ banner: true, holdMs: 400, sound: 'ultCharge' });
  });
  it.each([
    [{ strong: false, paused: false, cutInActive: false }],
    [{ strong: true, paused: true, cutInActive: false }],
    [{ strong: true, paused: false, cutInActive: true }],
  ])('%j 不出橫幅也不停住', (input) => {
    expect(planUltimateTap(input)).toEqual({ banner: false, holdMs: 0, sound: null });
  });
});

describe('windupPulse', () => {
  it('越接近讀完,脈衝越快、越高', () => {
    expect(windupPulse(0)).toEqual({ gapMs: 600, rate: 1 });
    expect(windupPulse(1)).toEqual({ gapMs: 250, rate: 1.6 });
    expect(windupPulse(5)).toEqual(windupPulse(1));
    expect(windupPulse(-1)).toEqual(windupPulse(0));
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/ui/cues.test.js tests/ui/plan.test.js`
Expected: FAIL(找不到模組)

- [ ] **Step 3: 實作 `cues.js` 與 `plan.js`**

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/ui/cues.test.js tests/ui/plan.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/battle/cues.js src/ui/battle/plan.js tests/ui/cues.test.js tests/ui/plan.test.js
git commit -m "feat: turn battle events into effect cues and plans"
```

---

### Task 6: 戰場圖層、共用特效樣式、打包、登場橫幅

**Files:**
- Modify: `src/ui/battle/render.js`(`buildShell`、`buildCastRow`、`buildHeroRow`)、`styles/battle.css`、`index.html`、`tools/bundle.mjs`
- Create: `styles/battle-fx.css`、`styles/battle-impacts.css`(本 task 只放檔頭註解,Task 7 填內容)、`src/ui/battle/cutin.js`
- Test: `tests/tools/bundle.test.js`、`tests/ui/fx-css.test.js`

**Interfaces:**
- Produces:
  - DOM:`.battle` 之下 `.b-enemies` 與 `.b-heroes` 改由新的 `.b-arena` 包住,順序不變。四個特效圖層(都是 `div.fx-zone`,以屬性區分):`.b-arena` 內最後一個子節點 `[data-fx="arena"]`;`.b-enemies` 內 `[data-fx="enemies"]`;`.b-heroes` 內 `[data-fx="heroes"]`;`.b-cast` 內 `[data-fx="cast"]`。
  - 版面:`.b-arena { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: var(--space-2); }`;`.b-enemies`、`.b-heroes` 加 `position: relative`。**畫面看起來必須跟修改前一樣**。
  - `tools/bundle.mjs` 匯出 `STYLESHEETS`,內容依序為 `styles/base.css`、`styles/screens.css`、`styles/battle.css`、`styles/battle-fx.css`、`styles/battle-impacts.css`;`index.html` 以同樣順序載入。
  - `battle-fx.css` 提供的 class(Task 9 的 stage 會用):
    - `.fx-zone`:`position: absolute; inset: 0; pointer-events: none;`,`z-index` 高於單位卡片。
    - `.shake-light`、`.shake-medium`、`.shake-heavy`、`.shake-heavy-v`:加在 `.b-arena` 上,幅度與長度依 Global Constraints;`heavy-v` 只有上下方向。
    - `.fx-flash-red`:蓋滿 `[data-fx="arena"]` 的紅色閃光,一次,300ms,最高不透明度 0.35。
    - `.fx-vignette`:中間透明、邊緣紅色的暗角(`radial-gradient`),本身的 `opacity` 由 JS 設定;內層 `.fx-vignette-pulse` 以 0.6 秒一趟來回脈動。
    - `.cutin`:橫幅,垂直置中於 `[data-fx="arena"]`,高度約 96px,由左側滑入(約 120ms)、停留、淡出,總長 400ms;內含 `.portrait`(72px)與 `.cutin-name`(約 36px、粗體、白字加深色陰影)。底色由同一個節點上既有的 `role-*` class 提供。
    - `.fx-block`:單位卡片上的藍白色格擋火花(300ms)。
    - `.fx-callout`:`[data-fx="heroes"]` 中央的大字(約 40px、白字深色陰影),往上飄並淡出(800ms)。
    - `.fx-shards`:蓋滿 `[data-fx="cast"]`,6 個 `.fx-shard` 子節點以 CSS 變數 `--i`(0–5)決定各自飛散的方向,450ms。
    - `.minion-card` 的出場彈入動畫 `pop-in`(300ms,由小放大)。
    - `.fx-soft .fxv`:不透明度減半(Task 7 的招式畫面在關掉強烈特效時用)。
  - `cutin.js`:`showCutIn(layer, { heroId, skillName, role, ms }) → { remove() }`。在 `layer` 加上 `div.cutin.role-<role>`(內含 `portrait('hero', heroId)` 與 `span.cutin-name`),`ms` 毫秒後自動移除;`remove()` 立刻移除並取消計時。`layer` 為 `null` 時回傳的 `remove` 不做事。

- [ ] **Step 1: 寫失敗的測試**

`tests/tools/bundle.test.js` 新增(並把 `STYLESHEETS` 加進 import):

```js
it('index.html 載入的樣式檔與打包清單一致', async () => {
  const index = await readFile(resolve('index.html'), 'utf8');
  const linked = [...index.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]);
  expect(linked).toEqual(STYLESHEETS);
  expect(STYLESHEETS).toContain('styles/battle-fx.css');
  expect(STYLESHEETS).toContain('styles/battle-impacts.css');
});
it('單檔內含特效樣式', () => { expect(html).toContain('shake-heavy'); });
```

`tests/ui/fx-css.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const FILES = ['styles/battle.css', 'styles/battle-fx.css', 'styles/battle-impacts.css'];
const read = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const ALLOWED = new Set(['transform', 'opacity', 'animation-timing-function']);

function keyframeProps(css) {
  const props = [];
  for (const block of css.matchAll(/@keyframes\s+[\w-]+\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) {
    for (const step of block[1].matchAll(/\{([^{}]*)\}/g)) {
      for (const decl of step[1].split(';')) {
        const name = decl.split(':')[0].trim();
        if (name) props.push(name);
      }
    }
  }
  return props;
}

describe('特效樣式', () => {
  it.each(FILES)('%s 的動畫只改 transform 與 opacity', (file) => {
    for (const prop of keyframeProps(read(file))) expect(ALLOWED.has(prop), `${file}: ${prop}`).toBe(true);
  });
  it('共用特效需要的 class 都有定義', () => {
    const css = read('styles/battle-fx.css');
    for (const cls of ['fx-zone', 'shake-light', 'shake-medium', 'shake-heavy', 'shake-heavy-v', 'fx-flash-red', 'fx-vignette',
      'fx-vignette-pulse', 'cutin', 'cutin-name', 'fx-block', 'fx-callout', 'fx-shards', 'fx-shard', 'fx-soft']) {
      expect(css, cls).toMatch(new RegExp(`\\.${cls}\\b`));
    }
  });
  it('特效圖層不會擋住點擊', () => {
    expect(read('styles/battle-fx.css')).toMatch(/\.fx-zone\s*\{[^}]*pointer-events:\s*none/);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/tools/bundle.test.js tests/ui/fx-css.test.js`
Expected: FAIL(`STYLESHEETS` 未匯出、找不到 `styles/battle-fx.css`)

- [ ] **Step 3: 實作**

`render.js`:`buildShell` 建立 `.b-arena`;三個建構函式各加一個 `h('div', { class: 'fx-zone', attrs: { 'data-fx': '…' } })`。`buildUnits` 與 `updateEnemies` 用 `append` 把卡片加進 `.b-enemies`,特效圖層是絕對定位,不影響排版。
`battle-fx.css`、`battle-impacts.css`(檔頭註解)、`cutin.js`、`index.html`、`tools/bundle.mjs` 依 Interfaces。

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/tools tests/ui/fx-css.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/battle/render.js src/ui/battle/cutin.js styles index.html tools/bundle.mjs tests/tools/bundle.test.js tests/ui/fx-css.test.js
git commit -m "feat: add arena effect layers, shared effect styles and the cut-in banner"
```

---

### Task 7: 招式專屬畫面

**Files:**
- Create: `src/ui/battle/impact.js`
- Modify: `styles/battle-impacts.css`
- Test: `tests/ui/fx-css.test.js`(新增一則)

**Interfaces:**
- Consumes: `VISUALS`(Task 4)、Task 6 的圖層與 `.fx-soft`。
- Produces:
  - `playVisual(layer, name) → void`:`layer` 為 `null`、`name` 不在 `VISUALS` 時不做事;否則在 `layer` 加上 `div.fxv.fxv-<name>`,裡面有 `VISUALS[name].parts` 個 `span.fxv-part`,每個用 `style.setProperty('--i', 序號)` 帶上序號(`h()` 的 `style` 參數設不了 CSS 變數);`VISUALS[name].ms` 毫秒後移除。
  - `battle-impacts.css`:每個 `VISUALS` 名稱一組 `.fxv-<name>` 規則與對應的 `@keyframes`;畫面依規格 5.1、5.2 的表格。`.fxv` 本身 `position: absolute; inset: 0;`。多個 `.fxv-part` 用 `--i` 錯開位置與 `animation-delay`。每組動畫的總長不超過 `VISUALS[name].ms`。
  - 各畫面放在哪個圖層(由 Task 9 決定,這裡的樣式要配合):`dome`、`light-wave`、`leaf-wave`、`poison-cloud`、`boss-wave` 在 `[data-fx="heroes"]`;`fire-sweep`、`meteors`、`blizzard` 在 `[data-fx="enemies"]`;`wind`、`slash`、`burst`、`fist`、`shockwave` 在單位卡片的 `.fx-layer`(卡片沒有 `overflow: hidden`,畫面可以超出卡片;`burst` 也可能放在 `[data-fx="enemies"]`,樣式要兩種都能看)。
  - 顏色沿用既有變數:`--shield-blue`、`--glow-gold`、`--cast-red`、`--hp-good`;火焰用橘紅,毒霧用紫綠,雪用白藍。

- [ ] **Step 1: 寫失敗的測試**(加進 `tests/ui/fx-css.test.js`,並 import `VISUALS`)

```js
it('每個招式畫面都有對應的樣式與動畫', () => {
  const css = read('styles/battle-impacts.css');
  expect(css).toMatch(/\.fxv\s*\{[^}]*position:\s*absolute/);
  for (const name of Object.keys(VISUALS)) {
    expect(css, name).toMatch(new RegExp(`\\.fxv-${name}\\b`));
  }
  expect(css.match(/@keyframes/g).length).toBeGreaterThanOrEqual(Object.keys(VISUALS).length);
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/ui/fx-css.test.js`
Expected: FAIL(`.fxv` 尚未定義)

- [ ] **Step 3: 實作 `battle-impacts.css` 與 `impact.js`**

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/ui/fx-css.test.js`
Expected: PASS(含「動畫只改 transform 與 opacity」)

- [ ] **Step 5: Commit**

```bash
git add src/ui/battle/impact.js styles/battle-impacts.css tests/ui/fx-css.test.js
git commit -m "feat: add a themed visual for each ultimate and boss ability"
```

---

### Task 8: 把音效接進 app 與設定畫面

**Files:**
- Modify: `src/ui/fx-settings.js`、`src/ui/app.js`、`src/main.js`、`src/ui/screens/settings.js`
- Test: `tests/ui/fx-settings.test.js`

**Interfaces:**
- Consumes: Task 1 的 settings 欄位與 `resolveStrongFx`、`prefersReducedMotion`;Task 3 的 `createAudio`、`SILENT_AUDIO`。
- Produces:
  - `fx-settings.js`:
    - `soundOptions(current) → [{ label, value, active }]`:依序 `關`(0)、`小`(1)、`中`(2)、`大`(3)。
    - `strongFxOptions(mode, reducedMotion) → [{ label, value, active }]`:依序 `開`(`'on'`)、`關`(`'off'`);`active` 依 `resolveStrongFx(mode, reducedMotion)`。
  - `createApp(root, { storage, now, audio = SILENT_AUDIO })`:`app.audio` 可用;進入存檔位(`enter`)時呼叫 `audio.setVolume(save.settings.sound)`。
  - `main.js`:`const audio = createAudio()`;在 `document` 上監聽 `click` 與 `touchend`(`{ passive: true }`),每次都呼叫 `audio.unlock()`;把 `audio` 傳給 `createApp`。
  - 設定畫面左欄順序:預設速度、自動施放、**音效**、**強烈特效**、刪除存檔。
    - 音效:四個選項按鈕(沿用 `choiceButton`);點了之後存檔、`app.audio.setVolume(value)`、`app.audio.play('preview')`、重繪。
    - 強烈特效:說明文字 `關掉後不會有畫面震動、閃光和大招登場畫面。`(`class: 'dim'`)加兩個選項按鈕;點了之後把 `strongFx` 存成 `'on'` 或 `'off'` 並重繪。

- [ ] **Step 1: 寫失敗的測試**(加進 `tests/ui/fx-settings.test.js`)

```js
describe('設定畫面的選項', () => {
  it('音效四個等級,目前的那個是 active', () => {
    expect(soundOptions(2)).toEqual([
      { label: '關', value: 0, active: false }, { label: '小', value: 1, active: false },
      { label: '中', value: 2, active: true }, { label: '大', value: 3, active: false },
    ]);
  });
  it('強烈特效:沒選過時跟著系統設定顯示', () => {
    expect(strongFxOptions('auto', false)).toEqual([{ label: '開', value: 'on', active: true }, { label: '關', value: 'off', active: false }]);
    expect(strongFxOptions('auto', true).map((o) => o.active)).toEqual([false, true]);
    expect(strongFxOptions('on', true).map((o) => o.active)).toEqual([true, false]);
    expect(strongFxOptions('off', false).map((o) => o.active)).toEqual([false, true]);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `npx vitest run tests/ui/fx-settings.test.js`
Expected: FAIL(`soundOptions is not a function`)

- [ ] **Step 3: 實作四個檔案的修改**

- [ ] **Step 4: 跑測試確認通過**

Run: `npx vitest run tests/ui tests/save`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/ui/fx-settings.js src/ui/app.js src/main.js src/ui/screens/settings.js tests/ui/fx-settings.test.js
git commit -m "feat: add sound and strong-effects settings to the settings screen"
```

---

### Task 9: stage 與戰鬥畫面接線

**Files:**
- Create: `src/ui/battle/stage.js`
- Modify: `src/ui/battle/fx.js`(匯出 `layerOf`)、`src/ui/screens/battle.js`
- Test: 沒有新的 Node 測試(這一層只有 DOM 與音效的接線;判斷都在 Task 2、5 測過)。本 task 以 `npm test` 全綠加上 Task 10 的瀏覽器檢查驗收。

**Interfaces:**
- Consumes: `planCue`、`planUltimateTap`、`windupPulse`、`BLOCKED_TEXT`(Task 5);`createCueTracker`(Task 5);`SHAKES`、`ULTIMATE_INDEX`、`CUTIN_MS`(Task 4);`showCutIn`(Task 6);`playVisual`(Task 7);`loop.hold`、`loop.isPaused`(Task 2);`app.audio`(Task 8);`resolveStrongFx`、`prefersReducedMotion`(Task 1);`layerOf(viewEl, unitId)`(`fx.js`)。
- Produces: `createStage({ viewEl, audio, loop, strong, now = () => globalThis.performance.now() }) → { announceUltimate(heroId), present(cues, state), setThreat(progress), halt(), dispose() }`

`stage.js` 的行為:

- 建立時:`strong` 為假時在 `viewEl` 加上 class `fx-soft`;`strong` 為真時在 `[data-fx="arena"]` 放一個 `.fx-vignette`(內含 `.fx-vignette-pulse`),`opacity` 為 0。
- `announceUltimate(heroId)`:用 `planUltimateTap({ strong, paused: loop.isPaused(), cutInActive })`。`banner` 為真時:`showCutIn` 到 `[data-fx="arena"]`(`skillName` 與 `role` 取自 `HERO_BY_ID[heroId]`)、`loop.hold(holdMs)`、`audio.play(sound)`,並在 `CUTIN_MS` 內把 `cutInActive` 視為真。
- `present(cues, state)`:每個 cue 用 `planCue(cue, { strong, heroDef: (id) => HERO_BY_ID[id], abilityDef: (id) => state.boss.def.abilities.find((a) => a.id === id) })` 取得 plan,依序執行:
  - `sound` → `audio.play(sound, { rate })`
  - `shake` → 在 `.b-arena` 加 `shake-<名稱>`,`SHAKES[名稱].ms` 後移除。進行中的震動 `rank` 較高或相同時,新的震動被忽略;新的較高時取代。
  - `holdMs > 0` → `loop.hold(holdMs)`
  - `flash` → 在 `[data-fx="arena"]` 加 `.fx-flash-red`,300ms 後移除
  - `visual` → `zone` 為 `heroes` / `enemies` 時 `playVisual` 到對應的 `[data-fx]` 圖層;其餘對 `unitIds` 的每個單位 `playVisual(layerOf(viewEl, id), name)`
  - `callout` → 在 `[data-fx="heroes"]` 加 `.fx-callout`(文字用 `textContent`),800ms 後移除
  - `sparks` → 對每個 id 在 `layerOf(viewEl, id)` 加 `.fx-block`,300ms 後移除
  - `shatter` → 在 `[data-fx="cast"]` 加 `.fx-shards`(6 個 `.fx-shard`,各帶 `--i`),450ms 後移除
  - 找不到圖層或單位卡片(單位已倒下、小怪已淡出)時略過那一項,不可以丟例外。
- `setThreat(progress)`:`progress` 為 `null` 時暗角 `opacity` 設 0 並重置脈衝計時;否則 `strong` 時暗角 `opacity = 0.25 + 0.6 * progress`(只在數值變動時寫入),並依 `windupPulse(progress)`:距離上一次脈衝超過 `gapMs` 就 `audio.play('windup', { rate })`。強烈特效關閉時仍然有脈衝聲,只是沒有暗角。
- `halt()`:移除橫幅、`cutInActive` 設為假、`audio.stopAll()`。
- `dispose()`:`halt()` 並清掉所有尚未觸發的計時器。

`battle.js` 的修改:

- `createContext`:`ctx.strong = resolveStrongFx(save.settings.strongFx, prefersReducedMotion())`;`ctx.tracker = createCueTracker()`。
- `render`:建立 `ctx.view` 與 `ctx.loop` 之後建立 `ctx.stage = createStage({ viewEl: ctx.view.el, audio: app.audio, loop: ctx.loop, strong: ctx.strong })`。
- `onUpdate`:在 `playEvents(...)` 之後加 `ctx.stage.present(ctx.tracker.read(events, state), state)`,再 `ctx.stage.setThreat(...)`:`state.boss.cast` 存在時傳 `1 - cast.remaining / cast.total`,否則傳 `null`。
- `onCast`:既有流程(排入指令、`ctx.coach.release()`)不變;在 `refresh()` 之前,`skillIndex === ULTIMATE_INDEX` 時呼叫 `ctx.stage.announceUltimate(heroId)`。
- 暫停的三個地方都加 `ctx.stage.halt()`:`togglePause` 的暫停分支、`autoPause`、`maybeShowSummonCard` 的 `loop.pause()` 之後。
- `dispose`:加 `ctx.stage.dispose()`。
- 既有的 `fx.js` 飄字與閃光全部保留。

- [ ] **Step 1: 實作 `fx.js` 的匯出、`stage.js`、`battle.js` 的修改**

- [ ] **Step 2: 跑全部測試**

Run: `npm test`
Expected: PASS(全部)

- [ ] **Step 3: Commit**

```bash
git add src/ui/battle/stage.js src/ui/battle/fx.js src/ui/screens/battle.js
git commit -m "feat: play ultimate cut-ins, boss landings and battle sounds"
```

---

### Task 10: 完整驗證(由主迴圈執行)

**Files:** 無新增。發現問題就回到對應的 task 修正。

- [ ] **Step 1: 自動檢查**

```bash
npm test
npm run test:coverage
npm run sim
npm run bundle
git diff --stat main -- src/engine src/game src/data tools/sim tools/balance-sim.mjs
```

Expected:前四個都成功(覆蓋率報告的四個門檻都 ≥ 80%,把數字記下來回報);最後一個指令沒有任何輸出(引擎與平衡模擬沒有被動到)。

- [ ] **Step 2: 瀏覽器檢查**(開發伺服器 `http://127.0.0.1:5173/`;1024×768 與 1366×768 各一次,做法見專案記憶 `browser-verification-method`)

  - 戰鬥畫面的版面與修改前相同(`.b-arena` 沒有改變排列)。
  - 8 個大招各放一次:橫幅出現約 0.4 秒、戰鬥停住、結束後專屬畫面與血條變化同時出現;橫幅沒有蓋到讀條框、頂部血條、技能列、教練提示。
  - 橫幅期間點第二個大招:沒有第二條橫幅,兩個大招都生效。橫幅期間按暫停:橫幅立刻消失,恢復後大招生效。
  - 4 個魔王招式:讀條時紅色暗角;大地重擊與毒孢噴發分別測「被打中」與「擋住」;狂暴戰吼測「打斷」(讀條框碎裂)與「沒打斷」(衝擊圈,沒有重擊閃光);召喚號角時小怪彈入。
  - 畫面震動時技能按鈕與讀條框不動。
  - 設定:音效四個等級可切換;強烈特效關掉後沒有橫幅、停住、震動、閃光、暗角,專屬畫面變淡,聲音仍在。
  - 主控台沒有錯誤;離開戰鬥後沒有殘留的節點或聲音。
  - 聲音:確認每個時機都有呼叫到播放(可在主控台包一層計數觀察),音訊裝置狀態為 `running`。**聲音好不好聽無法在這一步判斷**,留給使用者試聽。

- [ ] **Step 3: 單檔版**

用臨時的本機伺服器開 `dist/valor-party.html`,確認特效樣式有生效、主控台沒有錯誤。`file://` 直接點開的確認留給使用者。

- [ ] **Step 4: 回報**

列出:測試數量與結果、覆蓋率數字、瀏覽器檢查逐項結果、沒有驗證到的項目(聲音質感、Android 平板實機、`file://` 直接開啟)。
