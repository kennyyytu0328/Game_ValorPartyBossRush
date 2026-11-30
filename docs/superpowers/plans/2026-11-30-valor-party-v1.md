# Valor Party: Boss Rush 第一版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出可在平板與 NB 瀏覽器遊玩的第一版:8 隻英雄、第一章 3 隻魔王、選隊、半即時戰鬥、成長與存檔的完整循環。

**Architecture:** 四層,由下往上依賴:`data`(純資料)→ `engine`(決定性的戰鬥模擬,純函式)→ `game`(成長、星數、建議、提醒等規則,純函式)→ `ui`(DOM 畫面)。`save` 獨立於戰鬥。engine 與 game 不碰 DOM、不碰 `localStorage`,全部可在 Node 測試。

**Tech Stack:** 原生 ES modules(JavaScript,無框架)、Vitest 5 + `@vitest/coverage-v8`、esbuild 0.28(只用於打包單檔)、Node 22。

**Spec:** `docs/superpowers/specs/2026-11-30-valor-party-boss-rush-design.md`(以下稱「規格」)。實作者兩份都要讀。

## 決策檢查點結論

1. **問題本質:** 表面是「做一個打王小遊戲」,根本是「讓國小高年級的小孩在平板上看得懂、打得贏、想再玩」。完成標準:三隻王可從頭打到尾;平衡模擬顯示建議等級下一般玩家 2–4 次內可過;存檔可在裝置間搬移。
2. **被挑戰的假設:** 「遊戲要用遊戲引擎與 Canvas」。移除它的最壞情況是特效較樸素;這個遊戲的畫面是血條、按鈕、讀條,DOM 加 CSS 動畫足夠,所以移除。
3. **方案:** 戰鬥邏輯與畫面完全分離,`step(state, dt, commands)` 為唯一推進點。引入的工具只有 Vitest(測試)與 esbuild(打包單檔),各有明確用途。
4. **風險與驗證:** 數值平衡是最大風險,靠 Task 15 的無畫面模擬驗證;觸控版面靠瀏覽器實測兩種尺寸;iPad 無實機,只保證使用標準寫法。

## Global Constraints

- 純靜態前端:不使用框架、遊戲引擎、後端。執行期零相依套件;`devDependencies` 只有 `vitest`、`@vitest/coverage-v8`、`esbuild`。
- 所有資源以相對路徑引用(GitHub Pages 專案網址帶子路徑)。
- 介面文字為繁體中文、短句、國小高年級看得懂。
- 觸控按鈕最小邊長 56px;所有操作單指點擊可完成,不依賴 hover、右鍵、鍵盤。
- 版面以橫向 1024×768 與 1366×768 為準;直向時顯示「請把裝置橫放」。
- 只使用 Safari 也支援的標準 Web API 與 CSS。
- 來自存檔或存檔碼的任何內容只能用 `textContent` 輸出;`innerHTML` 只允許用於 `src/data/art/` 裡寫死的 SVG 字串。
- 狀態更新建立新物件,不修改傳入的參數。
- 檔案 200–400 行(上限 800)、函式小於 50 行、巢狀不超過 4 層。
- 不留 `console.log`(`tools/` 下的命令列腳本輸出報告除外);不硬編碼魔術數值,常數集中在各層的 constants 或資料檔。
- 角色、技能、魔王全部原創,不出現任何現有遊戲的名稱。
- UI 風格禁用:米白或奶油色背景、標題斜體強調、「01 / 02 / 03」式區段編號、等寬字標籤、膠囊形按鈕。
- 技能冷卻範圍:小招 7–12 秒、大招 20–26 秒。魔王關鍵招式讀條 2.5–3 秒。
- 性別平衡:第一版 8 隻英雄男女各 4,起始 6 隻男女各 3。
- Commit 格式 `<type>: <description>`;只在本機 commit,不 push。
- 測試只斷言規則與結構,不斷言可調的平衡數值(血量、攻擊、倍率),這些數值 Task 15 會調整。

## Review Focus

規格沒有明講、但小孩實際玩一定會遇到的情況。每一項的測試已放進對應的任務:

1. **戰鬥中平板休眠或切到別的分頁再回來** → 不能一口氣快轉把隊伍打死;應自動暫停,回來後由玩家按繼續。(Task 13:`computeSteps` 上限測試與 `visibilitychange` 暫停)
2. **連點或多指同時點技能鈕;點冷卻中的技能、倒下英雄的技能、戰鬥結束後還在點** → 一律忽略,不報錯、不重複施放。(Task 5)
3. **`localStorage` 內容損壞,或貼上亂七八糟的存檔碼**(超長、不是合法編碼、JSON 形狀不對、含 `__proto__`)→ 安全拒絕,顯示看得懂的訊息,其他存檔位不受影響。(Task 10)
4. **舊存檔缺少新欄位,或含有已不存在的英雄與魔王代號** → 自動補預設值、丟掉不認得的代號,存檔照常可用。(Task 10)
5. **隊伍不滿 5 人、重複選同一隻、選到未解鎖的英雄,或 `lastParty` 已失效** → 不能開戰,並說明原因;失效的 `lastParty` 自動清掉。(Task 8)

---

## File Structure

```
index.html                     入口,載入 styles 與 src/main.js
manifest.webmanifest           加入主畫面用
assets/icon.svg                圖示
styles/base.css                變數、排版、按鈕、共用元件
styles/screens.css             選單、地圖、情報、選隊、英雄、設定、結算
styles/battle.css              戰鬥畫面
src/main.js                    啟動
src/data/vocab.js              職業、效果、狀態等列舉
src/data/heroes.js             8 隻英雄
src/data/bosses.js             3 隻魔王與小怪
src/data/progression.js        經驗、等級上限、成長、技能點等常數
src/data/validate.js           資料完整性檢查
src/data/art/heroes.js         英雄 SVG
src/data/art/enemies.js        魔王與小怪 SVG
src/engine/constants.js        TICK、軟狂暴等常數
src/engine/rng.js              可設種子的亂數
src/engine/state.js            createBattle
src/engine/step.js             step(主流程)
src/engine/targeting.js        目標選擇
src/engine/damage.js           傷害、護盾、治療的結算
src/engine/skills.js           resolveSkill、施放、冷卻
src/engine/effects.js          效果套用
src/engine/statuses.js         狀態的套用、每秒結算、到期
src/engine/passives.js         被動
src/engine/boss.js             魔王招式觸發、讀條、階段、軟狂暴
src/engine/boss-shield.js      魔王護盾
src/engine/result.js           summarize
src/game/party.js              選隊驗證、職業分佈、屬性、組出戰鬥設定
src/game/progression.js        結算入帳、技能升級、鼓舞層數、關卡解鎖
src/game/stars.js              星數判定
src/game/coach.js              技能提醒與應對技能高亮
src/game/assist.js             攻擊技能自動施放
src/game/advice.js             失敗建議
src/save/schema.js             存檔結構、預設值、sanitize
src/save/storage.js            存檔位讀寫
src/save/code.js               存檔碼匯出匯入、備份提醒
src/ui/dom.js                  建立元素的小工具
src/ui/app.js                  畫面切換與應用狀態
src/ui/screens/*.js            menu、map、boss-info、party、battle、result、heroes、settings
src/ui/battle/loop.js          戰鬥迴圈
src/ui/battle/render.js        戰鬥畫面繪製
src/ui/battle/fx.js            事件轉動畫與跳字
src/ui/battle/tutorial.js      第一場的新手引導
tests/fixtures.js              測試用的英雄、魔王、戰鬥建立工具
tests/**                       各模組測試
tools/dev-server.mjs           本機靜態伺服器
tools/bundle.mjs               打包成 dist/valor-party.html
tools/balance-sim.mjs          平衡模擬
tools/sim/policies.mjs         模擬玩家
```

## 共用型別(所有任務以此為準)

```js
// ── 資料 ──────────────────────────────────────────────
// HeroDef
{ id, name, role, gender: 'f'|'m', starter: boolean,
  base: { hp, atk, mitigation /*0..1*/, attackInterval /*秒*/, damageType },
  passive: { type, name, desc, ...params },
  skills: [SkillDef /*小招*/, SkillDef /*大招*/] }

// SkillDef
{ name, desc, cooldown, target /*SKILL_TARGETS*/, auto: boolean /*輔助模式可自動放*/,
  responds: string[] /*RESPONSE_CLASSES,可為空*/,
  effects: Effect[],
  upgrades: [Upgrade /*升到 2 級*/, Upgrade /*升到 3 級*/] }
// Upgrade: { powerScale?, cooldownDelta?, durationDelta? }  逐級累計

// Effect(type 為 EFFECT_TYPES 之一)
{ type: 'damage', power, damageType?, hits?, lifesteal?, bonusIfCasting? }
{ type: 'heal', percentMaxHp }
{ type: 'shield', percentMaxHp, duration }
{ type: 'status', kind /*STATUS_KINDS*/, value, duration, cleansable?, damageType? }
{ type: 'cleanse' }
{ type: 'interrupt' }
{ type: 'summon', unitId, count }
{ type: 'bossShield', percentMaxHp, duration, onExpire: Effect[] }

// BossDef
{ id, name, stage /*'1-1'*/, chapter, chapterBoss: boolean, recommendedLevel,
  base: { hp, atk, attackInterval, mitigation: { physical, magic }, damageType },
  phases?: number[] /*血量比例門檻,例 [1, 0.5]*/,
  info: { traits: string[], recommendedRoles: string[], required: string[] /*RESPONSE_CLASSES*/, tips: string[] },
  abilities: AbilityDef[],
  minions: { [unitId]: { name, hp, atk, attackInterval, damageType } },
  star3: { type: 'allAbilityUsesCountered', abilityId, outcome: 'mitigated'|'interrupted', label }
       | { type: 'minHeroHpRatioAtLeast', threshold, label },
  rewards: { xp, skillPoints, unlockHero?, unlockFeature?, liftsLevelCap? } }

// AbilityDef
{ id, name, hint, phase? /*預設 1*/,
  trigger: { type: 'interval', every, first } | { type: 'hpBelow', thresholds: number[] },
  castTime /*0 = 瞬發*/, interruptible, target /*ABILITY_TARGETS*/,
  responds: string[], effects: Effect[] }

// ── 戰鬥 ──────────────────────────────────────────────
// Unit
{ id, def, side: 'hero'|'enemy', kind: 'hero'|'boss'|'minion', name, role, row: 'front'|'back',
  maxHp, hp, atk, mitigation: { physical, magic }, attackInterval, attackTimer, damageType,
  shield: { hp, remaining } | null, statuses: Status[], cooldowns: [number, number],
  skillLevels: [number, number], stacks: number, alive: boolean }
// Status: { kind, value, remaining, cleansable, damageType?, sourceAtk }

// BattleState
{ time, seed, heroes: Unit[], enemies: Unit[] /*enemies[0] 是魔王,id 為 'boss'*/,
  focusId, nextMinionId,
  boss: { def, phase, timers: { [abilityId]: number }, firedThresholds: { [abilityId]: number[] },
          cast: { abilityId, remaining, total, targetIds } | null,
          shield: { hp, max, remaining, onExpire } | null, enrageStacks },
  log: { abilityUses: [{ abilityId, time, outcome: 'hit'|'mitigated'|'interrupted' }],
         deaths: [{ heroId, time, cause /*abilityId | 'attack' | 'dot' | 'minion'*/ }],
         minHeroHpRatio, minionSeconds, bossShieldsExpired, bossShieldsBroken, healingDone },
  outcome: null | 'win' | 'lose' }

// Command
{ type: 'cast', heroId, skillIndex: 0|1 } | { type: 'focus', enemyId }

// Event(type 之一):damage, heal, shield, skillUsed, statusApplied, statusExpired, unitDown,
//   castStart, castEnd, abilityUsed, summon, bossShieldUp, bossShieldBroken, bossShieldExpired,
//   phase, enrage, outcome
// 共通欄位:{ type, time, sourceId?, targetId?, amount?, ... }

// BattleResult
{ bossId, outcome: 'win'|'lose', duration, heroesDowned, partyIds, log }

// ── 存檔 ──────────────────────────────────────────────
// Save
{ version: 1, createdAt, updatedAt, lastExportAt: number|null, dirtySinceExport: boolean,
  teamLevel, xp, skillPoints,
  heroes: { [heroId]: { unlocked, skillLevels: [1..3, 1..3] } },
  bosses: { [bossId]: { cleared, stars: [bool, bool, bool], lossStreak, attempts } },
  features: { skillUpgrade: boolean },
  lastParty: string[] | null,
  settings: { speed: 1 | 1.5, autoCast: boolean } }
```

---

### Task 1: 專案骨架與可設種子的亂數

**Files:**
- Create: `package.json`、`vitest.config.js`、`.gitignore`、`index.html`、`styles/base.css`、`src/main.js`、`tools/dev-server.mjs`、`src/engine/rng.js`、`src/engine/constants.js`
- Test: `tests/engine/rng.test.js`

**Interfaces:**
- Produces:
  - `nextRandom(seed: number) → { value: number, seed: number }`,`value` 在 [0, 1),演算法 mulberry32。
  - `src/engine/constants.js`:`TICK = 0.1`、`ENRAGE_START = 240`、`ENRAGE_INTERVAL = 10`、`ENRAGE_STEP = 0.1`、`BOSS_FREEZE_AS_SLOW = 0.5`、`STAGGER_DURATION = 3`。
  - npm scripts:`test`(`vitest run`)、`test:coverage`(`vitest run --coverage`)、`dev`、`bundle`、`sim`。

- [ ] **Step 1: 建立 `package.json`、`vitest.config.js`、`.gitignore`**

`package.json`:`"type": "module"`、`"private": true`,devDependencies 為 `vitest@^5.1.2`、`@vitest/coverage-v8@^5.1.2`、`esbuild@^0.28.2`。
`vitest.config.js`:`test.environment = 'node'`、`test.include = ['tests/**/*.test.js']`;`coverage.provider = 'v8'`、`coverage.include = ['src/engine/**/*.js', 'src/game/**/*.js', 'src/save/**/*.js', 'src/data/validate.js']`、`coverage.reporter = ['text']`、`coverage.thresholds = { lines: 80, functions: 80, branches: 80, statements: 80 }`。
`.gitignore`:`node_modules/`、`dist/`、`coverage/`。
執行 `npm install`。若尚未是 git repo 且使用者已同意,執行 `git init`。

- [ ] **Step 2: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { nextRandom } from '../../src/engine/rng.js';

describe('nextRandom', () => {
  it('同一個種子得到同一個值', () => {
    expect(nextRandom(42)).toEqual(nextRandom(42));
  });
  it('值落在 [0, 1) 且種子會前進', () => {
    let seed = 7;
    for (let i = 0; i < 1000; i += 1) {
      const r = nextRandom(seed);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      expect(r.seed).not.toBe(seed);
      seed = r.seed;
    }
  });
  it('1000 個值的平均接近 0.5', () => {
    let seed = 1; let sum = 0;
    for (let i = 0; i < 1000; i += 1) { const r = nextRandom(seed); sum += r.value; seed = r.seed; }
    expect(sum / 1000).toBeGreaterThan(0.45);
    expect(sum / 1000).toBeLessThan(0.55);
  });
});
```

- [ ] **Step 3: 執行確認失敗** — `npx vitest run tests/engine/rng.test.js`,預期 FAIL(找不到模組)。
- [ ] **Step 4: 實作 `rng.js` 與 `constants.js`**
- [ ] **Step 5: 執行確認通過** — 同一指令,預期 3 passed。
- [ ] **Step 6: 建立 `index.html`、`styles/base.css`、`src/main.js`、`tools/dev-server.mjs`**

`index.html`:`lang="zh-Hant"`、`<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`、`<link rel="manifest" href="manifest.webmanifest">`、`<div id="app">`、`<script type="module" src="src/main.js">`,全部相對路徑。
`src/main.js`:暫時在 `#app` 顯示遊戲標題「勇氣小隊:魔王討伐」。
`styles/base.css`:CSS 變數(深色奇幻配色、字級、間距、圓角 8px)、`body` 明確背景色、`button` 基礎樣式(`min-width: 56px; min-height: 56px; touch-action: manipulation`)。
`tools/dev-server.mjs`:Node `http` 靜態伺服器,port 5173,預設綁 `127.0.0.1`,帶 `--host` 參數時綁 `0.0.0.0`;解析後的路徑必須在專案根目錄內,否則回 403;`.js`、`.css`、`.svg`、`.webmanifest`、`.html` 給正確的 Content-Type。

- [ ] **Step 7: 驗證** — `npm run dev` 後瀏覽器開 `http://127.0.0.1:5173/`,看到標題;請求 `http://127.0.0.1:5173/..%2fpackage.json` 得到 403 或 404。
- [ ] **Step 8: Commit** — `chore: scaffold project with vitest, dev server and seeded rng`

---

### Task 2: 列舉、英雄資料與資料檢查

**Files:**
- Create: `src/data/vocab.js`、`src/data/heroes.js`、`src/data/validate.js`
- Test: `tests/data/heroes.test.js`、`tests/data/validate.test.js`

**Interfaces:**
- Produces:
  - `vocab.js` 匯出:
    - `ROLES = ['tank','fighter','assassin','mage','marksman','support']`
    - `ROLE_LABEL = { tank:'坦克', fighter:'戰士', assassin:'刺客', mage:'法師', marksman:'射手', support:'輔助' }`
    - `ROLE_ROW = { tank:'front', fighter:'front', assassin:'front', mage:'back', marksman:'back', support:'back' }`
    - `ROLE_TARGET_PRIORITY = { tank:0, fighter:1, assassin:2, mage:3, marksman:3, support:3 }`
    - `DAMAGE_TYPES = ['physical','magic']`
    - `RESPONSE_CLASSES = ['mitigate','heal','interrupt','aoe','burst','cleanse']`
    - `RESPONSE_LABEL = { mitigate:'減傷', heal:'治療', interrupt:'打斷', aoe:'範圍清怪', burst:'爆發', cleanse:'解除狀態' }`
    - `EFFECT_TYPES = ['damage','heal','shield','status','cleanse','interrupt','summon','bossShield']`
    - `STATUS_KINDS = ['dot','regen','mitigate','slow','freeze','vulnerable','haste','atkUp','reflect','immune','stagger']`
    - `PASSIVE_TYPES = ['none','lifesteal','bonusVsMinions','stackingHaste','crit','healOnAttack','lowHpMitigation','bonusVsControlled']`
    - `SKILL_TARGETS = ['focus','self','allEnemies','allAllies','lowestAlly']`
    - `ABILITY_TARGETS = ['currentTarget','allHeroes','lowestHpBack','self','allEnemies']`
  - `heroes.js`:`HEROES: HeroDef[]`(8 隻)、`HERO_BY_ID: { [id]: HeroDef }`。
  - `validate.js`:`validateHero(def) → string[]`(錯誤訊息陣列,空陣列表示合格)、`validateEffect(effect) → string[]`。

英雄初始資料(數值是起點,Task 15 會調;冷卻必須留在規格範圍內):

| id | 名稱 | role | gender | starter | hp / atk / mit / interval / type | 被動 |
|---|---|---|---|---|---|---|
| `shield-knight` | 聖盾騎士 | tank | f | 是 | 1400 / 40 / 0.30 / 2.0 / physical | `none`「魔王優先攻擊她」 |
| `flame-swordsman` | 烈焰劍士 | fighter | m | 是 | 1100 / 60 / 0.15 / 1.8 / physical | `lifesteal { ratio: 0.1 }` |
| `star-mage` | 星辰魔導師 | mage | m | 是 | 700 / 80 / 0 / 2.0 / magic | `bonusVsMinions { mult: 1.5 }` |
| `gale-ranger` | 疾風遊俠 | marksman | f | 是 | 720 / 62 / 0 / 1.5 / physical | `stackingHaste { perStack: 0.04, maxStacks: 10 }` |
| `shadow-blade` | 暗影刀客 | assassin | f | 是 | 800 / 75 / 0.05 / 1.5 / physical | `crit { chance: 0.2, mult: 2 }` |
| `dawn-priest` | 晨光祭司 | support | m | 是 | 760 / 35 / 0 / 2.0 / magic | `healOnAttack { percentMaxHp: 0.03 }` |
| `forest-guardian` | 森林守護者 | tank | m | 否 | 1500 / 36 / 0.25 / 2.0 / physical | `lowHpMitigation { maxBonus: 0.3 }` |
| `frost-queen` | 寒冰女皇 | mage | f | 否 | 700 / 78 / 0 / 2.0 / magic | `bonusVsControlled { mult: 1.3 }` |

