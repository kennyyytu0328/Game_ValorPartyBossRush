import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { createSurfaceTexture } from '../textures.js';

export function buildStoneGolem(body, flashMeshes, orbitals) {
  const stoneTex = createSurfaceTexture('moss-stone');
  const leafTex = createSurfaceTexture('foliage');
  const stoneMat = mat(0x9aa8ad, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.12, roughness: 0.88 });
  const mossMat = mat(0x8be08a, { map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.82 });
  const coreMat = mat(0xffb703, { emissive: 0xff8800, emissiveIntensity: 1.4, roughness: 0.25 });

  // Massive legs
  addPart(body, new BoxGeometry(0.7, 0.9, 0.7), stoneMat, -0.65, 0.45, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.7, 0.9, 0.7), stoneMat, 0.65, 0.45, 0, 0, 0, 0, flashMeshes);

  // Towering mossy boulder torso
  addPart(body, new DodecahedronGeometry(1.35, 0), stoneMat, 0, 1.85, 0, 0.1, 0.4, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(0.68, 0), mossMat, -0.95, 2.55, 0.1, 0.2, 0.5, 0.3, flashMeshes);
  addPart(body, new DodecahedronGeometry(0.68, 0), mossMat, 0.95, 2.55, -0.1, 0.4, 0.2, 0.1, flashMeshes);

  // Glowing amber rune core in chest
  const core = addPart(body, new OctahedronGeometry(0.42, 0), coreMat, 0, 1.95, 1.05);
  orbitals.push(core);

  // Head + glowing eyes
  addPart(body, new BoxGeometry(0.92, 0.68, 0.82), stoneMat, 0, 3.05, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.2, 0.12, 0.12), coreMat, -0.22, 3.08, 0.62);
  addPart(body, new BoxGeometry(0.2, 0.12, 0.12), coreMat, 0.22, 3.08, 0.62);

  // Giant articulated stone fists
  const rightArm = new Group();
  rightArm.position.set(-1.55, 2.25, 0.15);
  addPart(rightArm, new BoxGeometry(0.62, 1.15, 0.62), stoneMat, 0, -0.55, 0.1, 0, 0, 0.1, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.62, 0), stoneMat, 0, -1.25, 0.28, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.55, 2.25, 0.15);
  addPart(leftArm, new BoxGeometry(0.62, 1.15, 0.62), stoneMat, 0, -0.55, 0.1, 0, 0, -0.1, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.62, 0), stoneMat, 0, -1.25, 0.28, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.9 };
}

export function buildSporeKing(body, flashMeshes, orbitals) {
  const stalkMat = mat(0xd8cff0, { roughness: 0.72 });
  const capMat = mat(0x6d28d9, { emissive: 0x4c1d95, emissiveIntensity: 0.45, roughness: 0.45 });
  const glowMat = mat(0x42f5b3, { emissive: 0x2dd4bf, emissiveIntensity: 1.5, roughness: 0.2 });

  // Thick mushroom stalk body
  addPart(body, new CylinderGeometry(0.85, 1.15, 1.95, 9), stalkMat, 0, 1.0, 0, 0, 0, 0, flashMeshes);
  // Menacing glowing teal eyes
  addPart(body, new SphereGeometry(0.16, 8, 8), glowMat, -0.34, 1.35, 0.85);
  addPart(body, new SphereGeometry(0.16, 8, 8), glowMat, 0.34, 1.35, 0.85);

  // Giant bioluminescent mushroom cap
  addPart(body, new ConeGeometry(2.15, 1.45, 11), capMat, 0, 2.55, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(1.75, 1.9, 0.22, 11), glowMat, 0, 1.88, 0);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addPart(body, new SphereGeometry(0.24, 7, 7), glowMat, Math.cos(a) * 1.18, 2.42, Math.sin(a) * 1.18);
  }

  // Orbiting toxic spore pods
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const pod = addPart(body, new DodecahedronGeometry(0.24, 0), glowMat, Math.cos(a) * 2.1, 1.6, Math.sin(a) * 2.1);
    pod.userData.orbitAngle = a;
    pod.userData.orbitRadius = 2.1;
    orbitals.push(pod);
  }

  // Vine/mycelium arms
  const rightArm = new Group();
  rightArm.position.set(-1.1, 1.35, 0.2);
  addPart(rightArm, new CapsuleGeometry(0.22, 0.85, 4, 6), stalkMat, 0, -0.35, 0.2, 0.4, 0, 0.35, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.1, 1.35, 0.2);
  addPart(leftArm, new CapsuleGeometry(0.22, 0.85, 4, 6), stalkMat, 0, -0.35, 0.2, 0.4, 0, -0.35, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 3.7, radius: 1.9 };
}

