# 第七章切片 1:7-1 沼澤巨鱷、勇氣一擊、調參工具、章節骨架 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 7 "Poison Mire" exists with its first boss (7-1 bog crocodile, Normal and Hard). Clearing 7-1 on Normal unlocks Valor Strike, which then works on every Hard boss in chapters 1–7, solo and co-op. A tuner script exists for all three slices, and minions show which hero they are chasing.

**Architecture:**
- **Valor Strike** is a small engine module, `src/engine/valor.js`. The battle state carries `valor` (or `null` when it is off). The gauge is filled inside `step` from what the battle log gained during the tick: non-`hit` ability uses, interrupts and combo uses. Time and auto-attacks never add to it.
- **The strike** is a direct `applyDamage` on the boss, so it hits the boss shield first and skips mitigation and formation modifiers. Phases and `hpBelow` triggers fire on the next tick exactly as for any other damage.
- **Co-op** reuses the combo prep/confirm pattern, with the host stamping `playerId` on guest commands.
- **The tuner** applies multiplier "knobs" to a boss definition and passes it through `simulateMany`'s existing `bossDef` override. It never touches shared data.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest (`npm test`, `npm run test:balance`), `npm run sim`, `npm run phone-check`, `npm run sw`. No new runtime dependencies, images or audio files.

**Spec:** `docs/superpowers/specs/2026-12-16-chapter-7-design.md`, mainly §3, §5, §6, §9.1, §9.5, §9.7, §10, §11 slice 1 and §12. Read it first. The chapter 6 plan (`docs/superpowers/plans/2026-12-09-chapter-6.md`) and the commit `04a5e7e` ("add the sunken ruins look") set the pattern for content and look tasks.

## Global Constraints

- **Branch.** Work on a new branch `chapter-7` cut from `main`. Slices 2 and 3 continue on the same branch; nothing merges to `main` until slice 3 is done (spec §4.1).
  - Leave the untracked `.impeccable/`, `TitleScreen.jpg` and the two language-switch docs alone.
  - `sw.js` shows as modified, but it is only a line-ending difference. Regenerate it with `npm run sw` when a task adds files.
- **Chapters 1–6 stay as they are.** Their boss data, numbers, abilities, star conditions, tips and Hard rows do not change (spec §2 non-goals). Existing Normal and Hard balance tests must pass unmodified with Valor off.
- **Valor Strike rules (spec §6.1, user):**
  - It is unlocked by the first **Normal** clear of 7-1.
  - It appears **only in Hard battles**, on every Hard boss in chapters 1–7. Normal battles never have a gauge or a button.
  - It can be used **once per battle**.
  - It deals **20% of the boss's max HP** (the Hard-scaled HP), ignores mitigation and formation, hits the boss shield first, and hits only the boss.
  - It can kill the boss. It never skips phases, transformations or `hpBelow` triggers, and it does not interrupt a cast.
  - It never affects star evaluation.
- **Gauge (spec §6.2):** only these events fill it:
  - an interrupt
  - a boss ability use whose outcome is not `hit`
  - a combo cast
  - an extra bonus when the ability is in `star3AbilityIds`
  
  Time, auto-attacks and damage dealt never fill it. It starts empty.
- **Co-op (spec §6.4):**
  - When two or more human players are in the battle, both must press: one preps, and a *different* player confirms within 6 s.
  - Valor is unlocked by the host's save.
  - The co-op AI confirms only when fewer than two human players remain.
- **Hints stay vague.** No boss tip, ability hint or coach prompt says when to use Valor Strike (keep-difficulty rule).
- **i18n:** every user-visible string goes into both `src/i18n/en/*` and `src/i18n/zh-Hant/*`.
  - `tests/i18n/parity.test.js` and `no-cjk-in-src.test.js` must stay green.
  - Chapter 7 boss text goes in new `bosses-3.js` catalogs: one import plus one spread in each `index.js`.
- **Skills and casts:** boss `castTime` is 0 or 2.5–3; `src/data/validate.js` enforces this.
- **Portraits:** 120×120 SVG that passes `tests/data/art.test.js`.
- **Save:** stays `SAVE_VERSION = 1`. Old saves load; `features.valorStrike` defaults to `false` and is re-derived from a cleared 7-1.
- **Co-op protocol:** bump `PROTOCOL_VERSION` to 3 and `MIN_HARD_PROTOCOL` to 3. A v2 guest cannot join a Hard room, because it could never confirm a strike.
- **No `Object.hasOwn`** (`tests/tools/browser-support.test.js`).
- **Size limits:**
  - files ≤ 800 lines, functions < 50 lines, nesting ≤ 4
  - `styles/battle.css` must not grow; new battle styles go in a new `styles/valor.css`
  - phone rules go only inside `@media (max-height: 520px)` in `styles/phone.css`
  - buttons are at least 44 px
- **Code rules:**
  - no `console.log`
  - named constants instead of magic numbers
  - new objects instead of mutating shared refs (the engine `work` copy is the exception)
- **No silent look fallback.** The new boss, minion and chapter rows must satisfy `tests/ui/appearance.test.js`. Chapter 7 colours must differ from chapters 1–6 and the menu.
- **Service worker:** `git add` new files before `npm run sw`, in the same task that adds them.
- **Balance work (spec §3, §5):**
  - heavy sims live only in `tests/balance/` (`npm run test:balance`, 2 workers)
  - `npm test` gets only fast tests plus the pinned-seed smoke test
  - tune with the tuner, never by hand trial and error
  - a missed target is reported with its real number; no extra fix round
