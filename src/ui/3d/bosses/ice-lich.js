// Ice Lich (stage 3-2): a gaunt skeleton sorcerer that hovers above the floor. A skull with glowing eye
// sockets and a hinged jaw under a crown of ice spikes; an open robe whose back panel frames an exposed spine
// and ribcage with a cold soul-light inside; a hem torn into hanging rags; ice pauldrons; bony clawed hands,
// one cupping a frost orb; and a caged phylactery with three ice shards that circle it.
// The jaw chatters and the rags sway in `idle(t)`. Narrow and ragged, it reads apart from the broad Flame Shaman.
import { ConeGeometry, DoubleSide, Group, LatheGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2 } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { aim, blob, glowSprite, jitter, lerp, membrane, tube, vertexMesh } from '../model-kit.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (the crown spikes); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.86;
const RADIUS = 1.75;
const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const COLORS = {
  robeTop: '#1d4ed8', robeBottom: '#1e1b4b', rag: 0x1e3a8a, ragDark: 0x172554, bone: 0xe6e2d2, boneDark: 0xb8b09a,
  ice: 0xa5f3fc, iceGlow: 0x06b6d4, eye: 0x67e8f9, socket: 0x0a1020, trim: 0x7dd3fc, soul: 0x22d3ee,
};
const SEED = { skull: 3, cheek: 5, jaw: 7, hand: 9 };

const ROBE = [[0.95, 0.95], [0.86, 1.4], [0.72, 1.85], [0.6, 2.25], [0.5, 2.55]];
// Closed skirt under the rags, so the open front shows cloth below the ribs instead of the robe's hollow.
const SKIRT = [[0.74, 0.4], [0.76, 0.8], [0.7, 1.2], [0.6, 1.45]];
const ROBE_SEGMENTS = 24;
const ROBE_GAP = 0.75;
const RAGS = [
  { radius: 0.8, top: 1.2, height: 0.9, count: 16, width: 0.2, tilt: 0.14, offset: 0 },
  { radius: 0.95, top: 1.0, height: 0.62, count: 14, width: 0.24, tilt: 0.2, offset: 0.5 },
];
const RAG_DEPTH = 0.04;
const SPINE = { top: 2.6, bottom: 1.05, z: -0.1, vertebrae: 10, radius: 0.045 };
const RIBS = { count: 6, bottom: 1.5, top: 2.4, radiusLow: 0.47, radiusHigh: 0.36, depth: 0.62, tube: 0.034, frontGap: 0.15 };
const SKULL = { y: 3.05, z: 0.1, rx: 0.36, ry: 0.4, depth: 0.95 };
const FACE = { eyeX: 0.14, eyeY: 3.08, eyeZ: 0.38, socket: 0.1, halo: 0.34 };
const JAW = { y: 2.88, z: 0.16, rest: 0.08, open: 0.2, speed: 6, flutter: 0.9 };
const CROWN = { y: 3.28, radius: 0.3, count: 7, tall: 0.58, short: 0.3, tilt: 0.38 };
const SHOULDER = { x: 0.62, y: 2.45, z: 0.05 };
const ARM_PATH = [[0, 0, 0], [0.12, -0.55, 0.1], [0.1, -0.95, 0.5], [0.05, -1.0, 0.8]];
const SLEEVE = { radius: 0.13, endScale: 1.7 };
const FINGERS = { count: 4, spread: 0.075, length: 0.26 };
const ORB = { y: 0.12, z: 0.18, radius: 0.15, halo: 0.55 };
const PHYLACTERY = { orbit: 1.55, y: 1.7, halo: 0.7 };
const SHARD = { count: 3, orbit: 1.75, y: 2.2, size: 0.2, halo: 0.45 };
const IDLE = { rags: 0.9, ragsAmp: 0.05 };

function materials() {
  const robeTex = createSkinTexture({ top: COLORS.robeTop, bottom: COLORS.robeBottom, pattern: 'cloth', seed: 61 });
  const cloth = { roughness: 0.8, metalness: 0, flat: false, side: DoubleSide };
  return {
    robe: mat(0xffffff, { ...cloth, map: robeTex }),
    sleeve: mat(COLORS.rag, cloth),
    bone: mat(COLORS.bone, { roughness: 0.55, metalness: 0, flat: false }),
    ice: mat(COLORS.ice, { roughness: 0.18, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 1.2 }),
    socket: mat(COLORS.eye, { roughness: 0.2, metalness: 0, emissive: COLORS.eye, emissiveIntensity: 1.8 }),
  };
}

