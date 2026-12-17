# 第七章切片 2:7-2 黏黏小史萊姆、技能變體 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 7-2 (the sticky little slime, Normal and Hard) is playable. Its first Normal clear unlocks skill variants: 9 heroes each get one alternative quick skill, chosen on the party screen (and by the host in the co-op lobby). The choice is used in every battle, Normal and Hard, solo and co-op.

**Architecture:**
- **A variant is a swapped hero def.** Each of the 9 heroes carries `variant` (a small skill) in `src/data/heroes.js`. `heroDefFor(id, true)` returns a cached copy of the hero def whose `skills` is `[variant, ultimate]`. `buildBattleConfig` puts that def on the battle hero. The engine, coach, co-op AI, seal targeting and simulator all read `hero.def.skills`, so they pick up the variant without changes.
- **The choice is a save field** (`heroes[id].useVariant`). It only takes effect when `features.skillVariants` is on.
- **Co-op:** the hero unit carries `skillVariant: true`, so the snapshot keeps it and the guest rebuilds the same def. The lobby room carries `variantHeroIds`, so the guest's hero tips match.
- **Balance:** the tuner gets variant knobs and a `variantShowcase` profile, so the §7.4 targets for the under-used heroes are tuned by script, not by hand.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest (`npm test`, `npm run test:balance`), `npm run tune`, `npm run phone-check`, `npm run sw`. No new dependencies, images or audio files.

**Spec:** `docs/superpowers/specs/2026-12-16-chapter-7-design.md`, mainly §2, §3, §5, §7, §9.2, §9.4, §10, §11 slice 2 and §12. Read it first. Slice 1's plan (`docs/superpowers/plans/2026-12-17-chapter-7-slice-1.md`) sets the pattern for content, look and tuner tasks. Commit `04a5e7e` and slice 1's 7-1 look commits show the arena and model pattern.

## Global Constraints

- **Branch.** Cut a new branch `chapter-7-slice-2` from `main` (slice 1 is already merged and pushed). The user decides about merging after the play-test.
  - Leave the untracked `.impeccable/`, `TitleScreen.jpg` and the two language-switch docs alone.
- **Chapters 1–6 and 7-1 stay as they are.** Their data, numbers, tips, star conditions and Hard rows do not change. The existing Normal, Hard, Valor and 7-1 balance tests pass unmodified. Sims run with no variants unless a test asks for them.
- **Variant rules (spec §7.1, user):**
  - one alternative **quick** skill per variant hero; the ultimate never changes
  - the variant shares `skillLevels[0]` (same upgrades, no extra skill points)
  - chosen per hero on the party screen and saved; the battle screen still has two buttons per hero
  - unlocked by the first **Normal** clear of 7-2 (`rewards.unlockFeature: 'skillVariants'`); before that, and whenever the feature is off, every battle uses the original quick skill whatever the save says
  - works in Normal and Hard, in every chapter
  - co-op uses the **host's** save
- **Variant list (spec §7.3):** exactly these 9 heroes: `shield-knight`, `dawn-priest`, `gale-ranger` (the three cleanse variants), `void-walker`, `tide-warden`, `winter-berserker`, `forest-guardian`, `moon-mystic`, `ember-gunner`. No variant for the other 11 heroes or the jaguar.
- **Anti-goals (spec §2):**
  - no variant is strictly better than the original on every tested boss
  - coach prompts, boss tips and failure advice never suggest a variant the player has not chosen (keep-difficulty rule)
  - old saves load, and unlocks, Hard records and variant choices survive
- **Skill rules:** small-skill cooldown 7–12 (`SMALL_SKILL_COOLDOWN`), description length within `SKILL_DESC_MAX_LENGTH` (20) in both languages, upgrades built by the same `small()` helper. `validate.js` checks variants exactly like the quick skill.
- **7-2 rules (spec §9.2):**
  - interruptible gulp (cast 3 s)
  - sticky goo that seals the top-attack hero who cannot cleanse (the existing `topAtkNonCleanser`) until cleansed
  - jelly shell (a boss shield, answered with burst)
  - star 3 from an existing type, different from 7-1's `minHeroHpRatioAtLeast`
  - boss cast time is 0 or 2.5–3
  - not a chapter boss, so it has no Hard transformation
- **Balance (spec §3, §5):**
  - heavy sims live only in `tests/balance/` (`npm run test:balance`, 2 workers)
  - tune with `npm run tune`, never by hand trial and error
  - a missed target is reported with its real number; no extra fix round
  - 7-2 sims use **no** variants (players have none yet at 7-2); Hard 7-2 sims have Valor on (`valorDefault`)
- **i18n:** every user-visible string goes into both `src/i18n/en/*` and `src/i18n/zh-Hant/*`. `tests/i18n/parity.test.js` and `no-cjk-in-src.test.js` stay green. Hero variant text uses the keys `hero.<id>.variant.name` and `hero.<id>.variant.desc` in `heroes.js`. 7-2 text goes in `bosses-3.js`.
- **Save:** stays `SAVE_VERSION = 1`.
  - `features.skillVariants` defaults to `false` and is re-derived from a cleared 7-2.
  - `heroes[id].useVariant` defaults to `false`. It is `false` for any hero without a variant.
