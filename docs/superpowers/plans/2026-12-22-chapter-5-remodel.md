# Chapter 5 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 5 becomes a marble terrace above a sea of clouds, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** As chapters 6 and 7: a terrain kind (`terrace`), landmark prop kinds, a painted ground layout, bosses from `sculpt.js` and `cuteEye`.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.7. On 2026-12-22 the user approved chapter 7 and asked for chapters 1 to 5 next; the order is 5, 3, 4, 2, 1.

## Global Constraints

Those of `2026-12-22-chapter-7-remodel.md`, plus:

- Branch `feat/remodel-ch5`, on top of `feat/remodel-ch7`. No merge or push without the user's word.
- White marble must not clip to a flat sheet: boss against floor and floor against cloud must both be readable.
- Keep: the warden's greatsword and gold, the hawk rider pair, the angel's second phase (`setPhase`: black wings, violet glow, irises), her orb and three crystals, `featherWing` as the one wing builder, and the 4.35 top limit of the angel.

## Review Focus

1. **5-3 changes phase and back:** every part takes the new look, and a hit flash restores to it.
2. **Swords, lances and orbs** stay out of the face and above the floor in every swing.
3. **The rider stays seated** on the hawk while the hawk's head and wings move.
4. **Columns and railings** hide no unit on a phone in landscape or at 1024x768.
5. **Bright scene:** rings, cast circles and white heroes stay readable on the marble.

## Tasks

### Task 1: Terrace terrain, marble floor, three landmarks

**Files:** create `terrain/terrace.js`, `appearance-ch5.js`, `props/{temple-gate,hawk-nest,rose-window}.js`; modify `terrain/index.js`, `props/index.js`, `appearance.js`, `textures/ground/temple.js`, `scene-recipes.js`; tests `terrain`, `landmarks`, `appearance`.

**Interfaces:** `terrain = { kind: 'terrace', seed, discRadius, columns: [[x, z, height, broken] ...], beams: [[i, j] ...] }`; mesh parts `clouds`, `steps`, `columns`. Landmarks `templeGate`, `hawkNest`, `roseWindow`.

- [ ] Failing tests: clouds lie below the floor and drift; the steps start outside 7.5 and go down; the railing leaves the front open; own columns and landmark per boss.
- [ ] Build, render, test, commit, review.

### Task 2: Temple warden

- [ ] `REMODELLED` tests fail, then a round marble guardian with a big helmet, gold trim, small wings and a sword as tall as itself.

### Task 3: Storm hawk knight

- [ ] `REMODELLED` tests fail (two cute eyes: the hawk's), then a fat fluffy hawk with a tiny knight on its back.

### Task 4: Fallen angel

- [ ] `REMODELLED` tests fail, then a big-headed angel with a cracked halo, both looks kept.

### Task 5: Verify and hand over

- [ ] As chapter 7 Task 5, with 5-3 also in phase 2.
