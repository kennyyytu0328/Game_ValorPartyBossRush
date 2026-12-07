// Goblin Chief (stage 1-3): a squat, barrel-bellied warlord with an oversized head, big ears, an
// underbite with tusks, a fur mantle and bone armour, a serrated cleaver and a war horn. The ears twitch
// and the mantle tufts flutter in `idle(t)`.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { eye, glowSprite, jitter, lathe, membrane, tube } from '../model-kit.js';
import { mergedMesh } from '../merge.js';
import { createSkinTexture } from '../textures.js';

const FULL_TURN = Math.PI * 2;
const HEAD_Z_SQUASH = 0.91;
const COLORS = {
  limb: 0x62b236, skinDark: 0x3e7a22, bone: 0xe8d8b0, leather: 0x4a2e22, gold: 0xffd34a, ember: 0xff5a2a,
  fur: 0x7a4a28, furDark: 0x54301a, steel: 0xcbd5e1, wood: 0x5a3a1e, mouth: 0x2a1008, iris: 0xffd34a, paint: 0xc8281c, ray: 0xffb23e, inner: 0x9bd36a,
};
// [radius, y] outline of the torso, bottom to top.
const TORSO = [[0.8, 0.8], [1.02, 1.08], [1.15, 1.38], [1.15, 1.68], [1.0, 1.95], [0.8, 2.15], [0.55, 2.25]];
// Shoulder cape: an arc of the lathe that leaves the chest open and drapes down the back.
const MANTLE = [[1.3, 1.5], [1.45, 1.8], [1.35, 2.05], [1.1, 2.17], [0.9, 2.18]];
const MANTLE_REACH = 1.3;
const MANTLE_OPEN = 0.35 * Math.PI;
const MANTLE_TUFT_Y = 1.5;
const MANTLE_TUFTS = 24;
const MANTLE_ARC = FULL_TURN - 2 * MANTLE_OPEN;
const EAR = [[0, 0.3], [0.4, 0.42], [0.85, 0.6], [1.25, 0.55], [0.92, 0.1], [0.62, -0.2], [0.2, -0.35]];
const EAR_DEPTH = 0.07;
const EAR_INNER = 0.6;
const EAR_BACK = 0.5;
const EAR_REST_LIFT = 0.1;
// Cleaver outline: [x across, y along]; the serrations are on the spine (+x), the cutting edge is straight.
const BLADE = [[-0.12, 0.45], [0.12, 0.45], [0.2, 0.62], [0.34, 0.85], [0.22, 0.95], [0.42, 1.2], [0.28, 1.3], [0.5, 1.55], [0.34, 1.65], [0.5, 1.85], [-0.1, 1.9], [-0.4, 1.6], [-0.42, 1.0], [-0.3, 0.62]];
const BLADE_DEPTH = 0.08;
const HORN_PATH = [[-0.5, -0.15, 0], [-0.2, -0.28, 0], [0.15, -0.2, 0], [0.45, 0.1, 0], [0.6, 0.5, 0]];
const HORN_BELL = 3.4;

const lerp = (a, b, u) => a + (b - a) * u;

// Radius of a [radius, y] outline at height y.
function radiusAt(profile, y) {
  for (let i = 1; i < profile.length; i += 1) {
    const [a, b] = [profile[i - 1], profile[i]];
    if (y <= b[1]) return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
  }
  return profile[profile.length - 1][0];
}

// Ellipsoid of revolution as a lathe, with a small seeded wobble.
function blob(rx, ry, { rings = 10, segs = 18, amount = 0.04, seed = 1 } = {}) {
  const points = [];
  for (let i = 0; i <= rings; i += 1) {
    const a = (Math.PI * i) / rings;
    points.push([Math.sin(a) * rx, -Math.cos(a) * ry]);
  }
  return jitter(lathe(points, segs), amount, seed);
}

function chiefMaterials() {
  const skinTex = createSkinTexture({ top: '#8ae05a', bottom: '#4a9a2a', pattern: 'none', seed: 21 });
  const furTex = createSkinTexture({ top: '#a0663a', bottom: '#54301a', pattern: 'fur', seed: 23 });
  const soft = { roughness: 0.72, metalness: 0, flat: false };
  return {
    skin: mat(0xffffff, { ...soft, map: skinTex }),
    limb: mat(COLORS.limb, soft),
    dark: mat(COLORS.skinDark, soft),
    fur: mat(0xffffff, { ...soft, roughness: 1, map: furTex }),
    leather: mat(COLORS.leather, { ...soft, roughness: 0.9 }),
    bone: mat(COLORS.bone, { ...soft, roughness: 0.55 }),
    ember: mat(COLORS.ember, { roughness: 0.3, metalness: 0, emissive: COLORS.ember, emissiveIntensity: 1.3 }),
    mouth: mat(COLORS.mouth, { roughness: 1, metalness: 0, flat: false }),
  };
}