- **Co-op protocol:** `PROTOCOL_VERSION` 4; new `MIN_VARIANT_PROTOCOL = 4`. `MIN_HARD_PROTOCOL` stays 3.
- **Size and code rules** (as slice 1):
  - files ≤ 800 lines, functions < 50 lines, nesting ≤ 4
  - no `console.log`, no `Object.hasOwn`, named constants
  - new objects instead of mutating shared refs
  - `styles/battle.css` must not grow; phone rules only inside `@media (max-height: 520px)` in `styles/phone.css`
  - buttons ≥ 44 px
  - `git add` new files before `npm run sw`, in the same task that adds them
- **Reviews (spec §3):** data/number tasks (4, 7, 8) get no per-task review. Code tasks (1, 2, 3, 5, 6) get one review each by a different model. One final whole-branch review.
- **Commits:** `<type>: <description>` with the Co-Authored-By trailer. During a task, run only the affected test files. Run the full `npm test` at the end of each phase.

## Review Focus

1. **A chosen variant with the feature locked** (an imported save, or a save from before 7-2): the battle, `partyCoverage`, the party tips and the lobby all use the original skill. Test in Task 1.
2. **Garbled or misplaced `useVariant`:** a non-boolean value, or `true` on a hero without a variant, loads as `false`. On the wire, `skillVariant: true` for a hero without a variant (or a garbled value) rebuilds the base def. Test in Tasks 1 and 2.
3. **Language switch after the variant def is cached:** the variant's name and desc, and the hero's name, follow the new language. The cached def keeps the i18n getters; it must not snapshot strings. Test in Task 1.
4. **The sticky goo with a cleanse variant:** a hero whose chosen variant cleanses counts as a cleanser, so `topAtkNonCleanser` skips them. The same hero with the original skill can be sealed. Test in Task 4.
5. **Upgrades carry over:** at quick-skill level 3 the variant gets `powerScale` 1.3 and its own cooldown step (never below 7). Switching back keeps the same level. Test in Task 1.

## File Structure

| File | Responsibility |
|---|---|
| `src/data/heroes.js` | `variant` on 9 heroes, `VARIANT_HERO_IDS`, `heroDefFor`, exported `smallSkill` |
| `src/i18n/hero-text.js`, `src/i18n/{en,zh-Hant}/heroes.js` | Variant text |
| `src/data/{vocab,validate}.js` | `FEATURE_IDS` + `'skillVariants'`; variant validation |
| `src/save/schema.js` | `useVariant` field, sanitizing |
| `src/game/party.js` | `variantsUnlocked`, `usesVariant`, `battleHeroDef`, `chooseVariant`, `partyCoverage(…, save)`, battle config |
| `src/engine/state.js` | `skillVariant` flag on the hero unit |
| `src/net/{protocol,coop,coop-difficulty}.js` | Hydrate the variant def, protocol 4, `room.variantHeroIds`, outdated-guest rule |
| `src/ui/variant-picker.js` (new), `src/ui/screens/{party,coop,battle}.js`, `src/ui/view-models.js`, `styles/variant.css` (new), `styles/phone.css`, `index.html`, `src/i18n/{en,zh-Hant}/{screens,coop,result}.js` | Picker, roster tag, lobby, advice from battle defs, unlock line |
| `src/data/bosses-ch7.js`, `src/data/hard.js`, `src/i18n/{en,zh-Hant}/bosses-3.js` | 7-2 data and text |
| `src/ui/3d/bosses/{ch7,sticky-slime}.js` (new model file), `src/ui/3d/{appearance,scene-recipes}.js`, `src/ui/3d/textures/ground.js`, `src/ui/3d/showcase/common.js`, `src/data/art/enemies.js`, `src/ui/battle/impact-table.js` | 7-2 look |
| `tools/sim/{runner,knobs,tune,ch7,hard}.mjs` | Variants in the sim, variant knobs, `variantShowcase` profile, 7-2 parties |
| `tests/balance/{ch7-suite.js (new), chapter-7.test.js, chapter-7-2.test.js (new), variants.test.js (new)}` | 7-2 and variant targets |

---

## Phase A — Skill variants

### Task 1: Variant data, save field and battle def

**Files:** Modify `src/data/heroes.js`, `src/i18n/hero-text.js`, `src/i18n/{en,zh-Hant}/heroes.js`, `src/data/vocab.js`, `src/data/validate.js`, `src/save/schema.js`, `src/game/party.js`, `src/engine/state.js`; Test `tests/data/{heroes,validate}.test.js`, `tests/save/schema.test.js`, `tests/game/party.test.js`, new `tests/game/variants.test.js`

**Interfaces — Produces:**
- `HERO_BY_ID[id].variant`: a `small({...})` skill with an extra `id` field (the variant id below). It exists only on the 9 heroes.
- `VARIANT_HERO_IDS: string[]` (the 9 ids, roster order).
- `heroDefFor(heroId: string, useVariant: boolean) → heroDef`:
  - It returns `HERO_BY_ID[heroId]` when `useVariant` is false or the hero has no variant.
  - Otherwise it returns a **cached** variant def (the same object on every call). Build it by copying the base def's own property descriptors (`Object.defineProperties({}, Object.getOwnPropertyDescriptors(def))`), so the i18n getters stay live. Then set `skills: [def.variant, def.skills[1]]` and `variantActive: true`.
  - It returns `undefined` for an unknown id.
