// Void Mage (stage 4-3): a floating hooded sorcerer. Flared collar, faceless hood with star eyes,
// hanging sleeves with claw hands, a staff topped by a caged void star, a ring of rune tablets and a
// hem that frays into void wisps. Everything that moves on its own is driven by `idle(t)`.
import { BackSide, Group, LatheGeometry, SphereGeometry, Vector2 } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { glowSprite, jitter, membrane, tube } from '../model-kit.js';
import { mergedMesh } from '../props/merge.js';
import { createSkinTexture } from '../textures.js';
import {
  GOLD, HALO, HOVER, LILAC, MODEL_SCALE, RADIUS, addOrbs, buildArms, buildRing, buildWisps, goldMesh, hideOnDeath,
} from './void-mage-parts.js';

const HEAD_HEIGHT = 5.2;
const FULL_TURN = Math.PI * 2;

const ROBE_VIOLET = 0x3a1a8c;
const VOID_BLACK = 0x05020d;
const ORB_PINK = 0xe6b0f7;
const TEAL_TOP = '#12a39a';
const TEAL_BOTTOM = '#0a4a6e';
const STAR_DUST = '#fff3c4';
const STAR_UV_SCALE = 3;

const SEG = { robe: 32, collar: 24, hood: 22, hand: 8 };
const FOLDS = 7;
const FOLD_DEPTH = 0.07;
const HEM_TEETH = 9;
const HEM_DROP = 0.3;
const HEM_RAGGED_BAND = 0.5;

// [y, radius] of the robe, hem first.
const ROBE_PROFILE = [[HOVER, 1.45], [1.2, 1.4], [1.8, 1.15], [2.3, 0.88], [2.8, 0.82], [3.15, 1.0], [3.4, 0.95], [3.7, 0.55]];
const COLLAR_PROFILE = [[0.8, 3.4], [0.9, 3.65], [1.03, 3.95], [1.18, 4.22], [1.32, 4.45]];
const COLLAR_OPEN = 0.75;
const COLLAR_SPIKE = 0.8;
const COLLAR_SPIKES = 3;
const COLLAR_BAND_TOP = 3.95;
const HOOD_PROFILE = [[0.64, 3.5], [0.72, 3.8], [0.74, 4.15], [0.66, 4.55], [0.5, 4.85], [0.3, 5.03], [0.12, 5.15], [0, HEAD_HEIGHT]];
const HOOD_OPEN = 0.95;
const HOOD_BEND_FROM = 4.5;
const HOOD_BEND = 0.22;
const FACE_Y = 4.3;
const EYE_Y = 4.36;
const EYE_X = 0.21;
const EYE_Z = 0.5;
const EYE_TILT = 0.3;
const TRIM_RADIUS = 0.045;

const SEED = { hood: 83, robe: 97 };
const IDLE = { bob: 1.7, bobAmp: 0.05, yaw: 0.6, yawAmp: 0.05, roll: 0.9, rollAmp: 0.02, ring: 0.7, wisp: 0.8, wispAmp: 0.14, wispStretch: 0.07, star: 1.3, pulse: 2.6, pulseAmp: 0.08 };

const triangular = (turns) => Math.abs(((turns % 1) + 1) % 1 * 2 - 1);
const angleOf = (x, z) => Math.atan2(x, z);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function robeRadius(y) {
  for (let i = 1; i < ROBE_PROFILE.length; i += 1) {
    const [y0, r0] = ROBE_PROFILE[i - 1];
    const [y1, r1] = ROBE_PROFILE[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return ROBE_PROFILE[ROBE_PROFILE.length - 1][1];
}

// Copy of a geometry with every vertex moved by fn(x, y, z) -> [x, y, z].
function reshape(geometry, fn) {
  const geo = geometry.clone();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const [x, y, z] = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function scaleUv(geometry, k) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k);
  return geometry;
}

function arcLathe(points, segments, open) {
  return new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments, open, FULL_TURN - open * 2);
}

