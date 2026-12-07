// Flame Shaman (stage 2-2): a robed fire priest. Layered red robes with gold trim and bead strings; a dark
// horned mask with glowing eyes and a fan of feathers behind it; a staff topped with a fire brazier in one
// hand, an open clawed hand with a flame in the other; and three carved fire totems that circle it.
// The feathers sway and the brazier flame flickers in `idle(t)`.
import { ConeGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { eye, glowSprite, jitter, lathe, membrane, radiusAt, tube, vertexMesh } from '../model-kit.js';
import { mergedMesh } from '../merge.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (the brazier flame); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.74;
const RADIUS = 1.75;
const FULL_TURN = Math.PI * 2;
const COLORS = {
  robeTop: '#dc2626', robeBottom: '#7f1d1d', coat: 0x7f1d1d, mask: 0x450a0a, gold: 0xfbbf24, goldDark: 0xb7791f,
  fire: 0xff8800, fireGlow: 0xff4500, fireHot: 0xfde047, eye: 0xfde047, bone: 0xf5ead0, bead: 0xf97316, wood: 0x5a1a10,
  feather: [0xdc2626, 0xf97316, 0xfbbf24], tooth: 0xf5ead0, skin: 0x6b2a1a,
};
const SEED = { head: 3, yoke: 5 };

// [radius, y] outlines, bottom to top.
const ROBE = [[1.25, 0.04], [1.2, 0.3], [1.0, 0.9], [0.8, 1.5], [0.66, 1.95], [0.55, 2.25], [0.4, 2.4]];
const COAT = [[1.18, 0.55], [1.05, 0.85], [0.9, 1.25], [0.78, 1.65], [0.7, 1.95]];
const BOWL = [[0.05, 0.98], [0.18, 1.06], [0.32, 1.2], [0.38, 1.38], [0.31, 1.4], [0.24, 1.22], [0.1, 1.12]];
const ROBE_SEGMENTS = 24;
const HEAD = { x: 0, y: 2.78, z: 0.12, radius: 0.38, scale: [1, 1.15, 0.9] };
const FACE = { eyeX: 0.14, eyeY: 2.84, eyeZ: 0.38, eyeRadius: 0.09, mouthY: 2.6, halo: 0.4 };
const FEATHERS = { pivotY: 2.95, pivotZ: -0.2, count: 7, spread: 1.15, length: 0.7, tilt: -0.3, sway: 1.3, swayAmp: 0.04 };
const FEATHER_LEAF = [[0, 0], [0.09, 0.15], [0.11, 0.4], [0.06, 0.62], [0, 0.75], [-0.06, 0.62], [-0.11, 0.4], [-0.09, 0.15]];
const FEATHER_DEPTH = 0.03;
const SHOULDER = { x: 0.98, y: 2.1, z: 0.15 };
const STAFF = { x: -0.05, z: 0.65, bottom: -2.0, top: 1.1, flameBase: 1.3, flameHeight: 0.34 };
const FLAME = { speed: 7, speedSide: 5.3, amount: 0.12, halo: 0.9 };
const TOTEM = { count: 3, orbit: 1.85, size: 0.26, halo: 0.7 };
const BEADS = [{ y: 2.32, drop: 0.3, count: 11, half: 0.34 }, { y: 2.2, drop: 0.5, count: 15, half: 0.42 }];
const BEAD_RADIUS = 0.055;
const COAT_FROM = 0.55;
const COAT_TO = 1.95;
const YOKE = { y: 2.25, half: [1.024, 0.44, 0.64] };

function materials() {
  const robeTex = createSkinTexture({ top: COLORS.robeTop, bottom: COLORS.robeBottom, pattern: 'cloth', seed: 31 });
  const soft = { roughness: 0.75, metalness: 0, flat: false };
  return {
    robe: mat(0xffffff, { ...soft, map: robeTex }),
    coat: mat(COLORS.coat, soft),
    yoke: mat(COLORS.coat, { ...soft, roughness: 0.7 }),
    mask: mat(COLORS.mask, { roughness: 0.45, metalness: 0.15, flat: false }),
    sleeve: mat(COLORS.coat, soft),
    fire: mat(COLORS.fire, { emissive: COLORS.fireGlow, emissiveIntensity: 1.55, roughness: 0.2, flat: false }),
  };
}

// ---- robes, yoke, trim -----------------------------------------------------------------------------

function buildRobes(body, m, flash) {
  addPart(body, lathe(ROBE, ROBE_SEGMENTS), m.robe, 0, 0, 0, 0, 0, 0, flash);
  addPart(body, lathe(COAT, ROBE_SEGMENTS), m.coat, 0, 0, 0, 0, 0, 0, flash);
  const yoke = addPart(body, jitter(new SphereGeometry(0.8, 14, 10), 0.02, SEED.yoke), m.yoke, 0, YOKE.y, 0, 0, 0, 0, flash);
  yoke.scale.set(...YOKE.half.map((h) => h / 0.8));
  const ring = (radius, tubeRadius, y) => ({ geo: new TorusGeometry(radius, tubeRadius, 6, ROBE_SEGMENTS), x: 0, y, z: 0, rx: Math.PI / 2, color: COLORS.gold });
  const trim = [ring(radiusAt(ROBE, 0.1) + 0.02, 0.07, 0.1), ring(radiusAt(COAT, 0.6) + 0.02, 0.05, 0.6), ring(radiusAt(COAT, 1.5) + 0.04, 0.07, 1.5)];
  body.add(mergedMesh(trim, { flat: false, roughness: 0.3, metalness: 0.65 }));
}

// Front surface of the body at (x, y): the robe, the coat over it, or the shoulder yoke, whichever is furthest out.
function chestZ(x, y) {
  const robe = radiusAt(ROBE, y);
  const radius = y >= COAT_FROM && y <= COAT_TO ? Math.max(robe, radiusAt(COAT, y)) : robe;
  const [hx, hy, hz] = YOKE.half;
  const yoke = hz * Math.sqrt(Math.max(0, 1 - (x / hx) ** 2 - ((y - YOKE.y) / hy) ** 2));
  return Math.max(Math.sqrt(Math.max(0, radius * radius - x * x)), yoke);
}

function buildBeads(body) {
  const beads = [];
  const strings = [];
  BEADS.forEach(({ y, drop, count, half }, row) => {
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const u = (i / (count - 1)) * 2 - 1;
      const x = u * half;
      const by = y - drop * (1 - u * u);
      const bz = chestZ(x, by) + 0.07;
      points.push([x, by, bz]);
      beads.push({ geo: new SphereGeometry(BEAD_RADIUS, 8, 6), x, y: by, z: bz, color: (i + row) % 2 === 0 ? COLORS.bone : COLORS.bead });
    }
    strings.push({ geo: tube(points, 0.018, { tubular: 20, radial: 4 }), x: 0, y: 0, z: 0, color: COLORS.goldDark });
  });
  body.add(mergedMesh([...beads, ...strings], { flat: false, roughness: 0.5 }));
}

