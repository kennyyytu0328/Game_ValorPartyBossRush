// Magma Dragon (stage 2-3): a four-legged western dragon. Scaled, barrel-chested body on four clawed legs,
// a long S-curved neck, a wedge head with horns and a hinged, toothed lower jaw, a row of back spines, a glowing
// belly plate, a tail ending in a spade fin, and two bat wings with finger bones and scalloped membranes.
// The jaw opens and the tail sways in `idle(t)`. Frost Wyrm (3-3) is the coiled serpent; this one stands.
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, OctahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { blob, eye, glowSprite, jitter, lerp, membrane, tube, vertexMesh } from '../model-kit.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (wing tips and horns); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.5;
const RADIUS = 2.15;
const QUARTER_TURN = Math.PI / 2;
const COLORS = {
  scaleTop: '#4a5878', scaleBottom: '#1b2436', horn: 0xffd15c, hornDark: 0xb7791f, wing: 0xdc2626, wingDark: 0x7f1d1d, webNear: 0x4a1212, webFar: 0x9a2a2a, webEdge: 0x6a1c1c, webBase: 0x8a2424, glow: 0xff5500,
  lava: 0xff8a2a, lavaHot: 0xfde047, eye: 0xfef08a, tooth: 0xf0e6cc, claw: 0x2a2f3a, bone: 0x3a2a2a, scale: 0x334155,
};
const SEED = { torso: 3, chest: 5, hips: 7, skull: 9, snout: 11, jaw: 13 };

const BODY = {
  torso: { rx: 0.95, ry: 1.55, y: 1.6, z: -0.2 }, chest: { rx: 1.02, ry: 1.0, y: 1.85, z: 0.65 }, hips: { rx: 0.92, ry: 0.95, y: 1.6, z: -1.0 },
};
const NECK = [[0, 2.1, 1.0], [0, 2.7, 1.4], [0, 3.35, 1.5], [0, 3.7, 1.95]];
const NECK_RADIUS = 0.5;
const NECK_END_SCALE = 0.62;
const SKULL = { y: 3.85, z: 1.95, radius: 0.42, scale: [1, 0.85, 1.2] };
const SNOUT = { y: 3.76, z: 2.75, length: 0.9, front: 0.2, back: 0.4, flatten: 0.7 };
const JAW = { y: 3.55, z: 2.15, rest: 0.12, open: 0.32, speed: 1.4 };
const EYE = { x: 0.28, y: 3.97, z: 2.28, radius: 0.1, halo: 0.42 };
const HORN_PATH = [[0.25, 4.05, 1.8], [0.4, 4.3, 1.35], [0.46, 4.48, 0.9]];
const CHEST_ARC = { from: 50, to: -75, count: 8, reach: 1.03 };
const WING = { x: 0.85, y: 2.35, z: 0.25, sweep: 0.4, scale: 0.96, back: -0.05 };
const TAIL = { pivot: [0, 1.55, -1.6], swing: 1.1, swingAmp: 0.18, spikes: [[0.4, 0.0], [0.22, 0.35], [0.06, 0.7], [-0.1, 1.05]] };
const FIN_SCALE = 0.75;
const EMBER = { count: 3, orbit: 2.5, radius: 0.2, halo: 0.8 };

// Wing outlines in the wing plane (x outward, y up). Bones run from the shoulder to the elbow and wrist, then
// four fingers fan out from the wrist; the membrane stretches between the finger tips with scalloped edges.
const WRIST = [1.45, 1.7];
const ARM_BONES = [[0, 0, 0], [0.55, 0.95, -0.1], [WRIST[0], WRIST[1], -0.2]];
const FINGER_TIPS = [[2.75, 2.15], [3.0, 1.2], [2.55, 0.25], [1.75, -0.5]];
const WING_OUTLINE = [[0.15, -0.2], [1.75, -0.5], [1.85, 0.2], [2.55, 0.25], [2.25, 0.85], [3.0, 1.2], [2.45, 1.55], [2.75, 2.15], [1.45, 1.7], [0.55, 0.95], [0, 0]];
const WEB = { edgeSteps: 3, curveSteps: 6, rings: 4, boneSpan: 0.45, billow: 0.14, edgeDarken: 0.4 };
const SPADE = [[0, 0], [0.18, 0.2], [0.4, 0.55], [0.34, 0.9], [0, 1.15], [-0.34, 0.9], [-0.4, 0.55], [-0.18, 0.2]];