| 英雄 | 小招(cd / target / auto / responds / effects) | 大招 |
|---|---|---|
| 聖盾騎士 | 聖盾:10 / self / 否 / mitigate / status mitigate 0.6 4s | 守護結界:24 / allAllies / mitigate / shield 0.20 5s |
| 烈焰劍士 | 破甲斬:9 / focus / 是 / — / damage 1.8 + status vulnerable 0.2 6s(physical) | 烈焰旋風:22 / allEnemies / aoe / damage 2.2 lifesteal 0.5 |
| 星辰魔導師 | 星火彈:7 / focus / 是 / — / damage 2.4 | 隕石雨:22 / allEnemies / aoe / damage 2.6 + status slow 0.3 5s |
| 疾風遊俠 | 連射:7 / focus / 是 / — / damage 0.9 hits 3 | 疾風模式:24 / self / burst / status haste 1.0 6s |
| 暗影刀客 | 瞬步斷法:12 / focus / 否 / interrupt / damage 1.5 + interrupt | 背刺:20 / focus / burst / damage 3.5 bonusIfCasting 2 |
| 晨光祭司 | 治癒之光:7 / lowestAlly / 否 / heal / heal 0.30 | 群體祝福:24 / allAllies / heal, cleanse / heal 0.25 + cleanse |
| 森林守護者 | 荊棘護甲:11 / self / 否 / mitigate / status mitigate 0.4 5s + status regen 0.04 5s | 自然淨化:22 / allAllies / cleanse, heal / cleanse + heal 0.12 |
| 寒冰女皇 | 冰槍:8 / focus / 是 / — / damage 3.0 | 暴風雪:25 / allEnemies / aoe / damage 1.8 + status freeze 0 3s |

每招的 `upgrades` 一律為 `[{ powerScale: 1.15 }, { powerScale: 1.3, cooldownDelta: -1 }]`,但冷卻已在下限(小招 7、大招 20)的招式第二級不帶 `cooldownDelta`。大招的 `auto` 一律為 `false`。`desc` 為一句白話說明(20 字以內)。

- [ ] **Step 1: 寫失敗的測試**

```js
// tests/data/validate.test.js
import { describe, it, expect } from 'vitest';
import { validateHero, validateEffect } from '../../src/data/validate.js';
import { HEROES } from '../../src/data/heroes.js';

const valid = () => structuredClone(HEROES[0]);

describe('validateEffect', () => {
  it('不認得的 type 回報錯誤', () => {
    expect(validateEffect({ type: 'explode' })).not.toEqual([]);
  });
  it('damage 缺 power 回報錯誤', () => {
    expect(validateEffect({ type: 'damage' })).not.toEqual([]);
  });
  it('status 的 kind 必須在 STATUS_KINDS 內', () => {
    expect(validateEffect({ type: 'status', kind: 'sleepy', value: 1, duration: 1 })).not.toEqual([]);
    expect(validateEffect({ type: 'status', kind: 'slow', value: 0.3, duration: 5 })).toEqual([]);
  });
});

describe('validateHero', () => {
  it('合格的英雄沒有錯誤', () => { expect(validateHero(valid())).toEqual([]); });
  it.each([
    ['role', (h) => { h.role = 'bard'; }],
    ['gender', (h) => { h.gender = 'x'; }],
    ['skills 數量', (h) => { h.skills = [h.skills[0]]; }],
    ['小招冷卻低於 7', (h) => { h.skills[0].cooldown = 5; }],
    ['小招冷卻高於 12', (h) => { h.skills[0].cooldown = 13; }],
    ['大招冷卻低於 20', (h) => { h.skills[1].cooldown = 19; }],
    ['大招冷卻高於 26', (h) => { h.skills[1].cooldown = 27; }],
    ['大招不可 auto', (h) => { h.skills[1].auto = true; }],
    ['responds 不認得', (h) => { h.skills[0].responds = ['dance']; }],
    ['升級後冷卻低於下限', (h) => { h.skills[0].cooldown = 7; h.skills[0].upgrades[1].cooldownDelta = -1; }],
    ['passive type 不認得', (h) => { h.passive = { type: 'magic8ball' }; }],
    ['mitigation 超出 0..1', (h) => { h.base.mitigation = 1.2; }],
  ])('%s 不合格時回報錯誤', (_label, mutate) => {
    const hero = valid(); mutate(hero);
    expect(validateHero(hero)).not.toEqual([]);
  });
});
```

```js
// tests/data/heroes.test.js
import { describe, it, expect } from 'vitest';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { validateHero } from '../../src/data/validate.js';
import { ROLES } from '../../src/data/vocab.js';

describe('HEROES', () => {
  it('共 8 隻且 id 不重複', () => {
    expect(HEROES).toHaveLength(8);
    expect(new Set(HEROES.map((h) => h.id)).size).toBe(8);
    expect(Object.keys(HERO_BY_ID)).toHaveLength(8);
  });
  it('每一隻都通過資料檢查', () => {
    for (const hero of HEROES) expect(validateHero(hero), hero.id).toEqual([]);
  });
  it('男女各 4;起始 6 隻男女各 3', () => {
    const count = (list, g) => list.filter((h) => h.gender === g).length;
    const starters = HEROES.filter((h) => h.starter);
    expect(count(HEROES, 'f')).toBe(4);
    expect(count(HEROES, 'm')).toBe(4);
    expect(starters).toHaveLength(6);
    expect(count(starters, 'f')).toBe(3);
    expect(count(starters, 'm')).toBe(3);
  });
  it('起始 6 隻涵蓋 6 種職業;坦克與法師各有一男一女', () => {
    const starters = HEROES.filter((h) => h.starter);
    expect(new Set(starters.map((h) => h.role))).toEqual(new Set(ROLES));
    for (const role of ['tank', 'mage']) {
      const genders = HEROES.filter((h) => h.role === role).map((h) => h.gender).sort();
      expect(genders).toEqual(['f', 'm']);
    }
  });
  it('至少各有一招能應對 mitigate、heal、interrupt、aoe、cleanse', () => {
    const all = new Set(HEROES.flatMap((h) => h.skills.flatMap((s) => s.responds)));
    for (const cls of ['mitigate', 'heal', 'interrupt', 'aoe', 'cleanse']) expect(all.has(cls)).toBe(true);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/data`,預期 FAIL。
- [ ] **Step 3: 實作 `vocab.js`、`validate.js`(`validateEffect`、`validateHero`)、`heroes.js`**
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/data`,預期全部通過。
- [ ] **Step 5: Commit** — `feat: add hero data, vocabulary and data validator`

---

### Task 3: 魔王資料與成長常數

**Files:**
- Create: `src/data/bosses.js`、`src/data/progression.js`
- Modify: `src/data/validate.js`(新增 `validateBoss`)
- Test: `tests/data/bosses.test.js`

**Interfaces:**
- Consumes: Task 2 的 `vocab.js`、`validateEffect`、`HERO_BY_ID`。
- Produces:
  - `bosses.js`:`BOSSES: BossDef[]`(依關卡順序)、`BOSS_BY_ID`。
  - `validate.js`:`validateBoss(def, heroIds: string[]) → string[]`。
  - `progression.js` 匯出常數:
    - `GROWTH_PER_LEVEL = 0.06`
    - `CHAPTER_LEVEL_CAPS = [10, 20, 30, 40]`
    - `XP_BASE = 100`、`XP_PER_LEVEL = 40`(升下一級所需 = `XP_BASE + XP_PER_LEVEL × (level − 1)`)
    - `LOSS_XP_RATIO = 0.4`
    - `STAR_SKILL_POINTS = 1`
    - `SKILL_MAX_LEVEL = 3`、`SKILL_UPGRADE_COST = { 2: 1, 3: 2 }`
    - `ASSIST_LOSS_STREAK = 3`、`INSPIRE_PER_STACK = 0.15`、`INSPIRE_MAX_STACKS = 3`
    - `BACKUP_REMIND_MS = 7 × 24 × 60 × 60 × 1000`

魔王初始資料:

**`stone-golem` 森林石巨人**(1-1,chapter 1,recommendedLevel 1)
- base:hp 26000、atk 90、interval 2.5、mitigation 0.1 / 0.1、physical
- ability `earth-smash`【大地重擊】:interval every 15 first 12;castTime 3;不可打斷;target `currentTarget`;effects `damage 6`;responds `['mitigate']`;hint「重擊前排!讓坦克開護盾」
- star3:`allAbilityUsesCountered`,abilityId `earth-smash`,outcome `mitigated`,label「每次大地重擊都用護盾或減傷擋住」
- rewards:xp 120、skillPoints 2、unlockHero `forest-guardian`、unlockFeature `skillUpgrade`
- info.required `['mitigate']`;recommendedRoles `['tank','support']`

**`spore-king` 毒孢蘑菇王**(1-2,recommendedLevel 2)
- base:hp 34000、atk 80、interval 2.5、mitigation 0.1 / 0、physical
- ability `spore-burst`【毒孢噴發】:interval every 14 first 8;castTime 2.5;不可打斷;target `allHeroes`;effects `damage 1.2`(magic)+ `status dot 0.35 8s cleansable`(magic);responds `['heal','cleanse']`;hint「全隊中毒!準備補血或解毒」
- star3:`minHeroHpRatioAtLeast`,threshold 0.3,label「沒有英雄的血量低於 30%」
- rewards:xp 160、skillPoints 2、unlockHero `frost-queen`
- info.required `['heal']`;recommendedRoles `['support','tank']`

**`goblin-chief` 哥布林大酋長**(1-3,chapterBoss,recommendedLevel 4)
- base:hp 42000、atk 100、interval 2.2、mitigation 0.05 / 0.05、physical
- ability `call-goblins`【召喚號角】:hpBelow `[0.7, 0.35]`;castTime 0;target `self`;effects `summon goblin ×3`;responds `['aoe']`;hint「小哥布林來了!用範圍技能清掉」
- ability `war-cry`【狂暴戰吼】:interval every 16 first 10;castTime 3;可打斷;target `allEnemies`;effects `status atkUp 0.4 10s`;responds `['interrupt']`;hint「大酋長要戰吼了!用打斷技能阻止」
- minions:`goblin` 小哥布林 hp 1500、atk 30、interval 2.0、physical
- star3:`allAbilityUsesCountered`,abilityId `war-cry`,outcome `interrupted`,label「每一次狂暴戰吼都打斷」
- rewards:xp 220、skillPoints 2、liftsLevelCap true
- info.required `['interrupt','aoe']`;recommendedRoles `['assassin','mage']`

每隻王的 `info.traits` 與 `info.tips` 各寫 2–3 句白話短句。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { validateBoss } from '../../src/data/validate.js';
import * as P from '../../src/data/progression.js';

const heroIds = HEROES.map((h) => h.id);
const valid = () => structuredClone(BOSSES[2]);

describe('BOSSES', () => {
  it('三隻王依 1-1、1-2、1-3 排列,只有最後一隻是章節王', () => {
    expect(BOSSES.map((b) => b.stage)).toEqual(['1-1', '1-2', '1-3']);
    expect(BOSSES.map((b) => b.chapterBoss)).toEqual([false, false, true]);
    expect(Object.keys(BOSS_BY_ID)).toHaveLength(3);
  });
  it('每一隻都通過資料檢查', () => {
    for (const boss of BOSSES) expect(validateBoss(boss, heroIds), boss.id).toEqual([]);
  });
  it('第一章解鎖森林守護者與寒冰女皇,且在 1-1、1-2', () => {
    expect(BOSS_BY_ID['stone-golem'].rewards.unlockHero).toBe('forest-guardian');
    expect(BOSS_BY_ID['spore-king'].rewards.unlockHero).toBe('frost-queen');
  });
  it('每個必備應對,起始英雄中至少有一招能提供', () => {
    const starterResponds = new Set(
      HEROES.filter((h) => h.starter).flatMap((h) => h.skills.flatMap((s) => s.responds)));
    for (const boss of BOSSES) for (const cls of boss.info.required) expect(starterResponds.has(cls)).toBe(true);
  });
});

describe('validateBoss', () => {
  it.each([
    ['讀條招式的 castTime 不在 2.5–3', (b) => { b.abilities[1].castTime = 1; }],
    ['有讀條卻沒有 hint', (b) => { b.abilities[1].hint = ''; }],
    ['summon 指向不存在的小怪', (b) => { b.abilities[0].effects[0].unitId = 'dragon'; }],
    ['unlockHero 不存在', (b) => { b.rewards.unlockHero = 'nobody'; }],
    ['star3 指向不存在的招式', (b) => { b.star3.abilityId = 'nope'; }],
    ['hpBelow 門檻不在 0..1', (b) => { b.abilities[0].trigger.thresholds = [1.5]; }],
    ['responds 不認得', (b) => { b.abilities[1].responds = ['pray']; }],
    ['target 不認得', (b) => { b.abilities[1].target = 'everyone'; }],
  ])('%s 時回報錯誤', (_label, mutate) => {
    const boss = valid(); mutate(boss);
    expect(validateBoss(boss, heroIds)).not.toEqual([]);
  });
});

describe('progression 常數', () => {
  it('等級上限遞增、輸的經驗比例介於 0 與 1', () => {
    expect(P.CHAPTER_LEVEL_CAPS).toEqual([...P.CHAPTER_LEVEL_CAPS].sort((a, b) => a - b));
    expect(P.LOSS_XP_RATIO).toBeGreaterThan(0);
    expect(P.LOSS_XP_RATIO).toBeLessThan(1);
    expect(P.ASSIST_LOSS_STREAK).toBe(3);
    expect(P.INSPIRE_MAX_STACKS).toBe(3);
  });
});
```

castTime 規則:`castTime === 0`(瞬發)或落在 2.5–3。

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/data/bosses.test.js`
- [ ] **Step 3: 實作 `bosses.js`、`progression.js`、`validateBoss`**
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/data`
- [ ] **Step 5: Commit** — `feat: add chapter 1 boss data and progression constants`

---

### Task 4: 戰鬥引擎核心(建立戰鬥、普攻、目標、勝負)

**Files:**
- Create: `src/engine/state.js`、`src/engine/step.js`、`src/engine/targeting.js`、`src/engine/damage.js`、`src/engine/result.js`、`tests/fixtures.js`
- Test: `tests/engine/core.test.js`

**Interfaces:**
- Consumes: Task 1 的 `constants.js`、`rng.js`;Task 2 的 `ROLE_ROW`、`ROLE_TARGET_PRIORITY`。
- Produces:
  - `createBattle(config) → BattleState`。`config = { seed, heroes: [{ def: HeroDef, maxHp, atk, skillLevels: [n, n] }], boss: BossDef }`。英雄 `id = def.id`;魔王 `id = 'boss'`;`focusId = 'boss'`;`attackTimer` 初值為各自的 `attackInterval`;`cooldowns = [0, 0]`;`boss.timers` 以各 interval 招式的 `first` 初始化。
  - `step(state, dt, commands = []) → { state, events }`。不修改傳入的 `state`。`outcome` 不為 `null` 時原樣回傳 `{ state, events: [] }`。
  - `targeting.js`:`getBossTarget(state) → Unit | null`(活著的英雄依 `ROLE_TARGET_PRIORITY` 最小者,同分取隊伍順序在前者);`getFocus(state) → Unit`(`focusId` 指向活著的敵人就用它,否則魔王)。
  - `damage.js`:`applyDamage(state, { sourceId, targetId, amount, damageType, crit?, cause? }) → events`(作用於 step 內部的工作副本;先扣 `shield`、再扣 `hp`;hp 歸零時 `alive = false` 並產生 `unitDown`;英雄倒下時寫入 `log.deaths`;更新 `log.minHeroHpRatio`)、`computeDamage({ atk, power, mitigation, multipliers = [] }) → number`(`Math.round(atk × power × (1 − mitigation) × Π multipliers)`,最小 0)。
  - `result.js`:`summarize(state) → BattleResult`。
  - `tests/fixtures.js`:
    - `heroDef(overrides?) → HeroDef`:預設 role `fighter`、base `{ hp: 1000, atk: 50, mitigation: 0, attackInterval: 2, damageType: 'physical' }`、passive `{ type: 'none' }`、skills 為 `[{ cooldown: 8, target: 'focus', effects: [{ type: 'damage', power: 2 }] }, { cooldown: 20, target: 'focus', effects: [{ type: 'damage', power: 4 }] }]`(其餘欄位給合法預設值)。`overrides` 淺層合併,`base` 另外合併。
    - `bossDef(overrides?) → BossDef`:預設 base `{ hp: 10000, atk: 100, attackInterval: 2.5, mitigation: { physical: 0, magic: 0 }, damageType: 'physical' }`、`abilities: []`、`minions: {}`。
    - `battle({ heroes = [heroDef()], boss = bossDef(), seed = 1 } = {}) → BattleState`:以 `def.base.hp`、`def.base.atk` 建立。
    - `run(state, seconds, commandsAt = {}) → { state, events }`:以 `TICK` 連續呼叫 `step`;`commandsAt` 的 key 是秒數(取一位小數),到該時間點時送出對應的指令。
    - `deepFreeze(obj) → obj`。

本任務的 `step` 只處理:時間前進、英雄普攻(打 `getFocus`)、魔王普攻(打 `getBossTarget`)、`focus` 指令、勝負判定。`cast` 指令與招式在後續任務加入。

每個 tick 的順序(後續任務在指定位置插入):
1. 套用指令
2. 狀態每秒結算與到期(Task 5)
3. 魔王:招式觸發與讀條(Task 6)、普攻
4. 小怪行動(Task 6)
5. 英雄普攻
6. 勝負判定:魔王 `hp ≤ 0` 為 `win`,否則英雄全倒為 `lose`;兩者同時成立算 `win`
7. `time += dt`(分出勝負的那個 tick 也照樣前進)

計時規則(所有任務共用):
- 每個計時器在自己的步驟中先遞減再判定,以 `≤ 1e-9` 視為歸零,避免浮點誤差讓動作晚一個 tick。
- 普攻以「攻擊速度倍率」實作:每 tick `attackTimer −= dt × 速度倍率`(本任務倍率固定為 1,Task 5 加入緩速與加速),歸零時出手並 `attackTimer += attackInterval`。
- 倒下的單位不行動。

- [ ] **Step 1: 寫 `tests/fixtures.js` 與失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { summarize } from '../../src/engine/result.js';
import { getBossTarget } from '../../src/engine/targeting.js';
import { heroDef, bossDef, battle, run, deepFreeze } from '../fixtures.js';

describe('createBattle', () => {
  it('站位依職業;魔王 id 為 boss;初始沒有勝負', () => {
    const s = battle({ heroes: [heroDef({ id: 'm', role: 'mage' }), heroDef({ id: 't', role: 'tank' })] });
    expect(s.heroes.map((h) => h.row)).toEqual(['back', 'front']);
    expect(s.enemies[0].id).toBe('boss');
    expect(s.focusId).toBe('boss');
    expect(s.time).toBe(0);
    expect(s.outcome).toBeNull();
  });
});

describe('普攻', () => {
  it('攻擊間隔 2 秒、攻擊 50:2 秒後魔王少 50', () => {
    const { state } = run(battle(), 2.0);
    expect(state.enemies[0].hp).toBe(10000 - 50);
  });
  it('魔王物理減傷 0.5 時只受一半', () => {
    const boss = bossDef({ base: { mitigation: { physical: 0.5, magic: 0 } } });
    const { state } = run(battle({ boss }), 2.0);
    expect(state.enemies[0].hp).toBe(10000 - 25);
  });
  it('英雄減傷 0.3:魔王一擊 100 只扣 70', () => {
    const tank = heroDef({ id: 't', role: 'tank', base: { mitigation: 0.3 } });
    const { state } = run(battle({ heroes: [tank] }), 2.5);
    expect(state.heroes[0].hp).toBe(1000 - 70);
  });
});

