# Chapter 6 Remodel Sample Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chapter 6 becomes the approved sample of the remodel: a seabed of dunes with a broken ship and whale ribs, one landmark per boss, and three rebuilt bosses with real eyes.

**Architecture:**
- **Terrain is a new, optional field.** `BOSS_LOOK[id].terrain` names a builder in `src/ui/3d/terrain/`. A boss with terrain has `liquid: null`; its terrain replaces the outer floor, the pond and the backdrop. Bosses without terrain build exactly as today.
- **Landmarks are prop kinds** in `PROP_BUILDERS`, so the arena and the chapter map share them. The party stage and turntable filter them out.
- **Boss kit grows by three small modules:** `eyes.js` (eye types), `sculpt.js` (lofted, non-round bodies) and `textures/detail.js` (greyscale surface detail that multiplies vertex colours).

**Tech Stack:** Vanilla JS ES modules, vendored three.js slim build, vitest, Playwright harness in the git-ignored `.superpowers/verify/`.

**Spec:** `docs/superpowers/specs/2026-12-22-arena-and-boss-remodel-design.md`. This plan covers §5.6 steps 1 and 2 only. The other chapters get their own plans after the gate.

## Global Constraints

- Branch `feat/remodel-ch6` from `main`. Leave the untracked `.impeccable/`, `TitleScreen.jpg` and the older untracked docs alone. No push or merge without the user's word.
- No new runtime dependency, image file or model file. Textures are drawn on canvas. A new three.js class goes through `tools/build-three-vendor.mjs`.
- No change to gameplay, numbers, text, music, heroes, minions, 2D portraits, HUD or camera.
- Other chapters must look the same as before, with one exception: softer light shafts (Task 2).
- Rig contract unchanged (`src/ui/3d/model-parts.js` header). `idle(t)` never writes `visible`, a material property, or the transforms of `root`, `body`, `leftArm` and `rightArm`.
- Budgets, overlays excluded for units: boss ≤ 12,000 triangles, 45 meshes, 15 casters. Arena ≤ 30,000 / 90 / 30. Whole battle ≤ 80,000 / 300 / 380 draw calls.
- In a scene with terrain, radius 7.5 around the centre is flat at height 0. Between 6.0 and 7.5 only slim lights may stand. In front (z > 6) nothing is taller than 1.2.
- Every colour of scenery comes from the scene recipe (`tests/ui/recipe-colour-source.test.js`). A missing look throws `missing appearance: …`.
- Everything is seeded; `Math.random` is not allowed in models or props.
- Files ≤ 800 lines, functions < 50 lines, nesting ≤ 4, named constants, no `console.log`.
- Flat shading only on rock, crystal, metal edges and barnacles. Skin, cloth, hair and smooth shell are smooth.
- Commits: `<type>: <description>` plus the Co-Authored-By trailer. `git add` new files before `npm run sw`, in the same task.
- Reviews: one cross-model review per code task (1–6), one final branch review. The reviewer is a different model from the author and at least Opus.

## Review Focus

1. **The Leviathan enters phase 2 mid-battle:** the red lighting still applies to the new terrain, and the scene does not throw without a liquid. Test in Task 2.
2. **A boss dies or is locked on the map:** new eyes, orb and lure go dark, and no glow is left hanging. Existing death-look tests cover all bosses; Task 1 adds the eye case.
3. **Party stage and turntable of a chapter 6 boss:** they have no pond any more, and must still build, animate and show no landmark. Test in Task 3.
4. **A battle is left and re-entered:** cached geometry and textures are reused and give the same scene. Existing "built identically twice" tests cover it; Task 2 keeps tickers out of the cache.
5. **Screen shapes wider or narrower than 16:9 (phone landscape, 1024×768):** landmarks and dunes hide no hero, boss or minion. Checked by eye in Task 7.

## File Structure

