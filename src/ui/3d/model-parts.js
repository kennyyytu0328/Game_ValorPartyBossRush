// Shared mesh/material helpers for the procedural 3D models.
import { Mesh, MeshStandardMaterial } from './vendor/three-slim.js';

export function mat(color, opts = {}) {
  return new MeshStandardMaterial({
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
    side: opts.side,
  });
}

export function addPart(parent, geo, material, x, y, z, rx = 0, ry = 0, rz = 0, flashList = null) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  if (flashList) flashList.push(m);
  return m;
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