describe('魔王的目標', () => {
  const party = [
    heroDef({ id: 'm', role: 'mage' }), heroDef({ id: 'f', role: 'fighter' }), heroDef({ id: 't', role: 'tank' }),
  ];
  it('先打坦克,坦克倒下後打戰士', () => {
    const s = battle({ heroes: party });
    expect(getBossTarget(s).id).toBe('t');
    const downed = { ...s, heroes: s.heroes.map((h) => (h.id === 't' ? { ...h, hp: 0, alive: false } : h)) };
    expect(getBossTarget(downed).id).toBe('f');
  });
  it('同職業時取隊伍順序在前的', () => {
    const s = battle({ heroes: [heroDef({ id: 'a', role: 'mage' }), heroDef({ id: 'b', role: 'support' })] });
    expect(getBossTarget(s).id).toBe('a');
  });
});

describe('step 的性質', () => {
  it('不修改傳入的 state', () => {
    const s = deepFreeze(battle());
    expect(() => step(s, 0.1, [])).not.toThrow();
  });
  it('同樣的種子與指令得到同樣的結果', () => {
    expect(run(battle({ seed: 9 }), 30).state).toEqual(run(battle({ seed: 9 }), 30).state);
  });
  it('不認得的指令與代號直接忽略', () => {
    const cmds = [{ type: 'dance' }, { type: 'focus', enemyId: 'ghost' }, null];
    expect(() => step(battle(), 0.1, cmds)).not.toThrow();
    expect(step(battle(), 0.1, cmds).state.focusId).toBe('boss');
  });
});

describe('勝負', () => {
  it('魔王血量歸零為 win,並產生 outcome 事件', () => {
    const { state, events } = run(battle({ boss: bossDef({ base: { hp: 40 } }) }), 2.0);
    expect(state.outcome).toBe('win');
    expect(events.some((e) => e.type === 'outcome' && e.outcome === 'win')).toBe(true);
  });
  it('英雄全倒為 lose', () => {
    const { state } = run(battle({ heroes: [heroDef({ base: { hp: 50 } })] }), 2.5);
    expect(state.outcome).toBe('lose');
  });
  it('魔王與所有英雄同時倒下算 win', () => {
    const s = battle();
    const both = {
      ...s,
      heroes: s.heroes.map((h) => ({ ...h, hp: 0, alive: false })),
      enemies: s.enemies.map((e) => ({ ...e, hp: 0, alive: false })),
    };
    expect(step(both, 0.1, []).state.outcome).toBe('win');
  });
  it('分出勝負後 step 不再前進', () => {
    const { state } = run(battle({ boss: bossDef({ base: { hp: 40 } }) }), 2.0);
    const after = step(state, 0.1, [{ type: 'focus', enemyId: 'boss' }]);
    expect(after.state).toBe(state);
    expect(after.events).toEqual([]);
  });
  it('summarize 回報結果、時間與倒下人數', () => {
    const { state } = run(battle({ heroes: [heroDef({ base: { hp: 50 } })] }), 2.5);
    const r = summarize(state);
    expect(r.outcome).toBe('lose');
    expect(r.heroesDowned).toBe(1);
    expect(r.duration).toBeCloseTo(2.5, 5);
    expect(r.log.deaths[0]).toMatchObject({ heroId: state.heroes[0].id, cause: 'attack' });
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/engine/core.test.js`
- [ ] **Step 3: 實作** `state.js`、`targeting.js`、`damage.js`、`step.js`、`result.js`。`step` 內部先建立 state 的工作副本(heroes、enemies、boss、log 逐層複製),各子步驟在副本上運作,最後回傳副本。時間累加後以 `Math.round(time × 1000) / 1000` 消除浮點誤差。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/engine`
- [ ] **Step 5: Commit** — `feat: add battle engine core with auto attacks, targeting and outcome`

---

### Task 5: 英雄技能、效果、狀態與被動

**Files:**
- Create: `src/engine/skills.js`、`src/engine/effects.js`、`src/engine/statuses.js`、`src/engine/passives.js`
- Modify: `src/engine/step.js`、`src/engine/damage.js`
- Test: `tests/engine/skills.test.js`、`tests/engine/statuses.test.js`、`tests/engine/passives.test.js`

**Interfaces:**
- Consumes: Task 4 的 `createBattle`、`step`、`applyDamage`、`computeDamage`、fixtures。
- Produces:
  - `resolveSkill(skillDef, level: 1|2|3) → SkillDef`:套用累計的 `upgrades`。`powerScale` 乘在 damage 的 `power`、heal 與 shield 的 `percentMaxHp`、status 的 `value`;`cooldownDelta` 加在 `cooldown`;`durationDelta` 加在 shield 與 status 的 `duration`。不修改傳入的定義。
  - `step` 處理 `{ type: 'cast', heroId, skillIndex }`:英雄活著、該招冷卻為 0、戰鬥未結束才生效;生效後 `cooldowns[skillIndex] = resolveSkill(...).cooldown`,產生 `skillUsed` 事件。其餘情況忽略。冷卻每 tick 遞減,不低於 0。
  - `applyEffects(work, { source, targets, effects }) → events`(`effects.js`):本任務實作 `damage`、`heal`、`shield`、`status`、`cleanse`;`interrupt`、`summon`、`bossShield` 留給 Task 6、7(遇到時先略過)。
  - `statuses.js`:`addStatus(unit, status)`(同 `kind` 的狀態以新的取代舊的)、`tickStatuses(work, dt) → events`、`statusValue(unit, kind) → number`(沒有時為 0)、`hasStatus(unit, kind) → boolean`。
  - `passives.js`:`onHeroAttack(work, hero, target, dealt) → events`、`attackMultipliers(hero, target) → number[]`、`mitigationBonus(hero) → number`、`attackSpeed(unit) → number`(攻擊速度倍率,綜合 `slow`、`haste` 與 `stackingHaste`)。

規則:
- 技能目標:`focus` = `getFocus`;`self`;`allEnemies` = 所有活著的敵人;`allAllies` = 所有活著的英雄;`lowestAlly` = 活著的英雄中 `hp / maxHp` 最低者。
- 治療不超過 `maxHp`,實際補量計入 `log.healingDone`。
- 護盾:新的取代舊的;`remaining` 歸零或 `hp` 歸零時消失(設為 `null`)。
- `mitigate`:受到的傷害再乘 `(1 − value)`。`vulnerable`:受到的傷害乘 `(1 + value)`;若狀態帶 `damageType`,只對該類型生效。
- `dot`:每滿 1 秒造成 `sourceAtk × value` 傷害(受目標減傷影響,死因記為 `'dot'`)。`regen`:每滿 1 秒補 `maxHp × value`。持續 N 秒的狀態剛好結算 N 次:到期的那一刻若同時滿 1 秒,先結算再移除。
- `slow`:攻擊速度倍率乘 `(1 − value)`。`haste`:攻擊速度倍率乘 `(1 + value)`。兩者立刻作用在進行中的 `attackTimer` 上(見 Task 4 的計時規則)。`atkUp`:造成的傷害乘 `(1 + value)`。
- `cleanse` 只移除 `cleansable === true` 的狀態。
- `damage` 的 `hits` 產生對應數量的獨立 `damage` 事件;`lifesteal` 以實際造成的傷害乘比例回補施放者;`bonusIfCasting` 在目標正在讀條或帶有 `stagger` 時乘上倍率(讀條在 Task 6 加入,本任務只測 `stagger`)。
- 被動:
  - `lifesteal`:普攻回補 `dealt × ratio`。
  - `bonusVsMinions`:目標 `kind === 'minion'` 時傷害乘 `mult`(普攻與技能)。
  - `stackingHaste`:每次普攻 `stacks += 1`(上限 `maxStacks`),攻擊速度倍率乘 `(1 + stacks × perStack)`。
  - `crit`:每次傷害結算以 `nextRandom` 判定,命中時乘 `mult`,事件帶 `crit: true`。
  - `healOnAttack`:普攻時為 `lowestAlly` 補 `maxHp × percentMaxHp`。
  - `lowHpMitigation`:額外減傷 = `maxBonus × (1 − hp / maxHp)`,以 `mitigate` 的方式相乘。
  - `bonusVsControlled`:目標帶 `slow` 或 `freeze` 時傷害乘 `mult`。

- [ ] **Step 1: 寫失敗的測試**

```js
// tests/engine/skills.test.js
import { describe, it, expect } from 'vitest';
import { resolveSkill } from '../../src/engine/skills.js';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const withSkill = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });

describe('resolveSkill', () => {
  const def = skill({ cooldown: 10, effects: [{ type: 'damage', power: 2 }, { type: 'status', kind: 'slow', value: 0.2, duration: 4 }],
    upgrades: [{ powerScale: 1.5 }, { powerScale: 2, cooldownDelta: -2, durationDelta: 1 }] });
  it('1 級不變', () => { expect(resolveSkill(def, 1)).toEqual(def); });
  it('2 級只套第一段升級', () => {
    const s = resolveSkill(def, 2);
    expect(s.effects[0].power).toBeCloseTo(3);
    expect(s.cooldown).toBe(10);
  });
  it('3 級套用到第二段', () => {
    const s = resolveSkill(def, 3);
    expect(s.effects[0].power).toBeCloseTo(4);
    expect(s.effects[1].value).toBeCloseTo(0.4);
    expect(s.effects[1].duration).toBe(5);
    expect(s.cooldown).toBe(8);
  });
  it('不修改原定義', () => { resolveSkill(def, 3); expect(def.effects[0].power).toBe(2); });
});

describe('施放', () => {
  it('施放後進入冷卻,並對集火目標造成 atk × power', () => {
    const { state, events } = step(battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] }), 0.1, [cast('a')]);
    expect(state.enemies[0].hp).toBe(10000 - 100);
    expect(state.heroes[0].cooldowns[0]).toBeGreaterThan(7);
    expect(events.some((e) => e.type === 'skillUsed' && e.sourceId === 'a')).toBe(true);
  });
  it('冷卻中再點、同一個 tick 連點兩次,都只施放一次', () => {
    const s0 = battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] });
    const s1 = step(s0, 0.1, [cast('a'), cast('a')]).state;
    const s2 = step(s1, 0.1, [cast('a')]).state;
    expect(s2.enemies[0].hp).toBe(10000 - 100);
  });
  it('冷卻時間到了可以再放', () => {
    const s0 = battle({ heroes: [withSkill('a', { cooldown: 8, effects: [{ type: 'damage', power: 2 }] }, { base: { atk: 50, attackInterval: 999 } })] });
    const { state } = run(s0, 8.2, { 0: [cast('a')], 8.1: [cast('a')] });
    expect(state.enemies[0].hp).toBe(10000 - 200);
  });
  it('倒下的英雄、不存在的英雄、不存在的技能格都忽略', () => {
    const s0 = battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] });
    const dead = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 0, alive: false })) };
    expect(step(dead, 0.1, [cast('a')]).state.enemies[0].hp).toBe(10000);
    expect(() => step(s0, 0.1, [cast('ghost'), cast('a', 5), cast('a', -1)])).not.toThrow();
  });
  it('多段攻擊產生多個 damage 事件', () => {
    const { events } = step(battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 1, hits: 3 }] })] }), 0.1, [cast('a')]);
    expect(events.filter((e) => e.type === 'damage' && e.sourceId === 'a')).toHaveLength(3);
  });
});

describe('治療與護盾', () => {
  const healer = withSkill('h', { target: 'lowestAlly', effects: [{ type: 'heal', percentMaxHp: 0.3 }] }, { role: 'support' });
  it('補血量最低的隊友,不超過上限,並計入 healingDone', () => {
    const s0 = battle({ heroes: [heroDef({ id: 't', role: 'tank' }), healer] });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => (h.id === 't' ? { ...h, hp: 900 } : h)) };
    const { state } = step(hurt, 0.1, [cast('h')]);
    expect(state.heroes[0].hp).toBe(1000);
    expect(state.log.healingDone).toBe(100);
  });
  it('護盾先吸收傷害,時間到就消失', () => {
    const tank = withSkill('t', { target: 'self', effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }, { role: 'tank' });
    const s1 = run(battle({ heroes: [tank] }), 2.5, { 0: [cast('t')] }).state;
    expect(s1.heroes[0].hp).toBe(1000);
    expect(s1.heroes[0].shield.hp).toBe(100);
    expect(run(s1, 3).state.heroes[0].shield).toBeNull();
  });
});
```

```js
// tests/engine/statuses.test.js
import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });
const idle = { base: { atk: 50, attackInterval: 999 } };

describe('狀態', () => {
  it('mitigate 0.6:魔王一擊 100 只扣 40', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.6, duration: 4 }] }, { role: 'tank' });
    expect(run(battle({ heroes: [t] }), 2.5, { 0: [cast('t')] }).state.heroes[0].hp).toBe(960);
  });
  it('vulnerable 只放大指定的傷害類型', () => {
    const a = hero('a', { effects: [{ type: 'status', kind: 'vulnerable', value: 0.2, duration: 6, damageType: 'physical' }] }, idle);
    const phys = hero('p', { effects: [{ type: 'damage', power: 2 }] }, idle);
    const magic = hero('m', { effects: [{ type: 'damage', power: 2, damageType: 'magic' }] }, idle);
    const { state } = run(battle({ heroes: [a, phys, magic] }), 0.3, { 0: [cast('a')], 0.1: [cast('p')], 0.2: [cast('m')] });
    expect(state.enemies[0].hp).toBe(10000 - 120 - 100);
  });
  it('dot 每秒結算一次,到期後停止', () => {
    const a = hero('a', { effects: [{ type: 'status', kind: 'dot', value: 0.5, duration: 3 }] }, idle);
    const { state } = run(battle({ heroes: [a] }), 6, { 0: [cast('a')] });
    expect(state.enemies[0].hp).toBe(10000 - 25 * 3);
  });
  it('regen 每秒回復 maxHp 的比例', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'regen', value: 0.04, duration: 2 }] }, idle);
    const s0 = battle({ heroes: [t], boss: bossDef({ base: { attackInterval: 999 } }) });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(hurt, 3, { 0: [cast('t')] }).state.heroes[0].hp).toBe(580);
  });
  it('slow 拉長攻擊間隔;haste 縮短攻擊間隔', () => {
    const slower = hero('a', { effects: [{ type: 'status', kind: 'slow', value: 0.5, duration: 20 }] }, idle);
    const tank = heroDef({ id: 't', role: 'tank' });
    const slowed = run(battle({ heroes: [tank, slower] }), 5.0, { 0: [cast('a')] }).state;
    expect(slowed.heroes[0].hp).toBe(1000 - 100);
    const fast = hero('f', { target: 'self', effects: [{ type: 'status', kind: 'haste', value: 1, duration: 20 }] }, { base: { atk: 50, attackInterval: 2 } });
    const hasted = run(battle({ heroes: [fast] }), 2.0, { 0: [cast('f')] }).state;
    expect(hasted.enemies[0].hp).toBe(10000 - 100);
  });
  it('cleanse 只移除可解除的狀態', () => {
    const cleaner = hero('c', { target: 'allAllies', effects: [{ type: 'cleanse' }] }, idle);
    const s0 = battle({ heroes: [cleaner] });
    const poisoned = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, statuses: [
      { kind: 'dot', value: 0.1, remaining: 9, cleansable: true, sourceAtk: 100 },
      { kind: 'mitigate', value: 0.2, remaining: 9, cleansable: false, sourceAtk: 0 },
    ] })) };
    expect(step(poisoned, 0.1, [cast('c')]).state.heroes[0].statuses.map((s) => s.kind)).toEqual(['mitigate']);
  });
  it('同種狀態以新的取代舊的', () => {
    const a = hero('a', { cooldown: 7, effects: [{ type: 'status', kind: 'slow', value: 0.3, duration: 10 }] }, idle);
    const { state } = run(battle({ heroes: [a] }), 7.2, { 0: [cast('a')], 7.1: [cast('a')] });
    expect(state.enemies[0].statuses.filter((s) => s.kind === 'slow')).toHaveLength(1);
  });
});
```

```js
// tests/engine/passives.test.js
import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const quietBoss = bossDef({ base: { attackInterval: 999 } });
const withPassive = (id, passive, over = {}) => heroDef({ id, passive: { name: 'p', desc: '', ...passive }, ...over });

describe('被動', () => {
  it('lifesteal:普攻回補傷害的比例', () => {
    const s0 = battle({ heroes: [withPassive('a', { type: 'lifesteal', ratio: 0.1 })], boss: quietBoss });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(hurt, 2.0).state.heroes[0].hp).toBe(505);
  });
  it('stackingHaste:普攻越打越快,疊到上限為止', () => {
    const fast = withPassive('a', { type: 'stackingHaste', perStack: 0.5, maxStacks: 2 });
    const plain = heroDef({ id: 'b' });
    const a = run(battle({ heroes: [fast], boss: quietBoss }), 10).state;
    const b = run(battle({ heroes: [plain], boss: quietBoss }), 10).state;
    expect(a.heroes[0].stacks).toBe(2);
    expect(a.enemies[0].hp).toBeLessThan(b.enemies[0].hp);
  });
  it('crit:chance 1 時必定暴擊並標記;chance 0 時不暴擊', () => {
    const always = withPassive('a', { type: 'crit', chance: 1, mult: 2 });
    const never = withPassive('a', { type: 'crit', chance: 0, mult: 2 });
    const hit = run(battle({ heroes: [always], boss: quietBoss }), 2.0);
    expect(hit.state.enemies[0].hp).toBe(10000 - 100);
    expect(hit.events.find((e) => e.type === 'damage').crit).toBe(true);
    expect(run(battle({ heroes: [never], boss: quietBoss }), 2.0).state.enemies[0].hp).toBe(10000 - 50);
  });
  it('healOnAttack:普攻時補血量最低的隊友', () => {
    const priest = withPassive('p', { type: 'healOnAttack', percentMaxHp: 0.03 }, { role: 'support' });
    const s0 = battle({ heroes: [heroDef({ id: 't', role: 'tank', base: { attackInterval: 999 } }), priest], boss: quietBoss });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => (h.id === 't' ? { ...h, hp: 500 } : h)) };
    expect(run(hurt, 2.0).state.heroes[0].hp).toBe(530);
  });
  it('lowHpMitigation:血量越低受到的傷害越少', () => {
    const g = withPassive('g', { type: 'lowHpMitigation', maxBonus: 0.5 }, { role: 'tank', base: { attackInterval: 999 } });
    const s0 = battle({ heroes: [g] });
    const half = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(half, 2.5).state.heroes[0].hp).toBe(500 - 75);
  });
  it('bonusVsControlled:目標被緩速時傷害提高', () => {
    const q = withPassive('q', { type: 'bonusVsControlled', mult: 2 });
    const s0 = battle({ heroes: [q], boss: quietBoss });
    const slowed = { ...s0, enemies: s0.enemies.map((e) => ({ ...e, statuses: [{ kind: 'slow', value: 0.1, remaining: 99, cleansable: false, sourceAtk: 0 }] })) };
    expect(run(slowed, 2.0).state.enemies[0].hp).toBe(10000 - 100);
  });
  it('bonusIfCasting:目標帶 stagger 時倍率生效', () => {
    const skill = { name: 's', desc: '', cooldown: 20, target: 'focus', auto: false, responds: [], upgrades: [{}, {}], effects: [{ type: 'damage', power: 2, bonusIfCasting: 2 }] };
    const a = heroDef({ id: 'a', skills: [skill, skill], base: { attackInterval: 999 } });
    const s0 = battle({ heroes: [a], boss: quietBoss });
    const staggered = { ...s0, enemies: s0.enemies.map((e) => ({ ...e, statuses: [{ kind: 'stagger', value: 0, remaining: 3, cleansable: false, sourceAtk: 0 }] })) };
    expect(step(staggered, 0.1, [{ type: 'cast', heroId: 'a', skillIndex: 0 }]).state.enemies[0].hp).toBe(10000 - 200);
  });
});
```

`bonusVsMinions` 的測試放在 Task 6(需要小怪)。

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/engine`
- [ ] **Step 3: 實作** `skills.js`、`effects.js`、`statuses.js`、`passives.js`,並把施放、冷卻、狀態結算接進 `step.js`;`damage.js` 的結算納入 `mitigate`、`vulnerable`、`atkUp`、被動倍率與暴擊。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/engine`(含 Task 4 的測試)
- [ ] **Step 5: Commit** — `feat: add hero skills, effects, statuses and passives to engine`

---

### Task 6: 魔王招式、讀條、打斷、小怪、軟狂暴與戰鬥紀錄

**Files:**
- Create: `src/engine/boss.js`
- Modify: `src/engine/step.js`、`src/engine/effects.js`、`src/engine/targeting.js`
- Test: `tests/engine/boss.test.js`

**Interfaces:**
- Consumes: Task 4、5 的全部匯出。
- Produces:
  - `boss.js`:`tickBoss(work, dt) → events`,處理招式觸發、讀條倒數、招式結算、軟狂暴。
  - `targeting.js` 新增:`resolveAbilityTargets(work, target) → Unit[]`(`currentTarget` = `getBossTarget`;`allHeroes` = 活著的英雄;`lowestHpBack` = 活著的後排英雄中血量比例最低者,沒有後排時取所有活著的英雄中最低者;`self` = 魔王;`allEnemies` = 活著的魔王與小怪)、`getMinionTarget(work) → Unit | null`(活著的英雄中血量比例最低者)。
  - `effects.js` 新增 `interrupt`、`summon`。
  - 事件:`castStart { abilityId, name, hint, total, interruptible, responds, targetIds }`、`castEnd { abilityId, interrupted }`、`abilityUsed { abilityId, name, hint, responds }`(瞬發招式)、`summon { unitIds }`、`enrage { stacks }`。

規則:
- interval 招式:計時器從 `first` 倒數,歸零時開始讀條(`castTime > 0`)或立刻結算(`castTime === 0`),並在那一刻重設為 `every`。讀條期間所有 interval 計時器暫停,魔王不普攻。(例:`first 5`、`castTime 3`、`every 15` → 第 5 秒開始讀條、第 8 秒結算、第 23 秒再次讀條。)
- 讀條的 `remaining` 從開始讀條的下一個 tick 起遞減。
- 同時有多個招式到點時,一次只處理一個,依 `abilities` 陣列順序,其餘留到下一個可用的 tick。
- hpBelow 招式:魔王血量比例第一次低於某門檻時觸發,每個門檻只觸發一次(記在 `firedThresholds`);讀條中則等讀條結束。
- 讀條開始時鎖定 `targetIds`;結算時跳過已倒下的目標。
- 招式結算寫入 `log.abilityUses`。`outcome` 判定:被打斷為 `interrupted`;含 `damage` 效果且每個活著的目標在結算當下都有 `shield`(hp > 0)或 `mitigate` 狀態為 `mitigated`;其餘為 `hit`。
- `interrupt` 效果:目標是魔王、正在讀條、且該招 `interruptible` 時,取消讀條(不結算效果)、產生 `castEnd { interrupted: true }`、為魔王加上 `stagger`(`STAGGER_DURATION` 秒)。其他情況沒有作用。
- `bonusIfCasting`:目標正在讀條時也生效。
- `summon`:建立 `count` 隻小怪,`id` 為 `minion-<nextMinionId>`,`kind: 'minion'`、`row: 'front'`、`mitigation { physical: 0, magic: 0 }`。
- 小怪每 `attackInterval` 普攻 `getMinionTarget`,死因記為 `'minion'`。
- `focus` 指令可指向活著的小怪;集火目標倒下後 `getFocus` 回到魔王。`allEnemies` 技能打到魔王與全部小怪。
- `log.minionSeconds` 每 tick 加上 `dt × 活著的小怪數`。
- 軟狂暴:`time` 到達 `ENRAGE_START` 時 `enrageStacks = 1`,之後每 `ENRAGE_INTERVAL` 秒再加 1(第 240、250、260 秒各一層),魔王(不含小怪)造成的傷害乘 `(1 + enrageStacks × ENRAGE_STEP)`。
- 魔王身上的 `atkUp` 影響普攻與招式傷害;`target: 'allEnemies'` 的 `atkUp` 也套到小怪。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { getFocus } from '../../src/engine/targeting.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });
const ability = (over) => ({ id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 5 },
  castTime: 3, interruptible: false, target: 'currentTarget', responds: ['mitigate'], effects: [{ type: 'damage', power: 3 }], ...over });
const boss = (abilities, over = {}) => bossDef({ abilities, base: { attackInterval: 999 }, ...over });
const tank = (over = {}) => heroDef({ id: 't', role: 'tank', base: { attackInterval: 999 }, ...over });

describe('讀條招式', () => {
  it('first 秒開始讀條,castTime 後結算', () => {
    const r1 = run(battle({ heroes: [tank()], boss: boss([ability()]) }), 5.1);
    expect(r1.state.boss.cast).toMatchObject({ abilityId: 'smash', total: 3 });
    expect(r1.events.find((e) => e.type === 'castStart')).toMatchObject({ name: '重擊', hint: '開護盾', interruptible: false, responds: ['mitigate'] });
    const r2 = run(r1.state, 3.0);
    expect(r2.state.boss.cast).toBeNull();
    expect(r2.state.heroes[0].hp).toBe(1000 - 300);
    expect(r2.state.log.abilityUses).toEqual([expect.objectContaining({ abilityId: 'smash', outcome: 'hit' })]);
  });
  it('結算後每 every 秒再來一次', () => {
    const { state } = run(battle({ heroes: [tank({ base: { hp: 99999, attackInterval: 999 } })], boss: boss([ability()]) }), 40);
    expect(state.log.abilityUses).toHaveLength(2);
  });
  it('目標有護盾或減傷時記為 mitigated', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.5, duration: 4 }] }, { role: 'tank', base: { attackInterval: 999 } });
    const { state } = run(battle({ heroes: [t], boss: boss([ability()]) }), 8.5, { 6: [cast('t')] });
    expect(state.log.abilityUses[0].outcome).toBe('mitigated');
    expect(state.heroes[0].hp).toBe(1000 - 150);
  });
  it('讀條期間魔王不普攻', () => {
    const b = bossDef({ abilities: [ability({ first: 1, effects: [] })], base: { attackInterval: 2.5 } });
    expect(run(battle({ heroes: [tank()], boss: b }), 3.9).state.heroes[0].hp).toBe(1000);
  });
});