| File | Responsibility |
|---|---|
| `src/ui/3d/eyes.js` (new) | `lidEye`, `humanEye`, `beadEye` |
| `src/ui/3d/sculpt.js` (new) | `loft`, `sculpt` |
| `src/ui/3d/textures/detail.js` (new) | `createDetailTexture(kind)` |
| `src/ui/3d/model-kit.js` | `vertexMesh` accepts a detail map |
| `src/ui/3d/terrain/index.js`, `terrain/seabed.js` (new) | Terrain registry; dunes, planks, far wreck silhouettes, caustics, bubbles |
| `src/ui/3d/textures/ground/seabed.js` (new) | Rippled sand painter; replaces `reef.js` |
| `src/ui/3d/props/shipwreck.js`, `shell-throne.js`, `whale-ribs.js` (new) | The three landmarks |
| `src/ui/3d/{environments,scenery-parts,appearance,appearance-ch6}.js`, `props/{index,cave}.js`, `showcase/scenery.js`, `textures/ground.js`, `textures/ground/{index,slabs}.js` | Wiring, chapter 6 rows, soft shafts |
| `src/ui/3d/bosses/{coral-crab,abyss-siren,abyss-leviathan}{,-parts}.js` | Rebuilt bosses |
| `tests/ui/{eyes,sculpt,terrain,landmarks}.test.js` (new) | New rules |

---

### Task 1: Boss kit — eyes, sculpting, surface detail

**Files:**
- Create: `src/ui/3d/eyes.js`, `src/ui/3d/sculpt.js`, `src/ui/3d/textures/detail.js`
- Modify: `src/ui/3d/model-kit.js` (`vertexMesh`), `src/ui/3d/textures.js` (export)
- Test: `tests/ui/eyes.test.js`, `tests/ui/sculpt.test.js`

**Interfaces — Produces:**
- `lidEye(parent, { x, y, z, radius, iris, pupil = 'round', lid, lidDrop = 0.35, yaw = 0, pitch = 0, glow = 0 }) → Group`. `pupil` is `'round' | 'slit'`; `lid` is the lid colour; `lidDrop` 0–1 is how much of the eye the upper lid covers. An unknown pupil throws `unknown pupil: <name>`.
- `humanEye(parent, { x, y, z, radius, iris, lash, yaw = 0, pitch = 0, glow = 0 }) → Group`: almond opening, white, iris, pupil, dark upper lash line, light glint.
- `beadEye(parent, { x, y, z, radius, color, glint = 0xffffff }) → Group`: glossy dark bead with a glint.
- All three: at most 3 meshes, no shadow, no sprite. `lidEye` and `humanEye` set `group.userData.irisMaterial`.
- `loft(sections, { segs = 20 }) → BufferGeometry`. A section is `{ y, rx, rz, x = 0, z = 0, squareness = 0 }`, bottom to top; closed at both ends; normals point out; has `uv`.
- `sculpt(geometry, move) → BufferGeometry`: a copy with `move(v)` applied to each position; coincident vertices stay together; normals recomputed.
- `createDetailTexture(kind)`: cached 256 px repeating greyscale texture; kinds `'shell' | 'skin' | 'scales' | 'barnacle'`. An unknown kind throws `missing appearance: detail texture <kind>`.
- `vertexMesh(..., { ..., detail = null, bump = 0.06 })`: `detail` is a kind name, used as `map` and `bumpMap`. Without it the material is the same as today.

- [ ] **Step 1: Write the failing tests**

```js
// eyes.test.js
it.each([['lidEye', LID], ['humanEye', HUMAN], ['beadEye', BEAD]])('%s is at most 3 meshes, casts no shadow and has no glow sprite')
//   meshes <= 3; every castShadow false; no node.userData.isGlow
it('lids cover more of the eye as lidDrop grows')
//   lowest world y of the lid mesh at lidDrop 0.7 < at lidDrop 0.2
it('a slit pupil is taller than wide, a round one is not')
//   pupil mesh (userData.part === 'pupil') bbox: slit height / width >= 2.5; round between 0.9 and 1.1
it('yaw and pitch turn the gaze') // pupil world x > 0 for yaw 0.4 at x 0; pupil world y < 0 for pitch 0.4 (positive pitch looks down)
it('an unknown pupil throws') // toThrow('unknown pupil: star')
it('the iris goes dark in the death look and comes back')
//   rig = { root, orbitals: [], flashMeshes: [] }; applyDeathLook → irisMaterial.emissiveIntensity 0; restoreDeathLook → 1.2

// sculpt.test.js
it('loft spans its sections') // bbox y 0..2, x ±1, z ±0.5 for sections (0,1,.5),(2,1,.5), tolerance 0.02
it('loft normals point outward') // for side vertices, normal · (position - section centre) > 0
it('loft is closed') // every edge, keyed by rounded positions, is shared by exactly two triangles; zero-area triangles skipped
it('sculpt keeps seams together and leaves the source alone')
//   move = v => { v.x += v.y }; coincident vertices of the source are coincident in the result; source array unchanged
it('vertexMesh with detail sets map and bumpMap, without it neither')
it('an unknown detail kind throws') // 'missing appearance: detail texture nope'
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/eyes.test.js tests/ui/sculpt.test.js`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement the three modules and the `vertexMesh` option.** The pupil and glint sit proud of the iris so they never z-fight. The pupil mesh carries `userData.part = 'pupil'`, the lid mesh `userData.part = 'lid'`. Detail textures are light (mean grey ≥ 0.8) so vertex colours keep their hue. Leave `eye()` in place; other chapters still use it.
- [ ] **Step 4:** Run the two files plus `tests/ui/model-kit.test.js`. Expected: PASS.
- [ ] **Step 5:** `git add` the new files, `npm run sw`, commit `feat: add eye, sculpting and surface detail tools for bosses`.