- `smallSkill(spec)`: the existing `small()` helper, exported for the tuner's variant knobs.
- `FEATURE_IDS = ['skillUpgrade', 'valorStrike', 'skillVariants']`.
- **Save:** the hero record is `{ unlocked, skillLevels, useVariant }`. `sanitizeHero` keeps `useVariant` only when it is boolean `true` and the hero is in `VARIANT_HERO_IDS`; otherwise it is `false`.
- **`src/game/party.js`:**
  - `variantsUnlocked(save) → boolean` (`save.features?.skillVariants === true`)
  - `usesVariant(save, heroId) → boolean` (unlocked && `save.heroes[heroId]?.useVariant === true` && the hero has a variant)
  - `battleHeroDef(save, heroId) → heroDef` (`heroDefFor(heroId, usesVariant(save, heroId))`)
  - `chooseVariant(save, heroId, useVariant: boolean) → { ok: true, save } | { ok: false, reason: 'unknown' | 'noVariant' | 'locked' }`. It returns a new save. A locked hero (`!unlocked`) is refused as `'locked'`. Choosing while the feature is off is allowed, because the choice is stored but has no effect until unlock.
  - `partyCoverage(partyIds, bossDef, save = null)` reads skills from `battleHeroDef(save, id)` when a save is given.
  - `buildBattleConfig` takes each hero's `def` from `battleHeroDef(save, id)`.
- **Engine:** `createHero` sets `skillVariant: def.variantActive === true` on the unit.

**Variant table** (spec §7.3 jobs; starting numbers, Task 8 tunes power and cooldown only):

| Hero | id | zh / en name | cd | target | responds | effects | zh desc |
|---|---|---|---|---|---|---|---|
| shield-knight | `purifying-bulwark` | 淨化壁壘 / Purifying Bulwark | 12 | allAllies | cleanse | cleanse; `mitigate 0.3, 3 s, target: 'self'` | 解除全隊壞狀態,自己稍微減傷 |
| dawn-priest | `cleansing-dawn` | 滌淨晨光 / Cleansing Dawn | 9 | allAllies | cleanse, heal | cleanse; heal 0.08 | 解除全隊壞狀態,補一點血 |
| gale-ranger | `clearing-wind` | 清風 / Clearing Wind | 10 | allAllies | cleanse | cleanse; `haste 0.15, 4 s` | 清風解除全隊壞狀態並加速 |
| void-walker | `void-snap` | 虛空閃擊 / Void Snap | 11 | focus | interrupt | damage 1.6 magic; interrupt | 閃到魔王身邊打斷施法 |
| tide-warden | `tidal-ward` | 潮汐護盾 / Tidal Ward | 9 | lowestAlly | mitigate | shield 0.3 of target max HP, 5 s | 給血最少的隊友一層護盾 |
| winter-berserker | `frost-cleave` | 寒霜橫掃 / Frost Cleave | 9 | allEnemies (auto) | aoe | damage 1.3 physical; `slow 0.2, 4 s` | 橫掃所有敵人並緩速 |
| forest-guardian | `grove-shelter` | 林蔭庇護 / Grove Shelter | 12 | allAllies | mitigate | `mitigate 0.2, 4 s` | 全隊短暫減傷 |
| moon-mystic | `moonlit-tide` | 月光潮汐 / Moonlit Tide | 10 | allAllies | heal | heal 0.1; `regen 0.03, 5 s` | 月光治療全隊,持續回血 |
| ember-gunner | `armor-piercer` | 穿甲重彈 / Armor Piercer | 10 | focus | burst | damage 3.0 physical | 一發重彈打穿目標 |

- English descriptions are short equivalents within the same length rule the existing English hero tests apply.
- The design idea: each cold hero gives up its original job for a different one. Examples: the berserker trades interrupt for a sweep, the gunner trades a sweep for a burst, and the mystic trades a thin party shield for party healing. That makes each variant "another way to play", not an upgrade.

- [ ] **Step 1: Write the failing tests.**
  - `VARIANT_HERO_IDS` has exactly the 9 ids. Each variant passes `validateSkill(variant, 0)`. `validateHero` reports a bad variant (for example cooldown 13). No other hero has `variant`.
  - `heroDefFor(id, true)` gives the same object twice. Its `skills[0]` is the variant and its `skills[1]` is the base ultimate (`toBe`). Its `variantActive` is `true`. `heroDefFor(id, false)` and `heroDefFor('flame-swordsman', true)` return `HERO_BY_ID[...]`.
  - Review Focus 3: with the language set to `en`, `heroDefFor('void-walker', true).name` and `.skills[0].name` are English. After switching to `zh-Hant` they are Chinese (use the existing language-switch test helper).
  - **Save:**
    - `createNewSave` gives `useVariant: false` everywhere.
    - `sanitizeSave` keeps `true` on `void-walker`, but turns `'yes'` and `true`-on-`flame-swordsman` into `false`.
    - An old save without the field loads.
    - `features.skillVariants` is re-derived when 7-2 is cleared (this assertion goes into Task 4, because 7-2 does not exist yet).
  - `chooseVariant`: ok on an unlocked variant hero; `'noVariant'` on `flame-swordsman`; `'unknown'` on `'nope'`; `'locked'` on a locked hero. The input save is unchanged.
  - **Review Focus 1:**
    - With `useVariant: true` but `features.skillVariants: false`, `buildBattleConfig(...).heroes[i].def` is the base def and `partyCoverage(…, save)` ignores the variant.
    - With the feature on, it is the variant def, and coverage gains `cleanse` for a knight-variant party.
  - `createBattle` on that config gives the unit `skillVariant: true`.
  - Review Focus 5: with `skillLevels: [3, 1]`, `resolveSkill(variantDef.skills[0], 3)` has power × 1.3 and cooldown − 1 (or no step when that would fall below 7).