- **Reviews (spec §3):** data/number tasks (4, 9) get no per-task review. Every code task gets one review by a different model. There is one final whole-branch review.
- **Commits:** `<type>: <description>` with the Co-Authored-By trailer.
- **Tests:** run only the affected files during a task; run the full `npm test` at the end of each phase.

## Review Focus

1. **Forged or out-of-place strike commands.** The engine and host must ignore each of these: no damage, no event, gauge unchanged.
   - a guest sends `valorStrike` with someone else's `playerId`, or confirms its own prep
   - a strike in a Normal battle
   - a strike in Hard with the feature locked
   - a strike after it was already used
   - a strike with a non-full gauge
   
   Test in Tasks 2 and 3.
2. **Strike across thresholds.**
   - A strike that drops the boss across a phase threshold *and* an `hpBelow` threshold in one hit: the transformation and the summon still happen (on the next tick), in order.
   - A strike that kills: outcome `win`, no crash in later ticks.
   - A boss shield larger than the strike: only the shield shrinks and the boss HP is unchanged.
   - A strike during a boss cast: the cast continues.
   
   Test in Task 2.
3. **Save edge cases.**
   - An old save without `features.valorStrike`, or with a garbled value: it loads as `false`.
   - A save with 7-1 cleared but the flag missing: it is re-derived to `true`.
   - An imported save with the flag `true` but 7-1 not cleared: the flag is kept, the same as `skillUpgrade`.
   
   Test in Task 3.
4. **Co-op prep lifecycle.**
   - Prep times out after 6 s: it is cancelled and the gauge is kept.
   - The same player presses twice: no strike.
   - The partner disconnects during prep, leaving one human: the co-op AI confirms.
   - A snapshot round-trip carries `valor` (gauge, used, prep).
   - The guest's HUD shows the partner's prep.
   
   Test in Tasks 3 and 6.
5. **Gauge only from good play.**
   - A battle where the party never answers anything ends with gauge 0, however long it runs.
   - A summon or seal ability (always `hit`) adds nothing.
   
   Test in Task 2.

## File Structure

| File | Responsibility |
|---|---|
| `tools/sim/tune.mjs` (new), `tools/sim/knobs.mjs` (new) | Tuner: knob application, grid search, confirm run, report; CLI via `npm run tune` |
| `tools/sim/ch7.mjs` (new) | Chapter 7 Normal "realistic skilled" profile (spec §5.1) and its party table |
| `src/engine/valor.js` (new) | Valor state, gauge gain, prep/confirm, strike |
| `src/engine/{state,step}.js` | `valor` in battle state and the tick order |
| `src/data/{vocab,validate}.js` | `FEATURE_IDS`, reward validation |
| `src/game/{party,progression}.js`, `src/save/schema.js` | Valor config, unlock, save field |
| `src/net/{protocol,coop,coop-difficulty,coop-ai}.js` | Snapshot, guest commands, protocol 3, AI confirm |
| `src/data/{bosses-ch7,bosses,chapters,hard}.js` | 7-1 data, chapter 7 catalog, Hard row (`bosses-ch7.js` keeps `bosses.js` under 800 lines in slices 2–3) |
| `src/i18n/{en,zh-Hant}/bosses-3.js` (new) + `index.js`, `battle.js`, `result.js`, `world.js` | Chapter 7 and Valor text |
| `src/ui/battle/valor-hud.js` (new), `src/ui/battle/{render,cues,impact-table}.js`, `src/ui/screens/{battle,result}.js`, `styles/valor.css` (new), `styles/phone.css`, `index.html` | Valor HUD, strike show, result line, minion mark |
| `src/engine/targeting.js` | `displayedMinionTarget` |
| `src/ui/3d/appearance-ch7.js`, `src/ui/3d/bosses/{ch7,bog-crocodile,bog-crocodile-parts}.js`, `src/ui/3d/props/swamp.js`, `src/ui/3d/textures/ground/bog.js` (new); `appearance.js`, `bosses/{index,minions}.js`, `scene-recipes.js`, `palette.js`, `textures/{ground,liquid,sky}.js`, `showcase/common.js`, `src/data/art/enemies.js`, `styles/themes.css`, `src/ui/audio/music/tracks/{chapter-7,ambiences,index}.js` | Chapter 7 look and sound (mirror commit `04a5e7e`) |
| `tools/sim/{policies,runner,hard}.mjs` | Valor policy, valor metrics, the `valorStrike` option |

---

## Phase A — Tools and engine

### Task 1: Tuner script

**Files:** Create `tools/sim/knobs.mjs`, `tools/sim/tune.mjs`; Modify `package.json` (`"tune": "node tools/sim/tune.mjs"`); Test new `tests/tools/tune.test.js` (fast, in `npm test`)

**Interfaces — Produces:**
- **`applyKnobs(bossDef, values) → bossDef`** (pure; returns a new def and never mutates the input or `BOSS_BY_ID`). Knob names:
  - `hpMult`, `atkMult`, `attackIntervalMult`: scale `base`
  - `minionHpMult`, `minionAtkMult`: scale every minion
  - `power:<abilityId>`: scales the ability's damage effects
  - `every:<abilityId>`: sets the interval trigger's `every`
  - `first:<abilityId>`: sets its `first`
  - `star3Threshold`: sets `star3.threshold`
  - an unknown knob name throws `Error('Unknown knob: …')`
  - Copy with property descriptors (the `copyWith` pattern in `src/game/difficulty.js`) so text getters survive.
