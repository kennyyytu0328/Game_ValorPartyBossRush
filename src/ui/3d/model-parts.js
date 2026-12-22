// Shared mesh/material helpers for the procedural 3D models, and the rig contract the battle loop relies on.
//
// RIG CONTRACT (every enemy builder in bosses/; tested for each rebuilt boss in tests/ui/boss-models.test.js,
// the loop's side in tests/ui/battle-step.test.js, the loop itself in unit-step.js)
//
// 1. Builder: `(body, flashMeshes, orbitals) => { leftArm, rightArm, headHeight, radius, idle?, strikeDip?, armRaise? }`.
//    Everything is added under `body`; both arms are Groups whose parent is `body`. `headHeight` is the top
//    of the model at rest (within 0.15), because the HP label sits there. `radius` is the model's reach on
//    the floor: attachSharedOverlays (shared-overlays.js) sizes the base ring, focus ring, shield dome, freeze cage,
//    status aura and stagger stars from it. `strikeDip` and `armRaise` (0 to 1, default 1; strikeDip also in the hit recoil) limit how far the
//    loop swings the arms down and up, for a low body with long arms or hands that reach forward at rest. It does not size the hit test (the fixed BOSS_HITBOX in
//    constants.js), the HP label (placed from headHeight) or the showcase framing (measureRig).
// 2. flashMeshes: parts added with addPart(..., flashList). Each has an emissive material and
//    `userData.baseEmissive`, which clearFlash restores. The loop flashes them on a hit (flashRig, damped by
//    body luminance for enemies) and clears them every other frame.
// 3. orbitals: pushed onto `orbitals`. One with `userData.orbitRadius` also needs a finite `userData.orbitAngle`:
//    the loop floats it around the unit at that radius and sets its position every frame (a missing angle
//    gives NaN). One without `orbitRadius` only spins in place.
// 4. hideOnDeath(node): marks a node the death look hides and revive shows. Floating orbitals are hidden too;
//    spinning orbitals, cores and staff orbs fall with the body.
// 5. isGlow: a glow sprite (glowSprite in model-kit.js). Hidden on locked pedestals (dimLockedRig).
// 6. Death look (applyDeathLook / restoreDeathLook), on the first dead frame after clearFlash:
//    hideOnDeath nodes and floating orbitals are hidden; and, for enemy rigs only ({ glowOff: true }), every
//    isGlow sprite is hidden and every emissive material goes to intensity 0. Hero rigs keep their glow.
//    The earlier values are kept so restoreDeathLook puts back exactly what was there; applying twice is
//    safe; flashRig and clearFlash skip a darkened material, so a fallen unit never relights.
// 7. idle(t), optional (rig.idle is null without it): runs last each frame, only while the unit is alive.
//    It may move only nodes the loop does not own. It never writes `visible`, any material property, or
//    the transforms of `root`, `body`, `leftArm`, `rightArm` and the floating orbitals; those belong to the
//    hit flash, the death look, the locked-map dim and the unit step.
import { Mesh, MeshStandardMaterial, Vector3 } from './vendor/three-slim.js';
import { BYTE, channelsOf, luminanceOf } from './palette.js';

export function mat(color, opts = {}) {
  const params = {
    color,
    map: opts.map ?? null,
    bumpMap: opts.bumpMap ?? null,
    bumpScale: opts.bumpScale ?? 0.06,
    emissiveMap: opts.emissiveMap ?? null,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.15,
    flatShading: opts.flat ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  };
  // three.js warns about parameters whose value is undefined, so side is passed only when set.
  if (opts.side !== undefined) params.side = opts.side;
  return new MeshStandardMaterial(params);
}

export function addPart(parent, geo, material, x, y, z, rx = 0, ry = 0, rz = 0, flashList = null) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  if (flashList) {
    const { emissive, emissiveIntensity } = material;
    if (emissive) m.userData.baseEmissive = { hex: emissive.getHex(), intensity: emissiveIntensity };
    flashList.push(m);
  }
  return m;
}

