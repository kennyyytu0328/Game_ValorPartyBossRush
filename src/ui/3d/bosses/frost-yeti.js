// Frost Yeti (stage 3-1): a grumpy round ball of white fur with a blue face, huge blue eyes under bushy brows, two tusks that
// stick up out of its grin, curled ram horns of ice, an icicle beard and fists as big as its feet. Three ice shards circle
// it. The beard sways in `idle(t)`.
import { mat } from '../model-parts.js';
import { orbitRing, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { EYES, YETI, buildArm, buildBeard, furParts, hornParts, mouthParts, skinParts } from './frost-yeti-parts.js';

// Measured top of the model at rest (the quiff and the horns); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.45;
const RADIUS = 2.1;
const STRIKE_DIP = 0.6;
const ARM_RAISE = 0.42;
const SHARD = { count: 3, orbit: 3.25, y: 1.65, size: 0.26, halo: 0.55 };
const IDLE = { sway: 1.2, swayAmp: 0.07 };
const FUR = { baseColor: YETI.fur, roughness: 0.95, metalness: 0, emissive: YETI.furShade, emissiveIntensity: 0.1 };
const SKIN = { baseColor: YETI.skin, roughness: 0.6, metalness: 0, detail: 'skin', bump: 0.03 };
const ICE = { baseColor: YETI.ice, roughness: 0.18, metalness: 0.1, emissive: YETI.iceGlow, emissiveIntensity: 0.3 };

export function buildFrostYeti(body, flashMeshes, orbitals) {
  vertexMesh(body, furParts(), FUR, flashMeshes);
  vertexMesh(body, skinParts(), SKIN, flashMeshes);
  vertexMesh(body, mouthParts(), { baseColor: YETI.tusk, roughness: 0.35, metalness: 0 }, null).castShadow = false;
  vertexMesh(body, hornParts(), ICE, null).castShadow = false;
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: YETI.iris, lid: YETI.skinDark, lidDrop: 0.18, tilt: -side * 0.26, glow: 0.35, pitch: 0.04, yaw: side * 0.16,
  }));
  const beard = buildBeard(body, ICE);
  const rightArm = buildArm(body, flashMeshes, -1, FUR, ICE);
  const leftArm = buildArm(body, flashMeshes, 1, FUR, ICE);
  orbitRing(body, orbitals, { ...SHARD, material: mat(YETI.ice, { roughness: 0.2, metalness: 0.1, emissive: YETI.iceGlow, emissiveIntensity: 0.5 }), halo: [YETI.iris, SHARD.halo] });
  const idle = (t) => {
    beard.rotation.z = Math.sin(t * IDLE.sway) * IDLE.swayAmp;
    beard.rotation.x = Math.sin(t * IDLE.sway * 0.7 + 1) * IDLE.swayAmp * 0.6;
  };
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
