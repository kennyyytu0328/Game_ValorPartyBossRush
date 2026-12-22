// Abyss Gargoyle (stage 4-1): a pudgy, grumpy stone imp that climbed down from its plinth. Big golden eyes under heavy
// brows, bat ears, curled horns, two fangs that stick up, heavy fists and wings too small for it; violet light glows in its
// cracks and in the gem on its chest. The wings flap in `idle(t)`. Magma Dragon (2-3) is the one with great open wings.
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { EYES, GARGOYLE, GEM, WING, bodyParts, buildArm, buildWing, crackParts, headParts, hornParts, paleParts } from './abyss-gargoyle-parts.js';

// Measured top of the model at rest (the horns); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.2;
const RADIUS = 2.15;
const STRIKE_DIP = 0.55;
const ARM_RAISE = 0.5;
const GEM_HALO = 0.9;
const IDLE = { flap: 1.6, flapAmp: 0.16, flex: 0.8, flexAmp: 0.06 };
const STONE = { baseColor: GARGOYLE.stone, roughness: 0.85, metalness: 0, detail: 'skin', bump: 0.07 };
const PALE = { baseColor: GARGOYLE.belly, roughness: 0.5, metalness: 0 };

export function buildAbyssGargoyle(body, flashMeshes) {
  vertexMesh(body, bodyParts(), STONE, flashMeshes);
  vertexMesh(body, headParts(), STONE, flashMeshes);
  vertexMesh(body, paleParts(), PALE, flashMeshes).castShadow = false;
  vertexMesh(body, hornParts(), { baseColor: GARGOYLE.horn, roughness: 0.4, metalness: 0.1 }, flashMeshes);
  vertexMesh(body, crackParts(), { baseColor: GARGOYLE.glow, emissive: GARGOYLE.glow, emissiveIntensity: 1.2, roughness: 0.3 }, null).castShadow = false;
  haloAt(body, GARGOYLE.glow, GEM_HALO, [GEM.at[0], GEM.at[1], GEM.at[2] + 0.1]);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: GARGOYLE.iris, lid: GARGOYLE.shade, lidDrop: 0.18, tilt: -side * 0.28, glow: 0.4, pitch: 0.05, yaw: side * 0.18,
  }));
  const wings = [-1, 1].map((side) => buildWing(body, flashMeshes, side));
  const looks = { stone: STONE, pale: PALE };
  const rightArm = buildArm(body, flashMeshes, -1, looks);
  const leftArm = buildArm(body, flashMeshes, 1, looks);
  const idle = (t) => wings.forEach((wing, i) => {
    const side = i ? 1 : -1;
    wing.rotation.z = side * Math.sin(t * IDLE.flap) * IDLE.flapAmp;
    wing.rotation.y = side * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp);
  });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
