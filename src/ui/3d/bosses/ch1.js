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
import { addDetail, addPart, mat } from '../model-parts.js';
import { glowSprite, jitter, lathe, tube } from '../model-kit.js';
import { createSurfaceTexture } from '../textures.js';

// ---- Stone Golem: hunched mossy boulder giant with one oversized arm -------------------------------

const GOLEM_HEAD_HEIGHT = 4.35;
const GOLEM_RADIUS = 1.9;
const GOLEM_STONE = 0xb4bcc4;
const GOLEM_STONE_DARK = 0x86919b;
const GOLEM_MOSS = 0x7ccf3c;
const GOLEM_AMBER = 0xffd34a;
const GOLEM_AMBER_GLOW = 0xff9d00;
const GOLEM_MOUTH = 0x20252b;
const GOLEM_PETAL_WHITE = 0xf6f1e4;
const GOLEM_PETAL_PINK = 0xf0a0c0;
const GOLEM_EYE_Y = 3.3;
const CRACK_LIFT = 0.13;
const CORE_DEGREES = 30;
const CORE_SINK = -0.05;
const FLOWER_RADIUS = 0.1;
const FLOWER_LIFT = 0.03;
const MOSS_CAP_FLATNESS = 0.5;
const TORSO_HALF_WIDTH = 1.2;
const TORSO_HALF_HEIGHT = 1.5;
const BIG_ARM_FLARE = -0.2;
const SMALL_ARM_FLARE = 0.12;
const GOLEM_SEED = { torso: 11, hump: 23, head: 31, legL: 41, legR: 43, bigArm: 53, smallArm: 61, fist: 71, brow: 83 };

// Half-ellipse outline (bottom to top) for a boulder lathe.
function blobProfile(rx, ry, rings) {
  const points = [];
  for (let i = 0; i <= rings; i += 1) {
    const a = (Math.PI * i) / rings;
    points.push([Math.sin(a) * rx, -Math.cos(a) * ry]);
  }
  return points;
}

function rock(rx, ry, seed, { rings = 9, segs = 14, amount = 0.1 } = {}) {
  return jitter(lathe(blobProfile(rx, ry, rings), segs), amount, seed);
}

function golemMaterials() {
  const stoneTex = createSurfaceTexture('stone');
  const stoneOpts = { bumpMap: stoneTex, bumpScale: 0.1, roughness: 0.9, metalness: 0.05 };
  return {
    stone: mat(GOLEM_STONE, stoneOpts),
    dark: mat(GOLEM_STONE_DARK, stoneOpts),
    moss: mat(GOLEM_MOSS, { roughness: 0.85, metalness: 0, flat: false }),
    amber: mat(GOLEM_AMBER, { emissive: GOLEM_AMBER_GLOW, emissiveIntensity: 1.5, roughness: 0.3 }),
    mouth: mat(GOLEM_MOUTH, { roughness: 1, metalness: 0 }),
    petalWhite: mat(GOLEM_PETAL_WHITE, { roughness: 0.7, metalness: 0, flat: false }),
    petalPink: mat(GOLEM_PETAL_PINK, { roughness: 0.7, metalness: 0, flat: false }),
  };
}

// Moss lump squashed to half height; each flower is [dx, dz, white] and sits on the lump's top
// surface, computed in the lump's own frame and then tilted with it.
function addMossCap(parent, m, [x, y, z], radius, tilt, flowers = []) {
  const cap = addDetail(parent, new SphereGeometry(radius, 12, 7), m.moss, x, y, z, tilt, 0, 0);
  cap.scale.set(1, MOSS_CAP_FLATNESS, 1);
  for (const [dx, dz, white] of flowers) {
    const top = MOSS_CAP_FLATNESS * Math.sqrt(Math.max(0, radius * radius - dx * dx - dz * dz)) + FLOWER_LIFT;
    const fy = top * Math.cos(tilt) - dz * Math.sin(tilt);
    const fz = top * Math.sin(tilt) + dz * Math.cos(tilt);
    const petal = white ? m.petalWhite : m.petalPink;
    addDetail(parent, new SphereGeometry(FLOWER_RADIUS, 6, 4), petal, x + dx, y + fy, z + fz);
  }
}

