import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { createLiquidTexture, createSurfaceTexture } from '../textures.js';

export function buildFrostYeti(body, flashMeshes, orbitals) {
  const iceTex = createSurfaceTexture('ice-rock');
  const furMat = mat(0xdbf4ff, { roughness: 0.78 });
  const iceMat = mat(0x7dd3fc, {
    map: iceTex, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.2,
  });

  addPart(body, new BoxGeometry(0.76, 0.96, 0.76), furMat, -0.7, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.76, 0.96, 0.76), furMat, 0.7, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(1.45, 0), furMat, 0, 1.95, 0, 0.15, 0.4, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.36, 1.1, 5), iceMat, -1.15, 2.9, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.36, 1.1, 5), iceMat, 1.15, 2.9, 0, 0, 0, -0.45);
  const core = addPart(body, new OctahedronGeometry(0.42, 0), iceMat, 0, 2.0, 1.15);
  orbitals.push(core);

  addPart(body, new BoxGeometry(0.95, 0.76, 0.86), furMat, 0, 3.18, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 }), -0.24, 3.22, 0.65);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 }), 0.24, 3.22, 0.65);

  const rightArm = new Group();
  rightArm.position.set(-1.62, 2.32, 0.15);
  addPart(rightArm, new BoxGeometry(0.64, 1.2, 0.64), furMat, 0, -0.58, 0.1, 0, 0, 0.12, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.68, 0), iceMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.62, 2.32, 0.15);
  addPart(leftArm, new BoxGeometry(0.64, 1.2, 0.64), furMat, 0, -0.58, 0.1, 0, 0, -0.12, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.68, 0), iceMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.95 };
}

export function buildIceLich(body, flashMeshes, orbitals) {
  const robeMat = mat(0x1e3a8a, { roughness: 0.65 });
  const trimMat = mat(0x7dd3fc, { metalness: 0.55, roughness: 0.25 });
  const crystalMat = mat(0xa5f3fc, { emissive: 0x06b6d4, emissiveIntensity: 1.4, roughness: 0.18 });

  addPart(body, new ConeGeometry(1.12, 2.35, 8), robeMat, 0, 1.38, 0, 0, 0, 0, flashMeshes);
  addPart(body, new TorusGeometry(0.92, 0.11, 6, 16), trimMat, 0, 2.18, 0, Math.PI / 2, 0, 0);
  addPart(body, new ConeGeometry(0.72, 1.15, 7), mat(0x0f172a), 0, 2.98, 0, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.16, 0.65, 5), crystalMat, -0.32, 3.62, 0, 0, 0, 0.25);
  addPart(body, new ConeGeometry(0.16, 0.65, 5), crystalMat, 0.32, 3.62, 0, 0, 0, -0.25);
  addPart(body, new SphereGeometry(0.13, 6, 6), mat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.8 }), -0.22, 2.78, 0.52);
  addPart(body, new SphereGeometry(0.13, 6, 6), mat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.8 }), 0.22, 2.78, 0.52);

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const shard = addPart(body, new OctahedronGeometry(0.24, 0), crystalMat, Math.cos(a) * 1.85, 2.05, Math.sin(a) * 1.85);
    shard.userData.orbitAngle = a;
    shard.userData.orbitRadius = 1.85;
    orbitals.push(shard);
  }

  const rightArm = new Group();
  rightArm.position.set(-0.98, 2.08, 0.18);
  addPart(rightArm, new CylinderGeometry(0.08, 0.08, 2.45, 6), trimMat, 0, 0.1, 0.35, 0.25, 0, 0);
  addPart(rightArm, new OctahedronGeometry(0.38, 0), crystalMat, 0, 1.38, 0.65);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.98, 2.08, 0.18);
  addPart(leftArm, new CapsuleGeometry(0.18, 0.72, 4, 6), robeMat, 0, -0.28, 0.2, 0.4, 0, -0.3, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.15, radius: 1.75 };
}

export function buildFrostWyrm(body, flashMeshes, orbitals) {
  const scaleTex = createSurfaceTexture('dragon-scale');
  const iceTex = createLiquidTexture('ice');
  const scaleMat = mat(0x7dd3fc, {
    map: scaleTex, bumpMap: scaleTex, bumpScale: 0.12, roughness: 0.35, metalness: 0.45,
  });
  const wingMat = mat(0x0284c7, {
    map: iceTex, emissive: 0x0369a1, emissiveMap: iceTex, emissiveIntensity: 0.7, roughness: 0.4,
  });
  const crystalMat = mat(0xe0f2fe, {
    map: iceTex, emissive: 0x38bdf8, emissiveMap: iceTex, emissiveIntensity: 1.3, roughness: 0.18,
  });
  const hornMat = mat(0xbae6fd, { metalness: 0.55, roughness: 0.22 });

  addPart(body, new DodecahedronGeometry(1.38, 1), scaleMat, 0, 1.65, -0.1, 0.2, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.92, 10, 10), crystalMat, 0, 1.48, 0.62);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, -0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, 0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.45, 2.2, 6), scaleMat, 0, 0.95, -1.75, -1.25, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.48, 0.65, 1.05, 8), scaleMat, 0, 2.75, 0.45, 0.35, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.02, 0.76, 1.35), scaleMat, 0, 3.35, 0.95, 0.1, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.18, 1.3, 6), hornMat, -0.44, 4.1, 0.42, -0.48, 0, 0.35);
  addPart(body, new ConeGeometry(0.18, 1.3, 6), hornMat, 0.44, 4.1, 0.42, -0.48, 0, -0.35);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xe0f2fe, { emissive: 0x5eead4, emissiveIntensity: 1.9 }), -0.34, 3.45, 1.56);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xe0f2fe, { emissive: 0x5eead4, emissiveIntensity: 1.9 }), 0.34, 3.45, 1.56);

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const shard = addPart(body, new OctahedronGeometry(0.24, 0), crystalMat, Math.cos(a) * 2.2, 2.25, Math.sin(a) * 2.2);
    shard.userData.orbitAngle = a;
    shard.userData.orbitRadius = 2.2;
    orbitals.push(shard);
  }

  const rightArm = new Group();
  rightArm.position.set(-1.1, 2.35, -0.2);
  addPart(rightArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, -0.82, 0.42, -0.22, 0.22, -0.32, 0.32, flashMeshes);
  addPart(rightArm, new ConeGeometry(0.75, 1.45, 4), wingMat, -1.95, 0.72, -0.48, 0.22, -0.32, 1.22, flashMeshes);
  addPart(rightArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, -1.1, 1.05, -0.25, 0.22, -0.32, 0.32);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.1, 2.35, -0.2);
  addPart(leftArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, 0.82, 0.42, -0.22, 0.22, 0.32, -0.32, flashMeshes);
  addPart(leftArm, new ConeGeometry(0.75, 1.45, 4), wingMat, 1.95, 0.72, -0.48, 0.22, 0.32, -1.22, flashMeshes);
  addPart(leftArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, 1.1, 1.05, -0.25, 0.22, 0.32, -0.32);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.55, radius: 2.15 };
}
