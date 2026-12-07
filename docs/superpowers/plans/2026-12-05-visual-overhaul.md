# 視覺翻新:多色場景與重塑魔王 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every 3D scene a multi-hue palette, gradient sky, painted ground and varied props, and rebuild all 12 bosses and 3 minions as distinct sculpted bodies, without changing gameplay.

**Architecture:** Five phases. Phase 1 is groundwork that leaves the picture unchanged (re-bundle three, split oversized files, add a sculpting kit and counting helpers). Phase 2 builds two complete samples (1-1 meadow + Stone Golem, 4-3 void + Void Mage) on new data tables (`SCENE_RECIPES`, ground painters, prop builders) and then **stops for the user's review**. Phases 3–5 roll the approved rules out to the other scenes, the other bosses and the heroes. Old and new scene code coexist only between Phase 2 and the end of Phase 3.

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build (re-bundled with esbuild), canvas-painted textures, vitest (node environment, `document` stubbed for 3D tests). No new runtime dependencies, image files or model files.

**Spec:** `docs/superpowers/specs/2026-12-05-visual-overhaul-design.md` — read it first; this plan argues from it. Section numbers below (5.1, 5.9 …) refer to it.

## Global Constraints

- No change to gameplay, numbers, abilities, star conditions, text, or screen layout. Only exception: the battle HUD overlaps fixed in Task 24A (user ruling at the gate, spec 5.13 item 8).
- No image, model or audio files; no new runtime packages. `background_example.jpg` is a reference only: never commit it, never load it.
- Only three.js classes exported by `src/ui/3d/vendor/three-slim.js`; new ones are added through `tools/build-three-vendor.mjs` (Task 2).
- Rig contract unchanged: an enemy builder is `(body, flashMeshes, orbitals) => { leftArm, rightArm, headHeight, radius, idle? }`. `idle` is the only addition.
- Appearance stays table-driven; a missing record throws. `tests/ui/appearance.test.js` keeps passing.
- Chapter tone: chapter 1 bright (1-2 mid), chapter 2 dark, chapter 3 bright, chapter 4 dark. Hub screens (title, party-less turntable, roster) dark. HUD panels: one neutral dark for all four chapters.
- Battle markers may change drawing style only (blend mode, dark backing, outline, thickness); colour, size, timing and meaning stay.
- Budgets (5.9), counted on meshes visible at battle start:

  | Item | Triangles | Meshes | Shadow casters |
  |---|---|---|---|
  | Boss | 12,000 | 45 | 15 |
  | Minion | 1,500 | 8 | 2 |
  | Hero | 3,000 | 18 | 4 |
  | Arena (ground, props, backdrop) | 30,000 | 90 | 30 |
  | Whole battle (arena + boss + 5 heroes + 6 minions, markers included) | 80,000 | 300 | meshes + casters ≤ 380 |

  Boss, minion and hero caps count the model only: the shared overlays (base ring, focus ring and their dark backings) are excluded and counted in the whole battle. The whole-battle mesh cap was 270, below the sum of its parts (273) before markers; raised to 300 at the gate. The draw-call cap (380) is unchanged.

  Today's baseline, measured 2026-12-05: boss 16–27 meshes / 300–1,600 triangles, arena 37–69 meshes / 1,100–3,300 triangles, hero 16–20 meshes / ~1,000 triangles; nearly every mesh casts a shadow.
- Textures: ground and sky ≤ 1024², everything else ≤ 512², built once and cached.
- Builders are deterministic: use the seeded generator, never `Math.random`, so two rigs of one boss are identical.
- Materials are never shared between two rigs (the locked-silhouette dimming mutates them); sharing inside one rig is fine.
- Single-file build may grow by at most 560 KB over the Task 1 baseline (was 200 KB; raised by the user at the gate, no simplification pass). After every task from 13A on, record `dist/valor-party.html` size and its delta in the ledger.
- Source files under `src/` (vendor excluded) ≤ 800 lines; functions < 50 lines; nesting ≤ 4. No `console.log`, no unnamed magic numbers.
- JS: build new objects instead of mutating shared references.
- Commit format `<type>: <description>`. Commit only after the user has said commits are allowed for this plan.
- Run only the affected test file while developing a task; full `npm test` at each phase end.
- Browser checks follow the project method: `npm run dev` on `http://127.0.0.1:5173/`, exact viewports through same-origin iframes, a prepared save in a spare slot (never slot 1), remove only keys you created.

## Spec Interpretations

- 5.1 "配色二暖冷與主色相反" is tested as: each recipe contains at least one warm colour (hue ≤ 70° or ≥ 320°) and one cool colour (hue 160°–280°). Grass green is neither, so the literal rule cannot be evaluated for chapter 1.
- 5.1 bright-chapter rule in `scene-palette.test.js` ("模型與背景的明度差夠大") is tested on the backdrop alone: sky luminance 0.18–0.55, stage luminance 0.08–0.40, and they differ by ≥ 0.10. Model-versus-backdrop contrast is checked by eye in the browser tasks.
- 5.12 draw calls: the whole-battle limit is enforced in node as `meshes + shadowCasters ≤ 380`; `renderer.info` is read in the browser only for the two samples and the final check.

## Review Focus

1. **Battle start stalls on a tablet** because a 1024² ground, a sky and a dozen skin textures are painted synchronously. Expected: no visible freeze entering a battle. → Task 12 measures arena + boss build time (≤ 300 ms on the dev laptop, ≤ 20 ms when cached).
2. **Memory grows across battles**: `dispose()` today only disposes the renderer, and geometry volume rises about eightfold. Expected: twenty battles in a row do not grow GPU memory. → Task 4 adds and tests `disposeTree`; Task 9 calls it from the battle scene and every showcase.
3. **A locked boss shows glowing dots** on its dark silhouette because glow sprites have no emissive to switch off. Expected: locked rigs show no glow at all. → Task 5 extends `dimLockedRig` and its test.
4. **A floating or idling boss dies badly**: the death pose tips the body 90° and sinks it 0.35; a hovering model or a running `idle` would hang in the air or keep waving. Expected: every boss falls to the ground and stops moving. → Task 11 (battle scene skips `idle` when not alive; verified by finishing a fight).
5. **Taller models push labels off screen** on short viewports (440–548 px high), where the HP label is placed from `headHeight`. Expected: boss HP label and damage numbers stay inside the stage and below the top bar. → Task 12 and Task 24 measure at heights 768, 685, 640, 595, 548, 500, 440.

## File Structure

| File | Responsibility |
|---|---|
| `tools/build-three-vendor.mjs` | Export list gains the sculpting and sprite classes |
| `src/ui/3d/textures/core.js` (new) | Canvas, cache, seeded random, glow sprite texture |
| `src/ui/3d/textures/ground.js` (new) | `GROUND_THEMES`, `GROUND_PAINTERS`, arena ground + bump, title floor |
| `src/ui/3d/textures/sky.js` (new) | `createSkyTexture` |
| `src/ui/3d/textures/surface.js` (new) | `SURFACE_KINDS`, `createSurfaceTexture`, `createSkinTexture` |
| `src/ui/3d/textures/liquid.js` (new) | `LIQUID_KINDS`, `createLiquidTexture` |
| `src/ui/3d/textures.js` | Barrel re-exporting the five files; existing imports keep working |
| `src/ui/3d/palette.js` | Adds colour maths (`hueOf`, `hueDistance`, `saturationOf`, `luminanceOf`) and tone to `chapterScene` |
| `src/ui/3d/scene-recipes.js` (new) | Pure data: `SCENE_RECIPES` per boss id plus `hub`; `sceneRecipe(id)` throws when missing |
| `src/ui/3d/sky.js` (new) | `applySky(scene, recipe)` |
| `src/ui/3d/lighting.js` (new) | `addSceneLights(target, recipe, opts)` shared by arenas and showcases |
| `src/ui/3d/markers.js` (new) | `makeGroundRing`, `makeGroundDisc`: battle markers that read on bright and dark ground |
| `src/ui/3d/budget.js` (new) | `countTree`, `disposeTree` |
| `src/ui/3d/model-parts.js` | Adds `addDetail`, `flashRig`, `clearFlash` |
| `src/ui/3d/model-kit.js` (new) | Sculpting helpers: `lathe`, `tube`, `membrane`, `jitter`, `eye`, `glowSprite` |
| `src/ui/3d/bosses/ch1.js … ch4.js`, `minions.js`, `index.js` (new) | Enemy builders, one file per chapter; `index.js` exports `ENEMY_BUILDERS` |
| `src/ui/3d/models.js` | Keeps hero model, shared overlays, `createEnemyModel`; re-exports `ENEMY_BUILDERS` |
| `src/ui/3d/models-ch4.js` | Deleted once chapter 4 builders live in `bosses/ch4.js` |
| `src/ui/3d/props/nature.js`, `stone.js`, `lights.js`, `index.js` (new) | Prop builders; `index.js` exports `PROP_BUILDERS` |
| `src/ui/3d/environments.js` | Arena assembly only; re-exports `ENV_PRESETS` (legacy, removed in Task 17) and `PROP_BUILDERS` |
| `src/ui/3d/showcase/common.js`, `map.js`, `party.js`, `turntable.js`, `title.js` (new) | The four showcases, split |
| `src/ui/3d/showcase.js` | Barrel re-exporting the four creators and `BOSS_THEME` |
| `src/ui/3d/battle-scene.js` | Uses markers, `idle`, `flashRig`, `disposeTree`; gains `stats()` |
| `styles/themes.css` | Neutral panels per chapter, desaturated page gradient |
| `tests/ui/*.test.js` | New: `three-vendor`, `source-size`, `budget`, `model-kit`, `scene-recipes`, `markers`, `boss-models`, `arena-budget`; extended: `rig-dim`, `appearance`, `scene-palette`, `theme-css` |

