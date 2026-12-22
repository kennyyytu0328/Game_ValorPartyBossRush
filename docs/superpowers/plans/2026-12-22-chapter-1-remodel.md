# Chapter 1 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 1 becomes a clearing between giant trees with coiling roots, a waterfall and a stream, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** As chapters 2 to 7: a terrain kind (`forest`), landmark prop kinds, bosses from `sculpt.js` and `cuteEye`.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.6 step 4, §5.7. The user authorised chapters 1 to 5 on 2026-12-22 (order 5, 3, 4, 2, 1).

## Global Constraints

Those of `2026-12-22-chapter-2-remodel.md`, plus:

- Branch `feat/remodel-ch1`, on top of `feat/remodel-ch2`. No merge or push without the user's word.
- The first arena a new player sees: bright, friendly, and the lightest to load.
- Keep: the golem's mossy boulders, flowers, one oversized arm, amber chest crystal and no idle hook; the spore king's spotted cap, gills, root feet, small mushrooms and four spore pods; the chief's ears, tusks, fur mantle, bone armour, cleaver and war horn.

## Review Focus

1. **The spore king's cap** must not hide its eyes from the high battle camera.
2. **Trunks and roots** never hide the party, a boss or a landmark.
3. **The stream** lies in its bed: no water above the grass, no gap at the waterfall.
4. **Cleaver, horn and the big fist** stay out of their owners' faces and above the floor in every swing.
5. **Old code** (ponds, rivers, rocks, backdrops) goes only when nothing uses it any more; the showcases still work.

## Tasks

### Task 1: Forest terrain, three landmarks

**Files:** create `terrain/forest.js`, `appearance-ch1.js`, `props/{stone-circle,hollow-log,goblin-throne}.js`; modify `terrain/index.js`, `props/index.js`, `appearance.js`, `textures/ground/{slabs,meadow}.js`; tests `terrain`, `landmarks`, `appearance`.

**Interfaces:** `terrain = { kind: 'forest', seed, discRadius, trunks: [[x, z, size] ...], fall: [heading, height], stream: [from, to], earth }`; mesh parts `ground`, `water`, `rocks`, `trunks`, `roots`, `foam`, `leaves`. `forestHeight(terrain, x, z)` gives the ground's height. Landmarks `stoneCircle`, `hollowLog`, `goblinThrone`.

- [ ] Failing tests: the ground is flat inside the circle and climbs behind the boss; the stream lies below its banks and flows; the waterfall falls into the stream; roots stay out of the circle; own trunks and landmark per boss.
- [ ] Build, render, test, commit.

### Task 2: Three bosses

- [ ] `REMODELLED` tests fail, then: a mossy boulder golem with one huge arm; a grumpy little mushroom king; a pot-bellied goblin with huge ears.

### Task 3: Remove what nothing uses (spec §5.6 step 4)

- [ ] Search for users first; delete code and its tests together; the suite and every scene still pass.

### Task 4: Verify and hand over

- [ ] As chapter 7 Task 5; one cross-model review for the chapter and the clean-up.