- **`tune({ bossId, difficulty, profile, knobs, targets, runs = 40, confirmRuns = 200, seed = 1, maxCandidates = 64, runSim }) → Report`.**
  - `knobs` is `{ [name]: number[] }`, and the grid is their cartesian product. Above `maxCandidates`, it throws before running anything.
  - `targets` is `{ [metric]: [min, max] }`, listed in priority order (spec §5.4). Metric names are the `simulateMany` result keys: `winRate`, `medianWinDuration`, `threeStarRate`, plus the valor metrics from Task 8.
  - A candidate's **miss** is the sum over targets of the distance outside the band, each divided by its band width (0 when inside). Pick the lowest miss; break ties by the first target's distance from its band centre.
  - Confirm the winner once at `confirmRuns`.
  - `runSim(profile, options) → result` defaults to `PROFILE_RUNNERS[profile]`, so the tests inject a stub.
- **`PROFILE_RUNNERS`:**
  - `average`: `DEFAULT_PARTIES`, `POLICIES.average`
  - `coached`: `POLICIES.beginner` + `respondChance: 1, reactionDelay: 1.5`, `inspireStacks: 3`
  - `ch7Skilled`: from Task 9's `tools/sim/ch7.mjs`, which adds itself to this map via the import
  - `veteran`, `owned`: `simulateHard`
- **`Report`:** `{ candidates: [{ values, result, miss }], best: { values, result, confirm, misses: [{ metric, actual, band }] } }`.
- **CLI:**
  - Usage: `npm run tune -- --boss <id> --difficulty normal|hard --profile <name> --knob hpMult=0.9,1,1.1 --target winRate=0.6:0.75 [--runs 40] [--confirm 200]`.
  - It prints a candidate table, the confirmed winner, and a `MISS winRate 0.58 (band 0.60–0.75)` line per missed target. It always exits 0 on a completed run.
  - It runs in one process (no workers) so the notebook stays usable.

- [ ] **Step 1: Write the failing tests.**
  - `applyKnobs`: `hpMult 1.1` scales `base.hp` and returns a new object; `BOSS_BY_ID[id]` deep-equals a snapshot taken before; `power:<id>` scales only damage effects of that ability; an unknown knob throws; the name getter still works.
  - `tune` with a stub `runSim` whose `winRate = values.hpMult === 1 ? 0.7 : 0.3`:
    - it picks `hpMult 1`
    - `confirm` is called once with `runs: 200`
    - a target that cannot be met produces a `misses` entry with the actual number
    - the grid-size guard throws above `maxCandidates`
- [ ] **Step 2: Run them.** `npx vitest run tests/tools/tune.test.js` → FAIL.
- [ ] **Step 3: Implement** both files and the npm script.
- [ ] **Step 4: Run them again.** Expect PASS. Then run a smoke check on an existing boss: `npm run tune -- --boss coral-crab --difficulty normal --profile average --knob hpMult=1 --target winRate=0:1 --runs 4 --confirm 4` prints a report.
- [ ] **Step 5: Commit.** `feat: add a balance tuner that grid-searches boss multipliers`.

### Task 2: Valor Strike engine

**Files:** Create `src/engine/valor.js`; Modify `src/engine/state.js`, `src/engine/step.js`; Test new `tests/engine/valor.test.js`

**Interfaces — Produces** (constants exported from `valor.js`):
- **Constants:**
  - `VALOR_MAX = 100`
  - `VALOR_GAINS = { countered: 15, interrupted: 20, combo: 15, star3Bonus: 10 }` (starting values; Task 8 tunes them)
  - `VALOR_DAMAGE_RATIO = 0.2`
  - `VALOR_PREP_SECONDS = 6`
- **State:** `createBattle({ …, valor = null })`. With `valor = { enabled: true, needsConfirm = false, max = VALOR_MAX }`, it stores `state.valor = { gauge: 0, max, used: false, needsConfirm, prep: null, fullAt: null }`. Otherwise `state.valor = null`. `copyState` deep-copies it, including `prep`.
- **`gainValor(work, before) → events`:**
  - `before = { abilityUses: n, comboUses: m }` holds the log lengths at the start of the tick.
  - For each new ability use: `interrupted` adds `interrupted`; any other non-`hit` outcome adds `countered`; plus `star3Bonus` when its id is in `star3AbilityIds(def.star3)` and the outcome is in `acceptedOutcomes(def.star3)` (import from `src/game/stars.js`).
  - Each new combo use adds `combo`.
  - The gauge is capped at `max`. The first time it reaches `max`, set `fullAt = work.time`, write `work.log.valorFullAt = work.time` (the simulator reads it from the summary log), and emit `{ type: 'valorReady', time }`.