- [ ] **Step 2: Run them.** `npx vitest run tests/data tests/save tests/game/party.test.js tests/game/variants.test.js` → FAIL.
- [ ] **Step 3: Implement** per the Interfaces and the table. `hydrateHeroText` attaches `hero.<id>.variant.name/desc` when `hero.variant` exists.
- [ ] **Step 4: Run them again.** Same command → PASS. Also run `npx vitest run tests/i18n tests/engine` → PASS.
- [ ] **Step 5: Commit.** `feat: add skill variants for nine heroes`.

### Task 2: Variants in co-op and in failure advice

**Files:** Modify `src/net/protocol.js`, `src/net/coop.js`, `src/net/coop-difficulty.js`, `src/ui/screens/battle.js` (advice line only), `tools/phone-check.mjs` (advice call); Test `tests/net/coop-protocol.test.js`, `tests/net/coop-session.test.js`, new `tests/net/coop-variants.test.js`, `tests/game/advice.test.js`

**Interfaces:**
- Consumes: `heroDefFor`, `VARIANT_HERO_IDS`, `usesVariant` (Task 1).
- Produces:
  - `hydrateState` rebuilds each hero's def with `heroDefFor(h.id, h.skillVariant === true)`. `serializeState` needs no change, because `skillVariant` is a plain unit field.
  - `PROTOCOL_VERSION = 4` and `MIN_VARIANT_PROTOCOL = 4` (exported from `protocol.js`).
  - The room gains `variantHeroIds: string[]`: the party's heroes for which `usesVariant(hostSave, id)` holds. Set it when the room opens (from the `save` already passed to the room-creation call), and recompute it with `hostSetVariants(save)`, which is called after a lobby pick (Task 3) and when the party changes. The guest sanitizes it to known `VARIANT_HERO_IDS` with no duplicates.
  - Outdated guests, following the `coop-difficulty.js` pattern:
    - A guest with `v < 4` is refused with the existing `coop.error.outdated` when `room.variantHeroIds` is non-empty.
    - `hostSetVariants` leaves `variantHeroIds` unchanged and returns `{ ok: false, reason: 'coop.error.outdated' }` when an outdated guest is in the room and the new list would be non-empty.
  - **Failure advice:** `battle.js` passes `getFailureAdvice` the defs from the final battle state (`state.heroes`, matched to `result.partyIds` by id), not `HERO_BY_ID`. `phone-check.mjs` does the same. Advice can then name a skill the player actually had, and never a variant the player did not choose.

- [ ] **Step 1: Write the failing tests.**
  - **Round-trip:** a battle built with a variant knight → `serializeState` → JSON → `hydrateState`. The guest's knight def is `heroDefFor('shield-knight', true)`, and the other heroes are base.
  - **Review Focus 2:** a snap with `skillVariant: true` on `flame-swordsman`, or `skillVariant: 'x'` on the knight, hydrates to the base def.
  - The room opens with `variantHeroIds` from the host save. A v3 guest is refused only when the list is non-empty; a v3 guest joins a room with an empty list.
  - `hostSetVariants` with an outdated guest present is refused. Without one, it updates the list and syncs to guests.
  - Advice: a lost battle whose knight used `purifying-bulwark` gets cleanse advice that names `purifying-bulwark`'s name. The same battle with the base knight names no knight skill for cleanse.