describe('打斷', () => {
  const breaker = hero('k', { effects: [{ type: 'interrupt' }] }, { role: 'assassin', base: { attackInterval: 999 } });
  it('可打斷的讀條被取消,不結算效果,並記為 interrupted', () => {
    const b = boss([ability({ id: 'cry', interruptible: true, target: 'self', effects: [{ type: 'status', kind: 'atkUp', value: 0.4, duration: 10 }] })]);
    const { state, events } = run(battle({ heroes: [breaker], boss: b }), 9, { 6: [cast('k')] });
    expect(state.log.abilityUses[0].outcome).toBe('interrupted');
    expect(state.enemies[0].statuses.some((s) => s.kind === 'atkUp')).toBe(false);
    expect(events.some((e) => e.type === 'castEnd' && e.interrupted)).toBe(true);
  });
  it('被打斷後魔王帶有 stagger', () => {
    const b = boss([ability({ interruptible: true })]);
    const { state } = run(battle({ heroes: [breaker], boss: b }), 6.2, { 6: [cast('k')] });
    expect(state.enemies[0].statuses.some((s) => s.kind === 'stagger')).toBe(true);
  });
  it('不可打斷的讀條不受影響;沒在讀條時打斷沒有作用', () => {
    const { state } = run(battle({ heroes: [breaker, tank()], boss: boss([ability()]) }), 8.5, { 6: [cast('k')] });
    expect(state.log.abilityUses[0].outcome).toBe('hit');
    expect(() => step(battle({ heroes: [breaker] }), 0.1, [cast('k')])).not.toThrow();
  });
  it('bonusIfCasting 在目標讀條時生效', () => {
    const stab = hero('k', { effects: [{ type: 'damage', power: 2, bonusIfCasting: 2 }] }, { base: { atk: 50, attackInterval: 999 } });
    const { state } = run(battle({ heroes: [stab], boss: boss([ability({ effects: [] })]) }), 6.2, { 6: [cast('k')] });
    expect(state.enemies[0].hp).toBe(10000 - 200);
  });
});

describe('血量門檻與小怪', () => {
  const summonAbility = ability({ id: 'call', trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] }, castTime: 0, target: 'self',
    responds: ['aoe'], effects: [{ type: 'summon', unitId: 'gob', count: 3 }] });
  const b = boss([summonAbility], { minions: { gob: { name: '小怪', hp: 100, atk: 20, attackInterval: 2, damageType: 'physical' } } });
  const nuker = hero('n', { cooldown: 7, effects: [{ type: 'damage', power: 70 }] }, { base: { atk: 50, attackInterval: 999 } });
  // 一擊把魔王打到 65%,再走 0.2 秒;回傳這段期間的狀態與全部事件
  const opened = (heroes = [nuker], bossDefinition = b) => {
    const first = step(battle({ heroes, boss: bossDefinition }), 0.1, [cast('n')]);
    const rest = run(first.state, 0.2);
    return { state: rest.state, events: [...first.events, ...rest.events] };
  };
  const minions = (state) => state.enemies.filter((e) => e.kind === 'minion');

  it('每個門檻只觸發一次', () => {
    const s1 = opened().state;
    expect(minions(s1)).toHaveLength(3);
    expect(minions(run(s1, 3).state)).toHaveLength(3);
  });
  it('瞬發招式產生 abilityUsed 與 summon 事件', () => {
    const { events } = opened();
    expect(events.find((e) => e.type === 'abilityUsed')).toMatchObject({ abilityId: 'call', responds: ['aoe'] });
    expect(events.find((e) => e.type === 'summon').unitIds).toHaveLength(3);
  });
  it('小怪攻擊血量比例最低的英雄,死因記為 minion', () => {
    const weak = heroDef({ id: 'w', role: 'support', base: { attackInterval: 999 } });
    const s = opened([nuker, weak]).state;
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'w' ? { ...h, hp: 30 } : h)) };
    const { state } = run(hurt, 2.5);
    expect(state.log.deaths[0]).toMatchObject({ heroId: 'w', cause: 'minion' });
  });
  it('可以集火小怪;小怪倒下後回到魔王', () => {
    const s1 = opened().state;
    const minionId = minions(s1)[0].id;
    const s2 = step(s1, 0.1, [{ type: 'focus', enemyId: minionId }]).state;
    expect(getFocus(s2).id).toBe(minionId);
    const killed = { ...s2, enemies: s2.enemies.map((e) => (e.id === minionId ? { ...e, hp: 0, alive: false } : e)) };
    expect(getFocus(killed).id).toBe('boss');
  });
  it('allEnemies 技能同時打到魔王與小怪;bonusVsMinions 只放大對小怪的傷害', () => {
    const aoe = hero('a', { target: 'allEnemies', effects: [{ type: 'damage', power: 1 }] },
      { base: { atk: 50, attackInterval: 999 }, passive: { type: 'bonusVsMinions', mult: 2, name: 'p', desc: '' } });
    const s1 = opened([nuker, aoe]).state;
    const bossHp = s1.enemies[0].hp;
    const s2 = step(s1, 0.1, [cast('a')]).state;
    expect(s2.enemies[0].hp).toBe(bossHp - 50);
    expect(minions(s2).every((e) => !e.alive)).toBe(true);
  });
  it('minionSeconds 累計小怪存活的時間', () => {
    const quiet = boss([summonAbility], { minions: { gob: { name: '小怪', hp: 100, atk: 0, attackInterval: 999, damageType: 'physical' } } });
    expect(run(opened([nuker], quiet).state, 2.0).state.log.minionSeconds).toBeGreaterThan(5);
  });
});