// The web is vertex-coloured: dark where it meets a bone, lighter between bones, darker again toward the
// trailing edge, and it bulges backward between the bones so the light changes across it.
function wingMaterial() {
  const material = mat(0xffffff, { roughness: 0.6, metalness: 0, flat: false, emissive: COLORS.wingDark, emissiveIntensity: 0.35, side: DoubleSide });
  material.vertexColors = true;
  material.userData.baseColor = COLORS.webBase;
  return material;
}

function materials() {
  const scaleTex = createSkinTexture({ top: COLORS.scaleTop, bottom: COLORS.scaleBottom, pattern: 'scales', seed: 41 });
  const skin = { roughness: 0.5, metalness: 0.3, flat: false };
  return {
    scale: mat(0xffffff, { ...skin, map: scaleTex }),
    wing: wingMaterial(),
    fin: mat(COLORS.webFar, { roughness: 0.55, metalness: 0, flat: false, emissive: COLORS.wingDark, emissiveIntensity: 0.35 }),
    ember: mat(COLORS.lava, { emissive: COLORS.glow, emissiveIntensity: 1.5, roughness: 0.25 }),
    tongue: mat(COLORS.lava, { emissive: COLORS.glow, emissiveIntensity: 1.4, roughness: 0.3, flat: false }),
  };
}

// ---- body, legs, feet ------------------------------------------------------------------------------

function buildBody(body, m, flash) {
  const { torso, chest, hips } = BODY;
  const torsoMesh = addPart(body, blob(torso.rx, torso.ry, { rings: 12, segs: 18, seed: SEED.torso }), m.scale, 0, torso.y, torso.z, QUARTER_TURN, 0, 0, flash);
  addPart(body, blob(chest.rx, chest.ry, { rings: 10, segs: 18, seed: SEED.chest }), m.scale, 0, chest.y, chest.z, 0, 0, 0, flash);
  addPart(body, blob(hips.rx, hips.ry, { rings: 10, segs: 18, seed: SEED.hips }), m.scale, 0, hips.y, hips.z, 0, 0, 0, flash);
  return torsoMesh;
}

function legPath(side, z, hind) {
  return hind
    ? [[side * 0.7, 1.6, z], [side * 1.15, 1.1, z - 0.1], [side * 1.0, 0.6, z + 0.2], [side * 0.95, 0.2, z + 0.25]]
    : [[side * 0.7, 1.5, z], [side * 1.0, 1.0, z + 0.05], [side * 0.95, 0.55, z + 0.2], [side * 0.9, 0.2, z + 0.25]];
}

function buildLegs(body, m, flash) {
  const feet = [];
  for (const side of [-1, 1]) {
    for (const hind of [false, true]) {
      const z = hind ? -1.05 : 0.75;
      addPart(body, tube(legPath(side, z, hind), hind ? 0.42 : 0.34, { tubular: 14, radial: 10, endScale: 0.55 }), m.scale, 0, 0, 0, 0, 0, 0, flash);
      const x = side * (hind ? 0.95 : 0.9);
      feet.push({ geo: new SphereGeometry(1, 9, 6), x, y: 0.1, z: z + 0.45, sx: 0.3, sy: 0.12, sz: 0.42, color: COLORS.scale });
      for (const dx of [-0.16, 0, 0.16]) feet.push({ geo: new ConeGeometry(0.06, 0.26, 5), x: x + dx, y: 0.1, z: z + 0.92, rx: QUARTER_TURN, color: COLORS.claw });
    }
  }
  vertexMesh(body, feet, { baseColor: COLORS.scale, flat: false, roughness: 0.6 }, null).castShadow = false;
}

// ---- glowing belly plate and back spines -----------------------------------------------------------

function bellyParts() {
  const { chest } = BODY;
  const { from, to, count, reach } = CHEST_ARC;
  const plates = Array.from({ length: count }, (_, i) => {
    const theta = ((lerp(from, to, i / (count - 1))) * Math.PI) / 180;
    const width = 0.62 - Math.abs(i - 2) * 0.03;
    return {
      geo: new SphereGeometry(1, 10, 6), x: 0, y: chest.y + Math.sin(theta) * chest.ry * reach, z: chest.z + Math.cos(theta) * chest.rx * reach,
      rx: QUARTER_TURN - theta, sx: width, sy: 0.09, sz: 0.2, color: i % 2 === 0 ? COLORS.lava : COLORS.lavaHot,
    };
  });
  const belly = [0.1, -0.35, -0.8, -1.25].map((z, i) => ({ geo: new SphereGeometry(1, 10, 6), x: 0, y: 0.7, z, sx: 0.5, sy: 0.08, sz: 0.2, color: i % 2 === 0 ? COLORS.lava : COLORS.lavaHot }));
  const nostrils = [-1, 1].map((side) => ({ geo: new SphereGeometry(0.045, 6, 5), x: side * 0.1, y: SNOUT.y + 0.05, z: SNOUT.z + SNOUT.length / 2 + 0.02, color: COLORS.lavaHot }));
  return [...plates, ...belly, ...nostrils];
}

