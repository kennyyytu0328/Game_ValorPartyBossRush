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

export function buildLavaColossus(body, flashMeshes, orbitals) {
  const magmaTex = createSurfaceTexture('magma-rock');
  const obsidianMat = mat(0xd8d0dc, {
    map: magmaTex, bumpMap: magmaTex, bumpScale: 0.12, emissive: 0xff5500, emissiveMap: magmaTex, emissiveIntensity: 0.5, roughness: 0.75, metalness: 0.25,
  });
  const magmaMat = mat(0xff6b2b, { emissive: 0xff4500, emissiveIntensity: 1.5, roughness: 0.2 });

  addPart(body, new BoxGeometry(0.75, 0.95, 0.75), obsidianMat, -0.68, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.75, 0.95, 0.75), obsidianMat, 0.68, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(1.42, 0), obsidianMat, 0, 1.92, 0, 0.2, 0.5, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.42, 1.05, 5), magmaMat, -1.15, 2.85, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.42, 1.05, 5), magmaMat, 1.15, 2.85, 0, 0, 0, -0.45);
  const core = addPart(body, new OctahedronGeometry(0.5, 0), magmaMat, 0, 1.98, 1.12);
  orbitals.push(core);

  addPart(body, new BoxGeometry(0.95, 0.72, 0.85), obsidianMat, 0, 3.15, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0xfef08a, { emissive: 0xffc300, emissiveIntensity: 1.6 }), -0.24, 3.18, 0.64);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0xfef08a, { emissive: 0xffc300, emissiveIntensity: 1.6 }), 0.24, 3.18, 0.64);

  const rightArm = new Group();
  rightArm.position.set(-1.62, 2.3, 0.15);
  addPart(rightArm, new BoxGeometry(0.66, 1.2, 0.66), obsidianMat, 0, -0.58, 0.1, 0, 0, 0.12, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.66, 0), magmaMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.62, 2.3, 0.15);
  addPart(leftArm, new BoxGeometry(0.66, 1.2, 0.66), obsidianMat, 0, -0.58, 0.1, 0, 0, -0.12, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.66, 0), magmaMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.95 };
}

export function buildFlameShaman(body, flashMeshes, orbitals) {
  const robeMat = mat(0x991b1b, { roughness: 0.7 });
  const goldMat = mat(0xfbbf24, { metalness: 0.65, roughness: 0.3 });
  const fireMat = mat(0xff8800, { emissive: 0xff4500, emissiveIntensity: 1.55, roughness: 0.2 });

  addPart(body, new ConeGeometry(1.15, 2.3, 8), robeMat, 0, 1.35, 0, 0, 0, 0, flashMeshes);
  addPart(body, new TorusGeometry(0.95, 0.12, 6, 16), goldMat, 0, 2.15, 0, Math.PI / 2, 0, 0);
  addPart(body, new ConeGeometry(0.75, 1.15, 7), mat(0x450a0a), 0, 2.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.14, 6, 6), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.6 }), -0.22, 2.75, 0.54);
  addPart(body, new SphereGeometry(0.14, 6, 6), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.6 }), 0.22, 2.75, 0.54);

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const orb = addPart(body, new SphereGeometry(0.24, 8, 8), fireMat, Math.cos(a) * 1.85, 2.0, Math.sin(a) * 1.85);
    orb.userData.orbitAngle = a;
    orb.userData.orbitRadius = 1.85;
    orbitals.push(orb);
  }

  const rightArm = new Group();
  rightArm.position.set(-0.98, 2.05, 0.18);
  addPart(rightArm, new CylinderGeometry(0.08, 0.08, 2.4, 6), goldMat, 0, 0.1, 0.35, 0.25, 0, 0);
  addPart(rightArm, new OctahedronGeometry(0.38, 0), fireMat, 0, 1.35, 0.65);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.98, 2.05, 0.18);
  addPart(leftArm, new CapsuleGeometry(0.18, 0.72, 4, 6), robeMat, 0, -0.28, 0.2, 0.4, 0, -0.3, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.1, radius: 1.75 };
}

export function buildMagmaDragon(body, flashMeshes, orbitals) {
  const scaleTex = createSurfaceTexture('dragon-scale');
  const lavaTex = createLiquidTexture('lava');
  const scaleMat = mat(0x94a3b8, {
    map: scaleTex, bumpMap: scaleTex, bumpScale: 0.12, roughness: 0.48, metalness: 0.42,
  });
  const wingMat = mat(0xdc2626, {
    map: lavaTex, emissive: 0xb91c1c, emissiveMap: lavaTex, emissiveIntensity: 0.65, roughness: 0.55,
  });
  const magmaMat = mat(0xffffff, {
    map: lavaTex, emissive: 0xff5500, emissiveMap: lavaTex, emissiveIntensity: 1.35, roughness: 0.25,
  });
  const hornMat = mat(0xffd15c, { metalness: 0.65, roughness: 0.28 });

  addPart(body, new DodecahedronGeometry(1.38, 1), scaleMat, 0, 1.65, -0.1, 0.2, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.92, 10, 10), magmaMat, 0, 1.48, 0.62);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, -0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, 0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.45, 2.2, 6), scaleMat, 0, 0.95, -1.75, -1.25, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.48, 0.65, 1.05, 8), scaleMat, 0, 2.75, 0.45, 0.35, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.02, 0.76, 1.35), scaleMat, 0, 3.35, 0.95, 0.1, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.18, 1.25, 6), hornMat, -0.44, 4.08, 0.42, -0.48, 0, 0.35);
  addPart(body, new ConeGeometry(0.18, 1.25, 6), hornMat, 0.44, 4.08, 0.42, -0.48, 0, -0.35);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.8 }), -0.34, 3.45, 1.56);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.8 }), 0.34, 3.45, 1.56);

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const ember = addPart(body, new OctahedronGeometry(0.22, 0), magmaMat, Math.cos(a) * 2.2, 2.2, Math.sin(a) * 2.2);
    ember.userData.orbitAngle = a;
    ember.userData.orbitRadius = 2.2;
    orbitals.push(ember);
  }

  // Sculpted 2-segment bat-like fiery wings with dark armored leading edge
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
