// Lava Colossus (stage 2-1): an upright, left-right symmetric giant of overlapping basalt armour. The
// chest is banded in lames with lava glowing in the seams and a barred furnace grate; the shoulders carry
// layered basalt pauldrons with lava seams and glowing horns and two smoke vents; the fists have knuckle claws. The vents puff
// smoke in `idle(t)`. Rock is flat-shaded.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { eye, glowSprite, jitter, lathe, lerp, radiusAt, vertexMesh } from '../model-kit.js';
import { createSurfaceTexture } from '../textures.js';
import { TAU } from '../constants.js';

// Measured top of the model at rest (pauldron horns); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.45;
const RADIUS = 1.95;
const COLORS = {
  basalt: 0x475569, basaltDark: 0x2b3545, basaltLight: 0x64748b, iron: 0x1c232e, lava: 0xff6b2b, lavaHot: 0xffd34a,
  glow: 0xff4500, eye: 0xfef08a, tooth: 0xd8cdb0, smoke: 0x3a3d46,
};
const SEED = { legL: 3, legR: 5, head: 7, jaw: 9, arm: 11, pelvis: 13 };
const SEGMENTS = 10;
// Shoulder plates, top to bottom: each is wider than the one above and tilts outward, with a lava seam between.
const PAULDRON_THICK = 0.18;
const PAULDRON = [
  { y: 0.22, w: 0.95, d: 0.8, tilt: 0.1, color: COLORS.basalt }, { y: 0.0, w: 1.2, d: 0.95, tilt: 0.14, color: COLORS.basaltDark }, { y: -0.2, w: 1.35, d: 1.05, tilt: 0.18, color: COLORS.basalt },
];
const PAULDRON_SEAMS = [0.12, -0.1];
const HORN = { x: 0.66, y: 0.45, tilt: 0.7, radius: 0.17, height: 0.75 };

// [radius, y] outline of the torso core, bottom to top; the lames are cut from the same outline.
const TORSO = [[0.85, 1.0], [1.05, 1.3], [1.2, 1.75], [1.25, 2.15], [1.1, 2.5], [0.7, 2.64]];
const TORSO_DEPTH = 0.8;
const LAMES = [[1.04, 1.44], [1.52, 1.92], [2.0, 2.38], [2.46, 2.64]];
// A lame flares out at its lower edge so it overlaps the one below, which leaves a lava seam between them.
const LAME_FLARE = { bottom: 0.17, body: 0.11, top: 0.09 };
const GRATE = { y: 1.88, width: 0.92, height: 0.68, bars: 5, lift: 0.2 };

const LEG = { x: 0.62, width: 0.86, height: 0.95, depth: 0.86 };
const HEAD = { y: 3.0, z: 0.3, width: 1.0, height: 0.82, depth: 0.9 };
const FACE = { eyeX: 0.26, eyeY: 3.03, eyeZ: 0.7, eyeRadius: 0.13, browY: 3.19, mouthY: 2.74, halo: 0.45 };
const ARM = { x: 1.5, y: 2.4, z: 0.05, upper: 0.8, fore: 0.8 };
const VENT = { x: 0.95, z: -0.3, base: 2.55, height: 0.5, radius: 0.19, puffs: 2, rise: 0.3, cycle: 2.2 };
const PUFF_MAX = 0.2;

function materials() {
  const bump = createSurfaceTexture('stone');
  const rock = { bumpMap: bump, bumpScale: 0.1, roughness: 0.85, metalness: 0.15 };
  return {
    rock: mat(COLORS.basalt, rock),
    rockDark: mat(COLORS.basaltDark, rock),
    smoke: mat(COLORS.smoke, { roughness: 1, metalness: 0, flat: false, transparent: true, opacity: 0.55 }),
  };
}

const lamePart = ([y0, y1]) => {
  const edge = (y, extra) => radiusAt(TORSO, y) + extra;
  const profile = [[edge(y0, LAME_FLARE.bottom), y0], [edge(y0 + 0.06, LAME_FLARE.body), y0 + 0.06], [edge(y1 - 0.04, LAME_FLARE.body), y1 - 0.04], [edge(y1, LAME_FLARE.top), y1]];
  return { geo: lathe(profile, SEGMENTS), x: 0, y: 0, z: 0, sz: TORSO_DEPTH, color: COLORS.basalt };
};