// Point on the neck polyline (the tube's own spline is smoother, so this is only used to seat the spines).
function neckPoint(u) {
  const scaled = u * (NECK.length - 1);
  const i = Math.min(Math.floor(scaled), NECK.length - 2);
  const f = scaled - i;
  return NECK[i].map((v, axis) => lerp(v, NECK[i + 1][axis], f));
}

function spineParts() {
  const spines = [];
  const cone = (x, y, z, h, rx = 0) => spines.push({ geo: new ConeGeometry(h * 0.28, h, 5), x, y: y + h * 0.4, z, rx, color: COLORS.horn });
  for (let i = 0; i < 7; i += 1) {
    const [x, y, z] = neckPoint(0.08 + i * 0.12);
    const radius = NECK_RADIUS * lerp(1, NECK_END_SCALE, 0.08 + i * 0.12);
    cone(x, y + radius * 0.2, z - radius * 0.85, 0.5 - i * 0.03, -0.5);
  }
  for (let i = 0; i < 6; i += 1) cone(0, 2.5 - i * 0.05, 0.4 - i * 0.4, 0.5 - i * 0.04, -0.2);
  return spines;
}

function buildGlowAndSpines(body) {
  const glow = vertexMesh(body, bellyParts(), { baseColor: COLORS.lava, emissive: COLORS.glow, emissiveIntensity: 1.3, roughness: 0.3, flat: false }, null);
  glow.castShadow = false;
  vertexMesh(body, spineParts(), { baseColor: COLORS.horn, flat: true, roughness: 0.4, metalness: 0.5 }, null).castShadow = false;
}

// ---- neck, head, jaw -------------------------------------------------------------------------------

function headParts() {
  const horn = (side) => ({
    geo: tube(HORN_PATH.map(([x, y, z]) => [side * x, y, z]), 0.1, { tubular: 10, radial: 6, endScale: 0.2 }), x: 0, y: 0, z: 0, color: COLORS.horn,
  });
  const brow = (side) => ({ geo: jitter(new SphereGeometry(1, 8, 6), 0.02, SEED.skull + side), x: side * EYE.x, y: EYE.y + 0.12, z: EYE.z - 0.02, rz: side * 0.35, sx: 0.2, sy: 0.07, sz: 0.2, color: COLORS.scale });
  const tooth = (side, i) => ({ geo: new ConeGeometry(0.035, 0.15, 4), x: side * (0.27 - i * 0.025), y: SNOUT.y - 0.2, z: SNOUT.z - 0.3 + i * 0.16, rz: Math.PI, color: COLORS.tooth });
  const frill = (side, i) => ({ geo: new ConeGeometry(0.06, 0.4, 4), x: side * 0.42, y: 3.9 - i * 0.12, z: 1.75 - i * 0.1, rz: -side * 1.2, color: COLORS.horn });
  const teeth = [-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((i) => tooth(side, i)));
  return [horn(-1), horn(1), brow(-1), brow(1), ...teeth, ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => frill(side, i)))];
}

function buildHead(body, m, flash) {
  addPart(body, tube(NECK, NECK_RADIUS, { tubular: 20, radial: 10, endScale: NECK_END_SCALE }), m.scale, 0, 0, 0, 0, 0, 0, flash);
  const skull = addPart(body, blob(SKULL.radius, SKULL.radius, { rings: 8, segs: 14, seed: SEED.skull }), m.scale, 0, SKULL.y, SKULL.z, 0, 0, 0, flash);
  skull.scale.set(...SKULL.scale);
  const snout = addPart(body, jitter(new CylinderGeometry(SNOUT.front, SNOUT.back, SNOUT.length, 8, 3), 0.015, SEED.snout), m.scale, 0, SNOUT.y, SNOUT.z, QUARTER_TURN, 0, 0, flash);
  snout.scale.set(1, 1, SNOUT.flatten);
  vertexMesh(body, headParts(), { baseColor: COLORS.horn, flat: false, roughness: 0.4, metalness: 0.4 }, null).castShadow = false;
  for (const side of [-1, 1]) {
    eye(body, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: COLORS.eye, glow: 1.5 });
    const halo = glowSprite(COLORS.eye, EYE.halo);
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.14);
    body.add(halo);
  }
}

