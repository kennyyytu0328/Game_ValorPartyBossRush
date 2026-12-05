import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
} from '../vendor/three-slim.js';
import { addShadowMesh } from '../model-parts.js';
import { createSurfaceTexture } from '../textures.js';

export function buildRockCluster(x, z, scale, colorHex, mossHex, texKind = 'moss-stone') {
  const g = new Group();
  g.position.set(x, 0, z);
  const rockTex = createSurfaceTexture(texKind);
  const rockMat = new MeshStandardMaterial({
    color: colorHex, map: rockTex, bumpMap: rockTex, bumpScale: 0.1, roughness: 0.85, flatShading: true,
  });
  const mossMat = new MeshStandardMaterial({
    color: mossHex,
    emissive: texKind === 'magma-rock' ? mossHex : 0x000000,
    emissiveIntensity: texKind === 'magma-rock' ? 0.55 : 0,
    roughness: 0.78,
    flatShading: true,
  });
  addShadowMesh(g, new DodecahedronGeometry(0.95 * scale, 0), rockMat, 0, 0.45 * scale, 0, 0.2, 0.5, 0.1);
  addShadowMesh(g, new DodecahedronGeometry(0.62 * scale, 0), rockMat, 0.7 * scale, 0.3 * scale, 0.35 * scale, 0.4, 1.1, 0.2);
  addShadowMesh(g, new DodecahedronGeometry(0.45 * scale, 0), mossMat, -0.45 * scale, 0.65 * scale, 0.2 * scale, 0.1, 0.3, 0.5);
  return g;
}

export function buildWarBanner(x, z, rotY) {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const woodMat = new MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const clothMat = new MeshStandardMaterial({ color: 0xb82525, roughness: 0.85, side: DoubleSide });
  const goldMat = new MeshStandardMaterial({ color: 0xf5b841, roughness: 0.4, metalness: 0.5 });
  addShadowMesh(g, new CylinderGeometry(0.08, 0.1, 3.6, 6), woodMat, 0, 1.8, 0);
  addShadowMesh(g, new BoxGeometry(1.1, 0.1, 0.1), woodMat, 0, 3.3, 0);
  addShadowMesh(g, new PlaneGeometry(0.95, 1.7), clothMat, 0, 2.4, 0.06);
  addShadowMesh(g, new OctahedronGeometry(0.18, 0), goldMat, 0, 3.7, 0);
  return g;
}