const iceMesh = (parent, parts, glow = 0.8) => {
  const mesh = vertexMesh(parent, parts, { baseColor: COLORS.ice, flat: true, roughness: 0.2, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: glow }, null);
  mesh.castShadow = false;
  return mesh;
};
const boneMesh = (parent, parts, flash = null) => {
  const mesh = vertexMesh(parent, parts, { baseColor: COLORS.bone, flat: false, roughness: 0.55, metalness: 0 }, flash);
  mesh.castShadow = false;
  return mesh;
};

// ---- robe, rags ----------------------------------------------------------------------------------

function buildRobe(body, m, flash) {
  const robe = new LatheGeometry(ROBE.map(([r, y]) => new Vector2(r, y)), ROBE_SEGMENTS, ROBE_GAP, FULL_TURN - ROBE_GAP * 2);
  addPart(body, robe, m.robe, 0, 0, 0, 0, 0, 0, flash);
  addPart(body, new LatheGeometry(SKIRT.map(([r, y]) => new Vector2(r, y)), ROBE_SEGMENTS), m.robe, 0, 0, 0, 0, 0, 0, flash);
}

function ragParts() {
  const parts = [];
  for (const [layer, ring] of RAGS.entries()) {
    for (let i = 0; i < ring.count; i += 1) {
      const angle = ((i + ring.offset) / ring.count) * FULL_TURN;
      const h = ring.height * (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.78 : 0.88);
      const w = ring.width;
      const outline = [[-w, 0], [w, 0], [w * 0.9, -h * 0.55], [w * 0.4, -h * 0.7], [0, -h], [-w * 0.5, -h * 0.62], [-w * 0.95, -h * 0.5]];
      parts.push({
        geo: membrane(outline, RAG_DEPTH), x: Math.sin(angle) * ring.radius, y: ring.top, z: Math.cos(angle) * ring.radius,
        rx: -ring.tilt, ry: angle, color: (i + layer) % 2 === 0 ? COLORS.rag : COLORS.ragDark,
      });
    }
  }
  return parts;
}

function buildRags(body) {
  const group = new Group();
  const mesh = vertexMesh(group, ragParts(), { baseColor: COLORS.rag, flat: false, roughness: 0.85, metalness: 0 }, null);
  mesh.castShadow = false;
  body.add(group);
  return group;
}

// ---- spine, ribs, soul-light -----------------------------------------------------------------------

function ribParts() {
  const ribs = Array.from({ length: RIBS.count }, (_, i) => {
    const u = i / (RIBS.count - 1);
    const radius = lerp(RIBS.radiusLow, RIBS.radiusHigh, u);
    const y = lerp(RIBS.bottom, RIBS.top, u);
    return {
      geo: new TorusGeometry(radius, RIBS.tube, 4, 18, FULL_TURN - RIBS.frontGap * 2), x: 0, y, z: SPINE.z + radius * RIBS.depth * 0.3,
      rx: -QUARTER_TURN, rz: -QUARTER_TURN + RIBS.frontGap, sy: RIBS.depth, color: COLORS.bone,
    };
  });
  const bar = { geo: new SphereGeometry(1, 8, 6), x: 0, y: (RIBS.bottom + RIBS.top) / 2, z: SPINE.z + RIBS.radiusLow * RIBS.depth * 0.3 + RIBS.radiusLow * RIBS.depth * 0.85, sx: 0.045, sy: (RIBS.top - RIBS.bottom) / 2 + 0.05, sz: 0.04, color: COLORS.bone };
  return [...ribs, bar];
}

