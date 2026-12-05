import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { addShadowMesh } from '../model-parts.js';
import { createSurfaceTexture } from '../textures.js';

export function buildCrystalLantern(x, z, glowHex) {
  const g = new Group();
  g.position.set(x, 0, z);
  const stoneTex = createSurfaceTexture('stone');
  const stoneMat = new MeshStandardMaterial({
    color: 0x8a99ad, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.06, roughness: 0.78, flatShading: true,
  });
  const glowMat = new MeshStandardMaterial({
    color: glowHex, emissive: glowHex, emissiveIntensity: 1.35, roughness: 0.2,
  });
  addShadowMesh(g, new CylinderGeometry(0.28, 0.42, 0.35, 6), stoneMat, 0, 0.17, 0);
  addShadowMesh(g, new CylinderGeometry(0.14, 0.22, 1.35, 6), stoneMat, 0, 0.95, 0);
  const crystal = new Mesh(new OctahedronGeometry(0.28, 0), glowMat);
  crystal.position.set(0, 1.95, 0);
  g.add(crystal);
  const ring = new Mesh(new TorusGeometry(0.36, 0.04, 6, 16), stoneMat);
  ring.position.set(0, 1.95, 0);
  ring.rotation.y = Math.PI * 0.25;
  g.add(ring);
  return { group: g, crystal };
}

export function buildWarBrazier(x, z) {
  const g = new Group();
  g.position.set(x, 0, z);
  const ironMat = new MeshStandardMaterial({ color: 0x3b373a, roughness: 0.6, metalness: 0.5 });
  const fireMat = new MeshStandardMaterial({
    color: 0xffaa33, emissive: 0xff5500, emissiveIntensity: 1.7, roughness: 0.2,
  });
  addShadowMesh(g, new CylinderGeometry(0.45, 0.25, 0.95, 6), ironMat, 0, 0.48, 0);
  addShadowMesh(g, new CylinderGeometry(0.58, 0.35, 0.32, 6), ironMat, 0, 1.05, 0);
  const flame = new Mesh(new ConeGeometry(0.36, 0.85, 6), fireMat);
  flame.position.set(0, 1.55, 0);
  g.add(flame);
  return { group: g, flame };
}

export function addLanterns(root, { spots, color }, anim) {
  for (const [x, z] of spots) {
    const l = buildCrystalLantern(x, z, color);
    root.add(l.group);
    anim.crystals.push(l.crystal);
  }
}

export function addBraziers(root, { spots }, anim) {
  for (const [x, z] of spots) {
    const b = buildWarBrazier(x, z);
    root.add(b.group);
    anim.flames.push(b.flame);
  }
}
