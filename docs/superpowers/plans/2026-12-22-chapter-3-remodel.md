# Chapter 3 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 3 becomes a frozen lake between ice cliffs, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** As chapters 5 to 7: a terrain kind (`iceLake`), landmark prop kinds, a repainted `snow` ground layout (now lake ice), bosses from `sculpt.js` and `cuteEye`.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.7. The user authorised chapters 1 to 5 on 2026-12-22 (order 5, 3, 4, 2, 1).

## Global Constraints

Those of `2026-12-22-chapter-5-remodel.md`, plus:

- Branch `feat/remodel-ch3`, on top of `feat/remodel-ch5`. No merge or push without the user's word.
- Pale ice must not clip to a flat sheet, and must not look like the pale marble of chapter 5: blue ice, dark water in the cracks, warm rock.
- Keep: the yeti's fur, ram horns, icicle beard and three shards; the lich's bones, crown, orb; the wyrm's long neck, scales, whiskers and ice crest.

## Review Focus

1. **White yeti on pale ice** stays readable at battle distance.
2. **Floes that bob** never rise through the fighting circle or into a prop.
3. **The lich's hands, orb and the yeti's fists** stay out of their own faces and above the floor in every swing.
4. **Cliffs** hide no landmark and leave the front open.
5. **The old `ice` pond, `peaks`/`pillars`/`islands` backdrops** are removed only if no other chapter uses them.

## Tasks

### Task 1: Ice lake terrain, lake-ice floor, three landmarks

**Files:** create `terrain/ice-lake.js`, `appearance-ch3.js`, `props/{snow-cave,frozen-throne,ice-nest}.js`; modify `terrain/index.js`, `props/index.js`, `appearance.js`, `textures/ground/snow.js`; tests `terrain`, `landmarks`, `appearance`.

**Interfaces:** `terrain = { kind: 'iceLake', seed, discRadius, cliffs: [[x, z, width, height] ...], falls: [index ...] }`; mesh parts `water`, `floes`, `banks`, `cliffs`. Landmarks `snowCave`, `frozenThrone`, `iceNest`.

- [ ] Failing tests: water lies below the floor; floes stay outside 7.5, under 0.15 and bob; banks rise behind and stay low in front; own cliffs and landmark per boss.
- [ ] Build, render, test, commit.

### Task 2: Three bosses

- [ ] `REMODELLED` tests fail, then: a round fluffy yeti with big horns; a small big-skulled lich with an ice crown and trailing robe; a chubby long-necked baby ice dragon.

### Task 3: Verify and hand over

- [ ] As chapter 7 Task 5; one cross-model review for the arena and bosses together.
