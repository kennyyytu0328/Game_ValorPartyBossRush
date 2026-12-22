// Lava Colossus (stage 2-1): a chubby furnace golem of overlapping basalt plates. Lava shows between the plates and behind the
// bars of the furnace in its belly; big eyes glare out of a dark visor over an under-bite, its shoulders carry horns, and two
// chimneys on its back puff smoke in `idle(t)`.
import { SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { CHIMNEY, COLOSSUS, EYES, FURNACE, bodyParts, buildArm, headParts, lavaParts, trimParts, visorPart } from './lava-colossus-parts.js';

// Measured top of the model at rest (the ridge of the helmet); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.45;
const RADIUS = 2.0;
const STRIKE_DIP = 0.5;
const ARM_RAISE = 0.6;
const FURNACE_HALO = 1.5;
const SMOKE = { puffs: 2, size: 0.2, rise: 0.36, cycle: 2.2, start: 0.1 };
const STONE = { baseColor: COLOSSUS.stone, roughness: 0.8, metalness: 0, detail: 'skin', bump: 0.08 };
const TRIM = { baseColor: COLOSSUS.gold, roughness: 0.35, metalness: 0.35 };
const LAVA = { baseColor: COLOSSUS.lava, roughness: 0.6, metalness: 0, emissive: COLOSSUS.glow, emissiveIntensity: 1.1 };

function buildSmoke(body) {
  const material = mat(COLOSSUS.smoke, { roughness: 1, metalness: 0, flat: false, transparent: true, opacity: 0.55 });
  return [-1, 1].flatMap((side) => Array.from({ length: SMOKE.puffs }, (_, i) => {
    const puff = hideOnDeath(addDetail(body, new SphereGeometry(SMOKE.size, 9, 7), material, side * CHIMNEY.x, CHIMNEY.top, CHIMNEY.z));
    puff.userData.phase = i / SMOKE.puffs + (side > 0 ? 0.23 : 0);
    puff.scale.setScalar(SMOKE.start);
    return puff;
  }));
}

export function buildLavaColossus(body, flashMeshes) {
  vertexMesh(body, lavaParts(), LAVA, null).castShadow = false;
  vertexMesh(body, bodyParts(), STONE, flashMeshes);
  vertexMesh(body, [visorPart()], { baseColor: COLOSSUS.visor, roughness: 0.9, metalness: 0 }, flashMeshes);
  vertexMesh(body, headParts(), STONE, flashMeshes);
  vertexMesh(body, trimParts(), TRIM, null).castShadow = false;
  haloAt(body, COLOSSUS.lava, FURNACE_HALO, [0, FURNACE.y, FURNACE.z + 0.15]);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: COLOSSUS.iris, lid: COLOSSUS.shade, lidDrop: 0.2, tilt: -side * 0.3, glow: 0.5, pitch: 0.05, yaw: side * 0.2,
  }));
  const puffs = buildSmoke(body);
  const looks = { stone: STONE, trim: TRIM, lava: LAVA };
  const rightArm = buildArm(body, flashMeshes, -1, looks);
  const leftArm = buildArm(body, flashMeshes, 1, looks);
  const idle = (t) => puffs.forEach((puff) => {
    const life = (t / SMOKE.cycle + puff.userData.phase) % 1;
    puff.position.y = CHIMNEY.top + life * SMOKE.rise;
    puff.scale.setScalar(SMOKE.start + Math.sin(life * Math.PI) * (1 - SMOKE.start));
  });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