function spineParts() {
  const spine = { geo: tube([[0, SPINE.bottom, SPINE.z], [0, (SPINE.top + SPINE.bottom) / 2, SPINE.z - 0.04], [0, SPINE.top, SPINE.z]], SPINE.radius, { tubular: 12, radial: 5 }), x: 0, y: 0, z: 0, color: COLORS.boneDark };
  const knobs = Array.from({ length: SPINE.vertebrae }, (_, i) => {
    const y = lerp(SPINE.bottom + 0.1, SPINE.top, i / (SPINE.vertebrae - 1));
    return { geo: new SphereGeometry(0.075, 7, 5), x: 0, y, z: SPINE.z - 0.02, sy: 0.7, color: COLORS.bone };
  });
  const collar = { geo: tube([[-0.5, 2.5, 0.0], [0, 2.56, 0.1], [0.5, 2.5, 0.0]], 0.04, { tubular: 10, radial: 5 }), x: 0, y: 0, z: 0, color: COLORS.bone };
  const neck = { geo: tube([[0, 2.6, SPINE.z], [0, 2.8, 0.0], [0, 2.9, 0.1]], 0.06, { tubular: 6, radial: 5 }), x: 0, y: 0, z: 0, color: COLORS.boneDark };
  return [spine, ...knobs, collar, neck];
}

function buildTorso(body, m) {
  boneMesh(body, [...ribParts(), ...spineParts()]);
  const soul = addDetail(body, new SphereGeometry(0.13, 8, 6), m.ice, 0, 1.95, 0.0);
  soul.add(glowSprite(COLORS.soul, 0.8));
}

// ---- skull, jaw, crown -----------------------------------------------------------------------------

function faceParts() {
  const side = (s) => ({ eye: s * FACE.eyeX });
  const cheek = (s) => ({ geo: jitter(new SphereGeometry(1, 8, 6), 0.015, SEED.cheek + s), x: s * 0.2, y: 2.97, z: SKULL.z + 0.22, sx: 0.12, sy: 0.08, sz: 0.1, color: COLORS.bone });
  const socket = (s) => ({ geo: new SphereGeometry(1, 8, 6), x: side(s).eye, y: FACE.eyeY, z: FACE.eyeZ - 0.02, sx: FACE.socket, sy: FACE.socket * 1.1, sz: 0.08, rz: s * 0.25, color: COLORS.socket });
  const brow = (s) => ({ geo: new SphereGeometry(1, 8, 5), x: side(s).eye, y: FACE.eyeY + 0.13, z: FACE.eyeZ - 0.04, rz: s * 0.4, sx: 0.15, sy: 0.04, sz: 0.1, color: COLORS.boneDark });
  const tooth = (i) => ({ geo: new ConeGeometry(0.022, 0.09, 4), x: (i - 3.5) * 0.045, y: 2.9, z: SKULL.z + 0.3 - Math.abs(i - 3.5) * 0.015, rz: Math.PI, color: COLORS.bone });
  return [
    cheek(-1), cheek(1), socket(-1), socket(1), brow(-1), brow(1),
    { geo: new ConeGeometry(0.055, 0.12, 3), x: 0, y: 3.0, z: FACE.eyeZ + 0.02, rx: Math.PI - 0.15, color: COLORS.socket },
    ...Array.from({ length: 8 }, (_, i) => tooth(i)),
  ];
}

function buildSkull(body, m, flash) {
  const skull = addPart(body, blob(SKULL.rx, SKULL.ry, { rings: 9, segs: 16, seed: SEED.skull }), m.bone, 0, SKULL.y, SKULL.z, 0, 0, 0, flash);
  skull.scale.z = SKULL.depth;
  boneMesh(body, faceParts());
  for (const side of [-1, 1]) {
    const x = side * FACE.eyeX;
    addDetail(body, new SphereGeometry(0.055, 7, 5), m.socket, x, FACE.eyeY, FACE.eyeZ + 0.03);
    const halo = glowSprite(COLORS.eye, FACE.halo);
    halo.position.set(x, FACE.eyeY, FACE.eyeZ + 0.1);
    body.add(halo);
  }
}