---

### Task 2: Seabed terrain for chapter 6

**Files:**
- Create: `src/ui/3d/terrain/index.js`, `src/ui/3d/terrain/seabed.js`, `src/ui/3d/textures/ground/seabed.js`
- Modify: `environments.js`, `scenery-parts.js`, `appearance.js`, `appearance-ch6.js`, `showcase/scenery.js`, `props/cave.js`, `textures/ground.js`, `textures/ground/{index,slabs}.js` (all under `src/ui/3d/`)
- Delete: `src/ui/3d/textures/ground/reef.js` and the `reef` slab layout
- Test: `tests/ui/terrain.test.js`, `tests/ui/appearance.test.js`, `tests/ui/phase-scene.test.js`

**Interfaces — Produces:**
- `BOSS_LOOK[id].terrain = { kind: 'seabed', seed, dune, gap }` for the three chapter 6 bosses, `null` for the rest. `dune` is the crest height behind the boss; `gap` is the angle range left low.
- `buildTerrain(root, terrain, recipe, anim) → void`; unknown kind throws `missing appearance: terrain <kind>`. `TERRAIN_KINDS` lists the registered kinds.
- `anim.tickers`: array of `(t) => void`, run by `stepProps(anim, t)`. Any builder may push to it.
- `isSlimLight(node)`: true when the node or an ancestor has `userData.slimLight`. `addLanterns` and `addBraziers` set it on what they add.

- [ ] **Step 1: Write the failing tests**