All 3D tests that build geometry stub `document` the way `tests/ui/rig-dim.test.js` does; put that stub in `tests/ui/fake-canvas.js` (Task 4) and import it.

---

## Phase 0 — Baseline

### Task 1: Before-screenshots and size baseline

**Files:** Create (not committed): `.superpowers/baseline/visual/*.png`, `.superpowers/baseline/visual/sizes.txt`.

- [ ] **Step 1:** `npm run bundle`; write the byte size of `dist/valor-party.html` and of `src/ui/3d/vendor/three-slim.js` to `sizes.txt`.
- [ ] **Step 2:** `npm run dev`; in a spare save slot store a save with every boss cleared and every hero unlocked.
- [ ] **Step 3:** Save 30 screenshots at the default window size: `title.png`, `map-ch{1..4}.png`, `party-stone-golem.png`, `info-{bossId}.png` ×12, `arena-{bossId}.png` ×12 (battle paused within the first 3 seconds).
- [ ] **Step 4:** List the folder; expect 30 PNG files and `sizes.txt`.

---

## Phase 1 — Groundwork (picture unchanged)

### Task 2: Re-bundle three with sculpting and sprite classes

**Files:** Modify `tools/build-three-vendor.mjs`, regenerate `src/ui/3d/vendor/three-slim.js`. Test: `tests/ui/three-vendor.test.js` (new).

**Interfaces:** Produces these additional exports from `three-slim.js`: `BackSide`, `CatmullRomCurve3`, `ExtrudeGeometry`, `LatheGeometry`, `Shape`, `Sprite`, `SpriteMaterial`, `TubeGeometry`.

- [ ] **Step 1: Failing test** — `it.each(NEW_CLASSES)('%s is exported')`: `expect(vendor[name]).toBeDefined()`; plus one smoke assertion: `new LatheGeometry([new Vector2(0, 0), new Vector2(1, 1)], 8).attributes.position.count > 0`.
- [ ] **Step 2:** `npx vitest run tests/ui/three-vendor.test.js` → FAIL (undefined exports).
- [ ] **Step 3:** Add the eight names to `EXPORTS` (keep the list alphabetical); run `node tools/build-three-vendor.mjs`.
- [ ] **Step 4:** Test passes; record the new vendor size in `sizes.txt`. If the vendor grew by more than 60 KB, stop and report.
- [ ] **Step 5:** Commit `chore: add lathe, extrude, tube and sprite classes to the vendored three`.

### Task 3: Split oversized 3D files (move only)

**Files:** Create the `textures/`, `bosses/`, `props/`, `showcase/` files from the File Structure table by moving code; `textures.js` and `showcase.js` become barrels; `models.js` and `environments.js` re-export what moved. Test: `tests/tools/source-size.test.js` (new).

**Interfaces:** Every existing import path and export name keeps working (`ENEMY_BUILDERS` from `models.js`; `ENV_PRESETS`, `PROP_BUILDERS` from `environments.js`; `GROUND_THEMES`, `SURFACE_KINDS`, `LIQUID_KINDS` from `textures.js`; `BOSS_THEME` and the four `create*Showcase` from `showcase.js`). `bosses/ch4.js` replaces `models-ch4.js`, which is deleted.

- [ ] **Step 1: Failing test** — walks `src/` (skipping any `vendor` directory), asserts every `.js` file has ≤ 800 lines, and asserts `src/ui/3d/models.js`, `environments.js`, `textures.js`, `showcase.js` each have ≤ 400 lines.
- [ ] **Step 2:** Run it → FAIL on the four files.
- [ ] **Step 3:** Move code. No behaviour edits, no renames, no reformatting of moved bodies.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Browser: title, chapter-2 map and the 3-3 arena look the same as their Task 1 screenshots.
- [ ] **Step 6:** Commit `refactor: split 3D models, textures, props and showcases into focused files`.

### Task 4: Counting, disposal and hit-flash helpers

**Files:** Create `src/ui/3d/budget.js`, `tests/ui/fake-canvas.js`, `tests/ui/budget.test.js`. Modify `src/ui/3d/model-parts.js`, `src/ui/3d/battle-scene.js` (flash loop only), `tests/ui/rig-dim.test.js` (use the shared stub).

**Interfaces — produces:**
- `countTree(root) → { meshes, triangles, shadowCasters }`: counts `Mesh` and `Sprite` nodes that are visible, whose ancestors are visible and whose material is visible; triangles from `geometry.index` or `position` count; a sprite counts 2 triangles.
- `disposeTree(root) → void`: disposes each unique geometry and material once; never disposes textures (they are cached).
- `addDetail(parent, geo, material, x, y, z, rx?, ry?, rz?) → Mesh`: like `addPart` but `castShadow = false` and never added to a flash list.
- `addPart(...)` unchanged, except that when `flashList` is given it records `mesh.userData.baseEmissive = { hex, intensity }`.
- `flashRig(flashMeshes, amount) → void` sets emissive white at `amount`; `clearFlash(flashMeshes) → void` restores each mesh's recorded base emissive.
- `tests/ui/fake-canvas.js` exports `stubCanvas()` / `unstubCanvas()`.