// ---- mantle and armour -----------------------------------------------------------------------------

// Fur cape over the shoulders plus a ring of hanging tufts. Returns the tuft group, which flutters in idle.
function addMantle(body, m, flash) {
  const cape = new LatheGeometry(MANTLE.map(([r, y]) => new Vector2(r, y)), 20, MANTLE_OPEN, MANTLE_ARC);
  addPart(body, jitter(cape, 0.05, SEED.mantle), m.fur, 0, 0, 0, 0, 0, 0, flash);
  const tufts = Array.from({ length: MANTLE_TUFTS }, (_, i) => {
    const heading = MANTLE_OPEN + (i / (MANTLE_TUFTS - 1)) * MANTLE_ARC;
    const size = 0.3 + ((i * 7) % 3) * 0.07;
    return {
      geo: new ConeGeometry(0.17, size, 6), x: Math.sin(heading) * MANTLE_REACH, y: -size / 2 + 0.08, z: Math.cos(heading) * MANTLE_REACH, rz: Math.PI,
      color: i % 2 === 0 ? COLORS.fur : COLORS.furDark,
    };
  });
  const group = new Group();
  group.position.y = MANTLE_TUFT_Y;
  group.add(mergedMesh(tufts, { flat: false, roughness: 1 }));
  body.add(group);
  return group;
}

// Rib arcs across the chest, a sternum bar and two shoulder spikes, all bone.
function addBoneArmour(body) {
  const z = (x, y) => Math.sqrt(Math.max(0, radiusAt(TORSO, y) ** 2 - x * x)) + 0.07;
  const rib = (y) => {
    const points = [-0.8, -0.4, 0, 0.4, 0.8].map((x) => [x, y - Math.abs(x) * 0.12, z(x, y)]);
    return { geo: tube(points, 0.06, { tubular: 10, radial: 5 }), x: 0, y: 0, z: 0, color: COLORS.bone };
  };
  const sternum = { geo: tube([[0, 1.95, z(0, 1.95)], [0, 1.5, z(0, 1.5)], [0, 1.15, z(0, 1.15)]], 0.07, { tubular: 8, radial: 5 }), x: 0, y: 0, z: 0, color: COLORS.bone };
  const spike = (side) => ({ geo: new ConeGeometry(0.2, 0.7, 6), x: side * 1.45, y: 2.55, z: 0, rz: -side * 0.55, color: COLORS.bone });
  body.add(mergedMesh([rib(1.35), rib(1.6), rib(1.85), sternum, spike(-1), spike(1)], { flat: false, roughness: 0.55 }));
}

// ---- ears ------------------------------------------------------------------------------------------

function earGeometry(side, scale, depth) {
  const outline = EAR.map(([x, y]) => [side * x * scale, y * scale]);
  return membrane(outline, depth);
}

// One ear on its own pivot at the side of the head; idle twitches it about z.
function buildEar(body, side, y, z) {
  const ear = new Group();
  ear.position.set(side * 0.82, y, z);
  ear.rotation.set(0, side * EAR_BACK, side * EAR_REST_LIFT);
  const outer = { geo: earGeometry(side, 1, EAR_DEPTH), x: 0, y: 0, z: -EAR_DEPTH / 2, color: COLORS.limb };
  const inner = { geo: earGeometry(side, EAR_INNER, EAR_DEPTH * 1.5), x: side * 0.1, y: 0.04, z: -EAR_DEPTH * 0.75, color: COLORS.inner };
  ear.add(mergedMesh([outer, inner], { flat: false, roughness: 0.75 }));
  body.add(ear);
  return ear;
}

// ---- arms ------------------------------------------------------------------------------------------

function addFist(arm, at, material) {
  const [fx, fy, fz] = at;
  const fist = addDetail(arm, new SphereGeometry(0.3, 12, 8), material, fx, fy, fz);
  fist.scale.set(1, 0.9, 1.05);
  const claws = [0, 1, 2, 3].map((i) => ({
    geo: new ConeGeometry(0.05, 0.2, 5), x: fx + (i - 1.5) * 0.13, y: fy - 0.1, z: fz + 0.27, rx: Math.PI / 2 + 0.6, color: COLORS.bone,
  }));
  arm.add(mergedMesh(claws, { flat: false, roughness: 0.6 }));
}