```js
// terrain.test.js — for every boss with look.terrain
const solids = // world-space vertices of visible meshes with y > 0.15, skipping isSlimLight nodes and transparent light or caustic layers (material.depthWrite === false)
it.each(CONVERTED)('%s keeps radius 7.5 clear of everything but slim lights') // Math.hypot(x, z) >= 7.5
it.each(CONVERTED)('%s keeps slim lights at 6.0 or more')
it.each(CONVERTED)('%s keeps the front low') // z > 6 → y <= 1.2
it.each(CONVERTED)('%s rises behind the boss') // some terrain vertex with z < -9 has y >= 1.5
it('chapter 6 scenes have different terrain outlines') // terrain rows are pairwise different in seed, dune and gap
it('an unknown terrain kind throws') // 'missing appearance: terrain nope'
it('no two chapters share a terrain kind') // group converted bosses by chapter
it('a terrain boss has no liquid, and any other boss has one')
it('update and setPhase(2) run without a liquid on the leviathan') // env.update(0.016, 1); env.setPhase(2); not.toThrow

// appearance.test.js — chapter 6 block
//   replace "slow sea-water pond" with: liquid is null and terrain.kind is 'seabed'
//   replace "different props, backdrops and pond spots" with: props pairwise different, no 'ruins', 'rocks' or 'backdrop' kind
//   keep: at least four prop kinds, with coral and kelp; own ground seeds
//   the shared liquid tests (lines ~130, ~177, ~183) skip bosses with liquid null; so does the liquid case in recipe-colour-source.test.js (~82)
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/terrain.test.js tests/ui/appearance.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement the terrain path in `environments.js` and `showcase/scenery.js`.** With terrain: ground disc plus `buildTerrain`, no outer floor plane, no liquid. The showcase builds only the ground disc and the usual outer surroundings, never the terrain rim (spec §5.5). Without terrain: same calls in the same order as today.
- [ ] **Step 4: Implement `seabed`.** One heightfield ring from radius 7.5 to 40, height 0 at the inner edge, smooth dunes with crests at `dune` behind the boss (1.8–3.2), at most 0.6 in front. On it, merged:
  - half-buried ship planks and a few small coral stones on the slopes
  - far silhouettes beyond radius 18: a broken hull with a leaning mast, and one line of huge ribs, fading into the fog
  - a caustic light layer over the sand (additive, opacity ≤ 0.18 inside radius 7.5) drifting through a ticker
  - three bubble columns outside radius 7.5, rising through a ticker

  At most 8 meshes and 9,000 triangles together.
- [ ] **Step 5: Paint the `seabed` ground.** Pale rippled sand between `secondaryA` and `dominant`, long curved ripples, shell chips, scattered pebbles, a few sunken plank ends outside radius 7.5. No flagstones and no round slab pattern. The bump map follows the ripples. Contrast stays low inside radius 7.5.
- [ ] **Step 6: Chapter 6 rows.** Drop `ruins`, `rocks`, `backdrop` and the ponds from the three bosses. Keep coral, kelp, crystals, lanterns and shafts, moved outside radius 7.5 except lanterns. `seaMapProps` drops its rocks and ruins in Task 3.
- [ ] **Step 7: Soften `addShafts` for every chapter.** Fade the light by the angle between surface and camera, or by crossed planes with a soft horizontal falloff, so no straight edge shows. Keep the strength and colour tests in `props-chapter1.test.js` passing; adjust only assertions on the cylinder shape.
- [ ] **Step 8:** Run `npx vitest run tests/ui/terrain.test.js tests/ui/appearance.test.js tests/ui/arena-budget.test.js tests/ui/phase-scene.test.js tests/ui/props-chapter1.test.js tests/ui/ground-slabs.test.js tests/ui/recipe-colour-source.test.js tests/ui/showcase-scenery.test.js`. Expected: PASS.
- [ ] **Step 9: Look.** `node .superpowers/verify/refine-sheets.mjs <scratchpad>/task2` with the dev server running. Check `ch6.jpg` against spec §5.1, and that chapters 1–5 and 7 match the baseline apart from the shafts. Fix what looks wrong and repeat.
- [ ] **Step 10:** `git add`, `npm run sw`, commit `feat: give chapter 6 a seabed of dunes instead of the round stone floor`.

---

### Task 3: Three landmarks and the chapter map

**Files:**
- Create: `src/ui/3d/props/shipwreck.js`, `src/ui/3d/props/shell-throne.js`, `src/ui/3d/props/whale-ribs.js`
- Modify: `props/index.js`, `appearance-ch6.js`, `showcase/scenery.js`
- Test: `tests/ui/landmarks.test.js`, `tests/ui/showcase-scenery.test.js`

**Interfaces:**
- Consumes: `loft`, `sculpt` (Task 1); `anim.tickers` (Task 2).
- Produces: prop kinds `shipwreck`, `shellThrone`, `whaleRibs`, each a row `{ kind, spots: [[x, z, scale, rotation]] }`. `LANDMARK_KINDS` is exported from `props/index.js`. `propsOutside` also drops every landmark kind.

| Boss | Landmark | Must read as |
|---|---|---|
| coral-crab | `shipwreck` | An overturned wooden hull: curved planks with gaps, keel on top, broken end showing inner ribs, coral and barnacles growing on it, a rusted anchor beside it |
| abyss-siren | `shellThrone` | A giant open scallop with fluted fan, pearl seat and coral arms, a harp with visible strings to one side |
| abyss-leviathan | `whaleRibs` | A row of tall curved ribs with spine blocks forming an archway, a skull half in the sand, a dark trench cut behind |

- [ ] **Step 1: Write the failing tests**

```js
it.each(LANDMARK_KINDS)('%s builds at most 4 meshes, 4,500 triangles and 2 casters')
it.each(LANDMARK_KINDS)('%s refuses to build without a recipe')
it('each chapter 6 boss has exactly one landmark and no two share a kind')
it.each(CHAPTER_6)('%s landmark stands behind the boss and is taller than 2.5') // spot z < -7; world bbox max y > 2.5
it('the chapter 6 map uses a landmark and no ruins or rocks')
// showcase-scenery.test.js
it.each(CHAPTER_6)('%s stage and turntable props hold no landmark, and the scenery updates without a liquid')
//   propsOutside(props, 5) has no LANDMARK_KINDS; addScenery(...).update(0.016, 1) does not throw
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/landmarks.test.js tests/ui/showcase-scenery.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement the landmarks and rows.** Use `cachedBuild`, `mergeParts` and recipe colours, like `props/sea.js`. Place each behind or beside the boss so its outline shows around the boss from the battle camera. The harp may push a slow ticker.
- [ ] **Step 4: Update `seaMapProps`.** Smaller whale ribs behind the pedestals, a small wreck to one side, coral, kelp and lights. The pedestal clearance rule (3.6) still holds.
- [ ] **Step 5:** Run the two files plus `terrain`, `appearance`, `arena-budget`, `legacy-removal` and `recipe-colour-source` tests. Expected: PASS.
- [ ] **Step 6: Look.** Render the sheets, and the chapter 6 map with the Playwright harness. The landmark must be recognisable at battle distance without its label. Fix and repeat.
- [ ] **Step 7:** `git add`, `npm run sw`, commit `feat: add the shipwreck, shell throne and whale rib landmarks`.