describe('其他', () => {
  it('lowestHpBack 沒有後排時改取活著的英雄中最低者', () => {
    const b = boss([ability({ target: 'lowestHpBack', first: 1, castTime: 0 })]);
    const { state } = run(battle({ heroes: [tank()], boss: b }), 1.2);
    expect(state.heroes[0].hp).toBe(1000 - 300);
  });
  it('軟狂暴:240 秒後魔王傷害逐步提高', () => {
    const sturdy = tank({ base: { hp: 9999999, attackInterval: 999 } });
    const { state, events } = run(battle({ heroes: [sturdy], boss: bossDef({ base: { hp: 9999999 } }) }), 261);
    expect(state.boss.enrageStacks).toBe(3);
    expect(events.some((e) => e.type === 'enrage')).toBe(true);
  });
  it('minHeroHpRatio 記錄最低的血量比例', () => {
    const { state } = run(battle({ heroes: [tank()] , boss: bossDef() }), 2.5);
    expect(state.log.minHeroHpRatio).toBeCloseTo(0.9, 5);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/engine/boss.test.js`
- [ ] **Step 3: 實作** `boss.js`、`resolveAbilityTargets`、`getMinionTarget`、`interrupt` 與 `summon` 效果、小怪行動、`log` 累計,並接進 `step.js` 的第 3、4 步。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/engine`
- [ ] **Step 5: Commit** — `feat: add boss abilities, cast bars, interrupts, minions and battle log`

---

### Task 7: 進階魔王機制(護盾、免疫、反傷、階段、凍結)

第一版的三隻王用不到這些機制,但規格 5.4 節要求引擎支援,以便後續章節只加資料。

**Files:**
- Create: `src/engine/boss-shield.js`
- Modify: `src/engine/effects.js`、`src/engine/damage.js`、`src/engine/boss.js`、`src/engine/statuses.js`、`src/data/validate.js`
- Test: `tests/engine/advanced.test.js`

**Interfaces:**
- Consumes: Task 4–6。
- Produces:
  - `effects.js` 新增 `bossShield`:設定 `state.boss.shield = { hp, max, remaining, onExpire }`,`hp = 魔王 maxHp × percentMaxHp`;產生 `bossShieldUp`。
  - `boss-shield.js`:`absorbWithBossShield(work, amount) → { remaining: number, events }`、`tickBossShield(work, dt) → events`。
  - 事件:`bossShieldBroken`、`bossShieldExpired`、`phase { phase }`。

規則:
- 魔王護盾存在時,對魔王的傷害先扣護盾,超出護盾的部分繼續扣魔王血量。護盾 `hp ≤ 0` 時消失,`log.bossShieldsBroken += 1`。
- 護盾 `remaining` 歸零仍未打破:對所有活著的英雄套用 `onExpire` 效果,護盾消失,`log.bossShieldsExpired += 1`。
- `immune`(帶 `damageType`):該類型的傷害變 0,`damage` 事件帶 `immune: true`。
- `reflect`(`value` 為比例):前排英雄對帶此狀態的目標造成傷害時,自己受到 `dealt × value` 的反彈傷害(受自身減傷影響,死因 `'attack'`)。後排不受影響。
- 階段:`BossDef.phases`(例 `[1, 0.5]`)。魔王血量比例低於 `phases[n]` 時 `boss.phase = n + 1` 並產生 `phase` 事件。招式的 `phase`(預設 1)與目前階段不同時不觸發、計時器不走。沒有 `phases` 的魔王永遠是階段 1,且所有招式都生效。
- `freeze`:小怪被凍結時不行動;魔王被凍結時改為套用 `slow`,`value = BOSS_FREEZE_AS_SLOW`,時間相同。
- `validateBoss` 補上:`phases` 必須遞減且介於 0 與 1;招式的 `phase` 不可超過 `phases.length`;`bossShield` 必須有 `onExpire` 陣列。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { validateBoss } from '../../src/data/validate.js';
import { BOSSES } from '../../src/data/bosses.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], base: { atk: 50, attackInterval: 999 }, ...over });
const ability = (over) => ({ id: 'a', name: 'A', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 0,
  interruptible: false, target: 'self', responds: [], effects: [], ...over });
const boss = (abilities, over = {}) => bossDef({ abilities, base: { attackInterval: 999 }, ...over });
const shieldAbility = ability({ responds: ['burst'], effects: [{ type: 'bossShield', percentMaxHp: 0.05, duration: 8, onExpire: [{ type: 'damage', power: 2 }] }] });

describe('魔王護盾', () => {
  it('護盾先吸收傷害;打破後記錄並產生事件', () => {
    const big = hero('n', { effects: [{ type: 'damage', power: 12 }] });
    const { state, events } = run(battle({ heroes: [big], boss: boss([shieldAbility]) }), 1.3, { 1.2: [cast('n')] });
    expect(state.boss.shield).toBeNull();
    expect(state.enemies[0].hp).toBe(10000 - 100);
    expect(state.log.bossShieldsBroken).toBe(1);
    expect(events.some((e) => e.type === 'bossShieldBroken')).toBe(true);
  });
  it('時限內沒打破:對全體英雄結算懲罰', () => {
    const idle = hero('n', {});
    const { state, events } = run(battle({ heroes: [idle], boss: boss([shieldAbility]) }), 9.5);
    expect(state.log.bossShieldsExpired).toBe(1);
    expect(state.heroes[0].hp).toBe(1000 - 200);
    expect(events.some((e) => e.type === 'bossShieldExpired')).toBe(true);
  });
});

describe('免疫與反傷', () => {
  it('immune 讓指定類型的傷害歸零', () => {
    const b = boss([ability({ effects: [{ type: 'status', kind: 'immune', value: 1, duration: 20, damageType: 'magic' }] })]);
    const m = hero('m', { effects: [{ type: 'damage', power: 2, damageType: 'magic' }] });
    const p = hero('p', { effects: [{ type: 'damage', power: 2 }] });
    const { state } = run(battle({ heroes: [m, p], boss: b }), 1.4, { 1.2: [cast('m')], 1.3: [cast('p')] });
    expect(state.enemies[0].hp).toBe(10000 - 100);
  });
  it('reflect 只反彈前排英雄造成的傷害', () => {
    const b = boss([ability({ effects: [{ type: 'status', kind: 'reflect', value: 0.5, duration: 20 }] })]);
    const front = hero('f', { effects: [{ type: 'damage', power: 2 }] }, { role: 'fighter' });
    const back = hero('m', { effects: [{ type: 'damage', power: 2 }] }, { role: 'mage' });
    const { state } = run(battle({ heroes: [front, back], boss: b }), 1.4, { 1.2: [cast('f')], 1.3: [cast('m')] });
    expect(state.heroes[0].hp).toBe(1000 - 50);
    expect(state.heroes[1].hp).toBe(1000);
  });
});

describe('階段', () => {
  const phased = boss([
    ability({ id: 'p1', effects: [{ type: 'status', kind: 'atkUp', value: 0.1, duration: 99 }] }),
    ability({ id: 'p2', phase: 2, effects: [{ type: 'status', kind: 'haste', value: 0.1, duration: 99 }] }),
  ], { phases: [1, 0.5] });
  it('第二階段的招式在血量低於門檻前不觸發', () => {
    const { state } = run(battle({ heroes: [hero('n', {})], boss: phased }), 5);
    expect(state.boss.phase).toBe(1);
    expect(state.log.abilityUses.map((u) => u.abilityId)).toEqual(['p1']);
  });
  it('血量低於門檻後進入第二階段並產生事件', () => {
    const big = hero('n', { effects: [{ type: 'damage', power: 120 }] });
    const { state, events } = run(battle({ heroes: [big], boss: phased }), 6, { 2: [cast('n')] });
    expect(state.boss.phase).toBe(2);
    expect(events.some((e) => e.type === 'phase' && e.phase === 2)).toBe(true);
    expect(state.log.abilityUses.map((u) => u.abilityId)).toContain('p2');
  });
});

describe('凍結', () => {
  const freezer = hero('z', { target: 'allEnemies', effects: [{ type: 'status', kind: 'freeze', value: 0, duration: 3 }] });
  it('魔王被凍結時改為緩速', () => {
    const { state } = step(battle({ heroes: [freezer] }), 0.1, [cast('z')]);
    expect(state.enemies[0].statuses.map((s) => s.kind)).toEqual(['slow']);
    expect(state.enemies[0].statuses[0].value).toBe(0.5);
  });
  it('小怪被凍結時不攻擊', () => {
    const b = boss([ability({ effects: [{ type: 'summon', unitId: 'gob', count: 1 }] })],
      { minions: { gob: { name: 'g', hp: 100, atk: 20, attackInterval: 1, damageType: 'physical' } } });
    const { state } = run(battle({ heroes: [freezer], boss: b }), 3.5, { 1.2: [cast('z')] });
    expect(state.heroes[0].hp).toBe(1000);
  });
});

describe('validateBoss 的階段與護盾檢查', () => {
  const ids = ['forest-guardian', 'frost-queen'];
  it('phases 不是遞減時回報錯誤', () => {
    const b = { ...structuredClone(BOSSES[0]), phases: [0.5, 1] };
    expect(validateBoss(b, ids)).not.toEqual([]);
  });
  it('招式的 phase 超過階段數時回報錯誤', () => {
    const b = structuredClone(BOSSES[0]); b.phases = [1, 0.5]; b.abilities[0].phase = 3;
    expect(validateBoss(b, ids)).not.toEqual([]);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/engine/advanced.test.js`
- [ ] **Step 3: 實作**
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/engine tests/data`
- [ ] **Step 5: Commit** — `feat: add boss shield, immunity, reflect, phases and freeze`

---

### Task 8: 選隊、屬性、星數與成長入帳

**Files:**
- Create: `src/game/party.js`、`src/game/stars.js`、`src/game/progression.js`、`src/save/schema.js`(本任務只建立 `createNewSave` 與 `SAVE_VERSION`,`sanitizeSave` 在 Task 10)
- Test: `tests/game/party.test.js`、`tests/game/stars.test.js`、`tests/game/progression.test.js`

**Interfaces:**
- Consumes: Task 2、3 的資料與常數;Task 4 的 `createBattle` 設定形狀與 `BattleResult`。
- Produces:
  - `schema.js`:`SAVE_VERSION = 1`、`createNewSave(now: number) → Save`(起始英雄 `unlocked: true`,其餘 `false`;`teamLevel 1`、`xp 0`、`skillPoints 0`;所有魔王 `{ cleared: false, stars: [false, false, false], lossStreak: 0, attempts: 0 }`;`features.skillUpgrade false`;`lastParty null`;`settings { speed: 1, autoCast: false }`;`lastExportAt null`、`dirtySinceExport false`)。
  - `party.js`:
    - `PARTY_SIZE = 5`
    - `validateParty(save, partyIds) → { ok: true } | { ok: false, reason: 'size'|'duplicate'|'locked'|'unknown' }`
    - `roleDistribution(partyIds) → { tank, fighter, assassin, mage, marksman, support }`(數量)
    - `partyCoverage(partyIds, bossDef) → { missingRequired: string[] }`
    - `heroStatsAtLevel(heroDef, level) → { maxHp, atk }`(`Math.round(base × (1 + GROWTH_PER_LEVEL × (level − 1)))`)
    - `usableLastParty(save) → string[] | null`(`lastParty` 通過 `validateParty` 才回傳,否則 `null`)
    - `buildBattleConfig({ save, bossId, partyIds, inspireStacks, seed }) → config`(`maxHp` 與 `atk` 再乘 `(1 + INSPIRE_PER_STACK × inspireStacks)` 後取整)
  - `stars.js`:`evaluateStars(result: BattleResult, bossDef) → [boolean, boolean, boolean]`。輸了全為 `false`。star1 = 贏;star2 = 贏且 `heroesDowned === 0`;star3 = 贏且符合 `bossDef.star3`(`allAbilityUsesCountered`:該招每一次的 `outcome` 都等於指定值,一次都沒放也算達成;`minHeroHpRatioAtLeast`:`log.minHeroHpRatio ≥ threshold`)。
  - `progression.js`:
    - `xpToNext(level) → number`
    - `levelCap(save) → number`(`CHAPTER_LEVEL_CAPS[已通關的章節王數量]`,超出陣列時取最後一個)
    - `isBossUnlocked(save, bossId) → boolean`(第一隻一律開放;其餘要前一隻 `cleared`)
    - `inspireStacksFor(lossStreak) → number`(`clamp(lossStreak − ASSIST_LOSS_STREAK + 1, 0, INSPIRE_MAX_STACKS)`)
    - `assistsOffered(lossStreak) → boolean`(`lossStreak ≥ ASSIST_LOSS_STREAK`)
    - `applyBattleResult(save, bossDef, result, stars, now) → { save, summary }`,`summary = { xpGained, levelsGained, newStarCount, skillPointsGained, firstClear, unlockedHeroes: string[], unlockedFeatures: string[], levelCapLifted: boolean }`
    - `upgradeSkill(save, heroId, skillIndex) → { ok: true, save } | { ok: false, reason: 'locked'|'maxLevel'|'points'|'unknown' }`。檢查順序:英雄不存在或 `skillIndex` 不是 0、1 → `unknown`;功能未開放或英雄未解鎖 → `locked`;已滿級 → `maxLevel`;點數不足 → `points`。成功時 `dirtySinceExport = true`。

`applyBattleResult` 規則:
- `attempts += 1`;`lastParty = result.partyIds`;`updatedAt = now`;`dirtySinceExport = true`。
- 贏:經驗 = `rewards.xp`;`lossStreak = 0`;`cleared = true`;星數與既有的逐顆取 OR;每顆新拿到的星給 `STAR_SKILL_POINTS`;首次通關另給 `rewards.skillPoints`,並套用 `unlockHero`、`unlockFeature`。
- 輸:經驗 = `Math.floor(rewards.xp × LOSS_XP_RATIO)`;`lossStreak += 1`。
- 升級:經驗累加後依 `xpToNext` 逐級升;達到 `levelCap`(以入帳後的通關狀態計算)時停止升級,`xp` 封頂在 `xpToNext(level) − 1`。

- [ ] **Step 1: 寫失敗的測試**

```js
// tests/game/party.test.js
import { describe, it, expect } from 'vitest';
import * as party from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { GROWTH_PER_LEVEL, INSPIRE_PER_STACK } from '../../src/data/progression.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const save = () => createNewSave(0);

describe('validateParty', () => {
  it('5 隻已解鎖且不重複的英雄合格', () => { expect(party.validateParty(save(), starters)).toEqual({ ok: true }); });
  it.each([
    ['size', starters.slice(0, 4)],
    ['size', [...starters, 'dawn-priest']],
    ['duplicate', ['shield-knight', 'shield-knight', 'star-mage', 'gale-ranger', 'shadow-blade']],
    ['locked', ['frost-queen', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade']],
    ['unknown', ['nobody', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade']],
  ])('%s', (reason, ids) => { expect(party.validateParty(save(), ids)).toEqual({ ok: false, reason }); });
  it('不是陣列時回報 size', () => { expect(party.validateParty(save(), null)).toEqual({ ok: false, reason: 'size' }); });
});

describe('其他', () => {
  it('roleDistribution 統計各職業數量', () => {
    expect(party.roleDistribution(starters)).toEqual({ tank: 1, fighter: 1, assassin: 1, mage: 1, marksman: 1, support: 0 });
  });
  it('partyCoverage 找出缺少的必備應對', () => {
    const noHealer = party.partyCoverage(starters, BOSS_BY_ID['spore-king']);
    expect(noHealer.missingRequired).toEqual(['heal']);
    const withHealer = party.partyCoverage([...starters.slice(0, 4), 'dawn-priest'], BOSS_BY_ID['spore-king']);
    expect(withHealer.missingRequired).toEqual([]);
  });
  it('heroStatsAtLevel:1 級等於基礎值,等級越高越強', () => {
    const def = HERO_BY_ID['shield-knight'];
    expect(party.heroStatsAtLevel(def, 1)).toEqual({ maxHp: def.base.hp, atk: def.base.atk });
    expect(party.heroStatsAtLevel(def, 5).maxHp).toBe(Math.round(def.base.hp * (1 + GROWTH_PER_LEVEL * 4)));
  });
  it('usableLastParty:失效的隊伍回傳 null', () => {
    expect(party.usableLastParty({ ...save(), lastParty: starters })).toEqual(starters);
    expect(party.usableLastParty({ ...save(), lastParty: ['frost-queen', ...starters.slice(1)] })).toBeNull();
    expect(party.usableLastParty(save())).toBeNull();
  });
  it('buildBattleConfig:鼓舞層數放大血量與攻擊', () => {
    const base = party.buildBattleConfig({ save: save(), bossId: 'stone-golem', partyIds: starters, inspireStacks: 0, seed: 1 });
    const boosted = party.buildBattleConfig({ save: save(), bossId: 'stone-golem', partyIds: starters, inspireStacks: 2, seed: 1 });
    expect(base.heroes).toHaveLength(5);
    expect(base.boss.id).toBe('stone-golem');
    const factor = 1 + INSPIRE_PER_STACK * 2;
    expect(boosted.heroes[0].maxHp).toBe(Math.round(base.heroes[0].maxHp * factor));
    expect(boosted.heroes[0].atk).toBe(Math.round(base.heroes[0].atk * factor));
  });
});
```

```js
// tests/game/stars.test.js
import { describe, it, expect } from 'vitest';
import { evaluateStars } from '../../src/game/stars.js';

const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 1, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over = {}) => ({ bossId: 'b', outcome: 'win', duration: 100, heroesDowned: 0, partyIds: [], log: log(), ...over });
const countered = { star3: { type: 'allAbilityUsesCountered', abilityId: 'smash', outcome: 'mitigated', label: '' } };
const ratio = { star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '' } };

describe('evaluateStars', () => {
  it('輸了沒有星', () => { expect(evaluateStars(result({ outcome: 'lose' }), countered)).toEqual([false, false, false]); });
  it('有英雄倒下就沒有第二顆', () => { expect(evaluateStars(result({ heroesDowned: 1 }), countered)[1]).toBe(false); });
  it('每次都擋住才有第三顆;一次都沒放也算', () => {
    const use = (outcome) => ({ abilityId: 'smash', time: 1, outcome });
    expect(evaluateStars(result({ log: log({ abilityUses: [use('mitigated'), use('mitigated')] }) }), countered)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ abilityUses: [use('mitigated'), use('hit')] }) }), countered)[2]).toBe(false);
    expect(evaluateStars(result(), countered)[2]).toBe(true);
  });
  it('其他招式的結果不影響第三顆', () => {
    const uses = [{ abilityId: 'other', time: 1, outcome: 'hit' }];
    expect(evaluateStars(result({ log: log({ abilityUses: uses }) }), countered)[2]).toBe(true);
  });
  it('最低血量比例門檻', () => {
    expect(evaluateStars(result({ log: log({ minHeroHpRatio: 0.3 }) }), ratio)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ minHeroHpRatio: 0.29 }) }), ratio)[2]).toBe(false);
  });
});
```

```js
// tests/game/progression.test.js
import { describe, it, expect } from 'vitest';
import * as prog from '../../src/game/progression.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { CHAPTER_LEVEL_CAPS, LOSS_XP_RATIO, STAR_SKILL_POINTS } from '../../src/data/progression.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const golem = BOSS_BY_ID['stone-golem'];
const chief = BOSS_BY_ID['goblin-chief'];
const win = (bossId) => ({ bossId, outcome: 'win', duration: 100, heroesDowned: 0, partyIds: starters, log: {} });
const lose = (bossId) => ({ ...win(bossId), outcome: 'lose' });
const apply = (save, boss, result, stars = [true, false, false]) => prog.applyBattleResult(save, boss, result, stars, 1000);

describe('applyBattleResult', () => {
  it('首次通關:解鎖英雄與功能、給技能點、記星數、重設連敗', () => {
    const start = { ...createNewSave(0) };
    start.bosses = { ...start.bosses, 'stone-golem': { ...start.bosses['stone-golem'], lossStreak: 4 } };
    const { save, summary } = apply(start, golem, win('stone-golem'), [true, true, false]);
    expect(summary).toMatchObject({ firstClear: true, newStarCount: 2, unlockedHeroes: ['forest-guardian'], unlockedFeatures: ['skillUpgrade'] });
    expect(summary.skillPointsGained).toBe(golem.rewards.skillPoints + 2 * STAR_SKILL_POINTS);
    expect(save.heroes['forest-guardian'].unlocked).toBe(true);
    expect(save.features.skillUpgrade).toBe(true);
    expect(save.bosses['stone-golem']).toMatchObject({ cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 1 });
    expect(save.lastParty).toEqual(starters);
    expect(save.dirtySinceExport).toBe(true);
    expect(save.updatedAt).toBe(1000);
  });
  it('重打:只有新拿到的星給技能點,不重複解鎖', () => {
    const first = apply(createNewSave(0), golem, win('stone-golem'), [true, false, false]).save;
    const { save, summary } = apply(first, golem, win('stone-golem'), [true, false, true]);
    expect(summary).toMatchObject({ firstClear: false, newStarCount: 1, skillPointsGained: STAR_SKILL_POINTS, unlockedHeroes: [] });
    expect(save.bosses['stone-golem'].stars).toEqual([true, false, true]);
  });
  it('輸了拿部分經驗、連敗加一、不通關', () => {
    const { save, summary } = apply(createNewSave(0), golem, lose('stone-golem'), [false, false, false]);
    expect(summary.xpGained).toBe(Math.floor(golem.rewards.xp * LOSS_XP_RATIO));
    expect(save.bosses['stone-golem']).toMatchObject({ cleared: false, lossStreak: 1, attempts: 1 });
  });
  it('經驗足夠時連升多級', () => {
    const rich = { ...golem, rewards: { ...golem.rewards, xp: prog.xpToNext(1) + prog.xpToNext(2) + 5 } };
    const { save, summary } = apply(createNewSave(0), rich, win('stone-golem'));
    expect(save.teamLevel).toBe(3);
    expect(save.xp).toBe(5);
    expect(summary.levelsGained).toBe(2);
  });
  it('達到章節等級上限後不再升級', () => {
    const capped = { ...createNewSave(0), teamLevel: CHAPTER_LEVEL_CAPS[0], xp: 0 };
    const huge = { ...golem, rewards: { ...golem.rewards, xp: 999999 } };
    const { save } = apply(capped, huge, win('stone-golem'));
    expect(save.teamLevel).toBe(CHAPTER_LEVEL_CAPS[0]);
    expect(save.xp).toBe(prog.xpToNext(CHAPTER_LEVEL_CAPS[0]) - 1);
  });
  it('打贏章節王後等級上限提高', () => {
    const before = createNewSave(0);
    expect(prog.levelCap(before)).toBe(CHAPTER_LEVEL_CAPS[0]);
    const { save, summary } = apply(before, chief, win('goblin-chief'));
    expect(prog.levelCap(save)).toBe(CHAPTER_LEVEL_CAPS[1]);
    expect(summary.levelCapLifted).toBe(true);
  });
  it('不修改傳入的存檔', () => {
    const start = createNewSave(0); const copy = structuredClone(start);
    apply(start, golem, win('stone-golem'));
    expect(start).toEqual(copy);
  });
});

describe('關卡解鎖與輔助', () => {
  it('第一隻一律開放,其餘要打贏前一隻', () => {
    const s0 = createNewSave(0);
    expect(prog.isBossUnlocked(s0, 'stone-golem')).toBe(true);
    expect(prog.isBossUnlocked(s0, 'spore-king')).toBe(false);
    expect(prog.isBossUnlocked(apply(s0, golem, win('stone-golem')).save, 'spore-king')).toBe(true);
    expect(prog.isBossUnlocked(s0, 'nobody')).toBe(false);
  });
  it('連輸 3 場開放輔助;鼓舞依連敗疊到 3 層', () => {
    expect([2, 3].map(prog.assistsOffered)).toEqual([false, true]);
    expect([0, 2, 3, 4, 5, 9].map(prog.inspireStacksFor)).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe('upgradeSkill', () => {
  const ready = () => ({ ...createNewSave(0), skillPoints: 3, features: { skillUpgrade: true } });
  it('扣點並升一級', () => {
    const r = prog.upgradeSkill(ready(), 'shield-knight', 0);
    expect(r.ok).toBe(true);
    expect(r.save.heroes['shield-knight'].skillLevels).toEqual([2, 1]);
    expect(r.save.skillPoints).toBe(2);
    expect(r.save.dirtySinceExport).toBe(true);
  });
  it.each([
    ['locked', (s) => ({ ...s, features: { skillUpgrade: false } }), 'shield-knight', 0],
    ['locked', (s) => s, 'frost-queen', 0],
    ['points', (s) => ({ ...s, skillPoints: 0 }), 'shield-knight', 0],
    ['unknown', (s) => s, 'nobody', 0],
    ['unknown', (s) => s, 'shield-knight', 2],
  ])('%s', (reason, tweak, heroId, idx) => {
    expect(prog.upgradeSkill(tweak(ready()), heroId, idx)).toEqual({ ok: false, reason });
  });
  it('已滿級回報 maxLevel', () => {
    const s = ready();
    const maxed = { ...s, skillPoints: 9, heroes: { ...s.heroes, 'shield-knight': { unlocked: true, skillLevels: [3, 1] } } };
    expect(prog.upgradeSkill(maxed, 'shield-knight', 0)).toEqual({ ok: false, reason: 'maxLevel' });
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/game`
- [ ] **Step 3: 實作** `schema.js`(`SAVE_VERSION`、`createNewSave`)、`party.js`、`stars.js`、`progression.js`
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/game`
- [ ] **Step 5: Commit** — `feat: add party rules, star evaluation and progression`

---

### Task 9: 技能提醒、輔助施放與失敗建議

**Files:**
- Create: `src/game/coach.js`、`src/game/assist.js`、`src/game/advice.js`
- Test: `tests/game/coach.test.js`、`tests/game/assist.test.js`、`tests/game/advice.test.js`

**Interfaces:**
- Consumes: `BattleState`、`BattleResult`、`resolveSkill`、`RESPONSE_LABEL`、fixtures。
- Produces:
  - `coach.js`:
    - `COACH_HP_DANGER = 0.35`
    - `getNeeds(state) → string[]`:目前需要的應對類別,依優先順序:魔王正在讀條 → 該招的 `responds`;有英雄血量比例低於 `COACH_HP_DANGER` → `'heal'`;有活著的小怪 → `'aoe'`;魔王護盾存在 → `'burst'`;有英雄帶可解除的狀態 → `'cleanse'`。去除重複。
    - `getResponseSkills(state) → [{ heroId, skillIndex }]`:所有活著的英雄中,冷卻為 0 且 `responds` 與 `getNeeds` 有交集的技能(供按鈕發亮)。
    - `getCoachPrompt(state) → { heroId, skillIndex, need, text } | null`:依 `getNeeds` 的順序找第一個有可用技能的類別,同類別取隊伍順序在前的英雄、小招優先於大招。`text` 格式為 `現在按${英雄名}的【${技能名}】!`。都沒有時回傳 `null`。
  - `assist.js`:`getAutoCastCommands(state) → Command[]`:每隻活著的英雄,若小招 `auto === true` 且冷卻為 0,產生一個 `cast` 指令。
  - `advice.js`:`getFailureAdvice(result: BattleResult, bossDef, partyDefs: HeroDef[]) → string`。

`getFailureAdvice` 規則(依序取第一個符合的):
1. 最後一筆 `deaths` 之前(沒有 `deaths` 時看全部),有某個**有讀條**(`castTime > 0`)且 `responds` 不為空的招式,其 `abilityUses` 出現 `outcome === 'hit'` → 取 `hit` 次數最多的那一招,取它第一次 `hit` 的時間 `t`(四捨五入到整數秒),應對類別取該招 `responds` 的第一項:
   - 隊上有英雄的技能能應對 → `第 ${t} 秒的【${招式名}】沒有被${RESPONSE_LABEL[類別]}。試著把${英雄名}的【${技能名}】留到讀條出現再用!`
   - 隊上沒有人能應對 → `這隻王的【${招式名}】需要${RESPONSE_LABEL[類別]}。換一隻會${RESPONSE_LABEL[類別]}的英雄上場吧!`
2. `log.bossShieldsExpired > 0` → `魔王的護盾沒有及時打破。護盾出現時把大招一起放出來!`
3. `log.minionSeconds > 30` → `小怪留在場上太久了。用範圍技能快點清掉牠們!`
4. `deaths` 至少有一筆,其中死因為 `'dot'` 或 `'attack'` 的佔半數以上,且隊上沒有 `responds` 含 `heal` 的技能 → `隊伍的補血不夠。帶一隻會治療的英雄試試看!`
5. 其他 → `差一點點!再試一次,或先去升級技能。`

- [ ] **Step 1: 寫失敗的測試**

```js
// tests/game/coach.test.js
import { describe, it, expect } from 'vitest';
import { getNeeds, getResponseSkills, getCoachPrompt } from '../../src/game/coach.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'self', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, name, small, ult, over = {}) => heroDef({ id, name, skills: [skill(small), skill({ cooldown: 20, ...ult })], base: { attackInterval: 999 }, ...over });
const smash = { id: 'smash', name: '重擊', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 3,
  interruptible: false, target: 'currentTarget', responds: ['mitigate'], effects: [{ type: 'damage', power: 1 }] };
const casting = (heroes) => run(battle({ heroes, boss: bossDef({ abilities: [smash], base: { attackInterval: 999 } }) }), 1.2).state;
const knight = hero('k', '騎士', { name: '聖盾', responds: ['mitigate'] }, { name: '結界', responds: ['mitigate'] }, { role: 'tank' });
const priest = hero('p', '祭司', { name: '治癒', responds: ['heal'] }, {}, { role: 'support' });

describe('getNeeds', () => {
  it('平靜時沒有需求', () => { expect(getNeeds(battle({ heroes: [knight] }))).toEqual([]); });
  it('讀條時取該招的 responds', () => { expect(getNeeds(casting([knight]))).toEqual(['mitigate']); });
  it('有英雄血量危險時需要 heal,排在讀條之後', () => {
    const s = casting([knight, priest]);
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'k' ? { ...h, hp: 100 } : h)) };
    expect(getNeeds(hurt)).toEqual(['mitigate', 'heal']);
  });
});

describe('getCoachPrompt', () => {
  it('讀條時提示能應對的技能,小招優先', () => {
    expect(getCoachPrompt(casting([knight]))).toEqual({ heroId: 'k', skillIndex: 0, need: 'mitigate', text: '現在按騎士的【聖盾】!' });
  });
  it('小招冷卻中改提示大招', () => {
    const s = casting([knight]);
    const cooling = { ...s, heroes: s.heroes.map((h) => ({ ...h, cooldowns: [5, 0] })) };
    expect(getCoachPrompt(cooling)).toMatchObject({ skillIndex: 1, text: '現在按騎士的【結界】!' });
  });
  it('最優先的需求沒人能應對時,提示下一個需求', () => {
    const s = casting([priest, heroDef({ id: 'x', role: 'tank', base: { attackInterval: 999 } })]);
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'x' ? { ...h, hp: 100 } : h)) };
    expect(getCoachPrompt(hurt)).toMatchObject({ heroId: 'p', need: 'heal' });
  });
  it('沒有需求、沒有可用技能、能應對的英雄已倒下時,回傳 null', () => {
    expect(getCoachPrompt(battle({ heroes: [knight] }))).toBeNull();
    const s = casting([knight]);
    expect(getCoachPrompt({ ...s, heroes: s.heroes.map((h) => ({ ...h, cooldowns: [5, 5] })) })).toBeNull();
    expect(getCoachPrompt({ ...s, heroes: s.heroes.map((h) => ({ ...h, hp: 0, alive: false })) })).toBeNull();
  });
});

describe('getResponseSkills', () => {
  it('列出所有可用且對得上需求的技能', () => {
    expect(getResponseSkills(casting([knight, priest]))).toEqual([{ heroId: 'k', skillIndex: 0 }, { heroId: 'k', skillIndex: 1 }]);
  });
});
```

```js
// tests/game/assist.test.js
import { describe, it, expect } from 'vitest';
import { getAutoCastCommands } from '../../src/game/assist.js';
import { heroDef, battle } from '../fixtures.js';

const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, auto) => heroDef({ id, skills: [skill({ auto }), skill({ cooldown: 20 })] });

describe('getAutoCastCommands', () => {
  it('只自動施放 auto 的小招', () => {
    const s = battle({ heroes: [hero('a', true), hero('b', false)] });
    expect(getAutoCastCommands(s)).toEqual([{ type: 'cast', heroId: 'a', skillIndex: 0 }]);
  });
  it('冷卻中或英雄倒下時不施放', () => {
    const s = battle({ heroes: [hero('a', true), hero('c', true)] });
    const mixed = { ...s, heroes: [{ ...s.heroes[0], cooldowns: [3, 0] }, { ...s.heroes[1], hp: 0, alive: false }] };
    expect(getAutoCastCommands(mixed)).toEqual([]);
  });
});
```

```js
// tests/game/advice.test.js
import { describe, it, expect } from 'vitest';
import { getFailureAdvice } from '../../src/game/advice.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';

const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 0, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over) => ({ bossId: 'x', outcome: 'lose', duration: 60, heroesDowned: 5, partyIds: [], log: log(over) });
const defs = (...ids) => ids.map((id) => HERO_BY_ID[id]);
const chief = BOSS_BY_ID['goblin-chief'];
const cry = (time, outcome) => ({ abilityId: 'war-cry', time, outcome });
const death = (time, cause) => ({ heroId: 'h', time, cause });

