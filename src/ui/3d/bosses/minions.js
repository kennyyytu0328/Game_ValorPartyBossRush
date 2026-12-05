import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';

export function buildGoblinMinion(body, flashMeshes) {
  const skinMat = mat(0x6ab04c, { roughness: 0.72 });
  const clothMat = mat(0x7f4f24, { roughness: 0.85 });
  const eyeMat = mat(0xffeb3b, { emissive: 0xff9800, emissiveIntensity: 1.0 });

  addPart(body, new CapsuleGeometry(0.12, 0.2, 4, 6), clothMat, -0.15, 0.18, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.12, 0.2, 4, 6), clothMat, 0.15, 0.18, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.25, 0.3, 0.5, 6), clothMat, 0, 0.58, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.26, 8, 8), skinMat, 0, 1.02, 0.04, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.08, 0.34, 4), skinMat, -0.3, 1.04, 0.02, 0, 0, 1.25);
  addPart(body, new ConeGeometry(0.08, 0.34, 4), skinMat, 0.3, 1.04, 0.02, 0, 0, -1.25);
  addPart(body, new SphereGeometry(0.05, 5, 5), eyeMat, -0.1, 1.04, 0.26);
  addPart(body, new SphereGeometry(0.05, 5, 5), eyeMat, 0.1, 1.04, 0.26);

  const rightArm = new Group();
  rightArm.position.set(-0.32, 0.72, 0.05);
  addPart(rightArm, new CapsuleGeometry(0.08, 0.24, 4, 5), skinMat, 0, -0.12, 0, 0, 0, 0, flashMeshes);
  addPart(rightArm, new ConeGeometry(0.07, 0.52, 4), mat(0xd1d5db, { metalness: 0.7 }), 0, -0.22, 0.25, 1.15, 0, 0);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.32, 0.72, 0.05);
  addPart(leftArm, new CapsuleGeometry(0.08, 0.24, 4, 5), skinMat, 0, -0.12, 0, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 1.55, radius: 0.65 };
}

export function buildEmberImp(body, flashMeshes) {
  const impMat = mat(0xea580c, { emissive: 0x9a3412, emissiveIntensity: 0.45, roughness: 0.65 });
  const hornMat = mat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.9 });
  addPart(body, new SphereGeometry(0.36, 8, 8), impMat, 0, 0.85, 0, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, -0.24, 1.25, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, 0.24, 1.25, 0, 0, 0, -0.45);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, -0.12, 0.9, 0.32);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, 0.12, 0.9, 0.32);
  const rightArm = new Group();
  rightArm.position.set(-0.36, 0.82, 0);
  addPart(rightArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.36, 0.82, 0);
  addPart(leftArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.6, radius: 0.65 };
}

export function buildFrostWisp(body, flashMeshes) {
  const wispMat = mat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.2 });
  const eyeMat = mat(0xe0f2fe, { emissive: 0xffffff, emissiveIntensity: 1.5 });
  addPart(body, new OctahedronGeometry(0.42, 0), wispMat, 0, 0.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, -0.12, 0.98, 0.3);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, 0.12, 0.98, 0.3);
  const rightArm = new Group();
  rightArm.position.set(-0.38, 0.9, 0);
  addPart(rightArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.38, 0.9, 0);
  addPart(leftArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.65, radius: 0.65 };
}