function materials() {
  const robeTex = createSkinTexture({ top: '#6a34d8', bottom: '#1c0b45', pattern: 'none', seed: 4 });
  const starTex = createSkinTexture({ top: TEAL_TOP, bottom: TEAL_BOTTOM, pattern: 'spots', patternColor: STAR_DUST, seed: 9 });
  const glow = (color, intensity) => mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.25 });
  return {
    robe: mat(0xffffff, { map: robeTex, roughness: 0.8, metalness: 0.05, emissive: ROBE_VIOLET, emissiveIntensity: 0.5 }),
    lining: mat(0xffffff, { map: starTex, roughness: 0.7, metalness: 0, emissive: 0x0d6a70, emissiveIntensity: 0.55, side: BackSide }),
    tabard: mat(0xffffff, { map: starTex, roughness: 0.7, metalness: 0, emissive: 0x0d6a70, emissiveIntensity: 0.55 }),
    hoodIn: mat(VOID_BLACK, { roughness: 1, metalness: 0, side: BackSide }),
    void: mat(VOID_BLACK, { roughness: 1, metalness: 0 }),
    wood: mat(0x1b0b33, { roughness: 0.6, metalness: 0.3, emissive: 0x3b0764, emissiveIntensity: 0.4 }),
    star: glow(LILAC, 1.8),
    orb: glow(ORB_PINK, 1.0),
  };
}


function trimTube(points, radius = TRIM_RADIUS) {
  return { geo: tube(points, radius, { tubular: Math.max(8, points.length * 2), radial: 5 }), color: GOLD };
}

// ---- robe, collar, hood -----------------------------------------------------------------------------

function robeGeometry() {
  const profile = ROBE_PROFILE.map(([y, r]) => [r, y]);
  const base = jitter(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), SEG.robe), 0.025, SEED.robe);
  return reshape(base, (x, y, z) => {
    const theta = angleOf(x, z);
    const folds = clamp01((2.7 - y) / 1.9);
    const s = 1 + FOLD_DEPTH * folds * Math.sin(FOLDS * theta);
    const ragged = clamp01(1 - (y - HOVER) / HEM_RAGGED_BAND);
    const drop = HEM_DROP * ragged * (1 - triangular((theta * HEM_TEETH) / FULL_TURN));
    return [x * s, y - drop, z * s];
  });
}

function addRobe(inner, m, flash, gold) {
  addPart(inner, robeGeometry(), m.robe, 0, 0, 0, 0, 0, 0, flash);
  const band = (y, height) => ({
    geo: new LatheGeometry([[robeRadius(y) + 0.03, y], [robeRadius(y + height) + 0.03, y + height]].map(([r, v]) => new Vector2(r, v)), SEG.robe),
    color: GOLD,
  });
  gold.push(band(2.2, 0.16), band(HOVER + 0.4, 0.1));
  // Hanging front panel: teal starfield lining, trimmed in gold along both edges.
  const top = 3.05;
  const outline = [[-0.3, 0], [0.3, 0], [0.5, -2.0], [0.4, -2.15], [0.25, -2.0], [0.12, -2.28], [0, -2.0], [-0.12, -2.28], [-0.25, -2.0], [-0.4, -2.15], [-0.5, -2.0]];
  const panel = scaleUv(reshape(membrane(outline, 0.05), (x, y, z) => [x, y, z - 0.35 * x * x]), STAR_UV_SCALE);
  const tilt = -Math.atan((robeRadius(HOVER + 0.2) - robeRadius(top)) / (top - HOVER - 0.2));
  const z = robeRadius(top) + 0.04;
  addPart(inner, panel, m.tabard, 0, top, z, tilt, 0, 0, flash);
  for (const side of [-1, 1]) {
    const edge = [[0.3, 0], [0.4, -1.0], [0.5, -2.0]].map(([x, y]) => [side * x, top + y * Math.cos(tilt), z + 0.04 + y * Math.sin(tilt)]);
    gold.push(trimTube(edge, 0.035));
  }
}

function spike(theta) {
  const back = 0.5 - 0.5 * Math.cos(theta);
  return (0.4 + 0.6 * back) * (0.55 + 0.45 * Math.cos(COLLAR_SPIKES * 2 * theta)) ** 1.5;
}

function addCollar(inner, m, flash, gold) {
  const top = COLLAR_PROFILE[COLLAR_PROFILE.length - 1];
  const shell = reshape(arcLathe(COLLAR_PROFILE, SEG.collar, COLLAR_OPEN), (x, y, z) => {
    const w = clamp01((y - COLLAR_BAND_TOP) / (top[1] - COLLAR_BAND_TOP));
    return [x, y + COLLAR_SPIKE * w * spike(angleOf(x, z)), z];
  });
  addPart(inner, shell, m.robe, 0, 0, 0, 0, 0, 0, flash);
  addPart(inner, scaleUv(shell.clone(), STAR_UV_SCALE), m.lining, 0, 0, 0, 0, 0, 0, flash);
  const rim = [];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const phi = COLLAR_OPEN + ((FULL_TURN - COLLAR_OPEN * 2) * i) / steps;
    const r = top[0] + 0.03;
    rim.push([r * Math.sin(phi), top[1] + COLLAR_SPIKE * spike(phi), r * Math.cos(phi)]);
  }
  gold.push(trimTube(rim, 0.05));
}