// ---- mask, horns, feathers -------------------------------------------------------------------------

function maskParts() {
  const brow = (side) => ({ geo: jitter(new CylinderGeometry(0.05, 0.05, 0.26, 5), 0.01, 7 + side), x: side * FACE.eyeX, y: FACE.eyeY + 0.12, z: 0.4, rz: Math.PI / 2 + side * 0.4, color: COLORS.gold });
  const horn = (side) => ({
    geo: tube([[side * 0.28, 3.02, 0.1], [side * 0.46, 3.2, 0.08], [side * 0.52, 3.46, 0.0]], 0.075, { tubular: 10, radial: 6, endScale: 0.25 }), x: 0, y: 0, z: 0, color: COLORS.bone,
  });
  const tooth = (x, up) => ({ geo: new ConeGeometry(0.03, 0.09, 4), x, y: FACE.mouthY + (up ? -0.04 : 0.04), z: 0.38, rz: up ? 0 : Math.PI, color: COLORS.tooth });
  return [
    brow(-1), brow(1), horn(-1), horn(1),
    { geo: new ConeGeometry(0.06, 0.2, 4), x: 0, y: 2.78, z: 0.5, rx: Math.PI / 2 + 0.2, color: COLORS.gold },
    { geo: new SphereGeometry(1, 8, 5), x: 0, y: FACE.mouthY, z: 0.37, sx: 0.15, sy: 0.04, sz: 0.04, color: COLORS.mask },
    ...[-0.09, -0.03, 0.03, 0.09].flatMap((x) => [tooth(x, false), tooth(x, true)]),
    { geo: new TorusGeometry(0.2, 0.025, 5, 12, Math.PI), x: 0, y: 3.0, z: 0.22, rx: -0.4, color: COLORS.gold },
  ];
}

function buildHead(body, m, flash) {
  const head = addPart(body, jitter(new SphereGeometry(HEAD.radius, 14, 10), 0.012, SEED.head), m.mask, HEAD.x, HEAD.y, HEAD.z, 0, 0, 0, flash);
  head.scale.set(...HEAD.scale);
  body.add(mergedMesh(maskParts(), { flat: false, roughness: 0.4, metalness: 0.3 }));
  for (const side of [-1, 1]) {
    const x = side * FACE.eyeX;
    eye(body, { x, y: FACE.eyeY, z: FACE.eyeZ, radius: FACE.eyeRadius, iris: COLORS.eye, glow: 1.5 });
    const halo = glowSprite(COLORS.eye, FACE.halo);
    halo.position.set(x, FACE.eyeY, FACE.eyeZ + 0.12);
    body.add(halo);
  }
}