// ---- torso: lava core, armour lames, furnace grate --------------------------------------------------

function grateParts() {
  const z = radiusAt(TORSO, GRATE.y) * TORSO_DEPTH + GRATE.lift;
  const { width, height, bars } = GRATE;
  const frame = (w, h, x, y) => ({ geo: new BoxGeometry(w, h, 0.24), x, y: GRATE.y + y, z, color: COLORS.basaltDark });
  const bar = (i) => ({ geo: new BoxGeometry(0.07, height, 0.1), x: (i - (bars - 1) / 2) * (width / bars), y: GRATE.y, z: z + 0.12, color: COLORS.iron });
  return {
    z,
    iron: [
      frame(width + 0.24, 0.12, 0, height / 2 + 0.06), frame(width + 0.24, 0.12, 0, -height / 2 - 0.06),
      frame(0.12, height, -width / 2 - 0.06, 0), frame(0.12, height, width / 2 + 0.06, 0),
      ...Array.from({ length: bars }, (_, i) => bar(i)),
      { geo: new BoxGeometry(width, 0.07, 0.1), x: 0, y: GRATE.y, z: z + 0.12, color: COLORS.iron },
    ],
    backing: { geo: new BoxGeometry(width, height, 0.14), x: 0, y: GRATE.y, z: z - 0.02, color: COLORS.lavaHot },
  };
}

function buildTorso(body, flash) {
  const grate = grateParts();
  const core = { geo: lathe(TORSO, SEGMENTS), x: 0, y: 0, z: 0, sz: TORSO_DEPTH, color: COLORS.lava };
  const pelvis = { geo: jitter(new BoxGeometry(1.7, 0.5, 1.1, 3, 2, 2), 0.04, SEED.pelvis), x: 0, y: 1.0, z: 0, color: COLORS.basaltDark };
  const lava = [core, { geo: new CylinderGeometry(0.9, 0.9, 0.12, SEGMENTS), x: 0, y: 1.24, z: 0, sz: 0.9, color: COLORS.lava }, grate.backing];
  const plates = [...LAMES.map(lamePart), pelvis, ...grate.iron];
  const lavaMesh = vertexMesh(body, lava, { baseColor: COLORS.lava, emissive: COLORS.glow, emissiveIntensity: 1.3, roughness: 0.3, flat: true }, null);
  lavaMesh.castShadow = false;
  vertexMesh(body, plates, { baseColor: COLORS.basalt, flat: true, roughness: 0.85, metalness: 0.15 }, flash);
  const halo = glowSprite(COLORS.glow, 1.5);
  halo.position.set(0, GRATE.y, grate.z + 0.3);
  body.add(halo);
  const heart = addDetail(body, new OctahedronGeometry(0.26, 0), mat(COLORS.lavaHot, { emissive: COLORS.glow, emissiveIntensity: 1.8 }), 0, GRATE.y, grate.z - 0.06);
  return heart;
}

// ---- legs ------------------------------------------------------------------------------------------

function buildLegs(body, m, flash) {
  const slabs = [];
  for (const side of [-1, 1]) {
    const geo = jitter(new BoxGeometry(LEG.width, LEG.height, LEG.depth, 2, 3, 2), 0.05, side < 0 ? SEED.legL : SEED.legR);
    addPart(body, geo, m.rock, side * LEG.x, 0.55, 0, 0, 0, 0, flash);
    slabs.push(
      { geo: new BoxGeometry(1.0, 0.3, 1.3), x: side * LEG.x, y: 0.15, z: 0.18, color: COLORS.basaltDark },
      { geo: new BoxGeometry(0.74, 0.3, 0.32), x: side * LEG.x, y: 0.82, z: 0.5, rx: 0.3, color: COLORS.basaltLight },
    );
    for (const dx of [-0.3, 0, 0.3]) slabs.push({ geo: new ConeGeometry(0.1, 0.28, 5), x: side * LEG.x + dx, y: 0.14, z: 0.9, rx: Math.PI / 2, color: COLORS.iron });
  }
  vertexMesh(body, slabs, { baseColor: COLORS.basaltDark, flat: true, roughness: 0.85, metalness: 0.15 }, flash);
}