function addTuft(parent, m, [x, y, z], height) {
  addDetail(parent, new ConeGeometry(height * 0.28, height, 5), m.moss, x, y + height * 0.5, z);
}

function buildLegs(body, m, flash) {
  const foot = (x, seed) => {
    const leg = addPart(body, rock(0.62, 0.62, seed, { rings: 8, segs: 12, amount: 0.07 }), m.dark, x, 0.55, 0.05, 0, 0, 0, flash);
    leg.scale.set(1, 1, 1.18);
  };
  foot(-0.72, GOLEM_SEED.legL);
  foot(0.72, GOLEM_SEED.legR);
}

function buildTorso(body, m, flash) {
  const torso = addPart(body, rock(1.2, 1.5, GOLEM_SEED.torso, { rings: 12, segs: 18, amount: 0.14 }), m.stone, 0, 2.15, -0.05, 0.55, 0.2, 0, flash);
  torso.scale.set(1, 1, 0.95);
  const hump = addPart(body, rock(1.05, 0.9, GOLEM_SEED.hump, { rings: 9, segs: 14, amount: 0.12 }), m.stone, 0.55, 3.15, -0.95, -0.25, 0.3, 0.25, flash);
  hump.scale.set(1.15, 1.1, 1);
  addMossCap(body, m, [0.55, 3.95, -1.0], 0.8, -0.25, [[-0.25, 0.05, true], [0.3, -0.2, false]]);
  addTuft(body, m, [0.8, 4.05, -1.05], 0.4);
  return torso;
}

// Point on the torso's own surface (torso frame): x across, angle in degrees up the chest, lift outwards.
function torsoSurface(x, degrees, lift) {
  const phi = (degrees * Math.PI) / 180;
  const radial = TORSO_HALF_WIDTH * Math.cos(phi);
  return [x, TORSO_HALF_HEIGHT * Math.sin(phi), Math.sqrt(Math.max(0, radial * radial - x * x)) + lift];
}

// Cracks and crystal are children of the tilted torso so they stay on its surface.
function buildCracks(torso, m) {
  const crack = (marks, radius) => {
    const points = marks.map(([x, deg]) => torsoSurface(x, deg, CRACK_LIFT));
    addDetail(torso, tube(points, radius, { tubular: 12, radial: 4, endScale: 0.4 }), m.amber, 0, 0, 0);
  };
  crack([[-0.5, 55], [-0.4, 45], [-0.55, 32], [-0.35, 20], [-0.45, 8]], 0.055);
  crack([[0.7, 50], [0.55, 38], [0.8, 25], [0.65, 10]], 0.05);
  const [cx, cy, cz] = torsoSurface(0.05, CORE_DEGREES, CORE_SINK);
  const core = addDetail(torso, new OctahedronGeometry(0.32, 0), m.amber, cx, cy, cz);
  core.scale.set(0.8, 1.2, 0.8);
  return core;
}

function buildFace(body, m) {
  for (const side of [-1, 1]) {
    const ridge = jitter(new BoxGeometry(0.8, 0.26, 0.5, 3, 2, 2), 0.06, GOLEM_SEED.brow + side);
    addDetail(body, ridge, m.dark, side * 0.42, GOLEM_EYE_Y + 0.27, 1.72, 0.2, 0, side * 0.3);
    addDetail(body, new BoxGeometry(0.5, 0.18, 0.12), m.amber, side * 0.36, GOLEM_EYE_Y, 1.8, 0, 0, side * 0.35);
    const halo = glowSprite(GOLEM_AMBER, 0.42);
    halo.position.set(side * 0.36, GOLEM_EYE_Y, 1.9);
    body.add(halo);
  }
  addDetail(body, new BoxGeometry(0.95, 0.34, 0.3), m.mouth, 0, 2.95, 1.6, 0.1, 0, 0);
  for (const x of [-0.28, 0, 0.28]) addDetail(body, new BoxGeometry(0.09, 0.26, 0.06), m.amber, x, 2.95, 1.76, 0.1, 0, 0);
}

