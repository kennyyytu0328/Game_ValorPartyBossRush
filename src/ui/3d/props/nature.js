import {
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { addShadowMesh } from '../model-parts.js';
import { createSurfaceTexture } from '../textures.js';

export function buildStylizedTree(x, z, scale = 1) {
  const g = new Group();
  g.position.set(x, 0, z);
  const leafTex = createSurfaceTexture('foliage');
  const trunkMat = new MeshStandardMaterial({ color: 0x6b4b38, roughness: 0.9, flatShading: true });
  const leafMatA = new MeshStandardMaterial({ color: 0xb8f0c8, map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.78, flatShading: true });
  const leafMatB = new MeshStandardMaterial({ color: 0xd9ffe2, map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.74, flatShading: true });
  addShadowMesh(g, new CylinderGeometry(0.18 * scale, 0.32 * scale, 1.8 * scale, 6), trunkMat, 0, 0.9 * scale, 0);
  addShadowMesh(g, new DodecahedronGeometry(1.15 * scale, 0), leafMatA, 0, 2.2 * scale, 0, 0.2, 0.4, 0.1);
  addShadowMesh(g, new DodecahedronGeometry(0.85 * scale, 0), leafMatB, 0.5 * scale, 2.75 * scale, 0.2 * scale, 0.5, 0.2, 0.3);
  addShadowMesh(g, new DodecahedronGeometry(0.75 * scale, 0), leafMatB, -0.55 * scale, 2.55 * scale, -0.2 * scale, 0.1, 0.9, 0.2);
  return g;
}

export function buildGiantMushroom(x, z, scale, capHex, glowHex) {
  const g = new Group();
  g.position.set(x, 0, z);
  const stalkMat = new MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.75, flatShading: true });
  const capMat = new MeshStandardMaterial({
    color: capHex, emissive: glowHex, emissiveIntensity: 0.35, roughness: 0.5, flatShading: true,
  });
  const spotMat = new MeshStandardMaterial({
    color: glowHex, emissive: glowHex, emissiveIntensity: 1.2, roughness: 0.3,
  });
  addShadowMesh(g, new CylinderGeometry(0.24 * scale, 0.38 * scale, 1.6 * scale, 7), stalkMat, 0, 0.8 * scale, 0);
  addShadowMesh(g, new ConeGeometry(1.25 * scale, 0.95 * scale, 9), capMat, 0, 1.85 * scale, 0);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const spot = new Mesh(new SphereGeometry(0.16 * scale, 6, 6), spotMat);
    spot.position.set(Math.cos(a) * 0.65 * scale, 1.75 * scale, Math.sin(a) * 0.65 * scale);
    g.add(spot);
  }
  return g;
}