- **`prepValor(work, { playerId })`:** only when the strike can be cast and `needsConfirm`. It sets `prep = { playerId, remaining: VALOR_PREP_SECONDS }` and emits `{ type: 'valorPrep', time, playerId }`.
- **`cancelValor(work)`:** clears `prep`.
- **`tickValorPrep(work, dt)`:** counts `prep` down and clears it at 0.
- **`canStrike(state) → boolean`:** `valor` is non-null, `!used`, `gauge ≥ max`, and the boss is alive.
- **`strikeValor(work, { playerId })`:**
  - It requires `canStrike`. When `needsConfirm`, it also requires `prep` and a truthy `playerId !== prep.playerId`.
  - It deals `Math.round(boss.maxHp × VALOR_DAMAGE_RATIO)` through `applyDamage(work, { targetId: BOSS_ID, amount, damageType: 'physical', cause: 'valor' })` with no `sourceId`, so no hero is credited.
  - It sets `used: true, prep: null` and `log.valorStrike = { time, damage, shieldAbsorbed }`.
  - It returns `[{ type: 'valorStrike', time, amount }, ...applyDamage events]`.
- **`step`:**
  - `applyCommands` handles `valorPrep`, `valorStrike` and `valorCancel`.
  - Record `before` right after `applyCommands`.
  - Call `tickValorPrep` next to `tickComboPrep`.
  - Call `gainValor` after `heroAttacks` and before `judgeOutcome`, only when `work.valor` is non-null.

- [ ] **Step 1: Write the failing tests** (fixture boss and party, as in `tests/engine/combos.test.js`).
  - **Off:** `valor: null` → every valor command is a no-op; `state.valor === null`.
  - **Gain:**
    - each event type adds its value
    - the star3 bonus applies only to the star3 ability with an accepted outcome
    - the gauge is capped and `valorReady` is emitted once
  - **Review Focus 5:**
    - 300 s with no answers → gauge 0
    - a summon/seal use → gauge 0
  - **Strike:**
    - not full → no-op
    - full → boss HP drops by exactly `round(maxHp × 0.2)` with a 0.5 mitigation fixture and the `assault` formation (proves no mitigation or formation)
    - a second strike → no-op
    - the hero `heroStats` damage is unchanged
  - **Review Focus 2:**
    - a boss shield larger than the strike absorbs all of it
    - a smaller shield breaks and the rest hits HP
    - crossing a phase threshold and an `hpBelow` threshold together → `phase` event and summon within the next two ticks
    - a killing strike → outcome `win`
    - a strike mid-cast → `boss.cast` still present and resolves
  - **Confirm (Review Focus 1, 4):**
    - with `needsConfirm`, a direct strike without prep is a no-op
    - prep by `p1` + strike by `p1` is a no-op
    - prep by `p1` + strike by `p2` fires
    - a prep left 6 s expires and the gauge stays full
  - **Stars:** `evaluateStars` gives the same result for two `summarize` outputs that differ only by `log.valorStrike`.
