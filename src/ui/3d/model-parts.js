// Shared mesh/material helpers for the procedural 3D models.
import { Mesh, MeshStandardMaterial } from './vendor/three-slim.js';
import { luminanceOf } from './palette.js';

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

// How much a body's brightness damps the white flash: a white body flashes at (1 - k) of the amount.
// A light body already reads near white, so a full flash turns it into a blob.
export const FLASH_LUMINANCE_DAMPING = 0.85;

const BYTE = 255;
const channelsOf = (hex) => [(hex >> 16) & BYTE, (hex >> 8) & BYTE, hex & BYTE];

// Luminance of the colour the body visibly shows: the diffuse colour times the painted map's
// representative colour (texture.userData.baseColor) when it has one.
export function bodyLuminance(material) {
  const color = material.color.getHex();
  const base = material.map?.userData?.baseColor;
  if (base === undefined) return luminanceOf(color);
  const [a, b] = [channelsOf(color), channelsOf(base)];
  const [r, g, bl] = a.map((c, i) => Math.round((c * b[i]) / BYTE));
  return luminanceOf((r << 16) | (g << 8) | bl);
}

const isDarkened = (material) => material.userData.deathLook !== undefined;

export function flashRig(flashMeshes, amount) {
  for (const m of flashMeshes) {
    if (!m.material?.emissive || isDarkened(m.material)) continue;
    const damping = 1 - FLASH_LUMINANCE_DAMPING * bodyLuminance(m.material);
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
        node.userData.preDeathVisible = node.visible;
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

export function addShadowMesh(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