function buildJaw(body, m) {
  const jaw = new Group();
  jaw.position.set(0, JAW.y, JAW.z);
  jaw.rotation.x = JAW.rest;
  const tooth = (side, i) => ({ geo: new ConeGeometry(0.035, 0.14, 4), x: side * (0.2 - i * 0.02), y: 0.08, z: 0.3 + i * 0.16, color: COLORS.tooth });
  const wedge = { geo: jitter(new CylinderGeometry(0.13, 0.3, 0.95, 8, 2), 0.012, SEED.jaw), x: 0, y: -0.06, z: 0.5, rx: QUARTER_TURN, sz: 0.55, color: COLORS.scale };
  const teeth = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => tooth(side, i)));
  vertexMesh(jaw, [wedge, ...teeth], { baseColor: COLORS.scale, flat: false, roughness: 0.5, metalness: 0.3 }, null).castShadow = false;
  const tongue = addDetail(jaw, jitter(new SphereGeometry(1, 8, 5), 0.01, SEED.jaw + 1), m.tongue, 0, 0.0, 0.5);
  tongue.scale.set(0.14, 0.03, 0.4);
  body.add(jaw);
  return jaw;
}

// ---- tail ------------------------------------------------------------------------------------------

function buildTail(body, m, flash) {
  const tail = new Group();
  tail.position.set(...TAIL.pivot);
  const path = [[0, -0.05, 0.4], [0, -0.1, -0.5], [0.1, -0.3, -1.0], [0, -0.55, -1.4]];
  addPart(tail, tube(path, 0.5, { tubular: 18, radial: 10, endScale: 0.2 }), m.scale, 0, 0, 0, 0, 0, 0, flash);
  const fin = addPart(tail, membrane(SPADE, 0.05), m.fin, 0, -0.55, -1.35, -QUARTER_TURN, 0, 0, flash);
  fin.scale.setScalar(FIN_SCALE);
  fin.castShadow = false;
  const spikes = TAIL.spikes.map(([y, back], i) => ({ geo: new ConeGeometry(0.1 - i * 0.015, 0.34 - i * 0.04, 5), x: 0, y, z: -back, color: COLORS.horn }));
  vertexMesh(tail, spikes, { baseColor: COLORS.horn, flat: true, roughness: 0.4, metalness: 0.5 }, null).castShadow = false;
  body.add(tail);
  return tail;
}

// ---- wings: the arms -------------------------------------------------------------------------------

function boneParts(side) {
  const flip = ([x, y, z = 0]) => [side * x, y, z];
  const bones = [{ geo: tube(ARM_BONES.map(flip), 0.13, { tubular: 10, radial: 6, endScale: 0.65 }), x: 0, y: 0, z: 0, color: COLORS.bone }];
  for (const [tx, ty] of FINGER_TIPS) {
    const mid = [lerp(WRIST[0], tx, 0.5), lerp(WRIST[1], ty, 0.5) + 0.04, -0.2];
    bones.push({ geo: tube([[side * WRIST[0], WRIST[1], -0.2], flip(mid), [side * tx, ty, -0.2]], 0.06, { tubular: 6, radial: 5, endScale: 0.35 }), x: 0, y: 0, z: 0, color: COLORS.bone });
    bones.push({ geo: new ConeGeometry(0.045, 0.2, 4), x: side * tx, y: ty - 0.05, z: -0.2, rz: -side * 0.5, color: COLORS.horn });
  }
  bones.push({ geo: new ConeGeometry(0.07, 0.34, 5), x: side * WRIST[0], y: WRIST[1] + 0.1, z: -0.2, rz: -side * 0.8, color: COLORS.horn });
  return bones;
}

const quadratic = (a, c, b, u) => [0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * (1 - u) * u * c[k] + u * u * b[k]);