function bendTip(y, z) {
  return y > HOOD_BEND_FROM ? z - HOOD_BEND * ((y - HOOD_BEND_FROM) / (HEAD_HEIGHT - HOOD_BEND_FROM)) ** 2 : z;
}

function addHood(inner, m, flash, gold) {
  const shell = jitter(reshape(arcLathe(HOOD_PROFILE, SEG.hood, HOOD_OPEN), (x, y, z) => [x, y, bendTip(y, z)]), 0.015, SEED.hood);
  addPart(inner, shell, m.robe, 0, 0, 0, 0, 0, 0, flash);
  addDetail(inner, shell, m.hoodIn, 0, 0, 0);
  const face = addDetail(inner, new SphereGeometry(0.52, 14, 10), m.void, 0, FACE_Y, 0.02);
  face.scale.set(0.95, 1.2, 0.85);
  for (const side of [-1, 1]) {
    const edge = HOOD_PROFILE.map(([r, y]) => [side * (r + 0.02) * Math.sin(HOOD_OPEN), y, bendTip(y, (r + 0.02) * Math.cos(HOOD_OPEN))]);
    gold.push(trimTube(edge));
  }
}

function addEyes(inner) {
  const star = membrane([[0, 0.16], [0.045, 0.045], [0.16, 0], [0.045, -0.045], [0, -0.16], [-0.045, -0.045], [-0.16, 0], [-0.045, 0.045]], 0.04);
  const parts = [-1, 1].map((side) => ({ geo: star, x: side * EYE_X, y: EYE_Y, z: EYE_Z, rz: side * EYE_TILT, color: LILAC }));
  const eyes = mergedMesh(parts, { roughness: 0.3, metalness: 0, flat: false, emissive: LILAC, emissiveIntensity: 1.8 });
  inner.add(hideOnDeath(eyes));
  const halos = [-1, 1].map((side) => {
    const halo = hideOnDeath(glowSprite(LILAC, HALO.eye));
    halo.position.set(side * EYE_X, EYE_Y, EYE_Z + 0.06);
    inner.add(halo);
    return halo;
  });
  return halos;
}


// Pure function of t: poses only parts the battle loop does not own (body, arm x-rotation, orbitals).
function makeIdle({ inner, wisps, ring, staff, palm, eyes }) {
  return (t) => {
    inner.position.y = Math.sin(t * IDLE.bob) * IDLE.bobAmp;
    inner.rotation.y = Math.sin(t * IDLE.yaw) * IDLE.yawAmp;
    inner.rotation.z = Math.sin(t * IDLE.roll) * IDLE.rollAmp;
    ring.rotation.y = t * IDLE.ring;
    for (let i = 0; i < wisps.length; i += 1) {
      wisps[i].rotation.y = Math.sin(t * IDLE.wisp + i * 2) * IDLE.wispAmp;
      wisps[i].scale.y = 1 + Math.sin(t * IDLE.wisp * 2.3 + i) * IDLE.wispStretch;
    }
    staff.star.rotation.y = t * IDLE.star;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    staff.halo.scale.set(HALO.staff * pulse, HALO.staff * pulse, 1);
    palm.scale.set(HALO.palm * pulse, HALO.palm * pulse, 1);
    for (let i = 0; i < eyes.length; i += 1) eyes[i].scale.set(HALO.eye * pulse, HALO.eye * pulse, 1);
  };
}

// Arms hang off `body` (the battle loop rotates them), so they are shrunk and moved in by hand.
function shrinkArm(arm) {
  arm.position.multiplyScalar(MODEL_SCALE);
  arm.scale.setScalar(MODEL_SCALE);
}

export function buildVoidMage(body, flashMeshes, orbitals) {
  const m = materials();
  const inner = new Group();
  inner.scale.setScalar(MODEL_SCALE);
  body.add(inner);
  const gold = [];
  addRobe(inner, m, flashMeshes, gold);
  addCollar(inner, m, flashMeshes, gold);
  addHood(inner, m, flashMeshes, gold);
  inner.add(goldMesh(gold));
  const eyes = addEyes(inner);
  const wisps = buildWisps(inner, robeRadius(HOVER));
  const ring = buildRing(inner);
  addOrbs(body, m, orbitals);
  const { leftArm, rightArm, staff, palm } = buildArms(body, m, flashMeshes);
  shrinkArm(leftArm);
  shrinkArm(rightArm);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT * MODEL_SCALE, radius: RADIUS, idle: makeIdle({ inner, wisps, ring, staff, palm, eyes }) };
}