---

### Task 4: Rebuild the Coral Crab

**Files:**
- Modify: `src/ui/3d/bosses/coral-crab.js`, `src/ui/3d/bosses/coral-crab-parts.js`
- Test: `tests/ui/boss-models.test.js`

**Interfaces:** Consumes `beadEye`, `loft`, `sculpt`, `vertexMesh({ detail })`. Produces the `REMODELLED` test list that Tasks 5 and 6 extend.

**Look:** read the 2D portrait first (`src/data/art/enemies.js`). A wide carapace in overlapping segments with a scalloped rim and a ridge; pale segmented belly; mouth parts under the shell. Claws with a big and a small side, toothed pincers, visible joint membranes. Jointed legs in three segments with pointed feet. Barnacles and branching coral on the back. Glossy black bead eyes on jointed stalks, with a shell brow that gives a frown. Heavy, low, sideways-leaning stance.

- [ ] **Step 1: Write the failing tests** in a new `describe('remodelled bosses')`

```js
const REMODELLED = ['coral-crab'];
const REMODEL_FLOOR = 6500;
const OLD_TOP = { 'coral-crab': 4.0, 'abyss-siren': 4.5, 'abyss-leviathan': 4.8 };
it.each(REMODELLED)('%s has at least 6,500 triangles')
it.each(REMODELLED)('%s shows at least three materials') // distinct `${roughness}|${metalness}|${flatShading}` among non-overlay meshes >= 3
it.each(REMODELLED)('%s has surface detail') // at least one material with a map
it.each(REMODELLED)('%s does not use the old eye') // the boss's source files do not import `eye` from model-kit
it.each(REMODELLED)('%s has no glow sprite over an eye') // no isGlow node within 0.4 of an eye group's world position; eye groups carry userData.eye = true
it.each(REMODELLED)('%s keeps its size') // meshTop <= OLD_TOP + 0.15 and |headHeight - meshTop| <= 0.15
```

`userData.eye = true` is set by all three functions in `eyes.js`; add it there in this task.