export function buildGoblinChief(body, flashMeshes, orbitals) {
  const skinMat = mat(0x5c9436, { roughness: 0.72 });
  const armorMat = mat(0x3a2e33, { roughness: 0.5, metalness: 0.5 });
  const capeMat = mat(0xb82525, { roughness: 0.8 });
  const goldMat = mat(0xffb703, { metalness: 0.65, roughness: 0.3 });
  const eyeMat = mat(0xff3b30, { emissive: 0xff2200, emissiveIntensity: 1.4 });

  // Sturdy warlord legs
  addPart(body, new CapsuleGeometry(0.28, 0.55, 4, 6), armorMat, -0.48, 0.45, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.28, 0.55, 4, 6), armorMat, 0.48, 0.45, 0, 0, 0, 0, flashMeshes);

  // Hulking armored torso + red cape
  addPart(body, new CylinderGeometry(0.85, 0.72, 1.35, 7), armorMat, 0, 1.42, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.5, 1.65, 0.16), capeMat, 0, 1.35, -0.68, 0.16, 0, 0);
  addPart(body, new SphereGeometry(0.48, 7, 7), armorMat, -1.05, 1.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.48, 7, 7), armorMat, 1.05, 1.95, 0, 0, 0, 0, flashMeshes);

  // Fierce goblin head + pointy ears + horned helm
  addPart(body, new SphereGeometry(0.58, 10, 10), skinMat, 0, 2.48, 0.12, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.16, 0.62, 5), skinMat, -0.62, 2.52, 0.08, 0, 0, 1.25);
  addPart(body, new ConeGeometry(0.16, 0.62, 5), skinMat, 0.62, 2.52, 0.08, 0, 0, -1.25);
  addPart(body, new SphereGeometry(0.1, 6, 6), eyeMat, -0.22, 2.52, 0.62);
  addPart(body, new SphereGeometry(0.1, 6, 6), eyeMat, 0.22, 2.52, 0.62);
  // Horned helm
  addPart(body, new CylinderGeometry(0.56, 0.62, 0.34, 8), armorMat, 0, 2.86, 0.08);
  addPart(body, new ConeGeometry(0.16, 0.75, 6), goldMat, -0.52, 3.25, 0.12, 0.15, 0, 0.55);
  addPart(body, new ConeGeometry(0.16, 0.75, 6), goldMat, 0.52, 3.25, 0.12, 0.15, 0, -0.55);

  // Right arm with giant jagged cleaver
  const rightArm = new Group();
  rightArm.position.set(-1.18, 1.85, 0.15);
  addPart(rightArm, new CapsuleGeometry(0.24, 0.72, 4, 6), skinMat, 0, -0.35, 0.1, 0.2, 0, 0.15, flashMeshes);
  addPart(rightArm, new BoxGeometry(0.26, 1.75, 0.45), mat(0xcbd5e1, { metalness: 0.75, roughness: 0.3 }), 0, -0.75, 0.78, 0.95, 0, 0);
  body.add(rightArm);

  // Left arm with war horn
  const leftArm = new Group();
  leftArm.position.set(1.18, 1.85, 0.15);
  addPart(leftArm, new CapsuleGeometry(0.24, 0.72, 4, 6), skinMat, 0, -0.35, 0.1, 0.2, 0, -0.15, flashMeshes);
  const horn = addPart(leftArm, new ConeGeometry(0.24, 0.85, 7), goldMat, 0.12, -0.45, 0.55, 1.2, 0, -0.3);
  orbitals.push(horn);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 3.9, radius: 1.85 };
}