// ---- head and face ---------------------------------------------------------------------------------

function faceParts() {
  const tooth = (x, y, up) => ({ geo: new ConeGeometry(0.055, 0.17, 5), x, y, z: HEAD.z + HEAD.depth / 2 + 0.02, rz: up ? 0 : Math.PI, color: COLORS.tooth });
  const brow = (side) => ({
    geo: jitter(new BoxGeometry(0.56, 0.15, 0.3, 3, 2, 2), 0.02, SEED.head + side), x: side * 0.27, y: FACE.browY, z: HEAD.z + HEAD.depth / 2 - 0.04, rz: side * 0.32, color: COLORS.basaltDark,
  });
  const upper = [-0.24, -0.08, 0.08, 0.24].map((x) => tooth(x, FACE.mouthY + 0.1, false));
  const lower = [-0.16, 0, 0.16].map((x) => tooth(x, FACE.mouthY - 0.1, true));
  return [
    brow(-1), brow(1),
    { geo: jitter(new BoxGeometry(0.86, 0.26, 0.6, 3, 2, 2), 0.03, SEED.jaw), x: 0, y: FACE.mouthY - 0.18, z: HEAD.z + 0.25, color: COLORS.basaltDark },
    { geo: new BoxGeometry(0.2, 0.3, 0.2), x: 0, y: HEAD.y - 0.02, z: HEAD.z + HEAD.depth / 2, rx: 0.2, color: COLORS.basaltLight },
    ...upper, ...lower,
  ];
}

function buildHead(body, m, flash) {
  const skull = jitter(new BoxGeometry(HEAD.width, HEAD.height, HEAD.depth, 3, 3, 3), 0.05, SEED.head);
  addPart(body, skull, m.rock, 0, HEAD.y, HEAD.z, 0, 0, 0, flash);
  const face = vertexMesh(body, faceParts(), { baseColor: COLORS.basaltDark, flat: true }, null);
  face.castShadow = false;
  const slot = { geo: new BoxGeometry(0.6, 0.1, 0.08), x: 0, y: FACE.mouthY, z: HEAD.z + HEAD.depth / 2 - 0.02, color: COLORS.lava };
  const mouth = vertexMesh(body, [slot], { baseColor: COLORS.lava, emissive: COLORS.glow, emissiveIntensity: 1.4, roughness: 0.3, flat: true }, null);
  mouth.castShadow = false;
  for (const side of [-1, 1]) {
    const x = side * FACE.eyeX;
    eye(body, { x, y: FACE.eyeY, z: FACE.eyeZ, radius: FACE.eyeRadius, iris: COLORS.eye, glow: 1.4 });
    const halo = glowSprite(COLORS.eye, FACE.halo);
    halo.position.set(x, FACE.eyeY, FACE.eyeZ + 0.2);
    body.add(halo);
  }
}

// ---- arms ------------------------------------------------------------------------------------------