- [ ] **Step 2: Run them.** `npx vitest run tests/engine/valor.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** `npx vitest run tests/engine tests/game/stars.test.js` → PASS.
- [ ] **Step 5: Commit.** `feat: add the Valor Strike gauge and strike to the engine`.

### Task 3: Valor unlock, config, save and co-op

**Files:** Modify `src/data/vocab.js` (`FEATURE_IDS = ['skillUpgrade', 'valorStrike']`), `src/data/validate.js` (`rewards.unlockFeature` must be in `FEATURE_IDS`), `src/save/schema.js`, `src/game/party.js`, `src/net/{protocol,coop,coop-difficulty,coop-ai}.js`, the co-op host battle start (where the host builds its config; find it from `buildBattleConfig` call sites in `src/ui/screens/{battle,coop}.js`); Test `tests/save/schema.test.js`, `tests/game/party.test.js`, `tests/data/validate.test.js`, `tests/net/coop-protocol.test.js`, `tests/net/coop-session.test.js`

**Interfaces:**
- **Consumes:** Task 2's `createBattle({ valor })` and commands.
- **Produces:**
  - **Save:** `createNewSave` gives `features: { skillUpgrade: false, valorStrike: false }`. `sanitizeSave` reads every id in `FEATURE_IDS` with `boolOr`. `rederiveUnlocks` already sets `features[unlockFeature]`, so it needs no change.
  - **Config:** `buildBattleConfig` returns `valor: { enabled: actual === DIFFICULTY_HARD && save.features.valorStrike === true, needsConfirm: false }`.
  - **Co-op host:** when it builds the battle, it sets `needsConfirm = humanPlayers ≥ 2` (`room.players.length`).
  - **Snapshots:** `serializeState`/`hydrateState` carry `valor`. Hydrate a garbled value to `null`, and copy `prep` only when it is a plain object.
  - **Protocol:** `PROTOCOL_VERSION = 3`, `MIN_HARD_PROTOCOL = 3`. Update the comment to "v3 adds Valor Strike commands".
  - **Guest commands:** `GUEST_CMD_TYPES` += `valorPrep`, `valorStrike`, `valorCancel`. The host forwards them as `{ ...cmd, playerId: pid }`, always overwriting any `playerId` the guest sent.
  - **Co-op AI:** `getCoopAiCommands(state, aiHeroIds, { humanCount })` returns `{ type: 'valorStrike', playerId: AI_PLAYER_ID }` (`AI_PLAYER_ID = 'ai'`, exported) when `state.valor?.prep` exists and `humanCount < 2`. The AI never preps on its own. Existing callers pass `humanCount` from the room.

- [ ] **Step 1: Write the failing tests.**
  - **Review Focus 3:** the three save cases above, and that `createNewSave` has the flag.
  - **Config:**
    - Hard + unlocked → `valor.enabled`
    - Normal + unlocked → `enabled: false`
    - Hard + locked → `enabled: false`
  - **validate:** rejects `unlockFeature: 'nope'`.
  - **Protocol:**
    - the snapshot round-trip keeps the gauge, `used` and `prep`
    - a garbled `valor` hydrates to `null`
    - `joinRefusal` refuses a v2 guest in a Hard room
  - **Session (Review Focus 1):** a guest's `valorStrike` carrying the host's `playerId` reaches the engine with the guest's id. With a host prep, that confirm then fires; with the guest's own prep, it does not.
  - **AI:** confirms a prep when `humanCount` is 1; does not when it is 2; never preps.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** `npx vitest run tests/save tests/game tests/data tests/net` → PASS.
- [ ] **Step 5: Commit.** `feat: unlock Valor Strike for Hard battles, with save and co-op confirm`.

Phase A end: `npm test` → green.

---

## Phase B — Chapter 7 content

### Task 4: Chapter 7 skeleton and 7-1 data (data task, no per-task review)

**Files:** Create `src/data/bosses-ch7.js` (exports `CHAPTER_7_BOSS_DEFS`, appended to `BOSS_DEFS` in `bosses.js` before hydration), `src/i18n/{en,zh-Hant}/bosses-3.js`; Modify `src/data/bosses.js`, `src/data/chapters.js` (`[1..7]`), `src/data/hard.js`, `src/i18n/{en,zh-Hant}/{index,world,result}.js`, `tools/sim/runner.mjs` (`DEFAULT_PARTIES`), `tools/sim/hard.mjs` (`HARD_PARTIES`, `OWNED_PARTIES`); Test `tests/data/{bosses,chapters,validate}.test.js`, `tests/game/progression.test.js`, `tests/save/schema.test.js` (old-save boss count), `tests/i18n/parity.test.js`

**Values.** Starting numbers come from 6-1 `coral-crab` and the minion from 6-2 `piranha-swarm`. Task 9 tunes them.
- **Chapter:** title zh `第七章・毒沼`, en `Chapter 7: Poison Mire`. `CHAPTER_LEVEL_CAPS` stays at 70; 80 arrives with 7-3 in slice 3.
- **Boss:** `bog-crocodile`, zh `沼澤巨鱷`, en `Bog Crocodile`. Stage `7-1`, chapter 7, `chapterBoss: false`, `recommendedLevel: 31`, physical. `info.required: ['mitigate', 'heal', 'aoe']`, `recommendedRoles: ['tank', 'support', 'mage']`.
- **Abilities:**

  | id | zh / en name | trigger | cast | target | responds | effect |
  |---|---|---|---|---|---|---|
  | `jaw-crush` | 巨顎重咬 / Jaw Crush | interval ~15, first ~12 | 3, not interruptible | `currentTarget` | `mitigate` | big damage |
  | `mud-ambush` | 泥沼偷襲 / Mud Ambush | interval ~16, first ~8 | 3, not interruptible | `lowestHpBack` | `mitigate`, `heal` | damage |
  | `call-leeches` | 喚來水蛭 / Call the Leeches | interval ~26, first ~18 | 0 | `self` | `aoe` | summon `leech-swarm` ×3 |

  Ability hints:
  - zh `巨顎咬向前排!` / en `The jaws snap at the front line!`
  - zh `牠沉進泥水,盯上了最虛弱的後排!` / en `It sinks into the mud, hunting your weakest back-row hero!`
  - zh `水蛭從沼澤爬出來了!` / en `Leeches crawl out of the bog!`
- **Minion:** `leech-swarm`, zh `水蛭群`, en `Leech Swarm`. It targets via the existing `getMinionTarget` (lowest HP ratio).
- **Info:**
  - Traits: zh `['牠一口就能咬碎盾牌。', '牠會潛進泥水,從背後偷襲。', '沼澤的水蛭專找最虛弱的人。']`, en equivalents.
  - Tips: zh `['前排要撐得住那一口。', '別讓後排的血掉太低。', '水蛭越積越多就麻煩了。']`, en equivalents.
  - Tips never mention Valor Strike, a skill or a combo.
- **Star 3:** `{ type: 'minHeroHpRatioAtLeast', threshold: 0.3 }`. This differs from 6-1 (`allAbilityUsesCountered`) and 6-2 (`noStatusExpired`). The label wording follows the existing `minHeroHpRatioAtLeast` labels; Task 9 may tune the threshold.
- **Rewards:** `{ xp: 2800, skillPoints: 2, unlockFeature: 'valorStrike' }`. Result text `result.feature.valorStrike`: zh `勇氣一擊開放了!(困難難度)` / en `Valor Strike unlocked! (Hard battles)`.
- **Hard row:** `HARD_BOSSES['bog-crocodile'] = { hpMult: 1.3, atkMult: 1.25, cooldownMult: 0.85, attackIntervalMult: 1 }`. It is not a chapter boss, so it has no transformation (Hard design §7). Task 9 tunes the numbers.
- **Sim parties:**
  - `DEFAULT_PARTIES['bog-crocodile']` uses only heroes owned before 7-1.
  - `HARD_PARTIES` and `OWNED_PARTIES` get two entries each, following the comments' conventions (the owned ones only from heroes owned after clearing 7-1 Normal).

- [ ] **Step 1: Write the failing tests.**
  - 7-1 is in stage order, chapter 7 is playable, `chapterTitle(7)` in both languages, and `validate` passes.
  - The first Normal clear sets `features.valorStrike` and `summary.unlockedFeatures` contains `valorStrike`; a Hard clear never grants it.
  - The old-save test counts 19 bosses.
  - The upcoming-chapter banner falls back to "more chapters coming".
  - Party ownership checks: `DEFAULT_PARTIES` / `OWNED_PARTIES` for 7-1 use only owned heroes (reuse the existing ownership test helpers).
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Add the data and text.** `tests/ui/appearance.test.js` fails for chapter 7 until Task 5; that is expected. Note it in the report.
- [ ] **Step 4: Run them again.** `npx vitest run tests/data tests/game tests/save tests/i18n` → PASS.
- [ ] **Step 5: Commit.** `feat: add chapter 7 and the bog crocodile`.

### Task 5: Chapter 7 look and sound (UI; parallel worktree allowed after Task 4)

**Files:** see File Structure; mirror commit `04a5e7e` file for file. Test `tests/ui/appearance.test.js` (+ `describe('chapter 7 arenas')`), `tests/ui/{boss-models,theme-css,scene-palette,music-tracks,arena-budget,scene-recipes}.test.js`, `tests/data/art.test.js`

**Direction (spec §9.7, §9.1):**
- **Palette:** murky olive and bog brown, with toxic lime as an accent only. It must pass the distinctness tests against chapter 1's green and chapter 4's purple.
- **Scenery:** dead trees, toxic pools (new liquid `bogWater`: slow and opaque), low drifting poison fog, reeds, and a mud ground texture. One arena recipe for 7-1 now; slices 2–3 add theirs.
- **Map scenery:** chapter 7 props on the map showcase.
- **Models:**
  - The crocodile is large, low and long, with jaws that open on attack and cast.
  - The leech swarm is several small leeches in one model, built with `swarm.js`.
  - Boss and minion portraits are SVG.
- **Music:** `CHAPTER_TRACKS[7]` is an original synth melody, darker and slower than chapter 6. The bog ambience is synth bubbles, a low drone and sparse frog-like chirps. No audio files.
- **Impact:** add a `jaw-crush` row in `impact-table.js` (heavy).

- [ ] **Step 1: Write the failing tests.**
  - `describe('chapter 7 arenas')`: the 7-1 scene has its own props, backdrop and ground seed; the liquid is `bogWater`.
  - The theme and scene palette are distinct.
  - The chapter 7 track passes the track check.
  - Boss and minion models are within budget and bounds.
  - The portraits pass.
- [ ] **Step 2: Run them.** `npx vitest run tests/ui tests/data/art.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again and check in the browser.** Expect PASS. Then use the `.superpowers/verify` Playwright harness for the chapter 7 map, the 7-1 boss-info showcase and the 7-1 arena. Frame time should be in line with chapter 6. Put the screenshots in the report.
- [ ] **Step 5: Commit.** `git add`, `npm run sw`, then commit `feat: add the poison mire look and sound`.

