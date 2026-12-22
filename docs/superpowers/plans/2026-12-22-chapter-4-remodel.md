# Chapter 4 Remodel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 4 becomes a broken rune platform hanging over a star abyss, with one landmark per boss and three cute-but-still-a-boss models.

**Architecture:** As chapters 3, 5, 6 and 7: a terrain kind (`voidRuin`), landmark prop kinds, runes engraved on the `void` ground, bosses from `sculpt.js` and `cuteEye`.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md` §5.1, §5.2, §5.4.1, §5.7. The user authorised chapters 1 to 5 on 2026-12-22 (order 5, 3, 4, 2, 1).

## Global Constraints

Those of `2026-12-22-chapter-3-remodel.md`, plus:

- Branch `feat/remodel-ch4`, on top of `feat/remodel-ch3`. No merge or push without the user's word.
- No pools: past the edge there is only the abyss with its stars.
- The recipes stay dark (tone `dark`), so bosses must be lighter or more saturated than the floor.
- Keep: the gargoyle's stone skin, bat wings, horns and violet cracks; the assassin's hood, two curved blades and scarf; the mage's faceless hood with star eyes, flared collar, staff, rune ring and orbs.

## Review Focus

1. **Dark bosses on a dark floor** stay readable at battle distance.
2. **Drifting pieces** never rise through the platform or hide the party.
3. **Blades, staff and claws** stay out of their owners' faces and above the floor in every swing.
4. **Landmarks stand on something**: an island of their own, not on nothing.
5. **The star pool, `obsidian` shards and `pillars`/`peaks`/`islands` backdrops** go only once no other chapter uses them.

## Tasks

### Task 1: Void ruin terrain, engraved runes, three landmarks

**Files:** create `terrain/void-ruin.js`, `appearance-ch4.js`, `props/{gothic-tower,blade-field,void-portal}.js`; modify `terrain/index.js`, `props/index.js`, `appearance.js`, `textures/ground/void.js`; tests `terrain`, `landmarks`, `appearance`.

**Interfaces:** `terrain = { kind: 'voidRuin', seed, discRadius, towers: [[x, z, height, broken] ...], bridges: [[heading, length] ...] }`; mesh parts `abyss`, `stars`, `edge`, `drift`, `ruins`. `islandParts(rand, [x, y, z], radius, colours)` is shared with the landmarks. Landmarks `gothicTower`, `bladeField`, `voidPortal`.

- [ ] Failing tests: the abyss lies far below; the stars twinkle; drifting pieces stay under the floor, outside the circle and bob; own towers and landmark per boss.
- [ ] Build, render, test, commit.

### Task 2: Three bosses

- [ ] `REMODELLED` tests fail, then: a pudgy stone gargoyle with small wings; a big-hooded little assassin with two curved blades; a round floating mage with star eyes.

### Task 3: Verify and hand over

- [ ] As chapter 7 Task 5; one cross-model review for the arena and bosses together.