function addBracer(arm, side) {
  const band = { geo: new CylinderGeometry(0.33, 0.37, 0.3, 10), x: side * 0.14, y: -0.78, z: 0.14, rx: 0.2, color: COLORS.leather };
  const studs = [0, 1, 2].map((i) => ({
    geo: new ConeGeometry(0.06, 0.16, 5), x: side * 0.14 + (i - 1) * 0.17, y: -0.78, z: 0.14 + 0.37, rx: Math.PI / 2, color: COLORS.bone,
  }));
  arm.add(mergedMesh([band, ...studs], { flat: false, roughness: 0.85 }));
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * 1.45, 2.05, 0.1);
  const path = [[0, 0, 0], [side * 0.18, -0.5, 0.05], [side * 0.12, -1.0, 0.22]];
  addPart(arm, tube(path, 0.34, { tubular: 12, radial: 8, endScale: 0.8 }), m.limb, 0, 0, 0, 0, 0, 0, flash);
  addDetail(arm, new SphereGeometry(0.4, 10, 8), m.limb, 0, 0, 0);
  addBracer(arm, side);
  const fist = [path[2][0], path[2][1] - 0.1, path[2][2] + 0.1];
  addFist(arm, fist, m.limb);
  body.add(arm);
  return { arm, fist };
}

function cleaver() {
  const parts = [
    { geo: membrane(BLADE, BLADE_DEPTH), x: 0, y: 0, z: -BLADE_DEPTH / 2, color: COLORS.steel },
    { geo: new CylinderGeometry(0.06, 0.07, 0.7, 8), x: 0, y: 0.1, z: 0, color: COLORS.wood },
    { geo: new SphereGeometry(0.1, 8, 6), x: 0, y: -0.28, z: 0, color: COLORS.bone },
    { geo: new SphereGeometry(0.12, 8, 6), x: 0, y: 0.45, z: 0, sx: 1.6, sy: 0.5, color: COLORS.gold },
  ];
  return mergedMesh(parts, { cast: true, roughness: 0.35, metalness: 0.5 });
}

function warHorn() {
  const body = { geo: tube(HORN_PATH, 0.07, { tubular: 20, radial: 8, endScale: HORN_BELL }), x: 0, y: 0, z: 0, color: COLORS.bone };
  const mouth = { geo: new SphereGeometry(0.1, 8, 6), x: -0.5, y: -0.15, z: 0, color: COLORS.gold };
  return mergedMesh([body, mouth], { flat: false, roughness: 0.5, metalness: 0.2 });
}

// Right arm swings the cleaver, left arm holds the war horn.
function buildArms(body, m, flash) {
  const right = buildArm(body, m, flash, -1);
  const weapon = new Group();
  weapon.position.set(...right.fist);
  weapon.rotation.set(0.3, 0, 0.2);
  weapon.add(cleaver());
  right.arm.add(weapon);
  const left = buildArm(body, m, flash, 1);
  const horn = new Group();
  horn.position.set(left.fist[0], left.fist[1] + 0.05, left.fist[2] + 0.2);
  horn.rotation.y = 0.3;
  horn.add(warHorn());
  left.arm.add(horn);
  return { leftArm: left.arm, rightArm: right.arm };
}

const HEAD_HEIGHT = 3.6;
const RADIUS = 1.85;

const HEAD = { x: 0, y: 2.78, z: 0.22, rx: 0.88, ry: 0.72, rz: 0.8 };
const LEG = [[0.3, 0], [0.42, 0.1], [0.4, 0.45], [0.46, 0.75], [0.44, 0.9]];
const SKIRT = [[1.0, 0.45], [0.98, 0.7], [0.88, 0.98]];
const BELT_Y = 0.98;
const EYE = { x: 0.34, y: 2.88, radius: 0.17, glow: 1.3, halo: 0.6 };
const BROW_Y = 3.08;
const MOUTH_Y = 2.48;
const NOSE_Y = 2.74;
const JAW = { y: 2.34, z: 0.66, rx: 0.6, ry: 0.28 };
const PAINT = { x: 0.56, rows: [2.8, 2.72, 2.64], yaw: 0.7, roll: 0.2 };
const HEADDRESS = { angles: [-1.4, -0.9, -0.4, 0.4, 0.9, 1.4], y: 2.8, z: -0.55, length: 0.85, radius: 0.13, lean: 0.55 };
const TUSK = { x: 0.42, y: 2.6, z: 1.08, radius: 0.09, length: 0.38 };
const EAR_Y = 2.85;
const EAR_Z = 0.05;
const HORN = { radius: 0.12, baseY: 3.1 };
const SEED = { mantle: 61, head: 71, jaw: 73, torso: 75, leg: 77, brow: 79, skirt: 81 };
const IDLE = { twitch: 0.9, twitchAmp: 0.22, tufts: 1.4, tuftsAmp: 0.025, pulse: 2.6, pulseAmp: 0.1 };

