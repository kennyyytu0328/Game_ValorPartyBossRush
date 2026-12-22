# Chapter 2 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 2 becomes a platform of six-sided basalt columns in a lake of lava, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** As chapters 3 to 7: a terrain kind (`lavaLake`), landmark prop kinds, a hexagon slab layout for the `basalt` ground, bosses from `sculpt.js` and `cuteEye`.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.7. The user authorised chapters 1 to 5 on 2026-12-22 (order 5, 3, 4, 2, 1).

## Global Constraints

Those of `2026-12-22-chapter-4-remodel.md`, plus:

- Branch `feat/remodel-ch2`, on top of `feat/remodel-ch4`. No merge or push without the user's word.
- No pond: the lava lies all round the platform. It must not outshine the bosses or the red danger rings.
- Keep: the colossus's overlapping basalt plates, lava seams, furnace grate, horned shoulders and smoke vents; the shaman's horned mask, feathers, beads, brazier staff and three fire totems; the dragon's wings, horns, back spines, glowing belly plates, jaw and embers.

## Review Focus

1. **Warning rings** (red) stay readable beside glowing lava.
2. **Crust and columns** never rise through the platform or hide the party.
3. **Fists, staff, wings and jaw** stay out of their owners' faces and above the floor in every swing.
4. **Landmarks stand on columns**, not on lava.
5. **Moving lava** leaves nothing running once a scene is disposed.

## Tasks

### Task 1: Lava lake terrain, hexagon floor, three landmarks

**Files:** create `terrain/lava-lake.js`, `appearance-ch2.js`, `props/{forge,totem-altar,dragon-nest}.js`; modify `terrain/index.js`, `props/index.js`, `appearance.js`, `textures/ground/slabs.js`; tests `terrain`, `landmarks`, `appearance`, `ground-slabs`.

**Interfaces:** `terrain = { kind: 'lavaLake', seed, discRadius, cliffs: [[x, z, width, height] ...], falls: [cliff index ...] }`; mesh parts `lava`, `crust`, `columns`, `cliffs`, `falls`. `columnParts(rand, [x, y, z], radius, colours)` is shared with the landmarks. Landmarks `forge`, `totemAltar`, `dragonNest`.

- [ ] Failing tests: the lava lies below the floor and moves; the crust stays under the floor and drifts; the lava falls flow; own cliffs and landmark per boss; basalt slabs have six corners.
- [ ] Build, render, test, commit.

### Task 2: Three bosses

- [ ] `REMODELLED` tests fail, then: a chubby little furnace golem; a small shaman under a mask too big for it; a round baby-faced dragon with small wings.

### Task 3: Verify and hand over

- [ ] As chapter 7 Task 5; one cross-model review for the arena and bosses together.