- [ ] **Step 1: Failing tests**
  - `countTree` on a group holding a visible box, a hidden box, a box under a hidden group and one shadow-casting box → `{ meshes: 2, triangles: 24, shadowCasters: 1 }`.
  - `disposeTree` on two meshes sharing one geometry and one material → each `dispose` spy called exactly once.
  - Hit flash: a mesh built with `emissive: 0x5b21b6, emissiveIntensity: 0.4` and passed through `addPart(..., flashList)`; after `flashRig(list, 0.85)` its intensity is 0.85 and emissive is white; after `clearFlash(list)` it is back to `0x5b21b6` at 0.4. (Today the glow is lost after the first hit.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; replace the two inline flash loops in `battle-scene.js` `animateUnits` with `flashRig(rig.flashMeshes, recoil * 0.85)` and `clearFlash(rig.flashMeshes)`.
- [ ] **Step 4:** `npx vitest run tests/ui/budget.test.js tests/ui/rig-dim.test.js` → PASS.
- [ ] **Step 5:** Commit `fix: restore a part's own glow after the hit flash and add scene counting helpers`.

### Task 5: Sculpting kit and skin texture

**Files:** Create `src/ui/3d/model-kit.js`, `tests/ui/model-kit.test.js`. Modify `src/ui/3d/textures/surface.js`, `src/ui/3d/rig-dim.js`, `tests/ui/rig-dim.test.js`.

**Interfaces — produces:**
- `lathe(profile: Array<[radius, y]>, segments = 16) → LatheGeometry`
- `tube(points: Array<[x, y, z]>, radius, { tubular = 16, radial = 8, endScale = 1 } = {}) → BufferGeometry` — a tube along a Catmull-Rom curve whose radius shrinks linearly to `radius * endScale` at the last point (tails, horns, necks, tentacles).
- `membrane(outline: Array<[x, y]>, depth = 0.04) → ExtrudeGeometry` — flat extruded outline, bevel off (wings, cloaks, blades, fins, crests).
- `jitter(geometry, amount, seed) → BufferGeometry` — moves vertices along their normals by a seeded amount; vertices at the same position move together so no cracks open; recomputes normals.
- `eye(parent, { x, y, z, radius, iris, glow = 0 }) → Group` — white, iris and pupil; emissive when `glow > 0`.
- `glowSprite(colorHex, size) → Sprite` — additive, `depthWrite: false`, `fog: false`, `userData.isGlow = true`.
- `createSkinTexture({ top, bottom, belly = null, pattern = 'none', patternColor = null, seed = 1 }) → CanvasTexture` — 256², vertical gradient with an optional belly band and one of `'none' | 'scales' | 'fur' | 'cloth' | 'stone' | 'spots'`; cached by its arguments.
- `SKIN_PATTERNS` (frozen array of the six names).
- `dimLockedRig` additionally hides every node with `userData.isGlow`.

- [ ] **Step 1: Failing tests**
  - `lathe([[0, 0], [1, 0.5], [0.6, 1]], 12)` has position count > 0 and bounding-box height 1.
  - `tube([[0,0,0],[0,1,0],[0,2,0]], 0.4, { endScale: 0.25 })`: the ring of vertices at y≈2 has radius 0.1 ± 0.02, the ring at y≈0 has 0.4 ± 0.02.
  - `membrane` of a 2×1 rectangle with depth 0.1 has a bounding box 2 × 1 × 0.1.
  - `jitter(geo, 0.1, 7)` twice on clones gives identical positions; with seed 8 gives different ones; vertex count unchanged; every vertex moved by ≤ 0.1.
  - `glowSprite(0xff0000, 1)` has `userData.isGlow === true` and additive blending.
  - `createSkinTexture` returns the same object for equal arguments; an unknown pattern throws `unknown skin pattern: <name>`.
  - `dimLockedRig` on a rig containing a `glowSprite` leaves that sprite `visible === false`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run tests/ui/model-kit.test.js tests/ui/rig-dim.test.js` → PASS.
- [ ] **Step 5:** Commit `feat: add sculpting helpers and painted skin textures for 3D models`.

### Task 6: Scene recipes and colour maths

**Files:** Create `src/ui/3d/scene-recipes.js`, `tests/ui/scene-recipes.test.js`. Modify `src/ui/3d/palette.js`, `tests/ui/scene-palette.test.js`.

**Interfaces — produces:**
- In `palette.js`: `hueOf(hex) → degrees 0–360`, `saturationOf(hex) → 0–1` (HSL), `luminanceOf(hex) → 0–1` (WCAG relative), `hueDistance(a, b) → 0–180`.
- `SCENE_RECIPES[id]`, a frozen record:

  ```js
  {
    tone: 'bright' | 'mid' | 'dark',
    dominant, secondaryA, secondaryB, accent,          // hex numbers, the four roles of spec 5.1
    skyTop, skyHorizon, skyMotif,                      // skyMotif is a key of SKY_MOTIFS (Task 7)
    key: { color, intensity },                         // directional light
    fill: { sky, ground, intensity },                  // hemisphere light
    rim: { color, intensity },                         // point light
    fogDensity, particleColor, liquidColor, ringColor,
  }
  ```
- `sceneRecipe(id)` → record, or throws `missing appearance: scene <id>`.
- This task adds recipes for `'stone-golem'` (tone `bright`), `'void-mage'` (tone `dark`) and `'hub'` (tone `dark`). The other ten arrive in Tasks 14–17.

- [ ] **Step 1: Failing tests** (`scene-recipes.test.js`, iterating over `Object.keys(SCENE_RECIPES)`)
  - `hueOf(0xff0000) === 0`, `hueOf(0x00ff00) === 120`, `hueDistance(0xff0000, 0x0000ff) === 120`, `luminanceOf(0xffffff) === 1`.
  - Every recipe has all fields; `tone` is one of the three.
  - `hueDistance(dominant, secondaryA) ≥ 60`; `hueDistance(dominant, accent) ≥ 40`; `saturationOf(accent) ≥ 0.5`.
  - Among the four role colours at least one is warm (hue ≤ 70 or ≥ 320) and one is cool (160–280).
  - `hueDistance(key.color, fill.sky) ≥ 40` (warm/cool light split).
  - Tone: `bright` → `luminanceOf(skyHorizon) ≥ 0.35`; `dark` → every channel of `skyTop` ≤ `0x60`; `mid` → `luminanceOf(skyHorizon)` between 0.12 and 0.35.
  - `luminanceOf(skyHorizon) > luminanceOf(skyTop)`.
  - `sceneRecipe('nope')` throws `missing appearance: scene nope`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Recipe colour directions come from the spec 5.1 table; exact values are yours.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: add per-scene colour recipes with hue-spread rules`.

### Task 7: Sky, shared lighting and battle markers

**Files:** Create `src/ui/3d/textures/sky.js`, `src/ui/3d/sky.js`, `src/ui/3d/lighting.js`, `src/ui/3d/markers.js`, `tests/ui/markers.test.js`. Modify `src/ui/3d/models.js` (`attachSharedOverlays`), `src/ui/3d/battle-scene.js` (telegraph), `src/ui/3d/environments.js` (rune ring).

**Interfaces — produces:**
- `SKY_MOTIFS` (frozen array): `'canopy' | 'cave-light' | 'dusk' | 'ash' | 'aurora' | 'nebula' | 'stars'`.
- `createSkyTexture({ top, horizon, motif, seed }) → CanvasTexture` — 512², vertical gradient plus the motif; cached; unknown motif throws `unknown sky motif: <name>`.
- `applySky(scene, recipe) → void` — sets `scene.background` to the sky texture and `scene.fog = new FogExp2(recipe.skyHorizon, recipe.fogDensity)`.
- `addSceneLights(target, recipe, { shadowMapSize = 1024, shadowExtent = 12 } = {}) → { sun, rim, hemi }`.
- `makeGroundRing({ inner, outer, color, opacity, segments = 32 }) → { group, mat }` — a coloured additive ring over a dark backing ring (normal blending, black, wider by 12% of the ring width on each side); `mat` is the coloured material, so existing `mat.color.setHex(...)` and `mat.opacity = ...` calls keep working; `group` lies flat (rotation applied inside).
- `makeGroundDisc({ radius, color, opacity, segments = 40 }) → { group, mat }` — same idea for the telegraph fill.
- Rig fields keep their names: `baseRing`, `focusRing` (now groups), `ringMat`, `focusMat`.

- [ ] **Step 1: Failing tests** (`markers.test.js`)
  - `makeGroundRing({ inner: 1, outer: 1.2, color: 0xff0000, opacity: 0.9 })`: `group` has exactly 2 meshes; the backing has normal blending, black colour, `depthWrite === false` and a lower y than the coloured ring; `mat.color.getHex() === 0xff0000`; `mat.blending` is additive.
  - `group.visible = false` hides both (checked with `countTree`).
  - `makeGroundDisc` likewise has 2 meshes.
  - `createSkyTexture` with motif `'nope'` throws.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; swap the base ring, focus ring, telegraph border and fill, and arena rune ring to the marker helpers. Sizes, colours and opacities stay exactly as today.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Browser, 3-1 arena during a boss cast: cast circle, role rings and focus ring have a dark edge and are at least as clear as in `arena-frost-yeti.png`.
- [ ] **Step 6:** Commit `feat: give battle markers a dark backing and add shared sky and lighting helpers`.

---

## Phase 2 — Two samples, then stop

### Task 8: Painted ground for the two samples

**Files:** Modify `src/ui/3d/textures/ground.js`, `tests/ui/appearance.test.js`.

**Interfaces — produces:**
- `GROUND_PAINTERS`: `{ classic, meadow, void }` (later tasks add `cave`, `camp`, `basalt`, `snow`). Each is `(ctx, size, theme, rand) => void`. `classic` is today's painter, untouched.
- `GROUND_THEMES[id].layout`: a key of `GROUND_PAINTERS`. `stone-golem` → `meadow`, `void-mage` → `void`, the other ten → `classic` for now.
- `ARENA_CLEAR_RADIUS = 7.5` (world units; the ground disc radius is 14.5, so the clear zone is the central 265 px radius of a 1024² texture).
- `createArenaBumpTexture(layout = 'classic')`.

Painter requirements (spec 5.3): two or three overlapping terrain materials with irregular borders; individually drawn irregular flagstones with a light edge and dark gap; grass or star-dust tufts, flower or rune clusters, cracks; painted light and shadow. Inside `ARENA_CLEAR_RADIUS` keep brightness even; put the detail outside it. Colours come from `sceneRecipe(id)`, not from new literals in the theme.

- [ ] **Step 1: Failing test** — every `GROUND_THEMES[id].layout` is a key of `GROUND_PAINTERS`; `stone-golem` is `meadow` and `void-mage` is `void`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the two painters.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Browser, for both textures: read the texture's canvas with `getImageData`; inside the 265 px clear radius the standard deviation of pixel luminance is ≤ 0.10; outside it is higher than inside. Record both numbers.
- [ ] **Step 6:** Commit `feat: paint meadow and void arena grounds with layered terrain and flagstones`.

### Task 9: Arena assembly from recipes, new props

**Files:** Modify `src/ui/3d/environments.js`, `src/ui/3d/props/*.js`, `src/ui/3d/appearance.js`, `src/ui/3d/battle-scene.js`, `src/ui/3d/showcase/common.js`, `tests/ui/appearance.test.js`. Create `tests/ui/arena-budget.test.js`.

**Interfaces — produces:**
- Prop builder signature becomes `(root, params, anim, recipe) => void`; `anim` is `{ crystals, flames, floaters }`.
- New prop kinds: `grass`, `flowers`, `stumps`, `ruins`, `crystals`, `shards` (floating), `backdrop` (`params.shape`: `'trees' | 'peaks' | 'pillars' | 'islands'`). `rocks` is rebuilt as irregular jittered stone with a recipe-coloured cap; its `spots` format `[x, z, scale]` stays.
- Repeated props (`grass`, `flowers`, `shards`) share one geometry and one material per builder call.
- `BOSS_LOOK[id].liquid` gains `shape: 'pond' | 'river'` and `at: [x, z]`; the liquid mesh has a shoreline.
- `buildArenaEnvironment(scene, bossId)`: when `SCENE_RECIPES[bossId]` exists it uses `applySky`, `addSceneLights`, a textured outer floor and glow sprites on emissive props; otherwise the legacy path with `ENV_PRESETS`. Returned object unchanged.
- `battle-scene.js`: `dispose()` calls `disposeTree(scene)`; the returned API gains `stats() → { calls, triangles }` from `renderer.info.render`. Every showcase's dispose calls `disposeTree(scene)`.
- `PROP_KEEP_OUT = 6.0`: no prop spot closer than this to the arena centre. Spots with `z > 4.5` must have `|x| ≥ 6.5`.

- [ ] **Step 1: Failing tests**
  - `appearance.test.js`: every prop spot in `BOSS_LOOK` satisfies the two placement rules; `stone-golem` and `void-mage` each use at least 4 distinct prop kinds; `ENV_PRESETS[id] ?? SCENE_RECIPES[id]` is defined for every boss.
  - `arena-budget.test.js`, `it.each(['stone-golem', 'void-mage'])`: `buildArenaEnvironment(new Scene(), id)` then `countTree(scene)` → triangles ≤ 30,000, meshes ≤ 90, shadowCasters ≤ 30.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement props, liquid shape, recipe path and the two `BOSS_LOOK` rows.
- [ ] **Step 4:** PASS, then `npm test`.
- [ ] **Step 5:** Commit `feat: build the 1-1 and 4-3 arenas from colour recipes with new props and skies`.

### Task 10: Stone Golem rebuild

**Files:** Modify `src/ui/3d/bosses/ch1.js`. Create `tests/ui/boss-models.test.js`.

**Interfaces:** Consumes Task 4 and Task 5 helpers. Produces the generic boss test: a `REBUILT` list (starts as `['stone-golem']`) that later boss tasks append to.

Shape (spec 5.5): hunched, asymmetric boulder body with one oversized arm; moss and small flowers on the shoulders; head sunk into the shoulders; amber light in the cracks. Before modelling, read its portrait in `src/data/art/enemies.js` and keep its recognisable features and main colours. Keep `headHeight` 4.35 and `radius` 1.9 unless the shape forces a change; if it does, re-check the HP label and the click hitbox.

- [ ] **Step 1: Failing tests**, `it.each(REBUILT)`:
  - `countTree(rig.root)` → triangles ≤ 12,000, meshes ≤ 45, shadowCasters ≤ 15, and triangles ≥ 2,500 (proves it is no longer a handful of primitives).
  - `rig.leftArm` and `rig.rightArm` are groups inside `rig.body`; `headHeight` and `radius` are positive numbers; `flashMeshes.length ≥ 4`.
  - Two builds of the same boss have equal vertex counts and equal first-mesh positions (determinism), and share no material object.
  - No builder source in `src/ui/3d/bosses/` contains `Math.random` (read the files as text).
- [ ] **Step 2:** Run → FAIL on the triangle floor.
- [ ] **Step 3:** Build the model with the kit.
- [ ] **Step 4:** PASS; `npx vitest run tests/ui/rig-dim.test.js tests/ui/appearance.test.js` → PASS.
- [ ] **Step 5:** Commit `feat: rebuild the stone golem as a sculpted model`.

### Task 11: Void Mage rebuild and the idle hook

**Files:** Modify `src/ui/3d/bosses/ch4.js`, `src/ui/3d/models.js`, `src/ui/3d/battle-scene.js`, `src/ui/3d/showcase/common.js`, `tests/ui/boss-models.test.js`.

**Interfaces — produces:**
- A builder may return `idle: (t) => void`. `createEnemyModel` copies it to `rig.idle` (`null` when absent).
- `battle-scene.js` `animateUnits` calls `rig.idle?.(t)` for living units only, after the arm animation. `animateRigIdle` in the showcases calls it too.

Shape (spec 5.5): floating with no legs, robe hem dissolving into void wisps; high collar; robe lining in teal starfield with gold trim; faceless hood with star-shaped eyes; orbiting ring and rune tablets; staff topped by a caged void star. The three orbs stay in `orbitals` with `orbitAngle`/`orbitRadius` as today (the battle loop owns their height).

- [ ] **Step 1: Failing tests** — append `'void-mage'` to `REBUILT`; add: `typeof rig.idle === 'function'`, and calling `rig.idle(0)` then `rig.idle(1.5)` changes at least one descendant's position or rotation.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Build the model and wire `idle`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Browser: win a 4-3 fight at 2× speed; the dead mage lies on the ground, does not hover and does not keep moving.
- [ ] **Step 6:** Commit `feat: rebuild the void mage as a sculpted model with its own idle motion`.

### Task 12: Sample verification and measurements

**Files:** Create (not committed) `.superpowers/baseline/visual/sample-*.png`, `.superpowers/baseline/visual/sample-report.txt`.

- [ ] **Step 1:** `npm test` → all pass. `npm run test:coverage` → report the numbers (coverage scope is engine, game, save and `src/data/validate.js`; 3D files are outside it — say so).
- [ ] **Step 2:** For 1-1 and 4-3 at 1024×768 and 1366×768: screenshot the arena idle, during a boss cast, with a shield up and with a hero frozen or sealed. Check each marker against the spec's anti-goal list.
- [ ] **Step 3:** At heights 768, 685, 640, 595, 548, 500, 440: the boss HP label and damage numbers are inside the stage and below the top bar; clicking the boss focuses it.
- [ ] **Step 4:** Read `scene3d.stats()` two frames after battle start (build the scene from the console with a state from `src/engine/state.js` in an off-layout 960×540 box); record calls and triangles.
- [ ] **Step 5:** Wrap `buildArenaEnvironment` + `createEnemyModel` in `performance.now()` in the console: first build ≤ 300 ms, second ≤ 20 ms. Record both.
- [ ] **Step 6:** Enter and leave the 4-3 battle 20 times; `renderer.info.memory.geometries` after the last exit is no higher than after the first.
- [ ] **Step 7:** Map and turntable: the two rebuilt bosses sit correctly on their pedestals; the locked silhouette of the Void Mage shows no glow (use a save where 4-3 is locked).
- [ ] **Step 8:** `npm run bundle`; record the size delta against Task 1.
- [ ] **Step 9:** Write everything into `sample-report.txt`.

### Task 13: USER GATE — stop here

- [ ] **Step 1:** Show the user the before/after screenshots and the report; ask them to open 1-1 and 4-3 on a laptop and on the tablet.
- [ ] **Step 2:** Do not start Phase 3 until the user says the direction is approved.
- [x] **Step 3:** Write the user's adjustments back into the spec (section 5) and revise Tasks 14–26 of this plan to match. If the tablet is not smooth, tighten the budget table first.

Gate answered 2026-12-05: direction approved. The eight rulings are in spec 5.13. The user did not report a tablet result, so the budget table is unchanged apart from the mesh arithmetic fix. Tasks 13A–13F were added from the rulings and the whole-branch review (`branch-review.md` F1–F6 in the plan workspace); Tasks 14–26 were revised to match.

---

## Phase 2b — Gate follow-ups (before Phase 3)

13A and 13B carry the user's rulings on the two samples. 13C–13F lay the foundation the whole-branch review asked for before ten more scenes and bosses copy today's shortcuts. Deferred Minors in the ledger that touch the same files ride along with the task that edits those files. Review: Opus per task; Fable for 13C, 13D and 13E (architecture).

### Task 13A: Sample scenes — no battle sky, brighter void floor

**Files:** Modify `src/ui/3d/environments.js`, `src/ui/3d/sky.js`, `src/ui/3d/scene-recipes.js`, the void painter, `tests/ui/markers.test.js`, `tests/ui/scene-recipes.test.js`.

**Interfaces — produces:**
- `applyBattleBackground(scene, recipe) → void` in `sky.js`: `scene.background = new Color(recipe.skyHorizon)` and the same `FogExp2` as today. The battle path calls it instead of `applySky`; no sky canvas is painted when a battle starts. `applySky` stays for the showcases (Task 18).
- `skyMotif` becomes optional in a recipe. When present it must be a `SKY_MOTIFS` key. Battle-only recipes (`stone-golem`, `void-mage`) drop it; `hub` keeps it.

- [ ] **Step 1: Failing tests**
  - Building the `stone-golem` and `void-mage` arenas paints no sky texture: `scene.background` is a `Color` equal to `recipe.skyHorizon`, and fog colour equals it too.
  - `scene-recipes.test.js`: `skyMotif` is checked only when present.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Raise the void arena (4-3) floor to about main's brightness. Measure it with the same probe as the gate numbers. The floor must reach ≥ 58 (main 61, gate 42). The scene must still read as purple, the `dark` tone rule must still pass, and the markers must stay readable. Record the floor and the star mage's brightness.
- [ ] **Step 6:** Browser (controller): 1-1 and 4-3 at 1366×768 and 1024×768, idle and one cast; compare with `sample/` sheets.
- [ ] **Step 7:** Commit `fix: drop the unseen battle sky and brighten the void arena floor`.

### Task 13B: Sample bosses — smaller Void Mage, softer flash, dark on death

**Files:** Modify `src/ui/3d/bosses/void-mage.js` (or its parts file), `src/ui/3d/bosses/ch1.js`, `src/ui/3d/model-parts.js`, `src/ui/3d/battle-scene.js` (flash call only), `tests/ui/boss-models.test.js`, `tests/ui/budget.test.js`.

**Interfaces — produces:**
- `flashRig(flashMeshes, amount)` scales each mesh's flash by its base colour: a light body gets a weaker flash than a dark one (for example `amount × (1 − k × luminanceOf(baseColor))`, `k` named). Dark bodies keep today's strength.
- `applyDeathLook(rig)` additionally hides every `userData.isGlow` sprite and sets every emissive material in the rig to intensity 0. `restoreDeathLook(rig)` returns each to the exact earlier value. Nothing in the battle loop relights a dead rig.
- Void Mage scaled down so its top (collar tips, staff star) is ≥ 40 px lower on screen at 1366×768; `headHeight` matches the new measured top.

- [ ] **Step 1: Failing tests**
  - Flash: base colour `0xc8c8c8` at amount 0.85 ends with an effective intensity ≤ 0.45; base `0x302040` keeps ≥ 0.8; `clearFlash` restores both exactly.
  - Death look, `it.each(REBUILT)`: after `applyDeathLook`, no `isGlow` node is visible and every emissive intensity is 0; after `clearFlash` it is still 0; after `restoreDeathLook` every value equals the value before death.
  - Void Mage: rig top (measured bounding box) is lower than at the gate by at least the scale change; `|headHeight − measured head top| ≤ 0.15`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS, `npx vitest run tests/ui/rig-dim.test.js tests/ui/appearance.test.js` → PASS.
- [ ] **Step 5:** Browser (controller): golem hit frame shows shading, not a white blob; mage clears the top bar at 1366×768 (and is no worse than main at 548 and below); both deaths go dark; info cards still fit; 4-3 locked silhouette still shows no glow.
- [ ] **Step 6:** Commit `fix: soften hit flash on light bodies, darken fallen bosses and shrink the void mage`.

### Task 13C: The recipe is the only colour source (review F1, F8–F10)

**Files:** Modify `src/ui/3d/appearance.js`, `src/ui/3d/textures/liquid.js`, `src/ui/3d/textures/ground.js`, `src/ui/3d/props/*.js`, `src/ui/3d/palette.js`; create `src/ui/3d/constants.js`; tests in `tests/ui/appearance.test.js`, `tests/ui/scene-recipes.test.js`.

- [ ] **Step 1: Failing tests**
  - No `BOSS_LOOK` row of a recipe scene contains a numeric colour (walk the row; any number in a key named `color`, `cap`, `glow`, `tint` fails). Prop rows name a recipe role (`'dominant' | 'secondaryA' | 'secondaryB' | 'accent'`) or omit colour.
  - The liquid of a recipe scene takes its colours from the recipe (`liquidColor` plus roles); the `star` liquid kind goes away.
  - `GROUND_THEMES` rows of recipe scenes have exactly `{ seed, layout }`.
  - Missing data throws `missing appearance: …` (today's silent fallbacks: `ground.js` theme fallback, `liquid.js` palette fallback, unknown layout in `buildSlabs`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Move `stoneTint` / `crystalHues` to `palette.js`; one `constants.js` for `TAU`, `BLACK`, `WHITE`, disc radius 14.5, floor y, crystal height, seed range (review F9). **Step 4:** PASS, then `npm test`.
- [ ] **Step 5:** Browser (controller): 1-1 and 4-3 look the same as after 13A (pixel-near; colours may shift only where a duplicate value differed from the recipe — list each).
- [ ] **Step 6:** Commit `refactor: take every scene colour from its recipe`.

### Task 13D: Ground painters, one file per layout (review F2)

**Files:** Split `src/ui/3d/textures/ground-painters.js` into `src/ui/3d/textures/ground/brushes.js`, `slabs.js`, `meadow.js`, `void.js`, `classic.js`, `index.js`; modify `textures/ground.js`, `props/water.js`; tests in `tests/ui/ground-slabs.test.js`, `tests/ui/appearance.test.js`.

**Interfaces — produces:**
- Painter signature `(ctx, size, scene) => void`, where `scene = { recipe, seed, liquid }` (`liquid` is the `BOSS_LOOK[id].liquid` record or `null`). The bump texture takes the same `scene` and is cached by scene id, not by layout.
- The stream arc is defined once; the painted bank and the water mesh derive from it.
- An unknown layout throws `unknown ground layout: <name>`.

- [ ] **Step 1: Failing tests**: two scenes on one layout with different seeds give different slab arrays; bump cache key differs per scene; painted bank and water mesh arc come from one constant (import identity); unknown layout throws; no file under `textures/ground/` is over 400 lines.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Move and adapt. Pixels for the two sample scenes stay the same. **Step 4:** PASS, then `npm test`.
- [ ] **Step 5:** Browser (controller): Task 8's clear-zone numbers for both textures are unchanged (±0.002).
- [ ] **Step 6:** Commit `refactor: split ground painters per layout with per-scene seed and liquid`.

### Task 13E: Rig contract in code, tested for every rebuilt boss (review F3, tests 1–2)

**Files:** Modify `src/ui/3d/model-parts.js`, `src/ui/3d/bosses/void-mage-parts.js`, `src/ui/3d/bosses/void-mage.js`, `src/ui/3d/battle-scene.js`, `src/ui/3d/props/merge.js` (move to `src/ui/3d/merge.js`, re-exported from the old path until nothing imports it); tests in `tests/ui/boss-models.test.js`, new `tests/ui/battle-step.test.js`.

**Interfaces — produces:**
- A contract comment block at the top of `model-parts.js`: builder signature; `flashMeshes` with `userData.baseEmissive`; orbitals (`orbitAngle` + `orbitRadius` float, otherwise spin in place); `hideOnDeath`; `isGlow`; `idle(t)` may move only nodes the loop does not own and never writes `visible`, materials, `body`, arms or `root`; the death rule from 13B.
- `hideOnDeath` exported from `model-parts.js`.
- `stepUnit(unit, dt, t)` extracted from `animateUnits` as a pure function of the unit (retires the 107-line function).

- [ ] **Step 1: Failing tests**, `it.each(REBUILT)`: every flash mesh has an emissive material and `baseEmissive`; every orbital with `orbitRadius` has a finite `orbitAngle`; `headHeight` within 0.15 of the measured top; `idle(t)` changes no `visible`, no material property and nothing on `body`, arms or `root` (also after `dimLockedRig` and after `applyDeathLook`); two builds match on full position arrays. `battle-step.test.js`: first dead frame clears flash and applies the death look once; `idle` is not called while dead; revive restores visibility and pose; an orbital never receives NaN. Replace the two void-mage-only idle tests.
- [ ] **Step 2:** Run → FAIL where the code does not meet the contract yet. **Step 3:** Implement. **Step 4:** PASS, then `npm test`.
- [ ] **Step 5:** Browser (controller): 1-1 and 4-3 fights to the end at 2×; hit, death and revive look as after 13B.
- [ ] **Step 6:** Commit `refactor: write the rig contract down and test it for every rebuilt boss`.

### Task 13F: Rule and budget tests before the rollout (review F5, F6, test 3)

**Files:** Modify `src/ui/3d/palette.js`, `tests/ui/scene-recipes.test.js`, `tests/ui/arena-budget.test.js`, `tests/ui/boss-models.test.js`.

- [ ] **Step 1: Failing tests**
  - Saturation floor: a colour with HSL saturation below a named `NEUTRAL_SATURATION` (around 0.15) is "neutral". It is exempt from warm/cool and hue-distance rules and must instead differ in luminance by ≥ 0.15 from the dominant. `hueOf` of a neutral colour is not used by any rule (test with `0x808080`, `0xf4f6f8`, `0x3a4250`).
  - Whole-battle budget now, `it.each(['stone-golem', 'void-mage'])`: arena + boss + the five heaviest heroes (today's models) + six minions when the boss has any → triangles ≤ 80,000, meshes ≤ 300, meshes + shadowCasters ≤ 380. Per-unit counts exclude overlays (Global Constraints).
  - Prop determinism by content: build, `clearGeometryCache()`, build again; position and colour arrays are equal. Extend the `Math.random` text scan to `props/`, `model-kit.js` and `textures/`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (helpers in `palette.js`; overlay exclusion in the count helper or the test). **Step 4:** PASS, then `npm test`.
- [ ] **Step 5:** Commit `test: judge neutral colours by luminance and add the whole-battle budget`.

After 13F: full `npm test`, bundle size into the ledger, and tell the user Phase 3 is ready to start. Do not start Task 14 without a go-ahead.

---

## Phase 3 — Scene rollout (after the gate)

Tasks 14–17 share one shape. For each scene: add its `SCENE_RECIPES` row (no `skyMotif`; battle scenes paint no sky), add its ground layout file under `textures/ground/` if new and give the scene its own seed, add `BOSS_LOOK` props (≥ 4 kinds; colours as recipe roles, no hex values) and liquid shape, add any new prop kinds, and add its id to the `it.each` lists in `arena-budget.test.js` (arena and whole-battle tests). The Task 6 and 13F rule tests cover new rows automatically.

Extra tests added in **each** of Tasks 14–17 (`scene-recipes.test.js`), for the chapter being finished:
- The three recipes' dominant hues are within 30° of each other (neutral dominants are compared by luminance instead, per 13F).
- Every pair of the three differs by ≥ 25° in `secondaryA` or in `secondaryB` hue (or by ≥ 0.15 luminance where both are neutral).
- Tone matches the Global Constraints table.

Each task ends with: affected tests pass → browser check of each new arena at 1024×768 and 1366×768 against the marker list and its Task 1 screenshot → bundle size and delta recorded in the ledger (stop and report if the running total projects past 560 KB) → commit `feat: repaint chapter N arenas`.

### Task 14: Chapter 1 — 1-2 Spore Cave (tone `mid`) and 1-3 Goblin Camp (tone `bright`)

New layouts `cave`, `camp`. New or rebuilt prop kinds: `mushrooms` (lathe caps with gills), `trees`, `banners`, `braziers`, `bones`, `lanterns`. 1-2 keeps a cave feel with daylight from above, carried by the lights (a steep cool key and a light shaft), not by a sky.

### Task 15: Chapter 2 — three lava scenes (tone `dark`)

New layout `basalt` (cool grey-blue basalt, lava cracks, teal mineral veins). Basalt greys fall under the neutral rule from 13F. New prop kinds: `stalagmites`. Each of the three scenes gets a different secondary balance (for example basalt-heavy, teal-crystal-heavy, gold-heavy) and its own ground seed.

### Task 16: Chapter 3 — three frost scenes (tone `bright`)

New layout `snow` (snow, blue ice, warm rock, dark pine). Snow white falls under the neutral rule. New prop kinds: `icicles`, `pines`. The aurora motif moves to the chapter-3 map sky in Task 18.

### Task 17: Chapter 4 — 4-1 and 4-2 (tone `dark`), then remove the legacy path

- [ ] After both scenes are done, delete (review F4): `ENV_PRESETS` and `env-presets.js`; the legacy branch of `buildArenaEnvironment` with the `feather` flag, `addLegacyLights`, `legacyLiquid`, `buildLegacySetting`; the legacy branches in `props/stone.js` (the `recipe ?` ternaries), `props/lights.js` `buildCrystalLantern`, `props/nature.js` legacy paths, `geometry-cache.js` `if (!recipe)`; legacy hex values in `GROUND_THEMES`; the `classic` ground layout. Every former `recipe ?` branch becomes one `requireRecipe` guard that throws.
- [ ] The title floor keeps `drawCarvedFlagstoneRing` and `drawArcaneRunes` (move them to `textures/ground/brushes.js` or a title file) and gets its own bump key, so the title screen keeps working until Task 18.
- [ ] Change `appearance.test.js` to require `SCENE_RECIPES[id]` and a non-`classic` layout for every boss in `BOSSES`; drive `arena-budget.test.js` (arena and whole-battle) from `BOSSES`.
- [ ] Failing test first: `expect(ENV_PRESETS).toBeUndefined()` on the `environments.js` module namespace.
- [ ] `npm test`; browser: title screen still renders; commit `refactor: remove the legacy single-hue arena presets`.

### Task 18: Showcases — title, maps, party, turntable

**Files:** Modify `src/ui/3d/showcase/*.js`, `src/ui/3d/palette.js`, `src/ui/3d/appearance.js`, `tests/ui/scene-palette.test.js`, `tests/ui/appearance.test.js`.

**Interfaces — produces:**
- `chapterScene(chapter) → { sky, stage, tone }`; `tone` is `'bright'` for chapters 1 and 3, `'dark'` for 2, 4 and the hub.
- `CHAPTER_LOOK[n].map` gains `recipe` (a `SCENE_RECIPES` key) and `props` (same format as `BOSS_LOOK[*].props`, ≥ 3 kinds), replacing `rockTexture`, `rockColor`, `crown*`.
- Every showcase uses `applySky` and `addSceneLights` (showcases keep the painted gradient sky because their cameras see it; battles do not, per 13A). Title uses `sceneRecipe('hub')`. Each chapter map names its own sky motif in `CHAPTER_LOOK[n].map` (chapter 3: `aurora`); battle recipes carry none.
- The title floor stops sharing code with the deleted `classic` layout once its replacement is painted.

- [ ] **Step 1: Failing tests**
  - `scene-palette.test.js`: dark scenes keep the `≤ 0x60` rule; bright chapters satisfy sky luminance 0.18–0.55, stage 0.08–0.40, difference ≥ 0.10; skies stay unique.
  - `appearance.test.js`: every `CHAPTER_LOOK[n].map.recipe` exists in `SCENE_RECIPES`; map props use known kinds and ≥ 3 of them; drop the assertions about the removed fields.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Browser: title, four maps (pedestals, path, cleared ring, locked silhouette, click-to-select all work), party stage, hero and boss turntables.
- [ ] **Step 6:** Commit `feat: give the title, maps and stages gradient skies and scenery`.

### Task 19: Neutral HUD panels

**Files:** Modify `styles/themes.css`, `tests/ui/theme-css.test.js`.

- [ ] **Step 1: Failing tests** (per chapter block)
  - `saturationOf(--color-surface) ≤ 0.25` and the same for `--color-surface-raised` and `--color-bg`.
  - Across the four chapters, the luminance of `--color-surface` differs by ≤ 0.01.
  - `saturationOf(--page-top) ≤ 0.45`.
  - All existing contrast and uniqueness tests still pass unchanged.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Change the panel tokens (`--color-bg`, `--color-surface`, `--color-surface-raised`, `--card-a`, `--card-b`, `--well-rgb`, `--battle-bg-top`, `--battle-bg-bottom`) to one neutral dark per the spec; keep `--color-border`, `--theme-*` in the chapter hue. No layout rules change. **Step 4:** PASS.
- [ ] **Step 5:** Browser: map, party, boss info, battle and result screens in all four chapters at both resolutions; the chapter is still identifiable from accents and tabs.
- [ ] **Step 6:** Commit `feat: make HUD panels neutral so chapter colour is an accent`.

---

## Phase 4 — Boss rollout

Tasks 20–23 share Task 10's shape. For each boss: read its portrait, build it from the spec 5.5 concept row with the kit, append its id to `REBUILT`, pass the generic tests including the rig-contract tests from 13E and the death-look test from 13B (every glow goes dark on death, flash scales with body brightness), check `headHeight`/`radius`, then browser-check idle, attack, cast, hit and death in its arena, plus map and turntable. At 1366×768 the boss's top stays below the top bar (the Void Mage ruling applies to every boss). Minions are tested against the minion budget (triangles ≤ 1,500, meshes ≤ 8, shadowCasters ≤ 2) in a `REBUILT_MINIONS` list. Record the bundle size after each task. One commit per chapter: `feat: rebuild chapter N bosses as sculpted models`.

### Task 20: Chapter 1 — Spore King, Goblin Chief, goblin minion
### Task 21: Chapter 2 — Lava Colossus, Flame Shaman, Magma Dragon, ember imp
### Task 22: Chapter 3 — Frost Yeti, Ice Lich, Frost Wyrm, frost wisp
### Task 23: Chapter 4 — Abyss Gargoyle, Abyss Assassin

After Task 23, in `boss-models.test.js`: replace `REBUILT` with every id in `BOSSES`. The whole-battle test (added in 13F, driven from `BOSSES` since Task 17) now runs on the rebuilt bosses: triangles ≤ 80,000, meshes ≤ 300, meshes + shadowCasters ≤ 380.

### Task 24: Silhouette line-up and label check

**Files:** Create (not committed) `.superpowers/baseline/visual/lineup.png`.

- [ ] **Step 1:** From the browser console, build all 12 boss rigs in one scene at equal scale, override every material with one flat grey, hide glow sprites, render and screenshot.
- [ ] **Step 2:** Check 2-2 / 3-2 / 4-3 and 2-3 / 4-1 pairs first: each must be identifiable without colour. Rework any that are not, then re-shoot.
- [ ] **Step 3:** Repeat Task 12 Step 3 (seven viewport heights) for the tallest three bosses.
- [ ] **Step 4:** Give `lineup.png` to the user.

### Task 24A: Battle HUD overlaps (user ruling at the gate)

**Files:** Modify `styles/battle.css`, `styles/battle-fx.css`, and the battle screen code that places floating numbers and the cast banner (find it from those class names in `src/ui/screens/`); tests in the existing battle UI test files.

Scope is only the four overlaps measured at the gate (`sample-report.txt` item 6h). Everything else in the layout stays.
- Hero HP cards do not cover the back-row heroes' bodies at 1024×768 and 1366×768.
- The cast banner does not cover the boss's upper half while a cast runs.
- Damage numbers on the boss start beside or above its head, not on its face.
- At heights 500 and 440 (compact layout) floating numbers stay below the top bar.

- [ ] **Step 1:** Measure the four overlaps on all 12 rebuilt bosses at the seven heights (reuse `.superpowers/verify/t12-heights.mjs`); record which bosses fail which item.
- [ ] **Step 2: Failing tests** for whatever is computable in node (number anchor from `headHeight`, clamping under the top bar); the rest is browser evidence.
- [ ] **Step 3:** Implement the smallest change per item; present before/after shots to the user before committing, because this is a layout change.
- [ ] **Step 4:** Re-run Step 1; every item passes for every boss; click-to-focus still works.
- [ ] **Step 5:** Commit `fix: keep battle HUD panels and numbers off the units`.

---

## Phase 5 — Heroes and final check

### Task 25: Hero shading pass

**Files:** Modify `src/ui/3d/models.js` (or a new `src/ui/3d/hero-model.js` if `models.js` would pass 400 lines), `tests/ui/boss-models.test.js`.

Scope (spec 5.6): smooth shading on organic parts, gradient skin and cloth textures through `createSkinTexture`, eye highlights. Shape, weapons, hats and colours do not change. Small parts stop casting shadows.

- [ ] **Step 1: Failing test**, `it.each(HEROES)`: `countTree` of the model without its shared overlays (rings and backings) → triangles ≤ 3,000, meshes ≤ 18, shadowCasters ≤ 4; `headHeight === 2.15`; the set of mesh geometry types is a superset of today's (no part removed).
- [ ] **Step 2:** Run → FAIL on shadowCasters. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Browser: party stage and roster turntable for all 18 heroes; each is recognisable against its Task 1 look.
- [ ] **Step 6:** Commit `feat: smooth shading and painted textures for hero models`.

### Task 26: Final verification

- [ ] **Step 1:** `npm test` and `npm run test:coverage`; report the numbers and their scope.
- [ ] **Step 2:** `npm run bundle`; size grew ≤ 560 KB over Task 1; open the single file through a throwaway local server and start one battle.
- [ ] **Step 3:** All 12 arenas at 1024×768 and 1366×768: marker list, HP label, click-to-focus, cast/attack/hit/death animations. Record `stats()` for each.
- [ ] **Step 4:** Make a before/after sheet from the Task 1 screenshots and new ones.
- [ ] **Step 5:** Search the diff for `console.log`, `Math.random` in `src/ui/3d/bosses/` and `props/`, and any reference to `background_example`.
- [ ] **Step 6:** Update the spec's status line and note any deviations at the end of this plan.
- [ ] **Step 7:** Hand the before/after sheet and numbers to the user; the tablet check is theirs.

---

## Plan deviations

Recorded at the Task 13 gate, after Tasks 1–12 (branch `feat/visual-overhaul`). Each line is a decision taken
during execution where the plan was silent, ambiguous or wrong.

**Process**

- Task 1 baseline and all later screenshots come from a Playwright harness at 1366×768 with an isolated browser
  profile, not from the user's Chrome and a spare save slot. Same protection of the user's save; repeatable.
- The "functions under 50 lines" rule binds functions this plan writes or rewrites. Long functions that only moved
  (for example `createSurfaceTexture`) are left for a later clean-up.
- Task 6 did not touch `tests/ui/scene-palette.test.js`; its assertions live in `tests/ui/scene-recipes.test.js`.
  Task 18 still owns the rule change in the old file.

**Files beyond the File Structure table**

- `src/ui/3d/env-presets.js` (legacy preset table moved out of `environments.js` to stay under the size cap;
  deleted with the legacy path in Task 17).
- `src/ui/3d/props/merge.js`, `props/backdrop.js`, `props/water.js`, `props/geometry-cache.js`.
- `src/ui/3d/textures/ground-painters.js`, `textures/outer-floor.js`.
- `src/ui/3d/bosses/void-mage.js`, `bosses/void-mage-parts.js` (the mage did not fit in `ch4.js`).
- `src/ui/3d/showcase/framing.js`, `src/ui/3d/rig-dim.js`.
- `budget.js` gained `disposeRenderer` (releases the WebGL context on dispose).

**Behaviour decided during execution**

- Markers: every rig ring and the telegraph disc carry a dark backing mesh under the coloured mesh. Ring
  transforms that assumed a flat mesh were changed so rings stay circular; size and pulse are unchanged.
- Only the two recipe scenes have shaped liquid and a shoreline. The ten legacy scenes keep the old liquid plane
  until their Phase 3 task.
- Legacy scenes already use the rebuilt rocks, at about the old reach (×0.72) and with a subdued cap colour, so
  they differ slightly from the baseline until Phase 3.
- Merged prop geometry is cached per recipe (three scenes kept) so re-entering a battle rebuilds in under 20 ms.
- Rig contract additions beyond `idle`: on death the battle scene hides orbitals that float on an orbit and nodes
  flagged `userData.hideOnDeath`, and restores them on revive. Sprites flagged `userData.isGlow` are hidden on
  locked map pedestals.
- The boss turntable camera is framed from the measured rig (80% fill) instead of a fixed position. Task 18 keeps
  this helper.
- Chapter 1 and chapter 4 map floors already show the new grounds.

**Gate rulings (2026-12-05, spec 5.13)**

- Direction approved: low-poly, flat-shaded, outlined slabs for all remaining scenes and bosses.
- Void floor brightened to about main's level; Void Mage shrunk to clear the top bar; hit flash scaled by body brightness; every glow goes dark on death (Tasks 13A, 13B).
- Battles paint no sky; showcases keep it (13A, Task 18).
- Bundle allowance raised from 200 KB to 560 KB, no simplification pass; size recorded per task.
- Battle HUD overlaps fixed in this plan after the bosses (Task 24A), as the only layout change.
- Controller ruling: whole-battle mesh cap 270 → 300 and per-unit caps exclude overlays, because the parts summed to 273 before markers; the draw-call cap of 380 is unchanged.

**Open inputs for the Phase 3–5 revision** (from the whole-branch review, `branch-review.md` in the plan workspace) — now Tasks 13C–13F and the Task 17 list

- Make the recipe the only colour source (prop rows, liquid texture, ground themes).
- Split the ground painters one file per layout with per-scene seed and liquid placement.
- Write the rig contract down in `model-parts.js` and test it for every rebuilt boss.
- Task 17's deletion list is incomplete and its order conflicts with Task 18's title floor.
- Hue rules need a saturation floor before the grey chapters 2 and 3.
- Component mesh caps sum to 273 against a total of 270; add the whole-battle budget test early and record the
  bundle size per task.

**Phases 3–5 (Tasks 13A–26)**

Rulings (R-numbers from the execution ledger)

- R19 (13A): whole-battle mesh cap 270 → 300; per-unit caps exclude shared overlays. Component caps summed to 273
  before markers; the draw-call cap of 380 is unchanged.
- R20 (13A): the floor-brightness check uses one crop the implementer defines; pass = branch floor ≥ 95% of main.
- R21, R25 (13B): glow-dark-on-death and flash damping apply to enemy rigs only. Heroes keep main's look until Task 25.
- R22 → R24 (13B): flash damping reads the visible body colour (`material.color` × `map.userData.baseColor`), not
  `color` alone; the golem and mage store their colour differently.
- R23 (13A): accept the brighter chapter-4 map floor until Task 18 retunes per-chapter map lighting.
- R26 (13C): named surface textures on prop rows are shared materials, exempt from the recipe-only colour rule.
- R27 (13C): `projColor` is a combat-readability colour, the one named exemption in the colour guard.
- R28 (13C): accept the 13C look shifts (warmer golem rocks, less cyan water, darker void pool).
- R29 (13C): the colour guard flags any integer > 0xff, widened from the plan's example key list (spec 5.1 binds).
- R30 (13D): ground rows carry a second seed, `slabSeed`, so paint and slab seeds stay independent and pixels hold.
- R31 (13D): Step 5 clear-zone numbers are satisfied by identical draw-call hashes for both sample grounds.
- R32 (13D): keep each implementer's accurate co-author trailer; no history rewrite.
- R33 (13D): accept the re-rolled 1-1 river pebbles; no approved screenshot pins them. Carry: seed from the scene seed.
- R34 (13E): dropped the "radius ≤ BOSS_HITBOX" contract rule; `radius` is ring/framing size, hit testing is separate.
- R35 (13F): "neutral" colour = OKLCH chroma < 0.03, not HSL saturation ~0.15 (HSL fails snow and dark pines).
- R36: scope of the user's "continue" was Phase 3 only; stop at the phase boundary for the user.
- R37 (Task 17): ground colour comes from `veinColour(recipe)`; no named vein role, row shape stays {seed, slabSeed, layout}.
- R38 (Task 17): scenes 4-1 and 4-2 reuse layout `void` with their own seeds; identity comes from props and secondaries.
- R39 (Task 18): title, party stage, turntables and hero roster stay dark (spec 5.1); stage and turntable use the hub
  recipe's sky and lights but keep the boss's own ground and props.
- R40 (Task 18): the title sky gets a nebula as well as stars (spec 5.8).
- R41 (Tasks 20–23): one file per rebuilt boss, `src/ui/3d/bosses/<id>.js`; chapter files re-export so
  `ENEMY_BUILDERS` is unchanged (ch1.js alone would pass the 400-line cap).
- R42 (Task 22): accept the lich's bone-white skull and no staff; it helps the silhouette line-up in Task 24.
- R43 (Task 23): the assassin's mask mouth stays a slit; the portrait wins over spec 5.5 for masked faces.
- R44 (Task 24): `stepOrbitals` keeps its fixed height contract; the orbital clearance test drives the real
  stepper and idle for every boss, and clipping bosses (wyrm, magma-dragon, void-mage) were fixed in the builders.
- R45 (Task 24A): commit locally and hand the before/after shots over at the end instead of pausing (user said run on).
- R46 (Task 24A): goblin-chief's in-play draw-call peak of 392 is recorded, not fixed; the 380 cap is defined at
  battle start and passes. Closed in the final fix wave (max 347).
- R47 (Task 24A): accept the cast banner grazing 16% of frost-wyrm's wing-spike tips at 1024×768; a whole banner wins.

Files and behaviour that differ from the File Structure table

- Task 9 added `props/merge.js`, `props/backdrop.js`, `props/water.js` (and `textures/outer-floor.js`); legacy
  `ENV_PRESETS` live in `env-presets.js` until Task 17 (R8).
- Task 18: ring brushes moved to `title-floor.js`; map recipes ch1–ch4 use stone-golem, lava-colossus, ice-lich,
  void-mage; `groundKey` dropped; showcases have no backdrop ring or outer floor.
- Shared boss helpers moved into `model-kit.js` (Tasks 21–23): `lerp`, `radiusAt`, `sampleProfile`, `blobProfile`,
  `blob`, `vertexMesh`, `aim`, `coneAlong`, `orbitRing`, `batWingWeb`, `batWingBones`.
- Task 25: the hero builder moved to `src/ui/3d/hero-model.js`, with `hero-weapons.js` and `shared-overlays.js`;
  `models.js` re-exports.
- Task 25: heroes now 2,412–2,972 triangles and 14–18 meshes with 4 casters (before 840–1,180 triangles, 12–16 casters).
- Final bundle 1,237,755 B, +186,538 B over baseline (cap 560 KB).

**Open items handed to the user**

- Goblin-chief in-play draw-call peak (R46) closed in the final fix wave: goblin shadow casters 2 → 1; measured max 347 / p99 327 (was 392 / 372).
- Hero HP cards still cover back-row heroes at viewport heights 685–548.
- `styles/battle.css` is about 1,280 lines, over the 800-line rule (CSS; pre-existing at 1,251).
- Frost-wyrm wing-spike tips are grazed 16% by the cast banner at 1024×768 (R47).
- `test:coverage` measures only `src/engine`, `src/game`, `src/save` and `src/data/validate.js`; `src/ui` is not
  measured. Three sim tests time out under coverage instrumentation at the default 5 s (pass at 30 s).
- The tablet check and the double-click `file://` check of the bundle are the user's.