function armArmour(side) {
  const claw = (dx) => ({ geo: new ConeGeometry(0.06, 0.22, 5), x: dx, y: -2.2, z: 0.6, rx: Math.PI - 0.5, color: COLORS.iron });
  const finger = (dx) => ({ geo: new BoxGeometry(0.2, 0.3, 0.22), x: dx, y: -2.02, z: 0.5, color: COLORS.basaltLight });
  const cap = new SphereGeometry(0.5, 7, 3, 0, TAU, 0, Math.PI / 2);
  const knuckles = [-0.33, -0.11, 0.11, 0.33];
  return [
    { geo: cap, x: side * 0.1, y: 0.32, z: 0, sx: 1.2, sy: 0.8, color: COLORS.basaltLight },
    ...PAULDRON.map(({ y, w, d, tilt, color }, i) => ({ geo: new BoxGeometry(w, PAULDRON_THICK, d), x: side * (0.1 + i * 0.05), y, z: 0, rz: side * tilt, color })),
    ...[-1.05, -1.3, -1.55].map((y) => ({ geo: new BoxGeometry(0.92, 0.1, 0.92), x: side * 0.03, y, z: 0.06, color: COLORS.basalt })),
    ...knuckles.map(finger), ...knuckles.map(claw),
  ];
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * ARM.x, ARM.y, ARM.z);
  const seed = SEED.arm + side;
  const block = (w, h, d, y, z, x = 0) => addPart(arm, jitter(new BoxGeometry(w, h, d, 2, 2, 2), 0.05, seed + Math.round(-y * 10)), m.rock, x, y, z, 0, 0, side * 0.05, flash);
  block(0.72, ARM.upper, 0.72, -0.5, 0);
  block(0.84, ARM.fore, 0.84, -1.32, 0.06, side * 0.03);
  block(0.98, 0.56, 0.9, -1.95, 0.12);
  vertexMesh(arm, armArmour(side), { baseColor: COLORS.basalt, flat: true, roughness: 0.85, metalness: 0.15 }, flash).castShadow = false;
  const seam = (y, w, d) => ({ geo: new BoxGeometry(w, 0.09, d), x: 0, y, z: 0.05, color: COLORS.lava });
  const seams = [
    seam(-0.93, 0.7, 0.7), seam(-1.72, 0.7, 0.7), ...PAULDRON_SEAMS.map((y, i) => ({ ...seam(y, 1.0 + i * 0.2, 0.8 + i * 0.12), x: side * (0.12 + i * 0.05), z: 0 })),
    { geo: new ConeGeometry(HORN.radius, HORN.height, 6), x: side * HORN.x, y: HORN.y, z: 0, rz: -side * HORN.tilt, color: COLORS.lavaHot },
  ];
  const lava = vertexMesh(arm, seams, { baseColor: COLORS.lava, emissive: COLORS.glow, emissiveIntensity: 1.3, roughness: 0.3, flat: true }, null);
  lava.castShadow = false;
  body.add(arm);
  return arm;
}

// ---- shoulder vents --------------------------------------------------------------------------------

function buildVents(body, m) {
  const chimneys = [];
  const rings = [];
  const puffs = [];
  for (const side of [-1, 1]) {
    const x = side * VENT.x;
    chimneys.push({ geo: new CylinderGeometry(VENT.radius, VENT.radius * 1.25, VENT.height, 8), x, y: VENT.base + VENT.height / 2, z: VENT.z, color: COLORS.basaltDark });
    rings.push({ geo: new CylinderGeometry(VENT.radius * 0.8, VENT.radius * 0.8, 0.06, 8), x, y: VENT.base + VENT.height, z: VENT.z, color: COLORS.lava });
    for (let i = 0; i < VENT.puffs; i += 1) {
      const puff = addDetail(body, new SphereGeometry(PUFF_MAX, 8, 6), m.smoke, x, VENT.base + VENT.height + 0.05, VENT.z);
      puff.userData.phase = (i / VENT.puffs) + (side > 0 ? 0.23 : 0);
      puff.scale.setScalar(0.1);
      puffs.push(puff);
    }
  }
  const stack = vertexMesh(body, chimneys, { baseColor: COLORS.basaltDark, flat: true }, null);
  stack.castShadow = false;
  const glowRings = vertexMesh(body, rings, { baseColor: COLORS.lava, emissive: COLORS.glow, emissiveIntensity: 1.3, flat: true }, null);
  glowRings.castShadow = false;
  return puffs;
}

// Pure function of t: each puff rises from its vent, swells and thins out, then starts again. Only the puffs move.
function makeIdle(puffs) {
  const top = VENT.base + VENT.height + 0.05;
  return (t) => {
    for (const puff of puffs) {
      const u = (t / VENT.cycle + puff.userData.phase) % 1;
      puff.position.y = top + u * VENT.rise;
      puff.scale.setScalar(lerp(0.12, 1, Math.sin(u * Math.PI)));
    }
  };
}

export function buildLavaColossus(body, flashMeshes, orbitals) {
  const m = materials();
  buildLegs(body, m, flashMeshes);
  const heart = buildTorso(body, flashMeshes);
  orbitals.push(heart);
  buildHead(body, m, flashMeshes);
  const rightArm = buildArm(body, m, flashMeshes, -1);
  const leftArm = buildArm(body, m, flashMeshes, 1);
  const puffs = buildVents(body, m);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(puffs) };
}