function buildJaw(body) {
  const jaw = new Group();
  jaw.position.set(0, JAW.y, JAW.z);
  jaw.rotation.x = JAW.rest;
  const tooth = (i) => ({ geo: new ConeGeometry(0.02, 0.08, 4), x: (i - 3) * 0.045, y: 0.03, z: 0.28 - Math.abs(i - 3) * 0.02, color: COLORS.bone });
  const parts = [
    { geo: jitter(new SphereGeometry(1, 10, 6), 0.012, SEED.jaw), x: 0, y: -0.04, z: 0.14, sx: 0.2, sy: 0.07, sz: 0.2, color: COLORS.bone },
    ...Array.from({ length: 7 }, (_, i) => tooth(i)),
  ];
  boneMesh(jaw, parts);
  body.add(jaw);
  return jaw;
}

function buildCrown(body) {
  const spikes = Array.from({ length: CROWN.count }, (_, i) => {
    const angle = (i / CROWN.count) * FULL_TURN;
    const front = Math.max(0, Math.cos(angle));
    const height = lerp(CROWN.short, CROWN.tall, front);
    const dir = [Math.sin(angle) * CROWN.tilt, 1, Math.cos(angle) * CROWN.tilt * 0.6 - 0.1];
    const norm = Math.hypot(...dir);
    const unit = dir.map((d) => d / norm);
    const base = [Math.sin(angle) * CROWN.radius, CROWN.y, SKULL.z + Math.cos(angle) * CROWN.radius * 0.9];
    return {
      geo: new ConeGeometry(0.075, height, 5), x: base[0] + (unit[0] * height) / 2, y: base[1] + (unit[1] * height) / 2, z: base[2] + (unit[2] * height) / 2,
      ...aim(...unit), color: COLORS.ice,
    };
  });
  const band = { geo: new TorusGeometry(CROWN.radius, 0.04, 5, 16), x: 0, y: CROWN.y, z: SKULL.z, rx: QUARTER_TURN, sy: 0.9, color: COLORS.trim };
  iceMesh(body, [band, ...spikes], 1.1);
}

// ---- shoulders, arms, hands ---------------------------------------------------------------------------

function buildPauldrons(body) {
  const spike = (side, i) => {
    const heights = [0.55, 0.38, 0.3];
    const tilt = [0.7, 1.0, 0.35][i];
    const dir = [side * Math.sin(tilt), Math.cos(tilt), -0.1 * i];
    const norm = Math.hypot(...dir);
    const unit = dir.map((d) => d / norm);
    const base = [side * (SHOULDER.x + 0.02 + i * 0.1), SHOULDER.y + 0.02 - i * 0.04, SHOULDER.z - 0.1 + i * 0.12];
    return {
      geo: new ConeGeometry(0.09 - i * 0.012, heights[i], 5), x: base[0] + (unit[0] * heights[i]) / 2, y: base[1] + (unit[1] * heights[i]) / 2, z: base[2] + (unit[2] * heights[i]) / 2,
      ...aim(...unit), color: COLORS.ice,
    };
  };
  iceMesh(body, [-1, 1].flatMap((side) => [0, 1, 2].map((i) => spike(side, i))), 0.8);
}

function handParts(side, palm) {
  const [px, py, pz] = palm;
  const parts = [{ geo: jitter(new SphereGeometry(0.09, 8, 6), 0.01, SEED.hand), x: px, y: py, z: pz, sx: 1.1, sy: 0.7, sz: 1.2, color: COLORS.bone }];
  for (let i = 0; i < FINGERS.count; i += 1) {
    const dx = (i - (FINGERS.count - 1) / 2) * FINGERS.spread;
    const mid = [px + dx * 1.2, py - 0.02, pz + FINGERS.length * 0.5];
    const tip = [px + dx * 1.9, py - 0.08, pz + FINGERS.length];
    parts.push({ geo: tube([[px + dx * 0.5, py, pz], mid, tip], 0.022, { tubular: 6, radial: 4, endScale: 0.6 }), x: 0, y: 0, z: 0, color: COLORS.bone });
    parts.push({ geo: new ConeGeometry(0.018, 0.1, 4), x: tip[0], y: tip[1] - 0.02, z: tip[2] + 0.04, rx: QUARTER_TURN + 0.5, color: COLORS.ice });
  }
  parts.push({ geo: tube([[px + side * 0.06, py, pz], [px + side * 0.15, py - 0.04, pz + 0.1], [px + side * 0.19, py - 0.08, pz + 0.2]], 0.024, { tubular: 5, radial: 4, endScale: 0.6 }), x: 0, y: 0, z: 0, color: COLORS.bone });
  return parts;
}

