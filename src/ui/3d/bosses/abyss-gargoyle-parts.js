// Abyss Gargoyle (4-1), pillar and wings: the broken stone column it crouches on, with violet light in its
// cracks, and the two folded bat wings (leathery web between thick bones, scalloped edge, claws at the wrists).
import { BoxGeometry, ConeGeometry, DodecahedronGeometry, DoubleSide, Group } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { batWingBones, batWingWeb, jitter, lathe, radiusAt, vertexMesh } from '../model-kit.js';
import { seededRand } from '../textures/core.js';

export const GARGOYLE_COLORS = {
  stone: 0x7a5cb8, stoneDark: 0x3a2468, stoneDeep: 0x1e1233, claw: 0xd9c6f5, glow: 0xd946ef, glowDeep: 0xa21caf,
  webNear: 0x1a0d33, webFar: 0x5b2d9e, webEdge: 0x2a1650, webBase: 0x4a2486, bone: 0x2a1650, horn: 0x1e1233,
};
const C = GARGOYLE_COLORS;
const FULL_TURN = Math.PI * 2;
const SEED = { pillar: 61, rubble: 67 };

// Top of the pillar stump, and where it stands (it sits slightly behind the body's centre).
export const PILLAR = { z: -0.1, top: 1.1 };
const PILLAR_PROFILE = [[0, 0], [1.5, 0], [1.5, 0.18], [1.15, 0.28], [0.98, 0.45], [0.95, 0.8], [1.05, 0.95], [1.14, PILLAR.top], [0, PILLAR.top]];
const PILLAR_SEGMENTS = 10;
const SHARDS = { count: 9, rim: 1.05, baseHeight: 0.14, backHeight: 0.55, radius: 0.22 };
const CRACKS = [[0.35, 0.55, 0.62], [-0.55, 0.62, 0.55], [1.25, 0.5, 0.5], [-1.45, 0.7, 0.45], [2.5, 0.55, 0.55], [-2.55, 0.6, 0.5]];
const CRACK = { width: 0.05, tilt: 0.22, lift: 0.025 };
const RUBBLE = { count: 6, orbit: 1.95, size: 0.24 };

// Wing outline in the wing plane (x outward, y up): the arched wrist is the peak, the fingers hang down and
// outward, and the web is scalloped between the finger tips.
const WING_SHAPE = {
  outline: [[0.2, -1.4], [0.95, -1.95], [1.55, -1.3], [2.15, -1.7], [2.3, -0.95], [2.95, -0.85], [2.55, -0.1], [3.05, 0.5], [1.55, 1.45], [0.7, 0.9], [0, 0]],
  armBones: [[0, 0, 0], [0.7, 0.9, -0.1], [1.55, 1.45, -0.2]],
  fingerTips: [[3.05, 0.5], [2.95, -0.85], [2.15, -1.7], [0.95, -1.95]],
};
const WEB = { edgeSteps: 3, curveSteps: 6, rings: 4, boneSpan: 0.6, billow: 0.28, edgeDarken: 0.45, cup: 0.9 };
const WEB_COLOURS = { near: C.webNear, far: C.webFar, edge: C.webEdge };
const BONE_RADIUS = { arm: 0.17, finger: 0.08 };
export const WING = { x: 0.6, y: 2.78, z: -0.3, sweep: 0.62, lean: 0.3, scale: 0.75 };

const SHARD_TILT = 0.12;

function pillarMaterial(stone) {
  return mat(0xffffff, { map: stone, roughness: 0.9, metalness: 0.08, emissive: C.stoneDeep, emissiveIntensity: 0.2 });
}

// A ring of broken edges around the top: low in front, tall at the back.
function shardParts(rand) {
  return Array.from({ length: SHARDS.count }, (_, i) => {
    const angle = (i / SHARDS.count) * FULL_TURN + rand() * 0.2;
    const height = SHARDS.baseHeight + SHARDS.backHeight * Math.max(0, -Math.cos(angle)) * (0.55 + rand() * 0.45);
    return {
      geo: new ConeGeometry(SHARDS.radius * (0.8 + rand() * 0.5), height, 4), x: Math.sin(angle) * SHARDS.rim, y: PILLAR.top + height / 2 - 0.04,
      z: PILLAR.z + Math.cos(angle) * SHARDS.rim, rx: (rand() - 0.5) * SHARD_TILT * 2, ry: angle, color: i % 2 === 0 ? C.stoneDark : C.stone,
    };
  });
}

function crackParts() {
  return CRACKS.map(([angle, y, length], i) => {
    const r = radiusAt(PILLAR_PROFILE, y) + CRACK.lift;
    return {
      geo: new BoxGeometry(CRACK.width, length, CRACK.width), x: Math.sin(angle) * r, y, z: PILLAR.z + Math.cos(angle) * r, ry: angle, rz: (i % 2 === 0 ? 1 : -1) * CRACK.tilt, color: C.glow,
    };
  });
}

// Pillar stump, broken rim, glowing cracks and a few fallen stones. Returns the glow halo anchor for the caller.
export function buildPillar(body, stoneMap) {
  const material = pillarMaterial(stoneMap);
  addPart(body, jitter(lathe(PILLAR_PROFILE, PILLAR_SEGMENTS), 0.03, SEED.pillar), material, 0, 0, PILLAR.z);
  const rand = seededRand(SEED.rubble);
  vertexMesh(body, shardParts(rand), { baseColor: C.stoneDark, flat: true, roughness: 0.9 }, null);
  const cracks = vertexMesh(body, crackParts(), { baseColor: C.glow, emissive: C.glow, emissiveIntensity: 1.5, roughness: 0.3, flat: true }, null);
  cracks.castShadow = false;
  for (let i = 0; i < RUBBLE.count; i += 1) {
    const angle = (i / RUBBLE.count) * FULL_TURN + 0.4;
    const size = RUBBLE.size * (0.7 + rand() * 0.6);
    const stone = addDetail(body, new DodecahedronGeometry(size, 0), material, Math.sin(angle) * RUBBLE.orbit, size * 0.5, PILLAR.z + Math.cos(angle) * RUBBLE.orbit);
    stone.rotation.set(rand() * 2, rand() * 2, 0);
  }
}

// Leathery web, vertex-coloured: dark at the bones, lighter between them, dark at the ragged edge.
function wingMaterial() {
  const material = mat(0xffffff, { roughness: 0.65, metalness: 0, flat: false, emissive: C.glowDeep, emissiveIntensity: 0.22, side: DoubleSide });
  material.vertexColors = true;
  material.userData.baseColor = C.webBase;
  return material;
}

// One folded wing. Its group is not an arm: `idle` flexes it, the battle loop never touches it.
export function buildWing(body, flash, side) {
  const wing = new Group();
  wing.position.set(side * WING.x, WING.y, WING.z);
  wing.rotation.set(WING.lean, side * WING.sweep, 0);
  const frame = new Group();
  frame.scale.setScalar(WING.scale);
  wing.add(frame);
  addPart(frame, batWingWeb(side, WING_SHAPE, WEB, WEB_COLOURS), wingMaterial(), 0, 0, 0, 0, 0, 0, flash).castShadow = false;
  const bones = batWingBones(side, WING_SHAPE, { bone: C.bone, claw: C.claw, armRadius: BONE_RADIUS.arm, fingerRadius: BONE_RADIUS.finger, cup: WEB.cup });
  vertexMesh(frame, bones, { baseColor: C.bone, flat: false, roughness: 0.6 }, flash).castShadow = false;
  body.add(wing);
  return wing;
}