describe('getFailureAdvice', () => {
  it('關鍵招式沒被應對,且隊上有人能應對:點出時間、招式與該留的技能', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10.2, 'hit'), cry(26, 'hit')], deaths: [death(40, 'attack')] }), chief, defs('shadow-blade', 'shield-knight'));
    expect(text).toContain('第 10 秒');
    expect(text).toContain('【狂暴戰吼】');
    expect(text).toContain('暗影刀客');
    expect(text).toContain('【瞬步斷法】');
  });
  it('隊上沒人能應對:建議換英雄', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10, 'hit')], deaths: [death(40, 'attack')] }), chief, defs('shield-knight', 'star-mage'));
    expect(text).toContain('打斷');
    expect(text).toContain('換');
  });
  it('招式都有應對時不怪罪招式', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10, 'interrupted')], minionSeconds: 60, deaths: [death(40, 'minion')] }), chief, defs('shadow-blade'));
    expect(text).toContain('小怪');
  });
  it('護盾沒打破', () => {
    expect(getFailureAdvice(result({ bossShieldsExpired: 1, deaths: [death(40, 'attack')] }), chief, defs('shadow-blade'))).toContain('護盾');
  });
  it('被磨死且沒有補師:建議帶治療', () => {
    const text = getFailureAdvice(result({ deaths: [death(30, 'dot'), death(40, 'attack')] }), chief, defs('shield-knight', 'star-mage'));
    expect(text).toContain('治療');
  });
  it('其他情況給通用鼓勵,而且一定回傳非空字串', () => {
    expect(getFailureAdvice(result({}), chief, [])).toContain('再試一次');
    expect(getFailureAdvice(result({ deaths: [death(30, 'dot')] }), chief, defs('dawn-priest')).length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/game`
- [ ] **Step 3: 實作** `coach.js`、`assist.js`、`advice.js`
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/game`
- [ ] **Step 5: Commit** — `feat: add skill coach, auto-cast assist and failure advice`

---

### Task 10: 存檔(sanitize、存檔位、存檔碼、備份提醒)

**Files:**
- Modify: `src/save/schema.js`(新增 `sanitizeSave`)
- Create: `src/save/storage.js`、`src/save/code.js`
- Test: `tests/save/schema.test.js`、`tests/save/storage.test.js`、`tests/save/code.test.js`

**Interfaces:**
- Consumes: Task 8 的 `createNewSave`、`SAVE_VERSION`;`HEROES`、`BOSSES`、`CHAPTER_LEVEL_CAPS`、`SKILL_MAX_LEVEL`、`BACKUP_REMIND_MS`;`xpToNext`。
- Produces:
  - `sanitizeSave(raw: unknown, now: number) → { ok: true, save } | { ok: false, reason: 'invalid'|'version' }`
  - `storage.js`:`SLOT_COUNT = 3`、`createStorage(backend?) → { available: boolean, loadSlot(n) → { status: 'empty' } | { status: 'ok', save } | { status: 'corrupt' }, saveSlot(n, save) → { ok: boolean }, deleteSlot(n) → { ok: boolean } }`。`backend` 預設取 `globalThis.localStorage`(取用時包在 try/catch 內);key 為 `vpbr.save.<n>`,`n` 為 1–3。
  - `code.js`:`MAX_CODE_LENGTH = 20000`、`exportCode(save) → string`、`importCode(text, now) → { ok: true, save } | { ok: false, reason: 'format'|'checksum'|'version'|'invalid'|'tooLong' }`、`shouldRemindBackup(save, now) → boolean`、`IMPORT_ERROR_TEXT: { [reason]: string }`。

`sanitizeSave` 規則:
- `raw` 不是一般物件 → `invalid`。`version` 不是數字 → `invalid`;大於 `SAVE_VERSION` → `version`。
- 以 `createNewSave(now)` 為底,只從 `raw` 讀取已知欄位,逐欄檢查型別,不合格的欄位用預設值。**不使用** 物件展開或 `Object.assign` 把 `raw` 整包併入;讀取巢狀內容時用 `Object.hasOwn`,確保 `__proto__`、`constructor` 這類 key 不會進到結果裡。
- `teamLevel`:整數,夾在 1 到 `CHAPTER_LEVEL_CAPS` 的最大值;`xp`:整數,夾在 0 到 `xpToNext(teamLevel) − 1`;`skillPoints`:整數,夾在 0 到 999。
- `heroes`:只保留 `HEROES` 裡有的 id;`skillLevels` 每格夾在 1 到 `SKILL_MAX_LEVEL`;起始英雄一律 `unlocked: true`。
- `bosses`:只保留 `BOSSES` 裡有的 id;`stars` 必須是 3 個布林,否則全 `false`;`lossStreak`、`attempts` 為非負整數(上限 9999)。
- `lastParty`:必須是 5 個已知的英雄 id 字串,否則 `null`。
- `settings.speed` 只能是 1 或 1.5;`autoCast` 必須是布林。
- 時間欄位必須是有限的非負數,否則用 `now`(`lastExportAt` 不合格時為 `null`)。

存檔碼格式:`VPBR1.<payload>.<checksum>`。`payload` 是存檔 JSON 以 UTF-8 編碼後的 base64url(無 `=`);`checksum` 是對 `payload` 字串做 FNV-1a 32 位元後的 8 位小寫十六進位。`importCode` 先去掉頭尾空白;長度超過 `MAX_CODE_LENGTH` → `tooLong`;不是三段或前綴不對 → `format`;checksum 不符 → `checksum`;base64 或 JSON 解不開 → `format`;其後交給 `sanitizeSave`。

`IMPORT_ERROR_TEXT`:`format`「存檔碼的格式不對,請確認有完整複製。」、`checksum`「存檔碼好像少了或打錯了幾個字,請重新複製一次。」、`version`「這個存檔碼來自比較新的遊戲版本,請先更新遊戲。」、`invalid`「這個存檔碼的內容無法使用。」、`tooLong`「存檔碼太長了,請確認貼上的內容。」

`shouldRemindBackup`:`save.dirtySinceExport === true` 且 `now − (save.lastExportAt ?? save.createdAt) > BACKUP_REMIND_MS`。

- [ ] **Step 1: 寫失敗的測試**

```js
// tests/save/schema.test.js
import { describe, it, expect } from 'vitest';
import { createNewSave, sanitizeSave, SAVE_VERSION } from '../../src/save/schema.js';
import { CHAPTER_LEVEL_CAPS } from '../../src/data/progression.js';

const fresh = () => createNewSave(100);
const clean = (raw) => sanitizeSave(raw, 500);

describe('sanitizeSave', () => {
  it('合格的存檔原樣通過', () => { expect(clean(fresh())).toEqual({ ok: true, save: fresh() }); });
  it.each([[null], [undefined], [42], ['text'], [[]], [{}], [{ version: 'one' }]])('%j 不合格', (raw) => {
    expect(clean(raw)).toEqual({ ok: false, reason: 'invalid' });
  });
  it('版本比目前新時拒絕', () => {
    expect(clean({ ...fresh(), version: SAVE_VERSION + 1 })).toEqual({ ok: false, reason: 'version' });
  });
  it('缺少的欄位補預設值', () => {
    const { save } = clean({ version: 1, teamLevel: 4 });
    expect(save.teamLevel).toBe(4);
    expect(save.heroes['shield-knight']).toEqual({ unlocked: true, skillLevels: [1, 1] });
    expect(save.bosses['stone-golem'].stars).toEqual([false, false, false]);
    expect(save.settings).toEqual({ speed: 1, autoCast: false });
  });
  it('數值被夾回合理範圍', () => {
    const raw = { ...fresh(), teamLevel: 9999, xp: -5, skillPoints: 1e9 };
    raw.heroes = { ...raw.heroes, 'shield-knight': { unlocked: true, skillLevels: [99, 0] } };
    const { save } = clean(raw);
    expect(save.teamLevel).toBe(Math.max(...CHAPTER_LEVEL_CAPS));
    expect(save.xp).toBe(0);
    expect(save.skillPoints).toBe(999);
    expect(save.heroes['shield-knight'].skillLevels).toEqual([3, 1]);
  });
  it('型別不對的欄位用預設值', () => {
    const raw = { ...fresh(), teamLevel: '5', skillPoints: NaN, settings: { speed: 3, autoCast: 'yes' }, lastParty: 'abc', createdAt: 'x' };
    const { save } = clean(raw);
    expect(save.teamLevel).toBe(1);
    expect(save.skillPoints).toBe(0);
    expect(save.settings).toEqual({ speed: 1, autoCast: false });
    expect(save.lastParty).toBeNull();
    expect(save.createdAt).toBe(500);
  });
  it('丟掉不認得的英雄與魔王,起始英雄一律解鎖', () => {
    const raw = fresh();
    raw.heroes = { ...raw.heroes, hacker: { unlocked: true, skillLevels: [3, 3] }, 'shield-knight': { unlocked: false, skillLevels: [1, 1] } };
    raw.bosses = { ...raw.bosses, 'secret-boss': { cleared: true, stars: [true, true, true], lossStreak: 0, attempts: 1 } };
    const { save } = clean(raw);
    expect(save.heroes.hacker).toBeUndefined();
    expect(save.bosses['secret-boss']).toBeUndefined();
    expect(save.heroes['shield-knight'].unlocked).toBe(true);
  });
  it('含不認得英雄的 lastParty 清為 null;stars 形狀不對時全為 false', () => {
    const raw = { ...fresh(), lastParty: ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'nobody'] };
    raw.bosses = { ...raw.bosses, 'stone-golem': { cleared: true, stars: [true, 'yes'], lossStreak: -3, attempts: 2.5 } };
    const { save } = clean(raw);
    expect(save.lastParty).toBeNull();
    expect(save.bosses['stone-golem']).toEqual({ cleared: true, stars: [false, false, false], lossStreak: 0, attempts: 0 });
  });
  it('__proto__ 與 constructor 不會污染結果', () => {
    const raw = JSON.parse('{"version":1,"__proto__":{"polluted":true},"heroes":{"__proto__":{"unlocked":true},"constructor":{"unlocked":true}}}');
    const { ok, save } = clean(raw);
    expect(ok).toBe(true);
    expect(save.polluted).toBeUndefined();
    expect({}.polluted).toBeUndefined();
    expect(Object.hasOwn(save.heroes, 'constructor')).toBe(false);
    expect(Object.keys(save.heroes)).toHaveLength(8);
  });
});
```

```js
// tests/save/storage.test.js
import { describe, it, expect } from 'vitest';
import { createStorage, SLOT_COUNT } from '../../src/save/storage.js';
import { createNewSave } from '../../src/save/schema.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
};
const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('denied'); } };

describe('createStorage', () => {
  it('共 3 個存檔位;空的回報 empty', () => {
    expect(SLOT_COUNT).toBe(3);
    expect(createStorage(memory()).loadSlot(1)).toEqual({ status: 'empty' });
  });
  it('存了再讀得到同樣的內容,各存檔位互不影響', () => {
    const store = createStorage(memory());
    const save = { ...createNewSave(1), teamLevel: 3 };
    expect(store.saveSlot(2, save)).toEqual({ ok: true });
    expect(store.loadSlot(2)).toEqual({ status: 'ok', save });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
  });
  it.each([['不是 JSON', '{oops'], ['JSON 但不是存檔', '"hello"'], ['版本太新', JSON.stringify({ version: 99 })]])('%s 回報 corrupt', (_l, text) => {
    const store = createStorage(memory({ 'vpbr.save.1': text, 'vpbr.save.2': JSON.stringify(createNewSave(1)) }));
    expect(store.loadSlot(1)).toEqual({ status: 'corrupt' });
    expect(store.loadSlot(2).status).toBe('ok');
  });
  it('刪除後回到 empty', () => {
    const store = createStorage(memory());
    store.saveSlot(1, createNewSave(1));
    expect(store.deleteSlot(1)).toEqual({ ok: true });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
  });
  it.each([0, 4, 1.5, '1', null])('存檔位 %j 不合法時不讀不寫', (n) => {
    const backend = memory();
    const store = createStorage(backend);
    expect(store.saveSlot(n, createNewSave(1))).toEqual({ ok: false });
    expect(store.loadSlot(n)).toEqual({ status: 'empty' });
    expect(Object.keys(backend.data)).toHaveLength(0);
  });
  it('儲存空間不能用時不丟例外,回報失敗', () => {
    const store = createStorage(broken);
    expect(store.saveSlot(1, createNewSave(1))).toEqual({ ok: false });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
    expect(store.deleteSlot(1)).toEqual({ ok: false });
    expect(createStorage(null).available).toBe(false);
    expect(createStorage(memory()).available).toBe(true);
  });
});
```

```js
// tests/save/code.test.js
import { describe, it, expect } from 'vitest';
import { exportCode, importCode, shouldRemindBackup, MAX_CODE_LENGTH, IMPORT_ERROR_TEXT } from '../../src/save/code.js';
import { createNewSave } from '../../src/save/schema.js';
import { BACKUP_REMIND_MS } from '../../src/data/progression.js';

const save = () => ({ ...createNewSave(1), teamLevel: 7, skillPoints: 4 });

describe('存檔碼', () => {
  it('匯出再匯入得到同樣的存檔', () => {
    const code = exportCode(save());
    expect(code.startsWith('VPBR1.')).toBe(true);
    expect(code).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(importCode(code, 1)).toEqual({ ok: true, save: save() });
  });
  it('頭尾的空白與換行不影響', () => { expect(importCode(`  \n${exportCode(save())}\n `, 1).ok).toBe(true); });
  it('改掉一個字會被 checksum 擋下', () => {
    const code = exportCode(save());
    const i = 10; const swapped = code[i] === 'A' ? 'B' : 'A';
    expect(importCode(code.slice(0, i) + swapped + code.slice(i + 1), 1)).toEqual({ ok: false, reason: 'checksum' });
  });
  it.each([[''], ['hello'], ['VPBR1.abc'], ['XXXX1.abc.def'], ['<script>alert(1)</script>'], [null], [12345]])('%j 回報 format', (text) => {
    expect(importCode(text, 1)).toEqual({ ok: false, reason: 'format' });
  });
  it('超長的內容回報 tooLong', () => {
    expect(importCode('A'.repeat(MAX_CODE_LENGTH + 1), 1)).toEqual({ ok: false, reason: 'tooLong' });
  });
  it('匯入的內容會經過 sanitize', () => {
    const cheat = exportCode({ ...save(), teamLevel: 99999, skillPoints: 1e9 });
    const { save: loaded } = importCode(cheat, 1);
    expect(loaded.teamLevel).toBeLessThanOrEqual(40);
    expect(loaded.skillPoints).toBe(999);
  });
  it('每種失敗原因都有對應的中文訊息', () => {
    for (const reason of ['format', 'checksum', 'version', 'invalid', 'tooLong']) expect(IMPORT_ERROR_TEXT[reason].length).toBeGreaterThan(0);
  });
});

describe('shouldRemindBackup', () => {
  const base = { ...createNewSave(0), dirtySinceExport: true };
  it('進度有變且超過 7 天沒匯出才提醒', () => {
    expect(shouldRemindBackup(base, BACKUP_REMIND_MS + 1)).toBe(true);
    expect(shouldRemindBackup(base, BACKUP_REMIND_MS)).toBe(false);
    expect(shouldRemindBackup({ ...base, dirtySinceExport: false }, BACKUP_REMIND_MS * 5)).toBe(false);
    expect(shouldRemindBackup({ ...base, lastExportAt: BACKUP_REMIND_MS }, BACKUP_REMIND_MS + 5)).toBe(false);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/save`
- [ ] **Step 3: 實作** `sanitizeSave`、`storage.js`、`code.js`。base64 用 `TextEncoder` 加 `btoa`、`atob`(Node 22 與瀏覽器都有)。
- [ ] **Step 4: 執行確認通過並量覆蓋率** — `npm run test:coverage`,預期全部通過,且 `src/engine`、`src/game`、`src/save`、`src/data/validate.js` 四項指標都達到 80%。未達標就補測試。
- [ ] **Step 5: Commit** — `feat: add save sanitizing, slot storage and export codes`

---

### Task 11: UI 外殼(畫面切換、主選單、設定、加入主畫面)

**Files:**
- Create: `src/ui/dom.js`、`src/ui/app.js`、`src/ui/screens/menu.js`、`src/ui/screens/settings.js`、`styles/screens.css`、`manifest.webmanifest`、`assets/icon.svg`
- Modify: `index.html`、`src/main.js`、`styles/base.css`
- Test: `tests/ui/app-logic.test.js`

**Interfaces:**
- Consumes: Task 10 的 `createStorage`、`exportCode`、`importCode`、`IMPORT_ERROR_TEXT`、`shouldRemindBackup`;Task 8 的 `createNewSave`。
- Produces:
  - `dom.js`:
    - `h(tag, props?, ...children) → HTMLElement`。`props` 支援 `class`、`text`(設 `textContent`)、`onClick`、`disabled`、`attrs`(物件,逐項 `setAttribute`)、`style`(物件)。`children` 為元素或字串(字串建立文字節點)。不提供任何設定 `innerHTML` 的管道。
    - `staticSvg(svgString) → Element`:只供 `src/data/art/` 的常數使用。
    - `clear(el)`。
  - `app.js`:
    - `createApp(root, { storage, now = Date.now }) → app`
    - `app.state = { screen, params, slot: number|null, save: Save|null }`
    - `app.navigate(screen, params = {})`:清空 `root` 並呼叫該畫面的 `render(app, params)`。離開畫面前呼叫上一個畫面回傳的 `dispose`(若有)。
    - `app.openSlot(n)`、`app.newGame(n)`、`app.closeSlot()`
    - `app.updateSave(updater: (save) → save) → boolean`:套用後立刻寫入目前存檔位;寫入失敗時回傳 `false` 並呼叫 `app.toast('這次的進度可能無法保存')`。
    - `app.toast(text)`:畫面下方顯示 3 秒的提示。
    - `app.confirm(text, onYes)`:頁內對話框(不使用 `window.confirm`)。
    - 畫面註冊表:`SCREENS = { menu, map, bossInfo, party, battle, result, heroes, settings }`,每個畫面模組匯出 `render(app, params) → { el: HTMLElement, dispose?: () → void }`。尚未實作的畫面先註冊一個顯示名稱的佔位畫面。
  - 純邏輯(可測):`app.js` 匯出 `slotSummary(loadResult) → { kind: 'empty' } | { kind: 'corrupt' } | { kind: 'save', level, clearedCount, starCount }`。

畫面內容:
- **主選單**:標題;3 個存檔位卡片。空的顯示「新遊戲」;有存檔顯示「隊伍等級 N・已通關 X 隻・★ Y」與「繼續」;損壞顯示「這個存檔讀不出來」與「刪除」。存檔位名稱為「存檔一/二/三」(不用數字編號樣式)。`storage.available` 為 `false` 時,頂部顯示「這個瀏覽器目前無法保存進度」。任一存檔 `shouldRemindBackup` 為真時,在該卡片顯示「該備份了」並連到設定。
- **設定**(需已開啟存檔位):預設速度(1x / 1.5x)、攻擊技能自動施放開關(附一句說明)、匯出存檔碼(顯示在唯讀文字框,附「複製」鈕,使用 `navigator.clipboard.writeText`,失敗時提示手動選取;匯出後 `lastExportAt = now`、`dirtySinceExport = false`)、匯入存檔碼(文字框加「匯入」鈕,先 `app.confirm('匯入會蓋掉目前這個存檔位的進度,確定嗎?')`;失敗時顯示 `IMPORT_ERROR_TEXT[reason]`)、刪除存檔(需確認)。
- **直向遮罩**:CSS `@media (orientation: portrait)` 顯示全螢幕的「請把裝置橫放」。
- **manifest**:`name`「勇氣小隊:魔王討伐」、`short_name`「勇氣小隊」、`start_url: "."`、`scope: "."`、`display: "fullscreen"`、`orientation: "landscape"`、`background_color` 與 `theme_color` 取 base.css 的背景色、`icons: [{ src: "assets/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }]`。`index.html` 加上 `<meta name="theme-color">`、`<meta name="mobile-web-app-capable" content="yes">`、`<meta name="apple-mobile-web-app-capable" content="yes">`、`<link rel="apple-touch-icon" href="assets/icon.svg">`。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { slotSummary } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';

describe('slotSummary', () => {
  it('空的與損壞的存檔位', () => {
    expect(slotSummary({ status: 'empty' })).toEqual({ kind: 'empty' });
    expect(slotSummary({ status: 'corrupt' })).toEqual({ kind: 'corrupt' });
  });
  it('統計等級、通關數與星數', () => {
    const save = createNewSave(0);
    save.teamLevel = 4;
    save.bosses['stone-golem'] = { cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 2 };
    save.bosses['spore-king'] = { cleared: true, stars: [true, false, false], lossStreak: 0, attempts: 1 };
    expect(slotSummary({ status: 'ok', save })).toEqual({ kind: 'save', level: 4, clearedCount: 2, starCount: 3 });
  });
});
```

`app.js` 在模組頂層不可存取 `document` 或 `window`(測試在 Node 環境匯入它)。

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/ui`
- [ ] **Step 3: 實作** 上述檔案。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/ui`
- [ ] **Step 5: 瀏覽器驗證**(`npm run dev`,視窗 1024×768 與 1366×768 各一次)
  - 主選單顯示 3 個存檔位;建立新遊戲後進到(佔位的)地圖;重新整理後該存檔位顯示「繼續」。
  - 設定:匯出得到 `VPBR1.` 開頭的字串;把它匯入另一個存檔位後內容相同;貼上 `hello` 顯示格式錯誤訊息;刪除存檔後回到「新遊戲」。
  - 在 DevTools 把 `vpbr.save.1` 改成 `{oops`,重新整理後該存檔位顯示讀不出來,其他存檔位正常。
  - 視窗改成直向(768×1024)時出現「請把裝置橫放」。
  - 所有按鈕的實際尺寸不小於 56×56(DevTools 量測)。
  - DevTools 的 Application → Manifest 沒有錯誤。
  - Console 沒有錯誤訊息。
- [ ] **Step 6: Commit** — `feat: add app shell, menu, settings and web app manifest`

---

### Task 12: 地圖、魔王情報、選隊、英雄畫面

**Files:**
- Create: `src/ui/screens/map.js`、`src/ui/screens/boss-info.js`、`src/ui/screens/party.js`、`src/ui/screens/heroes.js`、`src/ui/portrait.js`、`src/ui/view-models.js`
- Modify: `styles/screens.css`、`src/ui/app.js`(註冊畫面)
- Test: `tests/ui/view-models.test.js`

**Interfaces:**
- Consumes: Task 8 的 `party.js`、`progression.js`;Task 2、3 的資料;Task 11 的 `app`、`h`。
- Produces:
  - `portrait.js`:`portrait(kind: 'hero'|'enemy', id) → Element`。Task 14 完成前,回傳以職業色為底、顯示名稱第一個字的方塊;Task 14 會改為讀取 SVG。
  - `view-models.js`(純函式,不碰 DOM):
    - `mapNodes(save) → [{ bossId, stage, name, status: 'locked'|'open'|'cleared', stars: [bool, bool, bool], recommendedLevel }]`
    - `partyScreenModel(save, bossDef, selectedIds) → { roster: [{ heroId, name, role, roleLabel, unlocked, selected }], distribution, missingRequired: string[], canStart: boolean, startBlockedText: string }`。`startBlockedText`:人數不足時為 `還要再選 N 隻英雄`,其餘為空字串。
    - `assistOptions(save, bossId) → { offered: boolean, inspireStacks: number }`
    - `skillRows(save, heroDef) → [{ skillIndex, name, desc, level, cooldown, canUpgrade: boolean, cost: number|null, blockedText: string }]`。`cooldown` 取 `resolveSkill` 後的值。`blockedText`:功能未開放為 `打贏森林石巨人後開放`、點數不足為 `技能點不夠`、滿級為 `已滿級`。
  - 導覽參數:`map` 無;`bossInfo { bossId }`;`party { bossId }`;`battle { bossId, partyIds, useInspire, useCoach }`;`heroes` 無。

畫面內容:
- **地圖**:頂部顯示隊伍等級、經驗條、技能點、「英雄」與「設定」鈕、「回主選單」。第一章標題「迷霧森林」加 3 個節點(名稱、關卡代號、星數、鎖定狀態)。已達等級上限時在經驗條旁顯示「打贏本章魔王可以繼續升級」。第二章顯示鎖定卡片「熔岩地穴・製作中」。
- **魔王情報**:魔王圖、名稱、建議等級(隊伍等級低於建議時顯示「建議先升到 N 級」)、`info.traits`、推薦職業、必備能力(用 `RESPONSE_LABEL`)、`info.tips`、第三顆星的條件(`star3.label`)、「選隊伍」鈕。
- **選隊**:名冊(已解鎖可點,未解鎖顯示鎖與「打贏某某後加入」)、5 個已選格、職業分佈、缺少必備能力時顯示「這隊沒有人會${能力},確定要這樣上場嗎?」(只是提醒,不擋)。預設帶入 `usableLastParty(save)`。`assistOptions.offered` 時顯示兩個獨立開關:「鼓舞(全隊 +N%)」與「技能提醒」。`canStart` 為真才可按「出發」。
- **英雄**:左側名冊,右側顯示圖、名稱、職業、目前等級的血量與攻擊、被動說明、兩招的 `skillRows`(升級鈕呼叫 `upgradeSkill` 經 `app.updateSave`)。頂部顯示剩餘技能點。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { mapNodes, partyScreenModel, assistOptions, skillRows } from '../../src/ui/view-models.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const cleared = (save, id) => ({ ...save, bosses: { ...save.bosses, [id]: { cleared: true, stars: [true, false, false], lossStreak: 0, attempts: 1 } } });

describe('mapNodes', () => {
  it('新存檔:第一隻開放,其餘鎖定', () => {
    expect(mapNodes(createNewSave(0)).map((n) => n.status)).toEqual(['open', 'locked', 'locked']);
  });
  it('打贏後標為 cleared 並開放下一隻', () => {
    const nodes = mapNodes(cleared(createNewSave(0), 'stone-golem'));
    expect(nodes.map((n) => n.status)).toEqual(['cleared', 'open', 'locked']);
    expect(nodes[0].stars).toEqual([true, false, false]);
  });
});

describe('partyScreenModel', () => {
  const spore = BOSS_BY_ID['spore-king'];
  it('未滿 5 隻不能出發,並說明還差幾隻', () => {
    const m = partyScreenModel(createNewSave(0), spore, starters.slice(0, 3));
    expect(m.canStart).toBe(false);
    expect(m.startBlockedText).toBe('還要再選 2 隻英雄');
  });
  it('滿 5 隻可以出發;缺必備能力只提醒不阻擋', () => {
    const m = partyScreenModel(createNewSave(0), spore, starters);
    expect(m.canStart).toBe(true);
    expect(m.missingRequired).toEqual(['heal']);
  });
  it('名冊標出未解鎖與已選', () => {
    const m = partyScreenModel(createNewSave(0), spore, ['shield-knight']);
    const row = (id) => m.roster.find((r) => r.heroId === id);
    expect(row('shield-knight')).toMatchObject({ unlocked: true, selected: true, roleLabel: '坦克' });
    expect(row('frost-queen')).toMatchObject({ unlocked: false, selected: false });
    expect(m.roster).toHaveLength(8);
  });
});

describe('assistOptions', () => {
  it('連輸 3 場後開放,並帶出鼓舞層數', () => {
    const s = createNewSave(0);
    expect(assistOptions(s, 'stone-golem')).toEqual({ offered: false, inspireStacks: 0 });
    const losing = { ...s, bosses: { ...s.bosses, 'stone-golem': { ...s.bosses['stone-golem'], lossStreak: 4 } } };
    expect(assistOptions(losing, 'stone-golem')).toEqual({ offered: true, inspireStacks: 2 });
  });
});

describe('skillRows', () => {
  const knight = HERO_BY_ID['shield-knight'];
  it('功能未開放時不能升級並說明原因', () => {
    const rows = skillRows({ ...createNewSave(0), skillPoints: 5 }, knight);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ level: 1, canUpgrade: false, blockedText: '打贏森林石巨人後開放' });
  });
  it('開放且點數足夠時可以升級,並顯示花費', () => {
    const s = { ...createNewSave(0), skillPoints: 5, features: { skillUpgrade: true } };
    expect(skillRows(s, knight)[0]).toMatchObject({ canUpgrade: true, cost: 1, blockedText: '' });
  });
  it('點數不足與滿級各有說明', () => {
    const base = { ...createNewSave(0), features: { skillUpgrade: true } };
    expect(skillRows({ ...base, skillPoints: 0 }, knight)[0].blockedText).toBe('技能點不夠');
    const maxed = { ...base, skillPoints: 9, heroes: { ...base.heroes, 'shield-knight': { unlocked: true, skillLevels: [3, 1] } } };
    expect(skillRows(maxed, knight)[0]).toMatchObject({ canUpgrade: false, cost: null, blockedText: '已滿級' });
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/ui`
- [ ] **Step 3: 實作** `view-models.js` 與四個畫面、`portrait.js`。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/ui`
- [ ] **Step 5: 瀏覽器驗證**(1024×768 與 1366×768)
  - 新遊戲 → 地圖只有 1-1 可點 → 情報 → 選隊:點 5 隻後「出發」可按;點第 6 隻沒有反應或提示已滿;再點已選的可取消。
  - 選隊畫面的職業分佈隨選擇即時更新;對蘑菇王不帶祭司時出現缺少治療的提醒。
  - 英雄畫面:新存檔的升級鈕不可按並顯示原因。
  - 所有畫面在兩種尺寸都不需要橫向捲動,文字不被截斷。
  - Console 沒有錯誤訊息。
- [ ] **Step 6: Commit** — `feat: add map, boss info, party select and hero screens`

---

### Task 13: 戰鬥畫面與結算

**Files:**
- Create: `src/ui/battle/loop.js`、`src/ui/battle/render.js`、`src/ui/battle/fx.js`、`src/ui/battle/tutorial.js`、`src/ui/screens/battle.js`、`src/ui/screens/result.js`、`styles/battle.css`
- Modify: `src/ui/app.js`(註冊畫面)
- Test: `tests/ui/loop.test.js`

**Interfaces:**
- Consumes: `createBattle`、`step`、`summarize`、`TICK`;`buildBattleConfig`、`evaluateStars`、`applyBattleResult`、`getCoachPrompt`、`getResponseSkills`、`getAutoCastCommands`、`getFailureAdvice`、`assistOptions`;Task 11、12 的 UI 工具。
- Produces:
  - `loop.js`:
    - 常數 `MAX_FRAME_MS = 250`、`MAX_STEPS_PER_FRAME = 5`、`COACH_SLOW_FACTOR = 0.4`、`COACH_SLOW_MAX_MS = 4000`
    - `computeSteps(accumulatedMs, frameMs, speed, slowFactor) → { steps: number, accumulatedMs: number }`:`frameMs` 先夾到 `MAX_FRAME_MS`;乘 `speed × slowFactor` 後累加;每 `TICK × 1000` 毫秒算一步;步數上限 `MAX_STEPS_PER_FRAME`,達到上限時把多餘的累積時間丟掉。
    - `createBattleLoop({ initialState, getCommands, onUpdate, onEnd }) → { start(), pause(), resume(), setSpeed(n), setSlowFactor(n), isPaused(), queue(command), dispose() }`。用 `requestAnimationFrame`;暫停時 `queue` 的指令保留到恢復後的第一步送出;每一步的指令 = 佇列 + `getCommands(state)`;`onUpdate(state, events)` 每個影格呼叫一次(該影格所有步的事件合併);分出勝負時呼叫 `onEnd(state)` 並停止。
  - `render.js`:`createBattleView({ onCast(heroId, skillIndex), onFocus(enemyId), onPause(), onSpeed(n) }) → { el, update(state, extras), dispose() }`,`extras = { responseSkills, coachPrompt, paused, speed }`。
  - `fx.js`:`playEvents(viewEl, events)`:傷害與治療跳字、受擊閃爍、倒下淡出、暴擊放大字。同一影格同一目標的多個跳字錯開位置。
  - `tutorial.js`:`showTutorial(container, onDone)`:三張依序出現的提示卡(「普通攻擊會自動進行」「點下面的按鈕放技能」「魔王頭上出現紅色讀條時,快用發亮的技能應對!」),每張一個「知道了」鈕。

戰鬥畫面行為:
- 版面依規格第 8 節草圖:上方魔王區(名稱、血條與百分比、護盾條、讀條與提示句、狀態圖示)、中間英雄區(前排在左、後排在右,血條、護盾、目標標記)、下方技能列(每隻英雄 2 顆按鈕,冷卻時變暗並顯示剩餘秒數)。
- 讀條:紅色進度條、招式名、`hint`、剩餘秒數。瞬發招式的 `hint` 以橫幅顯示 2.5 秒。
- `getResponseSkills` 列出的按鈕加上發亮樣式(這是預設行為,不需開啟技能提醒)。
- 暫停鈕、速度切換(1x / 1.5x,初值取 `save.settings.speed`)。暫停時畫面中央顯示「暫停中」與「繼續」,技能鈕仍可點(排入佇列,按鈕顯示「已排定」)。
- `document.visibilitychange` 變為 hidden、視窗 `blur`、轉成直向時自動暫停,不自動恢復。
- `save.settings.autoCast` 為真時,`getCommands` 併入 `getAutoCastCommands(state)`。
- `params.useCoach` 為真時:`getCoachPrompt` 不為 `null` 就在畫面顯示 `text`、用箭頭指向該按鈕,並 `setSlowFactor(COACH_SLOW_FACTOR)`;玩家按下任何技能、提示變為 `null`、或同一提示持續超過 `COACH_SLOW_MAX_MS` 時恢復為 1。同一個提示(相同 `heroId`、`skillIndex`、`need`)在恢復後不重複放慢,直到提示內容改變。
- 該魔王 `attempts === 0` 且是 `stone-golem` 時,開戰前暫停並顯示新手引導,結束後才開始。
- 點敵人切換集火目標;目前集火的敵人有外框。
- 戰鬥種子用 `Date.now()` 取整。
- 離開畫面時 `dispose` 迴圈與事件監聽。

結算流程:`onEnd` → `summarize` → `evaluateStars` → `app.updateSave((s) => applyBattleResult(...).save)`(`summary` 一併保留)→ `navigate('result', { bossId, result, stars, summary })`。

結算畫面:
- 贏:「勝利!」、三顆星(未達成的顯示條件文字:第二顆「沒有英雄倒下」、第三顆 `star3.label`)、經驗與升級、獲得的技能點、解鎖的英雄(圖與「新夥伴加入!」)、解鎖的功能(「技能升級開放了!」)、章節王首次通關時顯示「第一章通關!第二章製作中,先回去挑戰三星吧」。按鈕:「回地圖」「再打一次」。
- 輸:「差一點!」、獲得的經驗、`getFailureAdvice` 的建議。連敗達 3 場時顯示「下次可以開啟鼓舞或技能提醒」。按鈕:「再試一次」(回選隊畫面)「回地圖」。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { computeSteps, MAX_FRAME_MS, MAX_STEPS_PER_FRAME } from '../../src/ui/battle/loop.js';

describe('computeSteps', () => {
  it('累積滿 100 毫秒走一步,餘數留到下一次', () => {
    expect(computeSteps(0, 60, 1, 1)).toEqual({ steps: 0, accumulatedMs: 60 });
    expect(computeSteps(60, 60, 1, 1)).toEqual({ steps: 1, accumulatedMs: 20 });
  });
  it('1.5 倍速走得比較快', () => {
    expect(computeSteps(0, 200, 1.5, 1)).toEqual({ steps: 3, accumulatedMs: 0 });
  });
  it('放慢係數讓時間變慢', () => {
    expect(computeSteps(0, 200, 1, 0.4).steps).toBe(0);
    expect(computeSteps(0, 250, 1, 0.4)).toEqual({ steps: 1, accumulatedMs: 0 });
  });
  it('平板休眠 10 分鐘後回來,最多只走一個影格的量', () => {
    const r = computeSteps(0, 10 * 60 * 1000, 1, 1);
    expect(r.steps).toBeLessThanOrEqual(Math.ceil(MAX_FRAME_MS / 100));
    expect(r.accumulatedMs).toBeLessThan(100);
  });
  it('單一影格的步數有上限,多餘的時間丟掉', () => {
    const r = computeSteps(900, 250, 1.5, 1);
    expect(r.steps).toBe(MAX_STEPS_PER_FRAME);
    expect(r.accumulatedMs).toBeLessThan(100);
  });
  it('負數或非數值的影格時間當作 0', () => {
    expect(computeSteps(0, -50, 1, 1)).toEqual({ steps: 0, accumulatedMs: 0 });
    expect(computeSteps(0, NaN, 1, 1)).toEqual({ steps: 0, accumulatedMs: 0 });
  });
});
```

`loop.js` 在模組頂層不可存取 `window` 或 `requestAnimationFrame`。

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/ui/loop.test.js`
- [ ] **Step 3: 實作** 上述檔案。
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/ui`
- [ ] **Step 5: 瀏覽器驗證**(1024×768 與 1366×768)
  - 新遊戲第一次打石巨人:出現三張引導卡,看完才開戰。
  - 普攻自動進行並有跳字;點技能後按鈕進入冷卻並倒數;冷卻中連點沒有效果。
  - 12 秒左右出現紅色讀條、招式名與提示句;此時騎士的「聖盾」與「守護結界」發亮。
  - 暫停後畫面停止;暫停中點技能顯示「已排定」,按繼續後立刻施放。
  - 切到其他分頁 10 秒再回來:戰鬥處於暫停,血量與離開時相同。
  - 1.5x 明顯變快。
  - 打贏:結算顯示星數、經驗、解鎖森林守護者與技能升級;回地圖後 1-2 開放。
  - 故意輸(不放任何技能,用弱隊):結算顯示建議文字與經驗;連輸 3 場後選隊畫面出現鼓舞與技能提醒開關。
  - 開啟技能提醒:讀條時出現「現在按…」與箭頭,遊戲放慢,按下後恢復。
  - 設定開啟攻擊技能自動施放:破甲斬等小招自動放,聖盾不會自動放。
  - 對哥布林大酋長:小怪出現後可點小怪集火;範圍技能清掉小怪;刀客可打斷戰吼。
  - 戰鬥中把視窗轉成直向:出現橫放提示且戰鬥暫停。
  - 兩種尺寸下 10 顆技能鈕都完整可見、不重疊,每顆不小於 56×56。
  - Console 沒有錯誤訊息。
- [ ] **Step 6: Commit** — `feat: add battle screen, battle loop and result screen`

---

### Task 14: 角色與魔王的向量圖

可與 Task 4–13 平行進行(只依賴 Task 2、3 的 id)。

**Files:**
- Create: `src/data/art/heroes.js`、`src/data/art/enemies.js`
- Modify: `src/ui/portrait.js`、`assets/icon.svg`
- Test: `tests/data/art.test.js`

**Interfaces:**
- Consumes: `HEROES`、`BOSSES`。
- Produces:
  - `HERO_ART: { [heroId]: string }`、`ENEMY_ART: { [id]: string }`(三隻魔王加 `goblin`)。每個值是完整的 `<svg viewBox="0 0 120 120" ...>` 字串。
  - `portrait(kind, id)` 改為用 `staticSvg` 輸出對應的圖;找不到時退回 Task 12 的方塊。

美術要求:
- 原創造型的 Q 版半身像,扁平色塊加少量陰影,在 64px 與 160px 都看得清楚。
- 一眼能分辨職業:坦克有盾、戰士有劍或斧、刺客有短刃與兜帽、法師有法杖或魔法光球、射手有弓或槍、輔助有權杖或光環。
- 性別依資料的 `gender`;男女角色都穿符合職業的實用裝備,帥氣程度相當。
- 每隻英雄一個主色,8 隻之間可區分;同職業的兩隻造型明顯不同(聖盾騎士為銀白金、森林守護者為綠褐;星辰魔導師為深藍星紋、寒冰女皇為冰藍白)。
- 魔王體型感比英雄大、輪廓各異:石巨人(岩石與苔)、蘑菇王(大菌傘與孢子)、哥布林大酋長(號角與頭飾)、小哥布林(簡化版)。
- 不含 `<script>`、`<foreignObject>`、`on*` 屬性、外部連結(`href` 指向外部、`<image>`、`url(http`)。只用 `<svg>` 內建的形狀、漸層與 `<g>`。
- `assets/icon.svg` 換成遊戲圖示(盾與劍的徽章)。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { HERO_ART } from '../../src/data/art/heroes.js';
import { ENEMY_ART } from '../../src/data/art/enemies.js';
import { HEROES } from '../../src/data/heroes.js';
import { BOSSES } from '../../src/data/bosses.js';

const all = { ...HERO_ART, ...ENEMY_ART };

describe('向量圖', () => {
  it('每隻英雄、魔王與小怪都有圖', () => {
    for (const h of HEROES) expect(HERO_ART[h.id], h.id).toBeTypeOf('string');
    for (const b of BOSSES) {
      expect(ENEMY_ART[b.id], b.id).toBeTypeOf('string');
      for (const minionId of Object.keys(b.minions)) expect(ENEMY_ART[minionId], minionId).toBeTypeOf('string');
    }
  });
  it.each(Object.entries(all))('%s 是安全且格式正確的 SVG', (_id, svg) => {
    expect(svg.trim().startsWith('<svg')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('viewBox="0 0 120 120"');
    expect(svg).not.toMatch(/<script|<foreignObject|<image|\son\w+\s*=|javascript:|url\(\s*['"]?https?:|href\s*=\s*['"]https?:/i);
  });
  it('每張圖都不一樣', () => {
    expect(new Set(Object.values(all)).size).toBe(Object.keys(all).length);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/data/art.test.js`
- [ ] **Step 3: 繪製 12 張圖並更新 `portrait.js` 與圖示**
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/data/art.test.js`
- [ ] **Step 5: 瀏覽器驗證** — 英雄畫面與戰鬥畫面的圖在 64px 與 160px 都清楚;逐一對照上面的美術要求;男女各 4。
- [ ] **Step 6: Commit** — `feat: add original vector art for heroes and enemies`

---

### Task 15: 平衡模擬與數值調整

**Files:**
- Create: `tools/sim/policies.mjs`、`tools/sim/runner.mjs`、`tools/balance-sim.mjs`
- Modify: `src/data/heroes.js`、`src/data/bosses.js`、`src/data/progression.js`(只改數值)
- Test: `tests/tools/sim.test.js`

**Interfaces:**
- Consumes: 引擎與 game 層全部;資料檔。
- Produces:
  - `policies.mjs`:`createPolicy({ respondChance, reactionDelay, damageSkillDelay, seed }) → (state) → Command[]`。行為:
    - 需求出現(`getNeeds` 由空變為非空或內容改變)時擲一次骰子;以 `respondChance` 決定這次要不要應對;要應對則在 `reactionDelay` 秒後送出 `getCoachPrompt` 建議的技能。
    - `responds` 為空的技能冷卻好後 `damageSkillDelay` 秒施放。
    - `responds` 只含 `burst` 的大招視同輸出技能。
    - 有小怪時,把集火切到血量最低的小怪。
  - 預設三種:`POLICIES = { skilled: { respondChance: 1, reactionDelay: 0.5, damageSkillDelay: 0.5 }, average: { respondChance: 0.7, reactionDelay: 1.0, damageSkillDelay: 1.5 }, beginner: { respondChance: 0.4, reactionDelay: 2.0, damageSkillDelay: 3.0 } }`
  - `runner.mjs`:
    - `simulateBattle({ bossId, partyIds, level, skillLevels = [1, 1], inspireStacks = 0, policy, seed }) → BattleResult`(模擬上限 600 秒,超過視為 `lose`)
    - `simulateMany({ runs, ...options }) → { winRate, medianWinDuration, threeStarRate }`(種子為 `seed + i`)
    - `DEFAULT_PARTIES: { [bossId]: string[] }`(每隻王一組只用當下已解鎖英雄、涵蓋必備能力的隊伍)
    - `expectedLevelOnArrival(bossIndex, attemptsPerBoss = 3) → number`:假設前面每隻王都是輸 `attemptsPerBoss − 1` 場再贏 1 場,用 `applyBattleResult` 算出抵達該王時的隊伍等級。
  - `balance-sim.mjs`:命令列報表,列出每隻王在三種模擬玩家下的勝率、勝場時間中位數、三星率,以及抵達時的預期等級;可用 `--runs N`(預設 200)。

平衡目標(規格第 6、11 節):

| 項目 | 目標 |
|---|---|
| `average` 在 `recommendedLevel`、預設隊伍、技能 1 級 | 勝率 35%–75%(相當於 2–4 次內可過) |
| `average` 勝場時間中位數 | 90–150 秒 |
| `skilled` 同條件 | 勝率 ≥ 90% |
| `beginner` 加 3 層鼓舞、`respondChance` 改為 1、`reactionDelay` 1.5(模擬技能提醒) | 勝率 ≥ 80% |
| 每隻王的 `recommendedLevel` | ≤ `expectedLevelOnArrival(該王索引, 3)` |
| 不帶必備能力的隊伍(例:蘑菇王不帶祭司與守護者)、`average` | 勝率 ≤ 20% |

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect } from 'vitest';
import { simulateBattle, simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSSES } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createNewSave } from '../../src/save/schema.js';
import { validateParty, partyCoverage } from '../../src/game/party.js';

const RUNS = 60;
const sim = (boss, policy, extra = {}) => simulateMany({ runs: RUNS, seed: 1, bossId: boss.id, partyIds: DEFAULT_PARTIES[boss.id], level: boss.recommendedLevel, policy, ...extra });

describe('模擬工具', () => {
  it('同樣的種子得到同樣的結果', () => {
    const opts = { bossId: 'stone-golem', partyIds: DEFAULT_PARTIES['stone-golem'], level: 1, policy: POLICIES.average, seed: 5 };
    expect(simulateBattle(opts)).toEqual(simulateBattle(opts));
  });
  it('預設隊伍合法、只用起始英雄或已在更早關卡解鎖的英雄、涵蓋必備能力', () => {
    const unlocked = new Set(Object.values(HERO_BY_ID).filter((h) => h.starter).map((h) => h.id));
    for (const boss of BOSSES) {
      const ids = DEFAULT_PARTIES[boss.id];
      expect(new Set(ids).size).toBe(5);
      for (const id of ids) expect(unlocked.has(id), `${boss.id}:${id}`).toBe(true);
      expect(partyCoverage(ids, boss).missingRequired).toEqual([]);
      if (boss.rewards.unlockHero) unlocked.add(boss.rewards.unlockHero);
    }
    expect(validateParty(createNewSave(0), DEFAULT_PARTIES['stone-golem'])).toEqual({ ok: true });
  });
});

describe.each(BOSSES.map((b, i) => [b.name, b, i]))('平衡:%s', (_name, boss, index) => {
  it('一般玩家在建議等級約 2–4 次內可過,時間 90–150 秒', () => {
    const r = sim(boss, POLICIES.average);
    expect(r.winRate).toBeGreaterThanOrEqual(0.35);
    expect(r.winRate).toBeLessThanOrEqual(0.75);
    expect(r.medianWinDuration).toBeGreaterThanOrEqual(90);
    expect(r.medianWinDuration).toBeLessThanOrEqual(150);
  });
  it('熟練玩家幾乎都能過', () => { expect(sim(boss, POLICIES.skilled).winRate).toBeGreaterThanOrEqual(0.9); });
  it('新手加上鼓舞與技能提醒大多能過', () => {
    const coached = { ...POLICIES.beginner, respondChance: 1, reactionDelay: 1.5 };
    expect(sim(boss, coached, { inspireStacks: 3 }).winRate).toBeGreaterThanOrEqual(0.8);
  });
  it('建議等級是一路打來自然能達到的等級', () => {
    expect(boss.recommendedLevel).toBeLessThanOrEqual(expectedLevelOnArrival(index, 3));
  });
});

describe('配隊有意義', () => {
  it('蘑菇王不帶任何治療時很難過', () => {
    const noHeal = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
    const r = simulateMany({ runs: RUNS, seed: 1, bossId: 'spore-king', partyIds: noHeal, level: 2, policy: POLICIES.average });
    expect(r.winRate).toBeLessThanOrEqual(0.2);
  });
  it('大酋長不帶打斷時明顯比較難', () => {
    const boss = BOSSES[2];
    const noInterrupt = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'];
    const without = simulateMany({ runs: RUNS, seed: 1, bossId: boss.id, partyIds: noInterrupt, level: boss.recommendedLevel, policy: POLICIES.average });
    expect(without.winRate).toBeLessThan(sim(boss, POLICIES.average).winRate);
  });
});
```

這是本計畫中唯一依賴平衡數值的測試檔,作用是把規格的平衡目標固定下來。

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/tools/sim.test.js`
- [ ] **Step 3: 實作** `policies.mjs`、`runner.mjs`、`balance-sim.mjs`
- [ ] **Step 4: 執行模擬並調整數值** — `npm run sim`。依報表調整 `heroes.js`、`bosses.js`、`progression.js` 的數值,直到 Step 1 的測試全部通過。限制:
  - 只改數值,不改結構、不增減技能與招式。
  - 冷卻與讀條時間留在 Global Constraints 的範圍內。
  - 優先調魔王的血量與攻擊、招式倍率;其次才是英雄數值。
  - 每輪調整後記下報表,最後一版報表貼進 commit 訊息的 body。
- [ ] **Step 5: 執行全部測試** — `npm test`,預期全部通過(資料檢查測試確保數值仍合規)。
- [ ] **Step 6: Commit** — `feat: add balance simulator and tune chapter 1 numbers`

---

### Task 16: 打包單檔、說明文件與最終驗證

**Files:**
- Create: `tools/bundle.mjs`、`README.md`
- Test: `tests/tools/bundle.test.js`

**Interfaces:**
- Consumes: 全部原始碼。
- Produces:
  - `buildSingleFile({ rootDir, outFile }) → Promise<{ bytes: number }>`(`tools/bundle.mjs` 匯出;直接執行時以專案根目錄與 `dist/valor-party.html` 呼叫)。用 esbuild 把 `src/main.js` 打包成 IIFE(`bundle: true, format: 'iife', minify: true, write: false`);把三個 CSS 檔與打包後的 JS 內嵌進 `index.html`;移除 `<link rel="manifest">`、`<link rel="apple-touch-icon">`、外部 `<link rel="stylesheet">` 與 `<script type="module" src>`。內嵌 JS 時把字串中的 `</script` 轉成 `<\/script`。

- [ ] **Step 1: 寫失敗的測試**

```js
import { describe, it, expect, beforeAll } from 'vitest';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildSingleFile } from '../../tools/bundle.mjs';

let html;
beforeAll(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vpbr-'));
  const outFile = join(dir, 'out.html');
  await buildSingleFile({ rootDir: resolve('.'), outFile });
  html = await readFile(outFile, 'utf8');
}, 60000);

describe('單檔打包', () => {
  it('不再引用任何外部檔案', () => {
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+rel=["']stylesheet["']/i);
    expect(html).not.toMatch(/<link[^>]+rel=["']manifest["']/i);
    expect(html).not.toMatch(/\bimport\s*\(|from\s+["']\.\//);
  });
  it('內含樣式、程式與遊戲內容', () => {
    expect(html).toMatch(/<style>[\s\S]+<\/style>/);
    expect(html).toMatch(/<script>[\s\S]+<\/script>/);
    expect(html).toContain('聖盾騎士');
    expect(html).toContain('森林石巨人');
    expect(html).toContain('<div id="app">');
  });
  it('只有一個結尾的 </script>,內嵌程式不會提早結束', () => {
    expect(html.match(/<\/script>/gi)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: 執行確認失敗** — `npx vitest run tests/tools/bundle.test.js`
- [ ] **Step 3: 實作 `tools/bundle.mjs`**
- [ ] **Step 4: 執行確認通過** — `npx vitest run tests/tools/bundle.test.js`
- [ ] **Step 5: 撰寫 `README.md`**(繁體中文):遊戲簡介;怎麼玩(三句話);本機執行(`npm install`、`npm run dev`);測試(`npm test`、`npm run test:coverage`);打包單檔(`npm run bundle`,產出 `dist/valor-party.html`,可直接點兩下開);部署到 GitHub Pages 的步驟(Settings → Pages → 從 `main` 分支根目錄發布,不需要建置);平板上「加入主畫面」的做法;存檔在各裝置各自保存、用存檔碼搬移;iPad 的 Safari 可能清除久未使用的網站資料,請加入主畫面並定期備份存檔碼;如何新增英雄與魔王(改 `src/data/`)。
- [ ] **Step 6: 最終驗證**
  - `npm run test:coverage`:全部通過,記下四項覆蓋率數字。
  - 全專案搜尋 `console.log`:只出現在 `tools/` 的命令列輸出。
  - 全專案搜尋既有遊戲的名稱:沒有結果。
  - `npm run bundle` 後直接用瀏覽器開 `dist/valor-party.html`(`file://`):可建立新遊戲、打完 1-1、重新整理後進度還在。
  - `npm run dev`,在 1024×768 與 1366×768 各完整走一次:新遊戲 → 1-1 → 1-2 → 1-3 → 第二章顯示製作中 → 回頭補星 → 升級技能 → 匯出存檔碼 → 在另一個存檔位匯入。
  - 以子路徑驗證相對路徑:`node tools/dev-server.mjs` 的上層目錄起一個伺服器,從 `http://127.0.0.1:<port>/<資料夾名稱>/` 開啟,所有資源正常載入。
- [ ] **Step 7: Commit** — `feat: add single-file bundle script and readme`

---

## 任務相依與平行

```
Task 1 ─┬─ Task 2 ─ Task 3 ─┬─ Task 8 ─┬─ Task 10 ─ Task 11 ─ Task 12 ─┐
        │                   │          └─ Task 9(另需 Task 6)          ├─ Task 13 ─ Task 15 ─ Task 16
        │                   └─ Task 14(可與其他任務平行)               │
        └─ Task 4 ─ Task 5 ─ Task 6 ─ Task 7 ──────────────────────────┘
```

- Task 2–3(資料)與 Task 4–7(引擎)互不依賴,可平行。引擎測試只用 `tests/fixtures.js`,不讀真實資料(Task 7 的 `validateBoss` 測試除外,需要 Task 3)。
- Task 14 在 Task 3 之後隨時可做。
- Task 13 需要 Task 5–9、11、12。Task 15 需要 Task 6–9。

## 規格對照

| 規格章節 | 任務 |
|---|---|
| 5.2 職業、5.3 配隊 | 2、8、12 |
| 5.4 戰鬥規則(節奏、英雄、傷害、魔王、集火) | 4、5、6、7、13 |
| 5.4 輔助模式 | 9、13 |
| 5.5 勝負與星數 | 4、8、13 |
| 5.6 低挫折(輸的經驗、失敗建議、鼓舞、技能提醒、戰前情報) | 8、9、12、13 |
| 6 成長系統(覺醒不在第一版) | 3、8、12 |
| 7.1 英雄與性別平衡 | 2、14 |
| 7.2 第一章三隻王 | 3、15 |
| 8 畫面與視覺方向 | 11、12、13、14 |
| 9.2 引擎 | 4–7 |
| 9.3 存檔、存檔碼、遺失風險對策 | 10、11 |
| 9.4 測試與平衡模擬 | 各任務、15 |
| 9.5 開啟方式、GitHub Pages | 1、11、16 |
| 11 新手引導 | 13 |