// Small decoration: never casts a shadow and never joins a flash list.
export function addDetail(parent, geo, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const FLASH_COLOR = 0xffffff;

// A light body already reads near white, so a full flash turns it into a blob. The flash is scaled by
// max(FLASH_FLOOR_FRACTION, 1 - FLASH_LUMINANCE_DAMPING * luminance): dark bodies keep nearly all of it,
// light ones keep a small visible fraction.
export const FLASH_LUMINANCE_DAMPING = 1.5;
export const FLASH_FLOOR_FRACTION = 0.15;

// Luminance of the colour the body visibly shows: the diffuse colour times a representative colour when
// there is one: material.userData.baseColor (vertex-coloured meshes) or the painted map's
// texture.userData.baseColor.
export function bodyLuminance(material) {
  const color = material.color.getHex();
  const base = material.userData?.baseColor ?? material.map?.userData?.baseColor;
  if (base === undefined) return luminanceOf(color);
  const [a, b] = [channelsOf(color), channelsOf(base)];
  const [r, g, bl] = a.map((c, i) => Math.round((c * b[i]) / BYTE));
  return luminanceOf((r << 16) | (g << 8) | bl);
}

const isDarkened = (material) => material.userData.deathLook !== undefined;

// `damped` scales the flash by body colour (enemies); the default is main's plain flash (heroes).
export function flashRig(flashMeshes, amount, { damped = false } = {}) {
  for (const m of flashMeshes) {
    if (!m.material?.emissive || isDarkened(m.material)) continue;
    const damping = damped ? Math.max(FLASH_FLOOR_FRACTION, 1 - FLASH_LUMINANCE_DAMPING * bodyLuminance(m.material)) : 1;
    m.material.emissive.setHex(FLASH_COLOR);
    m.material.emissiveIntensity = amount * damping;
  }
}

export function clearFlash(flashMeshes) {
  for (const m of flashMeshes) {
    const base = m.userData.baseEmissive;
    if (!base || !m.material?.emissive || isDarkened(m.material)) continue;
    m.material.emissive.setHex(base.hex);
    m.material.emissiveIntensity = base.intensity;
  }
}

function setDeathLookVisible(rig, visible) {
  // Only orbitals that float around the unit; cores, horns and staff orbs that spin in place fall with the body.
  for (const orbital of rig.orbitals) {
    if (orbital.userData.orbitRadius) orbital.visible = visible;
  }
  rig.root.traverse((node) => {
    if (node.userData.hideOnDeath) node.visible = visible;
  });
}

// Every glow sprite is hidden and every emissive material goes to intensity 0; the earlier values are kept
// on the node / material so restoreDeathLook can put them back exactly. flashRig and clearFlash skip a
// darkened material, so no later frame relights a fallen unit.
function setGlowDark(rig, dark) {
  const seen = new Set();
  rig.root.traverse((node) => {
    if (node.userData.isGlow) {
      if (dark) {
        // Keep the first record: a second apply before restore must not overwrite it with the hidden state.
        if (node.userData.preDeathVisible === undefined) node.userData.preDeathVisible = node.visible;
        node.visible = false;
      } else if (node.userData.preDeathVisible !== undefined) {
        node.visible = node.userData.preDeathVisible;
        delete node.userData.preDeathVisible;
      }
    }
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of mats) {
      if (!material?.emissive || seen.has(material)) continue;
      seen.add(material);
      if (dark && !isDarkened(material)) {
        material.userData.deathLook = { intensity: material.emissiveIntensity };
        material.emissiveIntensity = 0;
      } else if (!dark && isDarkened(material)) {
        material.emissiveIntensity = material.userData.deathLook.intensity;
        delete material.userData.deathLook;
      }
    }
  });
}

// A fallen unit keeps the pose it died in, so anything that orbits or glows would be left hanging.
// Orbitals with an orbitRadius and every node flagged userData.hideOnDeath are hidden; restoreDeathLook undoes it on revive.
// Pass { glowOff: false } to keep the unit's glow (heroes keep their staff orb and halo).
export function applyDeathLook(rig, { glowOff = true } = {}) {
  // Glow first, so a sprite that is also flagged hideOnDeath records its visibility before it is hidden.
  if (glowOff) setGlowDark(rig, true);
  setDeathLookVisible(rig, false);
}

export function restoreDeathLook(rig) {
  setDeathLookVisible(rig, true);
  setGlowDark(rig, false);
}

// Marks a node the death look hides (see applyDeathLook).
export const hideOnDeath = (node) => {
  node.userData.hideOnDeath = true;
  return node;
};

function boxVolume(mesh) {
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new Vector3());
  return size.x * size.y * size.z * mesh.scale.x * mesh.scale.y * mesh.scale.z;
}

// Keeps shadows on the `max` biggest casters under `body`; the rest stop casting.
export function keepLargestCasters(body, max) {
  const casters = [];
  body.traverse((node) => { if (node.isMesh && node.castShadow) casters.push(node); });
  const ranked = casters.map((node) => [node, boxVolume(node)]).sort((a, b) => b[1] - a[1]);
  ranked.slice(max).forEach(([node]) => { node.castShadow = false; });
}