function buildFeathers(body) {
  const group = new Group();
  group.position.set(0, FEATHERS.pivotY, FEATHERS.pivotZ);
  const parts = Array.from({ length: FEATHERS.count }, (_, i) => {
    const u = (i / (FEATHERS.count - 1)) * 2 - 1;
    const length = FEATHERS.length * (1 - 0.3 * Math.abs(u));
    return {
      geo: membrane(FEATHER_LEAF, FEATHER_DEPTH), x: 0, y: 0, z: 0, rz: -u * FEATHERS.spread, rx: FEATHERS.tilt, sx: 1.2, sy: length / FEATHER_LEAF[4][1], sz: 1,
      color: COLORS.feather[i % COLORS.feather.length],
    };
  });
  group.add(mergedMesh(parts, { flat: false, roughness: 0.7 }));
  body.add(group);
  return group;
}

// ---- arms, staff, totems ---------------------------------------------------------------------------

function handParts(end, side, fingers) {
  const [hx, hy, hz] = end;
  const palm = { geo: new SphereGeometry(0.13, 8, 6), x: hx, y: hy, z: hz, color: COLORS.skin };
  const digits = Array.from({ length: fingers }, (_, i) => {
    const dx = (i - (fingers - 1) / 2) * 0.085;
    return [
      { geo: tube([[hx + dx * 0.5, hy, hz], [hx + dx, hy - 0.04, hz + 0.14], [hx + dx * 1.3, hy - 0.1, hz + 0.24]], 0.032, { tubular: 5, radial: 4, endScale: 0.5 }), x: 0, y: 0, z: 0, color: COLORS.skin },
      { geo: new ConeGeometry(0.022, 0.09, 4), x: hx + dx * 1.3, y: hy - 0.12, z: hz + 0.3, rx: Math.PI / 2 + 0.4, color: COLORS.bone },
    ];
  });
  return [palm, ...digits.flat(), { geo: new SphereGeometry(0.05, 6, 5), x: hx + side * 0.1, y: hy + 0.02, z: hz + 0.08, color: COLORS.skin }];
}

function buildSleeve(arm, m, flash, path) {
  addPart(arm, tube(path, 0.2, { tubular: 14, radial: 10, endScale: 1.3 }), m.sleeve, 0, 0, 0, 0, 0, 0, flash);
  const [cx, cy, cz] = path[path.length - 1];
  const cuff = new TorusGeometry(0.25, 0.04, 5, 12);
  addDetail(arm, cuff, mat(COLORS.gold, { metalness: 0.65, roughness: 0.3, flat: false }), cx, cy + 0.03, cz - 0.02, Math.PI / 2 - 0.5, 0, 0);
}

function staffParts() {
  const { x, z } = STAFF;
  const rod = { geo: new CylinderGeometry(0.06, 0.07, STAFF.top - STAFF.bottom, 8), x, y: (STAFF.top + STAFF.bottom) / 2, z, color: COLORS.gold };
  const bowl = { geo: new LatheGeometry(BOWL.map(([r, y]) => new Vector2(r, y)), 14), x, y: 0, z, color: COLORS.gold };
  const prongs = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * FULL_TURN;
    return { geo: new ConeGeometry(0.04, 0.28, 5), x: x + Math.cos(a) * 0.36, y: 1.46, z: z + Math.sin(a) * 0.36, rz: -Math.cos(a) * 0.3, rx: Math.sin(a) * 0.3, color: COLORS.gold };
  });
  const rings = [0.2, 0.7].map((y) => ({ geo: new TorusGeometry(0.09, 0.03, 5, 10), x, y, z, rx: Math.PI / 2, color: COLORS.goldDark }));
  return [rod, bowl, ...prongs, ...rings];
}

function buildFlame(arm) {
  const flame = new Group();
  flame.position.set(STAFF.x, STAFF.flameBase, STAFF.z);
  const cone = (r, h, x, z, color) => ({ geo: new ConeGeometry(r, h, 7), x, y: h / 2, z, color });
  const parts = [cone(0.2, STAFF.flameHeight, 0, 0, COLORS.fire), cone(0.12, 0.24, 0.13, 0.04, COLORS.fireHot), cone(0.1, 0.2, -0.12, -0.05, COLORS.fire)];
  const mesh = vertexMesh(flame, parts, { baseColor: COLORS.fire, emissive: COLORS.fireGlow, emissiveIntensity: 1.55, roughness: 0.2, flat: false }, null);
  mesh.castShadow = false;
  const halo = glowSprite(COLORS.fire, FLAME.halo);
  halo.position.y = 0.2;
  flame.add(halo);
  arm.add(flame);
  return { flame, halo };
}