Phase B end: `npm test` → green, including `appearance.test.js`.

---

## Phase C — Battle UI

### Task 6: Valor HUD, strike show and result line (UI; parallel worktree allowed after Task 3)

**Files:** Create `src/ui/battle/valor-hud.js`, `styles/valor.css` (linked in `index.html`); Modify `src/ui/battle/render.js` (mount and patch only), `src/ui/screens/battle.js` (click → command), `src/ui/battle/{cues,impact-table}.js`, `src/ui/audio/sounds.js` (synth `valorStrike`), `src/ui/3d/vfx.js` (burst on the boss), `src/ui/screens/result.js` (stat line), `styles/phone.css`, `src/i18n/{en,zh-Hant}/{battle,result}.js`; Test new `tests/ui/valor-hud.test.js` (fake-dom), `tests/ui/cues.test.js`, `tests/tools/phone-css.test.js`

**Interfaces:**
- **Consumes:** `canStrike`, `state.valor` (Task 2), `playerId` in co-op (`ctx` already has `st.myId`).
- **Produces:**
  - `makeValorHud() → { el, bar, button }`
  - `patchValorHud(cache, view, state, { myId, coop }) → void`
  - `valorButtonCommand(state, myId) → Command | null`:
    - solo or `!needsConfirm` → `valorStrike`
    - no prep → `valorPrep`
    - prep by someone else → `valorStrike`
    - prep by me → `valorCancel`

**Copy:**

| key | zh | en |
|---|---|---|
| `battle.valor.label` | 勇氣 | Valor |
| `battle.valor.strike` | 勇氣一擊! | Valor Strike! |
| `battle.valor.used` | 已使用 | Used |
| `battle.valor.waiting` | 等隊友確認… | Waiting for your partner… |
| `battle.valor.confirm` | 確認勇氣一擊! | Confirm Valor Strike! |
| `result.valorDamage` | 勇氣一擊 {n} 傷害 | Valor Strike: {n} damage |

**Behaviour:**
- **HUD visibility:** the HUD exists only when `state.valor !== null`. The gauge fills with `gauge / max`.
- **Button:** disabled until `canStrike`; glowing when ready. With a prep, it shows `waiting` to the preparer and `confirm` to the others. After use, it shows `used` and the bar dims.
- **Strike show:** the `valorStrike` event gives the cue `{ kind: 'valorStrike' }`. It plays a heavy shake (existing tier, respecting `fx-settings`), a big float number at the boss, every living hero rig's attack animation, a vfx burst and the synth sound.
- **Result screen:** the stat line appears only when `log.valorStrike` exists. The share card does not change.
- **Phone:** no scroll, the button ≥ 44 px, and nothing overlaps the boss cast bar or hero cards.