// Trailing edge from the body to the leading finger: straight to the first tip, then a curved scallop between tips.
function webEdge() {
  const o = WING_OUTLINE;
  const edge = Array.from({ length: WEB.edgeSteps }, (_, i) => [lerp(o[0][0], o[1][0], i / WEB.edgeSteps), lerp(o[0][1], o[1][1], i / WEB.edgeSteps)]);
  for (const i of [1, 3, 5]) {
    for (let step = 0; step < WEB.curveSteps; step += 1) edge.push(quadratic(o[i], o[i + 1], o[i + 2], step / WEB.curveSteps));
  }
  return [...edge, o[7]];
}

function segmentDistance([px, py], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const u = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}

function webShade(point, ring) {
  const bones = [[[0, 0], ARM_BONES[1]], [ARM_BONES[1], WRIST], ...FINGER_TIPS.map((tip) => [WRIST, tip])];
  const near = Math.min(1, Math.min(...bones.map(([a, b]) => segmentDistance(point, a, b))) / WEB.boneSpan);
  const colour = new Color(COLORS.webNear).lerp(new Color(COLORS.webFar), near);
  colour.lerp(new Color(COLORS.webEdge), (ring / WEB.rings) ** 3 * WEB.edgeDarken * 2);
  return { colour, near };
}

// Fan of rings from the wrist out to the scalloped edge, plus the small patch between wrist, elbow and body.
function wingWeb(side) {
  const edge = webEdge();
  const positions = [];
  const colours = [];
  const index = [];
  const push = (point, ring) => {
    const { colour, near } = webShade(point, ring);
    positions.push(side * point[0], point[1], -WEB.billow * near);
    colours.push(colour.r, colour.g, colour.b);
    return positions.length / 3 - 1;
  };
  const hub = push(WRIST, 0);
  let previous = edge.map(() => hub);
  for (let ring = 1; ring <= WEB.rings; ring += 1) {
    const f = ring / WEB.rings;
    const row = edge.map(([x, y]) => push([lerp(WRIST[0], x, f), lerp(WRIST[1], y, f)], ring));
    for (let k = 0; k < edge.length - 1; k += 1) index.push(previous[k], row[k], row[k + 1], previous[k], row[k + 1], previous[k + 1]);
    previous = row;
  }
  const o = WING_OUTLINE;
  const [e, root, back] = [push(o[9], 1), push(o[10], 1), push(o[0], 1)];
  index.push(hub, e, root, hub, root, back, hub, back, previous[0]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function buildWing(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * WING.x, WING.y, WING.z);
  const frame = new Group();
  frame.rotation.y = side * WING.sweep;
  frame.scale.setScalar(WING.scale);
  arm.add(frame);
  addPart(frame, wingWeb(side), m.wing, 0, 0, WING.back, 0, 0, 0, flash).castShadow = false;
  vertexMesh(frame, boneParts(side), { baseColor: COLORS.bone, flat: false, roughness: 0.6 }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

// ---- embers ----------------------------------------------------------------------------------------

function buildEmbers(body, m, orbitals) {
  for (let i = 0; i < EMBER.count; i += 1) {
    const angle = (i / EMBER.count) * Math.PI * 2;
    const ember = addDetail(body, new OctahedronGeometry(EMBER.radius, 0), m.ember, Math.cos(angle) * EMBER.orbit, 1.65, Math.sin(angle) * EMBER.orbit);
    ember.userData.orbitAngle = angle;
    ember.userData.orbitRadius = EMBER.orbit;
    ember.add(glowSprite(COLORS.glow, EMBER.halo));
    orbitals.push(ember);
  }
}

// Pure function of t: the jaw works and the tail sways. The battle loop owns the body, the wings and the
// embers, so only the jaw and tail groups are touched.
function makeIdle(jaw, tail) {
  return (t) => {
    jaw.rotation.x = JAW.rest + (Math.sin(t * JAW.speed) * 0.5 + 0.5) * JAW.open;
    tail.rotation.y = Math.sin(t * TAIL.swing) * TAIL.swingAmp;
  };
}

export function buildMagmaDragon(body, flashMeshes, orbitals) {
  const m = materials();
  buildBody(body, m, flashMeshes);
  buildLegs(body, m, flashMeshes);
  buildGlowAndSpines(body);
  buildHead(body, m, flashMeshes);
  const jaw = buildJaw(body, m);
  const tail = buildTail(body, m, flashMeshes);
  const rightArm = buildWing(body, m, flashMeshes, -1);
  const leftArm = buildWing(body, m, flashMeshes, 1);
  buildEmbers(body, m, orbitals);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(jaw, tail) };
}