// Front surface of the head ellipsoid at (x, y).
function headSurfaceZ(x, y) {
  const u = (x - HEAD.x) / HEAD.rx;
  const v = (y - HEAD.y) / HEAD.ry;
  return HEAD.z + HEAD.rz * Math.sqrt(Math.max(0, 1 - u * u - v * v));
}

// ---- lower body ------------------------------------------------------------------------------------

function buildLegs(body, m, flash) {
  const feet = [];
  for (const side of [-1, 1]) {
    addPart(body, jitter(lathe(LEG, 14), 0.02, SEED.leg + side), m.limb, side * 0.5, 0, 0, 0, 0, 0, flash);
    feet.push({ geo: new SphereGeometry(1, 10, 6), x: side * 0.5, y: 0.15, z: 0.2, sx: 0.44, sy: 0.2, sz: 0.62, color: COLORS.skinDark });
    for (const dx of [-0.17, 0, 0.17]) {
      feet.push({ geo: new ConeGeometry(0.06, 0.2, 5), x: side * 0.5 + dx, y: 0.12, z: 0.82, rx: Math.PI / 2 + 0.3, color: COLORS.bone });
    }
  }
  body.add(mergedMesh(feet, { flat: false, roughness: 0.8 }));
  addDetail(body, jitter(lathe(SKIRT, 18), 0.04, SEED.skirt), m.leather, 0, 0, 0);
}

function buildTorso(body, m, flash) {
  addPart(body, jitter(lathe(TORSO, 22), 0.03, SEED.torso), m.skin, 0, 0, 0, 0, 0, 0, flash);
  const beltRadius = radiusAt(TORSO, BELT_Y) + 0.03;
  addDetail(body, new TorusGeometry(beltRadius, 0.1, 6, 24), m.leather, 0, BELT_Y, 0, Math.PI / 2, 0, 0);
  const buckle = addDetail(body, new SphereGeometry(0.22, 10, 6), m.bone, 0, BELT_Y, beltRadius + 0.03);
  buckle.scale.set(1, 1, 0.45);
  addDetail(body, new SphereGeometry(0.12, 8, 6), m.ember, 0, BELT_Y, beltRadius + 0.1);
  const halo = glowSprite(COLORS.ember, EYE.halo);
  halo.position.set(0, BELT_Y, beltRadius + 0.16);
  body.add(halo);
  return halo;
}

// ---- head ------------------------------------------------------------------------------------------

function addEyes(body, m) {
  const halos = [];
  for (const side of [-1, 1]) {
    const x = side * EYE.x;
    const z = headSurfaceZ(x, EYE.y) - 0.05;
    eye(body, { x, y: EYE.y, z, radius: EYE.radius, iris: COLORS.iris, glow: EYE.glow });
    const halo = glowSprite(COLORS.iris, EYE.halo);
    halo.position.set(x, EYE.y, z + 0.2);
    body.add(halo);
    halos.push(halo);
    const brow = jitter(new BoxGeometry(0.64, 0.2, 0.34, 3, 2, 2), 0.03, SEED.brow + side);
    addDetail(body, brow, m.dark, side * 0.4, BROW_Y, headSurfaceZ(side * 0.4, BROW_Y) + 0.03, 0.25, 0, side * 0.5);
  }
  return halos;
}

function addMouth(body, m) {
  const mouth = addDetail(body, new SphereGeometry(1, 14, 8), m.mouth, 0, MOUTH_Y, headSurfaceZ(0, MOUTH_Y) - 0.04);
  mouth.scale.set(0.5, 0.12, 0.2);
  const jaw = addPart(body, blob(JAW.rx, JAW.ry, { rings: 8, segs: 16, seed: SEED.jaw }), m.limb, 0, JAW.y, JAW.z, 0.1, 0, 0);
  jaw.scale.z = HEAD_Z_SQUASH;
  const tusks = [-1, 1].map((side) => ({
    geo: new ConeGeometry(TUSK.radius, TUSK.length, 6), x: side * TUSK.x, y: TUSK.y + TUSK.length / 2 - 0.05, z: TUSK.z, rx: 0.15, rz: -side * 0.22, color: COLORS.bone,
  }));
  const teeth = [-0.2, -0.07, 0.07, 0.2].map((x) => ({
    geo: new ConeGeometry(0.035, 0.1, 4), x, y: MOUTH_Y - 0.1, z: headSurfaceZ(x, MOUTH_Y) + 0.06, rz: Math.PI, color: COLORS.bone,
  }));
  const nose = { geo: new SphereGeometry(0.2, 10, 8), x: 0, y: NOSE_Y, z: headSurfaceZ(0, NOSE_Y) + 0.1, sy: 0.8, sz: 1.15, color: COLORS.skinDark };
  body.add(mergedMesh([...tusks, ...teeth, nose, ...warPaint()], { flat: false, roughness: 0.6 }));
}