- [ ] **Step 1: Write the failing tests.**
  - The HUD is absent with `valor: null`, so Normal shows nothing.
  - Disabled / ready / used states.
  - `valorButtonCommand` covers all four branches.
  - Review Focus 4: a guest view with the host's prep shows `confirm`.
  - The cue is emitted.
  - The result line shows only when struck.
  - The phone-css rule sits inside the media query.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.** Keep `render.js` and `battle.js` under 800 lines; `styles/battle.css` unchanged.
- [ ] **Step 4: Run them again and check phones.** `npx vitest run tests/ui tests/tools/phone-css.test.js tests/tools/source-size.test.js` → PASS. Then `npm run dev` + `npm run phone-check` on a Hard battle with the flag on, in both languages.
- [ ] **Step 5: Commit.** `git add`, `npm run sw`, then commit `feat: show the Valor Strike gauge and button in Hard battles`.

### Task 7: Minion target mark (spec §9.5)

**Files:** Modify `src/engine/targeting.js`, `src/ui/battle/render.js` (`makeUnitCard`, `updateHeroes`), `styles/valor.css` (or `hard.css` if Task 6 is not merged yet; never `battle.css`), `styles/phone.css` if needed, `src/i18n/{en,zh-Hant}/battle.js`; Test `tests/engine/displayed-target.test.js`, `tests/ui/markers.test.js` or the battle render test

**Interfaces — Produces:**
- `displayedMinionTarget(state) → Unit | null`: `null` when no minion is alive, otherwise `getMinionTarget(state)`.
- Each hero card gets a second mark, `.minion-mark`, with text `battle.minionTargeted` (zh `被追打`, en `Chased`). It is visible only on that hero. It must be visually distinct from the boss `target-mark` and may show alongside it.

- [ ] **Step 1: Write the failing tests.**
  - `null` without minions, and equal to `getMinionTarget` with minions (including dead minions ignored).
  - The render shows the mark on exactly one hero and hides it when the minions die.
  - It works from a hydrated guest snapshot.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** Expect PASS. Then `npm run phone-check` on a battle with minions (1-3 goblins).
- [ ] **Step 5: Commit.** `feat: mark the hero the minions are chasing`.

Phase C end: `npm test` → green.

---

## Phase D — Simulator and balance

### Task 8: Valor in the simulator, gauge tuning, Hard 1–6 check

**Files:** Modify `tools/sim/policies.mjs`, `tools/sim/runner.mjs`, `tools/sim/hard.mjs`, `src/engine/valor.js` (`VALOR_GAINS` / `VALOR_MAX` values only), `tests/tools/sim-smoke.test.js`; Create `tests/balance/valor.test.js`

**Interfaces — Produces:**
- **Runner:**
  - `simulateBattle({ …, valorStrike = false, valorMax })`: `buildSave` sets `features.valorStrike`, and `valorMax` overrides `valor.max` in the config. This is the tuner knob `valorMax`; register it in `knobs.mjs` as a config knob.
  - `simulateMany` adds `valorFillRate` (runs with a `log.valorFullAt`, divided by runs) and `valorEarlyRate` (wins with `log.valorFullAt ≤ duration / 2`, divided by wins). `log.valorFullAt` comes from Task 2's `gainValor`.
- **Hard profiles:** `simulateHard({ …, valorStrike })` defaults to `BOSS_BY_ID[bossId].chapter >= VALOR_SIM_CHAPTER` (`7`), so the existing Hard 1–6 tests run with it off unchanged.
- **Policy (spec §6.5, simplified and documented in a comment):**
  - `POLICIES.skilled.valorHold = 10`, `average.valorHold = 0`, `beginner.valorHold = 0`.
  - When `canStrike`, fire at once if the boss has a shield, or if the strike would kill (`boss.hp + shieldHp ≤ damage`). Otherwise fire after `valorHold` seconds since full.
  - The command is `{ type: 'valorStrike' }`. The sim never sets `needsConfirm`.

**Targets** (spec §6.2; `tests/balance/valor.test.js`, 200 runs):
- `veteran`, Hard 7-1: `valorEarlyRate ≥ 0.8`.
- `average` policy with the `owned` parties and skills 3, Hard 7-1: `valorFillRate ≥ 0.5`. This is my reading of "average fills before the boss falls in over half the runs".
- **Valor helps Hard 1–6 (spec §12):** for 1-3, 3-3 and 5-3 (`goblin-chief`, `frost-wyrm`, `fallen-angel`), veteran `winRate` with `valorStrike: true` is ≥ the result with it off, and strictly higher on at least two of the three.

- [ ] **Step 1: Write the failing tests.**
  - Smoke (`npm test`): a pinned-seed Hard 7-1 veteran run with valor on fires exactly one `valorStrike`.
  - Smoke: the same seed with valor off gives the same `simulateMany` result as before this task (pin the numbers first).
  - Balance: the three targets above.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement, then tune.** Tune `valorMax` with `npm run tune -- --boss bog-crocodile --difficulty hard --profile veteran --knob valorMax=60,80,100,120 --target valorEarlyRate=0.8:1`. If the gauge needs reshaping beyond its size, adjust `VALOR_GAINS` ratios once and re-run. Keep the winning value as `VALOR_MAX`, so Task 2's tests use the constant and not literals.