- [ ] **Step 2: Run them.** `npx vitest run tests/net tests/game/advice.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** Same command → PASS, including the existing `coop-valor.test.js`.
- [ ] **Step 5: Commit.** `feat: carry skill variants through co-op and failure advice`.

### Task 3: Variant picker on the party screen and in the co-op lobby (UI; parallel worktree allowed after Task 2)

**Files:** Create `src/ui/variant-picker.js`, `styles/variant.css`; Modify `src/ui/screens/party.js`, `src/ui/screens/coop.js`, `src/ui/view-models.js` (roster row flag), `styles/phone.css`, `index.html` (stylesheet link), `src/i18n/{en,zh-Hant}/{screens,coop}.js`, `tools/phone-check.mjs` (a `party-variant` state); Test new `tests/ui/variant-picker.test.js`, `tests/ui/party-dispose.test.js` (still passes), `tests/tools/phone-check-rules.test.js` if the new state needs a rule

**Interfaces:**
- Consumes: `chooseVariant`, `usesVariant`, `variantsUnlocked`, `battleHeroDef` (Task 1); `hostSetVariants`, `room.variantHeroIds` (Task 2).
- Produces: `variantPicker({ heroId, save, readOnlyChosen = null, onChoose }) → HTMLElement | null`.
  - It returns `null` for a hero without a variant.
  - When locked, it shows one line: `party.variant.locked` = zh `小招變體:打贏 {boss} 後開放` / en `Quick-skill variant: unlocks after beating {boss}`. `{boss}` comes from `bossNameUnlocking('unlockFeature', 'skillVariants')`, the same as the combo lock hint.
  - When unlocked, it is a two-button group (`role="group"`, `aria-pressed`). Each button is ≥ 44 px tall and shows `party.variant.base` zh `原本:{name}` / en `Original: {name}`, or `party.variant.alt` zh `變體:{name}` / en `Variant: {name}`, followed by the skill desc. A press calls `onChoose(useVariant)`.
  - With `readOnlyChosen` (a boolean), it renders the chosen skill as text with no buttons. The guest's lobby uses this.

**Behaviour:**
- **Party screen:**
  - `roleTipBox` shows the picker under the hero line for the last-clicked hero.
  - The `party.tip.small` line shows the skill the battle will use (`battleHeroDef(save, id).skills[0]`).
  - A press runs `app.updateSave((s) => chooseVariant(s, id, v).save)` and redraws.
  - `partyScreenModel` coverage and the "missing" warning use `partyCoverage(…, save)`.
  - A roster card for a hero that `usesVariant` shows a small tag `party.variant.tag` (zh `變體` / en `Variant`).
- **Co-op lobby:**
  - The host's `renderHeroTip` shows the picker. A press updates the save, then calls `app.coop.hostSetVariants(save)`. If that is refused, it shows the outdated message as the existing difficulty toggle does.
  - The guest's tip uses `readOnlyChosen = room.variantHeroIds.includes(id)`, and its skill line and `missingRequiredForParty` use `heroDefFor(id, chosen)`.
- **Look:** follow the existing party-panel buttons (the formation picker) for size, colour and radius. These are not pill buttons, and they add no eyebrow or monospace labels (user UI blacklist). Phone: the picker fits the side panel without horizontal scroll.

- [ ] **Step 1: Write the failing tests** (fake DOM, as the other `tests/ui` screen tests).
  - Locked: one line with 7-2's boss name, and no buttons.
  - Unlocked: two buttons; the pressed one has `aria-pressed="true"`; a click calls `onChoose(true)`.
  - Read-only: no buttons, and it shows the variant name.
  - No variant: `null`.
  - Party screen: clicking the variant button updates `useVariant` in the save, the tip's small-skill line changes to the variant name, and the roster tag appears.
- [ ] **Step 2: Run them.** `npx vitest run tests/ui/variant-picker.test.js tests/ui/party-dispose.test.js` → FAIL.
- [ ] **Step 3: Implement.** `git add` the new files, then `npm run sw`.
- [ ] **Step 4: Run them again and check the screens.** Run the same tests → PASS. Then run `npm run dev` + `npm run phone-check -- --screens party,coop` (zh and en) → no failures. Take Playwright screenshots of the party screen, locked and unlocked, for the report.
- [ ] **Step 5: Commit.** `feat: choose skill variants on the party screen and in the lobby`.

Phase A end: `npm test` → green.

---

## Phase B — 7-2 content

### Task 4: 7-2 data (data task, no per-task review)

**Files:** Modify `src/data/bosses-ch7.js`, `src/data/hard.js`, `src/i18n/{en,zh-Hant}/{bosses-3,result}.js`, `src/ui/screens/result.js` (`FEATURE_KEYS`), `tools/sim/runner.mjs` (`DEFAULT_PARTIES`), `tools/sim/hard.mjs` (`HARD_PARTIES`, `OWNED_PARTIES`), `tools/sim/ch7.mjs` (`CH7_SKILLED_PARTIES`); Test `tests/data/{bosses,chapters,validate}.test.js`, `tests/game/{progression,party}.test.js`, `tests/save/schema.test.js`, `tests/engine/*` (seal targeting), `tests/i18n/parity.test.js`

**Values.** Starting numbers come from 6-2 `abyss-siren` and 5-3's `radiant-ward`. Task 7 tunes them.
- **Boss:** `sticky-slime`, zh `黏黏小史萊姆`, en `Sticky Slime`. Stage `7-2`, chapter 7, `chapterBoss: false`, `recommendedLevel: 33`.
  - `base: { hp: 72000, atk: 430, attackInterval: 1.8, mitigation: { physical: 0.2, magic: 0.2 }, damageType: 'magic' }`.
  - `info.required: ['interrupt', 'cleanse', 'burst']`, `recommendedRoles: ['assassin', 'support', 'marksman']`.
- **Abilities:**

  | id | zh / en name | trigger | cast | target | responds | effect | hint zh / en |
  |---|---|---|---|---|---|---|---|
  | `gulp` | 咕嚕吞噬 / Big Gulp | interval 18, first 10 | 3, interruptible | `allHeroes` | `interrupt` | damage 2.5 magic | 牠鼓起身體,準備一口吞下!/ It puffs up, ready to swallow everything! |
  | `sticky-goo` | 黏黏液 / Sticky Goo | interval 18, first 13 | 2.5, not interruptible | `topAtkNonCleanser` | `cleanse` | `seal 0, 8 s, cleansable` | 一團黏液飛向你最強的攻擊手!/ A glob of goo flies at your strongest attacker! |
  | `jelly-shell` | 果凍外殼 / Jelly Shell | interval 22, first 16 | 0 | `self` | `burst` | `bossShield 0.06, 7 s, onExpire damage 1.5 magic` | 牠縮進一層Q彈的外殼!/ It hides inside a wobbly jelly shell! |

- **Info** (never names a skill, a variant, a combo or Valor Strike):
  - Traits: zh `['小小一團,卻很難纏。', '黏液會讓英雄動彈不得。', '外殼Q彈,打不破就會反彈。']`, en equivalents.
  - Tips: zh `['別讓牠吞下去。', '被黏住的人要有人幫忙。', '外殼要一口氣打破。']`, en equivalents.
- **Star 3:** `{ type: 'allAbilityUsesCountered', abilityId: 'gulp', outcome: 'interrupted' }`. The label follows the existing labels of that type: zh `每一次咕嚕吞噬都被打斷`, en `Interrupt every Big Gulp`.
- **Rewards:** `{ xp: 2950, skillPoints: 2, unlockFeature: 'skillVariants' }`. `result.feature.skillVariants`: zh `技能變體開放了!(選隊畫面可替英雄換小招)` / en `Skill variants unlocked! (Swap quick skills on the party screen)`.
- **Hard row:** `HARD_BOSSES['sticky-slime'] = { hpMult: 1.3, atkMult: 2.0, cooldownMult: 0.85, attackIntervalMult: 1 }`. No transformation. Task 7 tunes it.
- **Sim parties** (heroes owned before 7-2, which by now is every roster hero except the jaguar). Each party covers interrupt, cleanse and burst. No variants.
  - `DEFAULT_PARTIES['sticky-slime']`
  - two `CH7_SKILLED_PARTIES` entries
  - two `HARD_PARTIES` entries and two `OWNED_PARTIES` entries, following the existing comment conventions

- [ ] **Step 1: Write the failing tests.**
  - 7-2 follows 7-1 in stage order and `validate` passes. `partyCoverage` of every sim party for 7-2 has no missing required response.
  - The first Normal clear sets `features.skillVariants` and `summary.unlockedFeatures` contains `skillVariants`. A Hard clear never grants it. `sanitizeSave` re-derives it from a cleared 7-2 (Task 1's deferred assertion).
  - The old-save test counts 20 bosses.
  - **Review Focus 4:**
    - In a 7-2 battle where the knight uses `purifying-bulwark` and has the highest attack among non-cleansers by construction, `sticky-goo` seals someone else.
    - With the base knight, the knight can be the target.
    - Use the existing targeting test helpers.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Add the data and text.** `tests/ui/appearance.test.js` may fail for 7-2 until Task 5; note it in the report.
- [ ] **Step 4: Run them again.** `npx vitest run tests/data tests/game tests/save tests/engine tests/i18n` → PASS.
- [ ] **Step 5: Commit.** `feat: add the sticky slime`.

### Task 5: 7-2 look (UI; parallel worktree allowed after Task 4)

**Files:** Create `src/ui/3d/bosses/sticky-slime.js`; Modify `src/ui/3d/bosses/ch7.js`, `src/ui/3d/appearance.js`, `src/ui/3d/scene-recipes.js`, `src/ui/3d/textures/ground.js`, `src/ui/3d/showcase/common.js`, `src/data/art/enemies.js`, `src/ui/battle/impact-table.js`; Test `tests/ui/{appearance,boss-models,scene-recipes,arena-budget,impact-table}.test.js`, `tests/data/art.test.js`

**Direction (spec §9.2, §9.7):**
- **Model:** a small, round, translucent slime with big eyes and an affectionate, cute face. It must read clearly against the bog.
  - It is smaller than the crocodile, but its framing still fills the boss zone like the other bosses (use the existing framing helpers; `tests/ui/framing.test.js` must stay green).
  - Idle: a slow squash-and-stretch wobble.
  - Attack and cast: a big puff-up for the gulp.
  - It is original: not a copy of any game's slime mascot.
- **Portrait:** 120×120 SVG that passes `tests/data/art.test.js`.
- **Arena:** a 7-2 recipe in the chapter 7 palette (slice 1). It has its own props (slime puddles, mossy stones, reeds), backdrop and ground seed, so it reads as a different spot in the same swamp.
- **Impact:** a `gulp` row (heavy) and a `jelly-shell` row (light) in `ABILITY_FX`.
- **Carry-over from slice 1:** turn the chapter 7 appearance tests into per-scene distinctness checks. 7-1 and 7-2 must differ in props, ground seed and backdrop, the way chapters 5–6 are checked.

- [ ] **Step 1: Write the failing tests.**
  - The 7-2 scene has its own props, backdrop and ground seed, distinct from 7-1.
  - The model is within budget and bounds.
  - The portrait passes.
  - The impact rows exist.
- [ ] **Step 2: Run them.** `npx vitest run tests/ui tests/data/art.test.js` → FAIL.
- [ ] **Step 3: Implement.** `git add`, then `npm run sw`.
- [ ] **Step 4: Run them again and check in the browser.** Expect PASS. Then use the `.superpowers/verify` Playwright harness for the 7-2 boss-info showcase and the 7-2 arena. Frame time should be in line with 7-1. Put the screenshots in the report.
- [ ] **Step 5: Commit.** `feat: add the sticky slime look`.

Phase B end: `npm test` → green, including `appearance.test.js`.

---

## Phase C — Simulator and balance

### Task 6: Variants in the simulator and the tuner

**Files:** Modify `tools/sim/runner.mjs`, `tools/sim/knobs.mjs`, `tools/sim/tune.mjs`, `tools/sim/ch7.mjs`; Test `tests/tools/{tune,sim-smoke}.test.js`

**Interfaces:**
- Consumes: `heroDefFor`, `smallSkill`, `VARIANT_HERO_IDS` (Task 1).
- Produces:
  - **Runner.** `simulateBattle({ …, skillVariants = [], variantDefs = {} })` and `simulateMany` pass both through:
    - `buildSave` sets `features.skillVariants = skillVariants.length > 0` and `useVariant: true` for those ids.
    - `variantDefs` (`{ [heroId]: skill }`) replaces that hero's variant skill in this battle only. It builds the def the same way `heroDefFor` does, never mutates `HERO_BY_ID`, and only touches heroes listed in `skillVariants`.
  - **Knobs** in `knobs.mjs`:
    - `applyVariantKnobs(values) → { [heroId]: skill }` (pure)
    - `vpower:<heroId>` scales each effect's `power`, `percentMaxHp` and status `value` in that hero's variant
    - `vcd:<heroId>` sets the cooldown and rebuilds the upgrades through `smallSkill` (cooldown must stay 7–12; out-of-range values are rejected with an error)
    - `splitKnobs` routes `vpower:`/`vcd:` keys to `applyVariantKnobs`
  - **`ch7.mjs`:**
    - `VARIANT_SHOWCASES = { [heroId]: { bossId, partyIds } }` for the 6 cold heroes (`void-walker`, `tide-warden`, `winter-berserker`, `forest-guardian`, `moon-mystic`, `ember-gunner`). Each one is a boss from 5-1 to 7-2 and a party that holds that hero and only heroes owned at that boss.
    - `simulateVariantShowcase({ heroId, runs, seed = 1, variantDefs }) → { variantWinRate, baseWinRate, defaultWinRate, variantVsDefault, variantGain }`. It uses the §5.1 skilled profile: `SKILLED_POLICY`, skills `[3, 3]`, `combosUnlockedBefore`, and the boss's recommended level.
      - `variantWinRate`: the showcase party with only this hero's variant on
      - `baseWinRate`: the same party with no variants
      - `defaultWinRate`: `DEFAULT_PARTIES[bossId]` with no variants
      - `variantVsDefault = variant − default`
      - `variantGain = variant − base`
  - **Tuner:** a `variantShowcase` profile with a required `--hero <id>`; it reports the five numbers above. For example: `npm run tune -- --profile variantShowcase --hero winter-berserker --knob vpower:winter-berserker=0.8,1,1.2 --knob vcd:winter-berserker=8,9,10 --target variantVsDefault=-0.05:1 --target variantGain=0.05:1`.
- How to pick showcases: give each cold hero a boss whose need its variant fills, where the showcase party has no other answer for that need. Examples:
  - the berserker's sweep on 6-2's piranhas or 7-1's leeches
  - the gunner's burst on 5-3's or 7-2's shell
  - the void walker's interrupt on 5-1's hymn or 7-2's gulp
  - the warden's ward against 5-2's or 7-1's ambush
  - the mystic's healing on 7-1
  - the guardian's party guard on 6-3's wave

- [ ] **Step 1: Write the failing tests** (fast, in `npm test`).
  - `applyVariantKnobs({ 'vpower:ember-gunner': 1.2 })` scales `armor-piercer`'s power to 3.6 and does not mutate `HERO_BY_ID`.
  - `vcd:ember-gunner=13` throws.
  - Smoke: a pinned-seed 7-1 skilled run with `skillVariants: ['winter-berserker']` casts `frost-cleave` at least once (read `log` or events). The same seed with no variants gives the same `simulateMany` numbers as before this task (pin them first).
  - `VARIANT_SHOWCASES` covers exactly the 6 cold heroes. Each party is legal (5 unique ids, owned at that boss).
- [ ] **Step 2: Run them.** `npx vitest run tests/tools/tune.test.js tests/tools/sim-smoke.test.js` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** Same command → PASS.
- [ ] **Step 5: Commit.** `feat: teach the simulator and tuner skill variants`.

### Task 7: 7-2 balance with the tuner (data task, no per-task review)

**Files:** Create `tests/balance/ch7-suite.js`, `tests/balance/chapter-7-2.test.js`; Modify `tests/balance/chapter-7.test.js` (use the suite; its known-miss pin and numbers stay exactly as they are), `src/data/bosses-ch7.js` and `src/data/hard.js` (7-2 numbers only)

**Interfaces — Produces:** `ch7BossSuite(bossId, { knownMisses = {} })`. It registers the same `describe` blocks as today's `chapter-7.test.js`, in the spec §5.4 priority order. `knownMisses` carries 7-1's `skilledAboveRange` pin, so 7-1's tests behave exactly as before.

**Targets** (spec §5.2, §5.3; same table as slice 1 Task 9, for `sticky-slime`):

| Profile | Target |
|---|---|
| `ch7Skilled` (Normal) | win rate 0.60–0.75 |
| `average` (Normal) | win rate 0.25–0.40 |
| Normal wins | median 90–160 s |
| `coached` + inspire 3 | ≥ 0.60 |
| each of the 4 formations, `ch7Skilled` | ≥ 0.50 |
| `veteran` (Hard, Valor on) | 0.50–0.65 |
| `owned` (Hard) | ≥ 0.10 |
| `veteran` three-star rate | > 0 |
| Hard wins | median ≤ 210 s |
| level invariance | `veteran` at 33 vs 70 within 8 points at 200 runs |

- [ ] **Step 1: Extract the suite and write the 7-2 file.** Then run `npx vitest run --config vitest.balance.config.js tests/balance/chapter-7.test.js`. Expect the same pass/fail as on `main` before this task.
- [ ] **Step 2: Run 7-2.** `npx vitest run --config vitest.balance.config.js tests/balance/chapter-7-2.test.js` → FAIL.
- [ ] **Step 3: Tune Normal.** `npm run tune -- --boss sticky-slime --difficulty normal --profile ch7Skilled --knob hpMult=… --knob atkMult=… --knob power:gulp=… --knob every:sticky-goo=… --target winRate=0.6:0.75 --target medianWinDuration=90:160`. Then check `average` and `coached`. If `average` misses, do one more pass with `average` as the profile and `ch7Skilled` checked after.
  - If the skilled profile is all-or-nothing again (it wins 100% or 0% at every setting, like 7-1), stop. Pin it as a known miss with its real number, the same way 7-1 does.
- [ ] **Step 4: Tune Hard.** Use `--profile ch7Hard --difficulty hard` on the `HARD_BOSSES` multipliers, with `--target winRate=0.5:0.65 --target maxThreeStarRate=0.01:1 --target ownedWinRate=0.1:1`.
- [ ] **Step 5: Run both chapter 7 balance files once.** Report each target with its actual number. A miss is reported, not looped (spec §3). Do not touch 1–6, 7-1, Valor or variant values.
- [ ] **Step 6: Commit.** `feat: tune the sticky slime on Normal and Hard`.

### Task 8: Variant balance (data task, no per-task review)

**Files:** Create `tests/balance/variants.test.js`; Modify `src/data/heroes.js` (variant `power`, `percentMaxHp`, status `value` and `cooldown` only)

**Targets** (spec §7.4, §2; 60 runs, seed 1):
- **Each cold hero earns a place:** for each of the 6 cold heroes, `simulateVariantShowcase` gives `variantVsDefault ≥ −0.05` **and** `variantGain ≥ 0.05`.
- **No variant is a plain upgrade:** for each of the 9 variant heroes and each boss from 5-1 to 7-2, swap the hero into `DEFAULT_PARTIES[boss]`, replacing the first hero with the same role, or else the first with the same row. Run the §5.1 skilled profile at 40 runs, with the variant on and then off. On at least one boss, the variant's win rate is **≤** the original's.
- **The cleanse variants answer the goo:** with the 7-2 `CH7_SKILLED_PARTIES` party, replace its only cleanser with a non-cleanser of the same role and give one starter its cleanse variant. Do this for each of the three starters. The `ch7Skilled` win rate is ≥ 0.50, and it is at least 5 points higher than the same party with the variant off. This is spec §2's "any player can build a cleanse with variants" check at the boss that teaches it.

- [ ] **Step 1: Write the balance tests** exactly as the targets.
- [ ] **Step 2: Run them.** `npx vitest run --config vitest.balance.config.js tests/balance/variants.test.js` → note which fail.
- [ ] **Step 3: Tune each failing cold hero** with the `variantShowcase` profile (Task 6 example command), on `vpower:` and `vcd:` only.
  - If a showcase cannot reach the band at any knob value, the implementer may pick a different showcase boss or party once and re-run.
  - After that, a miss is reported with its numbers.
- [ ] **Step 4: Re-run the anti-goal and cleanse checks** at the tuned values. A variant that now beats the original everywhere gets its `vpower` stepped back down by one grid step, and the run is reported.
- [ ] **Step 5: Run the whole balance suite once.** `npm run test:balance`. Chapters 1–6, Valor and 7-1 are unchanged (sims run without variants by default), so they must pass as before. Report every target with its number.
- [ ] **Step 6: Commit.** `feat: tune the skill variants`.

### Task 9: Verify, coverage, browser, user play-test

- [ ] **Step 1: Run the full suite.** `npm test` → all green, then `npm run test:coverage` → report the overall numbers.
- [ ] **Step 2: Run the balance suite.** `npm run test:balance` → report results; misses are written down with their numbers.
- [ ] **Step 3: Check phone layouts.** `npm run dev` + `npm run phone-check` → no failures, in zh and en. Cover:
  - the party screen with the picker, locked and unlocked
  - the co-op lobby hero tip (host and guest)
  - the 7-2 battle on Normal and Hard
  - the 7-2 result screen with the unlock line
  - the chapter 7 map with two bosses
- [ ] **Step 4: Play it in the browser** (Playwright harness, spec §12).
  - 7-2 Normal (unlock message), then pick a variant and check the battle button shows its name.
  - 7-2 Hard (Valor once).
  - A 1-1 battle with a variant (it works in every chapter).
  - Co-op with two contexts: the host picks a variant in the lobby, the guest's tip and battle buttons show it, and a guest cast of that hero fires the variant.
  - Import an old save without the new fields.
- [ ] **Step 5: Check the working tree.** `git status` shows only the intended changes, and the `sw.js` freshness test is green.
- [ ] **Step 6: Hand over for play-testing.** The user plays slice 2 on the dev server. Their feedback goes into the spec's "追加決定" section before slice 3's plan.

## Execution notes

- **Order and parallelism:**
  - Task 1 comes first; everything uses it.
  - Tasks 2, 4 and 6 can run in parallel after Task 1.
  - Task 3 needs Task 2.
  - Task 5 needs Task 4 and can run in a parallel worktree with Tasks 3 and 6.
  - Task 7 needs Tasks 4 and 6 (the tuner). Task 8 needs Tasks 6 and 7.
- **Models:** Sonnet implementers. Code-task reviews (Tasks 1, 2, 3, 5, 6) by Opus. One final whole-branch review by Fable before the user play-test.
- **Sim time:** the variant anti-goal check is the heaviest file (about 9 × 8 × 2 × 40 battles). Run it with the balance config's 2 workers and only at Task 8 Steps 2, 4 and 5.
