# Chapter 7 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 7 becomes a crooked boardwalk over a poison mire, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** Same shape as chapter 6: a terrain kind (`boardwalk`) named by `BOSS_LOOK[id].terrain`, landmark prop kinds in `PROP_BUILDERS`, a painted ground layout, and bosses built from `sculpt.js`, `eyes.js` (`cuteEye`) and detail textures.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.7. The user approved the style on 2026-12-22 and asked for chapter 7 in it.

## Global Constraints

The constraints of `2026-12-22-chapter-6-remodel-sample.md` apply (budgets, clear circle 7.5, slim lights from 6.0, front lower than 1.2, recipe colours only, seeded, rig contract, no gameplay change), plus:

- Branch `feat/remodel-ch7`. No merge or push without the user's word.
- Brighter than before, but still a gloomy mire: boss against ground and ground against surroundings must both be readable.
- Keep: 7-2's slime character, 7-3's trapped jaguar, 7-3's Hard second phase (`setPhase`: sacs, cracks, wings, mist, back halo), the crocodile's jaw that opens with the arm swing, the slime's puff.
- Build time at 4x CPU slowdown: at most 300 ms over `main`, median of 10, both sides interleaved.

## Review Focus

1. **7-3 changes phase on Hard and back:** sacs, cracks and mist sit on the new smaller body in both phases, and the locked and dead looks stay dark.
2. **Swinging arms of low bosses:** the crocodile's forelegs and the slime's nubs stay above the floor and off the face during cast, strike, hit and idle.
3. **The slime swells while casting:** eyes, cheeks and mouth stay on the surface and nothing pokes through.
4. **The jaguar stays readable** on the new terrain: above the water line, clear of posts and trees.
5. **Phone landscape and 1024x768:** trees, vines and posts hide no unit.

## Tasks

### Task 1: Boardwalk terrain, planked ground, three landmarks

**Files:** create `src/ui/3d/terrain/boardwalk.js`, `src/ui/3d/textures/ground/boards.js`, `src/ui/3d/props/{sunken-boat,slime-cauldron,cocoon-tree}.js`; modify `terrain/index.js`, `textures/ground.js`, `textures/ground/index.js`, `props/index.js`, `appearance.js`, `appearance-ch7.js`, `scene-recipes.js`; tests `terrain`, `landmarks`, `appearance`.

**Interfaces:** `buildBoardwalk(root, terrain, recipe, anim)` with `terrain = { kind: 'boardwalk', seed, bank, gap }`; mesh parts named `water`, `deck`, `trees`, `bubbles`. Landmark kinds `sunkenBoat`, `slimeCauldron`, `cocoonTree`, spots `[x, z, scale, rotation, lift]`.

- [ ] Failing tests: chapter 7 ids are in `CONVERTED`; the water lies below the deck and moves; the deck rim is ragged and starts at 7.5; bubbles stay outside 7.5; each boss has its own landmark; the matron keeps `trappedJaguar`.
- [ ] Build, run `terrain`, `landmarks`, `appearance`, `arena-budget`, `scene-recipes`, `recipe-colour-source` tests, render the sheet, commit, review.

### Task 2: Bog crocodile

- [ ] Add it to `REMODELLED` (detail floor, three materials, two cute eyes, old top); failing test that its forelegs stay above the floor on a strike and its jaw only opens.
- [ ] Chubby low body, big round head and snout, stubby legs, round scutes, few round teeth, smirk, soft belly, curled tail. Commit, review.

### Task 3: Sticky slime

- [ ] Add it to `REMODELLED`; failing test that eyes, cheeks and mouth lie on the jelly's surface at rest and at full puff.
- [ ] Bigger shiny eyes with a cheeky lid, layered jelly with a dripping rim, floating treasures, sprout. Commit, review.

### Task 4: Plague matron

- [ ] Add it to `REMODELLED`; failing tests that sacs and cracks touch her back in both phases and that `setPhase(1)` restores the first look.
- [ ] Small big-headed swamp witch: fluffy moth collar, round segmented body, moth wings with eyespots, feathery antennae and small antlers, grumpy smile, censer. Commit, review.

### Task 5: Verify and hand over

- [ ] Full `npm test`, forced battle states (7-3 also in phase 2), map, info, locked look, three screen sizes, `phone-check`, bundle size, build time.
- [ ] Final branch review by another model, fixes, before/after sheet, then ask the user.