// Three red stripes on each cheek, lying on the head's surface.
function warPaint() {
  return [-1, 1].flatMap((side) => PAINT.rows.map((y) => ({
    geo: new BoxGeometry(0.24, 0.035, 0.03), x: side * PAINT.x, y, z: headSurfaceZ(side * PAINT.x, y) + 0.01, ry: side * PAINT.yaw, rz: side * PAINT.roll, color: COLORS.paint,
  })));
}

// Fan of ember and gold rays behind the head, as on the portrait; the glow goes dark on death.
function addHeaddress(body) {
  const rays = HEADDRESS.angles.map((roll, i) => {
    const length = HEADDRESS.length * (i % 2 === 0 ? 1 : 0.8);
    return {
      geo: new ConeGeometry(HEADDRESS.radius, length, 5), x: -Math.sin(roll) * length / 2, y: HEADDRESS.y + Math.cos(roll) * length / 2, z: HEADDRESS.z,
      rx: -HEADDRESS.lean, rz: roll, color: i % 2 === 0 ? COLORS.ember : COLORS.ray,
    };
  });
  body.add(mergedMesh(rays, { flat: false, roughness: 0.4, emissive: COLORS.ray, emissiveIntensity: 0.7 }));
}

// Two curved bone horns on the crown with a short fur crest between them.
function addHeadgear(body) {
  const horn = (side) => {
    const path = [[0.4, HORN.baseY, 0.1], [0.7, HORN.baseY + 0.12, 0.1], [0.95, HORN.baseY + 0.28, 0.08], [1.02, HORN.baseY + 0.42, 0.05]].map(([x, y, z]) => [side * x, y, z]);
    return { geo: tube(path, HORN.radius, { tubular: 14, radial: 6, endScale: 0.12 }), x: 0, y: 0, z: 0, color: COLORS.bone };
  };
  const crest = [[0, 0.3], [-0.22, 0.12], [0.22, 0.12], [-0.4, -0.02], [0.4, -0.02]].map(([x, dz]) => ({
    geo: new ConeGeometry(0.1, 0.34 - Math.abs(x) * 0.3, 5), x, y: HEAD.y + 0.6, z: dz, color: COLORS.fur,
  }));
  body.add(mergedMesh([horn(-1), horn(1), ...crest], { flat: false, roughness: 0.7 }));
}

function buildHead(body, m, flash) {
  const head = addPart(body, blob(HEAD.rx, HEAD.ry, { rings: 12, segs: 22, seed: SEED.head }), m.skin, HEAD.x, HEAD.y, HEAD.z, 0, 0, 0, flash);
  head.scale.z = HEAD.rz / HEAD.rx;
  const halos = addEyes(body, m);
  addMouth(body, m);
  addHeadgear(body);
  addHeaddress(body);
  return halos;
}

// Pure function of t: twitches the ears and flutters the mantle tufts. The loop owns body, arms and root.
function makeIdle({ ears, tufts, halos }) {
  return (t) => {
    const twitch = Math.max(0, Math.sin(t * IDLE.twitch)) ** 8 * IDLE.twitchAmp;
    for (const { ear, side } of ears) ear.rotation.z = side * (EAR_REST_LIFT + twitch);
    tufts.rotation.x = Math.sin(t * IDLE.tufts) * IDLE.tuftsAmp;
    tufts.rotation.z = Math.sin(t * IDLE.tufts * 0.7 + 1) * IDLE.tuftsAmp;
    const size = EYE.halo * (1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp);
    for (const halo of halos) halo.scale.set(size, size, 1);
  };
}

export function buildGoblinChief(body, flashMeshes) {
  const m = chiefMaterials();
  buildLegs(body, m, flashMeshes);
  const gemHalo = buildTorso(body, m, flashMeshes);
  addBoneArmour(body);
  const tufts = addMantle(body, m, flashMeshes);
  const eyeHalos = buildHead(body, m, flashMeshes);
  const ears = [-1, 1].map((side) => ({ ear: buildEar(body, side, EAR_Y, EAR_Z), side }));
  const { leftArm, rightArm } = buildArms(body, m, flashMeshes);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ ears, tufts, halos: [gemHalo, ...eyeHalos] }) };
}