function buildStaffArm(body, m, flash) {
  const arm = new Group();
  arm.position.set(-SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const path = [[0, 0, 0], [-0.2, -0.4, 0.15], [-0.15, -0.8, 0.45], [STAFF.x, -0.95, STAFF.z]];
  buildSleeve(arm, m, flash, path);
  const staff = vertexMesh(arm, staffParts(), { baseColor: COLORS.gold, flat: false, roughness: 0.3, metalness: 0.65 }, null);
  staff.castShadow = false;
  vertexMesh(arm, handParts([STAFF.x, -0.95, STAFF.z + 0.02], -1, 4), { baseColor: COLORS.skin, flat: false }, null).castShadow = false;
  const fire = buildFlame(arm);
  body.add(arm);
  return { arm, ...fire };
}

function buildOpenArm(body, m, flash) {
  const arm = new Group();
  arm.position.set(SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const path = [[0, 0, 0], [0.22, -0.45, 0.15], [0.3, -0.85, 0.4], [0.28, -1.05, 0.6]];
  buildSleeve(arm, m, flash, path);
  vertexMesh(arm, handParts([0.28, -1.05, 0.62], 1, 4), { baseColor: COLORS.skin, flat: false }, null).castShadow = false;
  const palmFire = vertexMesh(arm, [{ geo: new ConeGeometry(0.11, 0.3, 7), x: 0.3, y: -0.82, z: 0.82, color: COLORS.fire }], { baseColor: COLORS.fire, emissive: COLORS.fireGlow, emissiveIntensity: 1.55, flat: false }, null);
  palmFire.castShadow = false;
  const halo = glowSprite(COLORS.fire, 0.55);
  halo.position.set(0.3, -0.8, 0.84);
  arm.add(halo);
  body.add(arm);
  return arm;
}

function buildTotems(body, m, orbitals) {
  const block = (i) => [
    { geo: jitter(new CylinderGeometry(TOTEM.size * 0.55, TOTEM.size * 0.65, 0.5, 6, 2), 0.015, 20 + i), x: 0, y: 0, z: 0, color: COLORS.wood },
    { geo: new TorusGeometry(TOTEM.size * 0.6, 0.03, 4, 8), x: 0, y: 0.14, z: 0, rx: Math.PI / 2, color: COLORS.gold },
    { geo: new TorusGeometry(TOTEM.size * 0.6, 0.03, 4, 8), x: 0, y: -0.14, z: 0, rx: Math.PI / 2, color: COLORS.gold },
    { geo: new ConeGeometry(0.05, 0.12, 4), x: 0, y: 0.02, z: TOTEM.size * 0.6, rx: Math.PI / 2, color: COLORS.fireHot },
  ];
  for (let i = 0; i < TOTEM.count; i += 1) {
    const angle = (i / TOTEM.count) * FULL_TURN;
    const totem = mergedMesh(block(i), { flat: false, roughness: 0.6 });
    totem.position.set(Math.cos(angle) * TOTEM.orbit, 1.65, Math.sin(angle) * TOTEM.orbit);
    totem.userData.orbitAngle = angle;
    totem.userData.orbitRadius = TOTEM.orbit;
    addDetail(totem, new ConeGeometry(0.11, 0.3, 7), m.fire, 0, 0.4, 0);
    const halo = glowSprite(COLORS.fire, TOTEM.halo);
    halo.position.y = 0.45;
    totem.add(halo);
    body.add(totem);
    orbitals.push(totem);
  }
}

// Pure function of t: the headdress sways and the brazier flame and its halo flicker. The battle loop owns the
// body, the arms and the totems, so only the feather group, the flame group and the halo are touched.
function makeIdle(feathers, fire) {
  return (t) => {
    feathers.rotation.z = Math.sin(t * FEATHERS.sway) * FEATHERS.swayAmp;
    feathers.rotation.x = Math.sin(t * FEATHERS.sway * 0.7 + 1) * FEATHERS.swayAmp;
    const flicker = 1 + Math.sin(t * FLAME.speed) * FLAME.amount;
    fire.flame.scale.set(1 + Math.sin(t * FLAME.speedSide) * FLAME.amount * 0.5, flicker, 1);
    const halo = FLAME.halo * flicker;
    fire.halo.scale.set(halo, halo, 1);
  };
}

export function buildFlameShaman(body, flashMeshes, orbitals) {
  const m = materials();
  buildRobes(body, m, flashMeshes);
  buildBeads(body);
  buildHead(body, m, flashMeshes);
  const feathers = buildFeathers(body);
  const staff = buildStaffArm(body, m, flashMeshes);
  const leftArm = buildOpenArm(body, m, flashMeshes);
  buildTotems(body, m, orbitals);
  return { leftArm, rightArm: staff.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(feathers, staff) };
}