function buildHead(body, m, flash) {
  const head = addPart(body, rock(0.7, 0.62, GOLEM_SEED.head, { rings: 9, segs: 14, amount: 0.07 }), m.stone, 0, 3.2, 1.1, 0.1, 0, 0, flash);
  head.scale.set(1.2, 1, 1.05);
  buildFace(body, m);
  addMossCap(body, m, [-0.15, 3.72, 1.0], 0.5, 0.2, [[-0.1, 0, false]]);
}

function addFist(arm, m, flash, { y, z, rx, ry, seed, finger, fingers }) {
  addPart(arm, rock(rx, ry, seed, { rings: 8, segs: 12, amount: 0.1 }), m.dark, 0, y, z, 0, 0.3, 0, flash);
  const size = fingers > 0 ? (rx * 1.5) / fingers : 0;
  for (let i = 0; i < fingers; i += 1) {
    const x = (i - (fingers - 1) / 2) * size * 1.12;
    addDetail(arm, new BoxGeometry(size, finger, size * 1.3), m.stone, x, y - ry * 0.55, z + rx * 0.5);
  }
}

function buildBigArm(body, m, flash) {
  const arm = new Group();
  arm.position.set(-1.55, 3.25, 0.1);
  arm.rotation.z = BIG_ARM_FLARE;
  const seed = GOLEM_SEED.bigArm;
  const part = (y, geo, x, z, rot, material) => addPart(arm, geo, material, x, y, z, rot[0], rot[1], rot[2], flash);
  part(0.05, rock(0.95, 0.8, seed, { rings: 8, segs: 14, amount: 0.12 }), 0, 0, [0, 0.5, 0], m.stone);
  part(-0.95, rock(0.72, 0.75, seed + 1, { rings: 8, segs: 14, amount: 0.1 }), -0.15, 0.1, [0, 0.2, 0.1], m.stone);
  part(-1.75, rock(0.88, 0.8, seed + 2, { rings: 8, segs: 14, amount: 0.1 }), -0.1, 0.2, [0.1, 0.5, 0], m.dark);
  addFist(arm, m, flash, { y: -2.55, z: 0.3, rx: 1.0, ry: 0.6, seed: GOLEM_SEED.fist, finger: 0.42, fingers: 4 });
  addMossCap(arm, m, [0, 0.7, 0], 0.7, 0.1, [[0.2, 0.2, true], [-0.1, -0.25, false]]);
  addTuft(arm, m, [-0.25, 0.8, 0.1], 0.36);
  body.add(arm);
  return arm;
}

function buildSmallArm(body, m, flash) {
  const arm = new Group();
  arm.position.set(1.35, 3.0, 0.25);
  arm.rotation.z = SMALL_ARM_FLARE;
  const seed = GOLEM_SEED.smallArm;
  addPart(arm, rock(0.55, 0.5, seed, { rings: 7, segs: 10, amount: 0.08 }), m.stone, 0, 0, 0, 0, 0.4, 0, flash);
  addPart(arm, rock(0.32, 0.6, seed + 1, { rings: 7, segs: 10, amount: 0.07 }), m.dark, 0.05, -0.75, 0.1, 0, 0, -0.1, flash);
  addFist(arm, m, flash, { y: -1.5, z: 0.18, rx: 0.4, ry: 0.34, seed: GOLEM_SEED.fist + 2, finger: 0.22, fingers: 0 });
  addMossCap(arm, m, [0, 0.38, 0], 0.4, -0.1);
  body.add(arm);
  return arm;
}

export function buildStoneGolem(body, flashMeshes, orbitals) {
  const m = golemMaterials();
  buildLegs(body, m, flashMeshes);
  const torso = buildTorso(body, m, flashMeshes);
  buildHead(body, m, flashMeshes);
  orbitals.push(buildCracks(torso, m));
  const rightArm = buildBigArm(body, m, flashMeshes);
  const leftArm = buildSmallArm(body, m, flashMeshes);
  return { leftArm, rightArm, headHeight: GOLEM_HEAD_HEIGHT, radius: GOLEM_RADIUS };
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
