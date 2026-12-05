// Shared mesh/material helpers for the procedural 3D models.
import { Mesh, MeshStandardMaterial } from './vendor/three-slim.js';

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

export function flashRig(flashMeshes, amount) {
  for (const m of flashMeshes) {
    if (!m.material?.emissive) continue;
    m.material.emissive.setHex(FLASH_COLOR);
    m.material.emissiveIntensity = amount;
  }
}

export function clearFlash(flashMeshes) {
  for (const m of flashMeshes) {
    const base = m.userData.baseEmissive;
    if (!base || !m.material?.emissive) continue;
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

// A fallen unit keeps the pose it died in, so anything that orbits or glows would be left hanging.
// Orbitals with an orbitRadius and every node flagged userData.hideOnDeath are hidden; restoreDeathLook undoes it on revive.
export function applyDeathLook(rig) {
  setDeathLookVisible(rig, false);
}

export function restoreDeathLook(rig) {
  setDeathLookVisible(rig, true);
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