- [ ] **Step 2:** Run `npx vitest run tests/ui/boss-models.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Rebuild the model.** Keep `buildCoralCrab(body, flashMeshes)` and its idle (stalk sway, glow pulse); add slow pincer opening on groups below the arms.
- [ ] **Step 4:** Run `boss-models`, `arena-budget`, `death-look` and `battle-step` tests. Expected: PASS.
- [ ] **Step 5: Look.** Render sheets; compare with the portrait and the "before" sheet. From the battle camera the eyes must read as eyes, and the parts must read without zooming. Fix and repeat.
- [ ] **Step 6:** Commit `feat: rebuild the coral crab`.

---

### Task 5: Rebuild the Abyss Siren

**Files:**
- Modify: `src/ui/3d/bosses/abyss-siren.js`, `src/ui/3d/bosses/abyss-siren-parts.js`
- Test: `tests/ui/boss-models.test.js` (add `'abyss-siren'` to `REMODELLED`)

**Look:** read the portrait first. A regal sea queen, not a pin-up: a full scale-and-shell breastplate from neck to waist with shoulder guards. One continuous figure through shoulders, waist and tail, with no gap between tail and fin. The tail coils once on the sand and ends in a wide, half-transparent fin with rays. Side fins at the hips. Long hair in layered locks with highlights. A face with nose, mouth, cheeks and `humanEye`s with violet irises, brows drawn together. Coral crown, webbed forearm fins, fingers on both hands. The glowing bubble stays in the right hand.

- [ ] **Step 1:** Add `'abyss-siren'` to `REMODELLED`, and this test:

```js
it('the siren is one connected figure') // the fin group's world bbox overlaps the tail mesh's bbox (Box expanded by 0.05)
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/boss-models.test.js`. Expected: FAIL for the siren.
- [ ] **Step 3: Rebuild the model.** Keep `buildAbyssSiren(body, flashMeshes)` and its idle (hair, fin, bubbles, orb pulse). Remove the eye halos.
- [ ] **Step 4:** Run `boss-models`, `arena-budget`, `death-look` and `battle-step` tests. Expected: PASS.
- [ ] **Step 5: Look** as in Task 4 Step 5.
- [ ] **Step 6:** Commit `feat: rebuild the abyss siren`.

---

### Task 6: Rebuild the Abyss Leviathan

**Files:**
- Modify: `src/ui/3d/bosses/abyss-leviathan.js`, `src/ui/3d/bosses/abyss-leviathan-parts.js`
- Test: `tests/ui/boss-models.test.js` (add `'abyss-leviathan'` to `REMODELLED`)

**Look:** read the portrait first. A deep-sea beast rising out of the sand, with a body that goes back and down instead of a dome. A broad anglerfish skull with heavy brow, scarred snout and lipless jaws; two rows of uneven, curved teeth, gums, tongue and a dark throat. Heavy-lidded golden `lidEye`s sunk under the brow, looking down at the party. Gill slits, ribbed throat, pale belly, scaled back with a torn dorsal fin on bone rays. Tentacle arms with suckers underneath, thinning to hooked tips. Rows of cold light spots. The lure keeps its bulb and halo.

- [ ] **Step 1:** Add `'abyss-leviathan'` to `REMODELLED`, and this test:

```js
it('the leviathan looks down at the party') // each eye's pupil world position is lower and further forward (+z) than its eye centre
```

- [ ] **Step 2:** Run `npx vitest run tests/ui/boss-models.test.js`. Expected: FAIL for the leviathan.
- [ ] **Step 3: Rebuild the model.** Keep `buildAbyssLeviathan(body, flashMeshes)` and its idle (jaw, lure, spots). Remove the eye halos. The jaw swing must not push teeth through the snout.
- [ ] **Step 4:** Run `boss-models`, `arena-budget`, `death-look` and `battle-step` tests. Expected: PASS.
- [ ] **Step 5: Look** as in Task 4 Step 5.
- [ ] **Step 6:** Commit `feat: rebuild the abyss leviathan`.

---

### Task 7: Verify the sample and hand it to the user

**Files:**
- Create (git-ignored): `.superpowers/verify/remodel-battle.mjs`, `.superpowers/verify/remodel-buildtime.mjs`
- Modify: this plan (results section); chapter 6 lines of `README.md` only if they describe the old look

- [ ] **Step 1: Full tests.** `npm test`. Expected: all pass. `npm run test:balance` is not needed, because no number changed.
- [ ] **Step 2: Real battles.** For 6-1, 6-2 and 6-3, screenshot from the running game: cast circle, minions out, shield, freeze, boss death, and phase 2 on 6-3. Also the map, party screen, turntable and locked silhouette. Sizes: 1366×768, 1024×768 and phone landscape. Expected: no page errors; circles and rings at least as clear as in the baseline; nothing hides a unit.
- [ ] **Step 3: Greyscale check.** Shrink the chapter 6 arenas and the baselines of the other chapters to greyscale thumbnails. Chapter 6 must stand apart by shape, and its three arenas by landmark.
- [ ] **Step 4: Cost.** Record triangles, meshes, casters and draw calls per arena. Measure arena build time at 4× CPU slowdown, median of 5, on `main` and on the branch; the difference must stay under 300 ms. Run `npm run bundle` and record the size against 2,201,283 bytes.
- [ ] **Step 5:** `npm run phone-check`. Expected: PASS.
- [ ] **Step 6: Final branch review** by a different model; fix the real findings; re-run affected tests.
- [ ] **Step 7: Gate.** Show the user before/after sheets and the numbers. The user plays it and tests on tablet and A52s. Merge only on their word. Record what they want changed in spec §5 before planning chapter 7.

## 結果(2026-12-22)

- 使用者看過樣本後改要「可愛但仍是魔王」,三隻魔王已照規格 5.4.1 重做,使用者表示都喜歡。
- 完整測試 3,751 項通過;最終審查(fable)在 9880567 判定可合併,沒有 Critical 或 Important。
- 4 倍降速的建構時間中位數與 main 相差:螃蟹 +43、海妖 +4、巨獸 −75 毫秒(上限 300)。單檔版 2,240,281 位元組。
- 平板與 A52s 實機尚未由使用者確認。