function buildArm(body, m, flash, side, holdsOrb) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const path = ARM_PATH.map(([x, y, z]) => [side * x, y, z]);
  addPart(arm, tube(path.slice(0, 3), SLEEVE.radius, { tubular: 12, radial: 8, endScale: SLEEVE.endScale }), m.sleeve, 0, 0, 0, 0, 0, 0, flash);
  const forearm = { geo: tube(path.slice(1), 0.04, { tubular: 10, radial: 5, endScale: 0.8 }), x: 0, y: 0, z: 0, color: COLORS.boneDark };
  const palm = path[3];
  boneMesh(arm, [forearm, ...handParts(side, palm)], flash);
  if (holdsOrb) {
    const orb = addDetail(arm, new SphereGeometry(ORB.radius, 10, 8), m.ice, palm[0], palm[1] + ORB.y, palm[2] + ORB.z);
    const halo = glowSprite(COLORS.soul, ORB.halo);
    orb.add(halo);
  }
  body.add(arm);
  return arm;
}

// ---- phylactery and shards ---------------------------------------------------------------------------

function buildPhylactery(body, m, orbitals) {
  const group = new Group();
  const angle = 0;
  group.position.set(Math.cos(angle) * PHYLACTERY.orbit, PHYLACTERY.y, Math.sin(angle) * PHYLACTERY.orbit);
  addDetail(group, new OctahedronGeometry(0.2, 0), m.ice, 0, 0, 0).scale.y = 1.4;
  const cage = [0, 1, 2].map((i) => ({ geo: new TorusGeometry(0.3, 0.025, 4, 14), x: 0, y: 0, z: 0, ry: (i / 3) * Math.PI, color: COLORS.trim }));
  const frame = vertexMesh(group, cage, { baseColor: COLORS.trim, flat: true, roughness: 0.3, metalness: 0.6 }, null);
  frame.castShadow = false;
  group.add(glowSprite(COLORS.soul, PHYLACTERY.halo));
  group.userData.orbitAngle = angle;
  group.userData.orbitRadius = PHYLACTERY.orbit;
  body.add(group);
  orbitals.push(group);
}

function buildShards(body, m, orbitals) {
  for (let i = 0; i < SHARD.count; i += 1) {
    const angle = ((i + 0.5) / SHARD.count) * FULL_TURN;
    const shard = addDetail(body, new OctahedronGeometry(SHARD.size, 0), m.ice, Math.cos(angle) * SHARD.orbit, SHARD.y, Math.sin(angle) * SHARD.orbit);
    shard.scale.y = 1.5;
    shard.userData.orbitAngle = angle;
    shard.userData.orbitRadius = SHARD.orbit;
    shard.add(glowSprite(COLORS.soul, SHARD.halo));
    orbitals.push(shard);
  }
}

// Pure function of t: the jaw chatters and the rags sway. The battle loop owns the body, the arms and the
// floating orbitals, so only the jaw and rag groups are touched.
function makeIdle(jaw, rags) {
  return (t) => {
    const chatter = Math.max(0, Math.sin(t * JAW.speed)) * Math.sin(t * JAW.flutter) ** 2;
    jaw.rotation.x = JAW.rest + chatter * JAW.open;
    rags.rotation.y = Math.sin(t * IDLE.rags) * IDLE.ragsAmp;
  };
}

export function buildIceLich(body, flashMeshes, orbitals) {
  const m = materials();
  buildRobe(body, m, flashMeshes);
  const rags = buildRags(body);
  buildTorso(body, m);
  buildSkull(body, m, flashMeshes);
  const jaw = buildJaw(body);
  buildCrown(body);
  buildPauldrons(body);
  const rightArm = buildArm(body, m, flashMeshes, -1, true);
  const leftArm = buildArm(body, m, flashMeshes, 1, false);
  buildPhylactery(body, m, orbitals);
  buildShards(body, m, orbitals);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(jaw, rags) };
}