- [ ] **Step 4: Run them again.** `npx vitest run tests/tools/sim-smoke.test.js` and `npx vitest run --config vitest.balance.config.js tests/balance/valor.test.js tests/balance/sim-hard.test.js` → PASS (Hard 1–6 unmodified). Paste the tuner report into the task report.
- [ ] **Step 5: Commit.** `feat: teach the simulator Valor Strike and size its gauge`.

### Task 9: 7-1 balance with the tuner (data task, no per-task review)

**Files:** Create `tools/sim/ch7.mjs`, `tests/balance/chapter-7.test.js`; Modify `src/data/bosses-ch7.js`, `src/data/hard.js` (7-1 numbers only)

**Interfaces — Produces:**
- `CH7_SKILLED_PARTIES = { 'bog-crocodile': [[…], […]] }`, using heroes owned before 7-1.
- `simulateCh7Skilled({ bossId, runs, seed, level, formation }) → best result`, following spec §5.1:
  - `POLICIES.skilled` + `useCombos`
  - skills `[3, 3]`
  - combos via `combosUnlockedBefore`
  - level = `recommendedLevel`
  - the best party by win rate, then three-star rate
- It registers `ch7Skilled` in `PROFILE_RUNNERS`.

**Targets** (spec §5.2, §5.3; all in `tests/balance/chapter-7.test.js`):

| Profile | Target |
|---|---|
| `ch7Skilled` (Normal) | win rate 0.60–0.75 |
| `average` (Normal) | win rate 0.25–0.40 |
| Normal wins | median 90–160 s |
| `coached` + inspire 3 | ≥ 0.60 |
| each of the 4 formations, `ch7Skilled` | ≥ 0.50 |
| `veteran` (Hard, valor on) | 0.50–0.65 |
| `owned` (Hard) | ≥ 0.10 |
| `veteran` three-star rate | > 0 |
| Hard wins | median ≤ 210 s |
| level invariance | `veteran` at 31 vs 70 within 8 points at 200 runs (80 is added in slice 3) |

- [ ] **Step 1: Write the balance tests.** Write them exactly as the table, with the priority order of spec §5.4 as the order of `describe` blocks.
- [ ] **Step 2: Run them.** `npx vitest run --config vitest.balance.config.js tests/balance/chapter-7.test.js` → FAIL.
- [ ] **Step 3: Tune Normal.** `npm run tune -- --boss bog-crocodile --difficulty normal --profile ch7Skilled --knob hpMult=… --knob atkMult=… --knob power:jaw-crush=… --knob power:mud-ambush=… --target winRate=0.6:0.75 --target medianWinDuration=90:160`. Then check `average` and `coached` at the chosen values. If `average` misses, run a second tuner pass on the minion knobs and `power:mud-ambush` with `average` as the profile and `ch7Skilled` checked after. Paste the chosen values into `bosses-ch7.js`.
- [ ] **Step 4: Tune Hard** with `--profile veteran --difficulty hard` on the `HARD_BOSSES` multipliers, with `--target winRate=0.5:0.65 --target threeStarRate=0.01:1`. Check `owned` afterwards.
- [ ] **Step 5: Run the balance file once.** Report each target with its actual number. A miss is reported, not looped (spec §3). Do not touch chapters 1–6 or the Valor values.
- [ ] **Step 6: Commit.** `feat: tune the bog crocodile on Normal and Hard`.

### Task 10: Verify, coverage, browser, user play-test

- [ ] **Step 1: Run the full suite.** `npm test` → all green, then `npm run test:coverage` → report the overall numbers.
- [ ] **Step 2: Run the balance suite.** `npm run test:balance` → report results; misses are written down with their numbers.
- [ ] **Step 3: Check phone layouts.** `npm run dev` + `npm run phone-check` → no failures, in zh and en. Cover:
  - the Hard battle with the valor HUD (empty, ready, used)
  - the 7-1 battle with the minion mark
  - the 7-1 result screen with the unlock line
  - the chapter 7 map
- [ ] **Step 4: Play it in the browser** (Playwright harness, spec §12).
  - 7-1 Normal (unlock message) and 7-1 Hard (strike once).
  - Hard 1-1 (strike once).
  - Co-op with two contexts on Hard: the host preps, the guest confirms, both screens show the gauge and the strike. A guest pressing alone does nothing.
  - Import an old save without the new fields.
- [ ] **Step 5: Check the working tree.** `git status` shows only the intended changes, and the `sw.js` freshness test is green.
- [ ] **Step 6: Hand over for play-testing.** The user plays slice 1 on the dev server before slice 2's plan is written (spec §11). Their feedback goes into the spec's "追加決定" section.

## Execution notes

- **Order and parallelism:**
  - Task 1 is independent of Tasks 2–3 and can run alongside them.
  - Task 4 needs Task 3 (`FEATURE_IDS`).
  - Tasks 5, 6 and 7 can run in a parallel worktree once Tasks 3 and 4 are in.
  - Task 8 needs Tasks 2–4. Task 9 needs Tasks 1, 4 and 8.
- **Models:** Sonnet implementers. Code-task reviews (Tasks 1, 2, 3, 5, 6, 7, 8) by Opus. One final whole-branch review by Fable before the user play-test.
