// Magma Dragon (stage 2-3): a fat young dragon that sits on its haunches and thinks it owns the mountain. Big green eyes under
// heavy brows, a blunt snout with fangs, swept horns, a glowing belly, spread bat wings and embers that circle it. The jaw
// opens, the tail sways and the wings beat slowly in `idle(t)`. Frost Wyrm (3-3) is the coiled serpent.
import { mat } from '../model-parts.js';
import { orbitRing, vertexMesh } from '../model-kit.js';
import { calmEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { DRAGON, EYES, JAW, WING, bellyParts, bodyParts, buildArm, buildJaw, buildTail, buildWing, headParts, hornParts } from './magma-dragon-parts.js';

// Measured top of the model at rest (the horns); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.5;
const RADIUS = 2.15;
const STRIKE_DIP = 0.45;
const ARM_RAISE = 0.55;
const BELLY_HALO = 1.5;
const EMBERS = { count: 3, orbit: 3.65, y: 1.65, size: 0.2, halo: 0.8 };
const IDLE = { jaw: 1.4, tail: 1.1, tailAmp: 0.18, flap: 1.3, flapAmp: 0.13 };
const SCALE = { baseColor: DRAGON.scale, roughness: 0.6, metalness: 0, detail: 'skin', bump: 0.05 };
const PALE = { baseColor: DRAGON.horn, roughness: 0.45, metalness: 0 };
const GLOW = { baseColor: DRAGON.belly, roughness: 0.5, metalness: 0, emissive: DRAGON.glow, emissiveIntensity: 0.4 };

export function buildMagmaDragon(body, flashMeshes, orbitals) {
  vertexMesh(body, bodyParts(), SCALE, flashMeshes);
  vertexMesh(body, headParts(), SCALE, flashMeshes);
  vertexMesh(body, hornParts(), PALE, flashMeshes);
  vertexMesh(body, bellyParts(), GLOW, flashMeshes).castShadow = false;
  haloAt(body, DRAGON.ember, BELLY_HALO, [0, 1.3, 0.75]);
  [-1, 1].forEach((side) => calmEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: DRAGON.iris, socket: DRAGON.shade, lid: DRAGON.shade, lidDrop: 0.18, tilt: -side * 0.28, glow: 0.1, pitch: 0.05, yaw: side * 0.2,
  }));
  const looks = { scale: SCALE, pale: PALE, glow: GLOW, soft: { baseColor: DRAGON.scale, roughness: 0.5, metalness: 0 } };
  const jaw = buildJaw(body, looks, flashMeshes);
  const tail = buildTail(body, looks, flashMeshes);
  const wings = [-1, 1].map((side) => buildWing(body, flashMeshes, side));
  const rightArm = buildArm(body, flashMeshes, -1, looks);
  const leftArm = buildArm(body, flashMeshes, 1, looks);
  orbitRing(body, orbitals, {
    count: EMBERS.count, orbit: EMBERS.orbit, y: EMBERS.y, size: EMBERS.size, material: mat(DRAGON.ember, { emissive: DRAGON.glow, emissiveIntensity: 1.2, roughness: 0.4 }), halo: [DRAGON.ember, EMBERS.halo],
  });
  const idle = (t) => {
    jaw.rotation.x = JAW.rest + (0.5 + 0.5 * Math.sin(t * IDLE.jaw)) * JAW.open;
    tail.rotation.y = Math.sin(t * IDLE.tail) * IDLE.tailAmp;
    wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * Math.sin(t * IDLE.flap) * IDLE.flapAmp; wing.rotation.y = (i ? 1 : -1) * WING.sweep; });
  };
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
