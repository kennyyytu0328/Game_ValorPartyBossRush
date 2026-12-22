// The trapped jaguar of stage 7-3: the swamp jaguar hero (built by the same body helper the hero uses) lying on its side
// mid-left in the arena, wrapped in thorny vines and pinned to a raft of logs, inside a ring of low mist. It is static: no
// flash meshes, no idle, and nothing in it casts a shadow, so it only adds draw calls, never shadow casters.
import { ConeGeometry, CylinderGeometry, Group, TorusGeometry } from '../vendor/three-slim.js';
import { glowSprite, tube } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { buildJaguarBody } from '../hero-quadruped.js';
import { heroMaterials } from '../hero-model.js';
import { HERO_STYLE } from '../hero-styles.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

const HALF_PI = Math.PI / 2;
const LYING_TILT = HALF_PI * 0.94; // on its side, a little rolled back
const LYING_LIFT = 0.5; // half the body's thickness once it lies down
const LYING_SHIFT = 0.5; // the rolled body's centre sits this far from its feet line
const FACING = 1.15; // the heading of the head, so the cat lies across the camera's view
const COAT_RING_Z = [-0.56, -0.3, -0.04, 0.2]; // over the body only, so the face stays clear
const COAT_RING_Y = 0.62;
const COAT_RING_RADIUS = 0.47;
const COAT_RING_TUBE = 0.034;
const COAT_THORNS = 7;
const GROUND_VINES = 6;
const GROUND_TURN = 0.95; // leaves a gap between two vines where the head lies
const GROUND_REACH = 2.1;
const GROUND_END = -0.3; // under the water round the raft
const RAFT = { logs: 7, length: 3.5, radius: 0.2, y: -0.12 };
const GROUND_ROOT = [0.35, 0.6];
const VINE_TUBE = 0.05;
const THORN = { radius: 0.045, length: 0.22, sides: 4 };
const MIST_COUNT = 8;
const MIST_RADIUS = 2.7;
const MIST_SIZE = { width: 3.2, height: 1.3 };
const MIST_OPACITY = 0.3;
const MIST_HEIGHT = 0.5;
const MIST_BOB = 0.06;
const MIST_DRIFT = 0.5;
const VINE_DARKEN = 0.55;
const VINE_PALE = 0.1;
const THORN_PALE = 0.55;
const MIST_TINT = 0.3;

const thornOn = (x, y, z, heading, tilt, colour, rand) => ({
  geo: new ConeGeometry(THORN.radius, THORN.length, THORN.sides), x, y, z, ry: heading, rx: tilt + vary(rand, 0.2), color: colour,
});

// Rings of thorny vine round the lying cat's torso, in the cat's own frame (standing, +z forward, y up).
function coatParts(colours, rand) {
  return COAT_RING_Z.flatMap((z) => {
    const ring = { geo: new TorusGeometry(COAT_RING_RADIUS, COAT_RING_TUBE, 4, 12), x: 0, y: COAT_RING_Y, z, gradient: [colours.vine, colours.vineTop] };
    const thorns = Array.from({ length: COAT_THORNS }, (_, i) => {
      const angle = (i / COAT_THORNS) * TAU + vary(rand, 0.2);
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      // A cone stands along +y; rolling it about z turns it to point out from the ring.
      return {
        geo: new ConeGeometry(THORN.radius, THORN.length, THORN.sides), x: dx * COAT_RING_RADIUS, y: COAT_RING_Y + dy * COAT_RING_RADIUS, z, rz: angle - HALF_PI, color: colours.thorn,
      };
    });
    return [ring, ...thorns];
  });
}

// Vines from the cat's flank down into the water, each studded with thorns, in the prop's frame.
function groundParts(colours, rand) {
  return Array.from({ length: GROUND_VINES }, (_, i) => {
    const angle = GROUND_TURN + (i / GROUND_VINES) * TAU + vary(rand, 0.25);
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const reach = GROUND_REACH * (0.8 + rand() * 0.4);
    const path = [[dx * GROUND_ROOT[0], GROUND_ROOT[1], dz * GROUND_ROOT[0]], [dx * reach * 0.55, 0.85, dz * reach * 0.55], [dx * reach, GROUND_END, dz * reach]];
    const thorns = [0.35, 0.65].map((u) => thornOn(dx * reach * u, 0.7 * (1 - u) + 0.1, dz * reach * u, angle, 0.5, colours.thorn, rand));
    return [{ geo: tube(path, VINE_TUBE, { tubular: 8, radial: 4, endScale: 0.5 }), x: 0, z: 0, gradient: [colours.vine, colours.vineTop] }, ...thorns];
  }).flat();
}

// A raft of old logs under the cat, in the prop's frame.
function raftParts(colours, rand) {
  return Array.from({ length: RAFT.logs }, (_, i) => ({
    geo: new CylinderGeometry(RAFT.radius, RAFT.radius * 0.9, RAFT.length * (0.85 + rand() * 0.25), 7), x: vary(rand, 0.15), y: RAFT.y, z: (i - (RAFT.logs - 1) / 2) * RAFT.radius * 1.95, rz: HALF_PI, ry: vary(rand, 0.05), color: mixHex(colours.log, BLACK, rand() * 0.35),
  }));
}

// The cat on its side: `facing` turns it on the spot, `pose` rolls it over; the body is in `coat`, the vines go in `pose` too.
function lyingCat() {
  const facing = new Group();
  const pose = new Group();
  const coat = new Group();
  facing.add(pose);
  pose.add(coat);
  buildJaguarBody(coat, heroMaterials(HERO_STYLE['swamp-jaguar']));
  coat.traverse((node) => { if (node.isMesh) node.castShadow = false; });
  coat.userData.heroCoat = true; // the hero's own colours, not the recipe's (see recipe-colour-source.test.js)
  facing.rotation.set(0, FACING, 0);
  pose.rotation.z = LYING_TILT;
  pose.position.set(LYING_SHIFT, LYING_LIFT, 0);
  return { facing, pose };
}

function mistRing(tint, [x, z, scale], anim) {
  const mist = new Group();
  for (let i = 0; i < MIST_COUNT; i += 1) {
    const angle = (i / MIST_COUNT) * TAU;
    const wisp = glowSprite(tint, MIST_SIZE.width * scale);
    wisp.scale.set(MIST_SIZE.width * scale, MIST_SIZE.height * scale, 1);
    wisp.material.opacity = MIST_OPACITY;
    wisp.position.set(x + Math.cos(angle) * MIST_RADIUS * scale, MIST_HEIGHT * scale, z + Math.sin(angle) * MIST_RADIUS * scale);
    mist.add(wisp);
  }
  anim.floaters.push({ object: mist, baseY: 0, phase: x + z, bob: MIST_BOB, drift: MIST_DRIFT });
  return mist;
}

export function addTrappedJaguar(root, params, anim, recipe) {
  const green = mixHex(recipe.secondaryA, recipe.dominant, 0.4);
  const colours = {
    vine: mixHex(green, BLACK, VINE_DARKEN), vineTop: mixHex(green, WHITE, VINE_PALE), thorn: mixHex(recipe.dominant, WHITE, THORN_PALE), log: mixHex(recipe.dominant, WHITE, 0.08),
  };
  const tint = mixHex(mixHex(recipe.secondaryA, recipe.accent, MIST_TINT), WHITE, 0.15);
  params.spots.forEach((spot) => {
    const [x, z, scale = 1] = spot;
    const rand = propRand('trappedJaguar', { spots: [spot] });
    const { facing, pose } = lyingCat();
    const coat = cachedBuild(recipe, keyOf('trappedJaguar:coat', { spot }), () => mergeParts(coatParts(colours, rand)));
    const ground = cachedBuild(recipe, keyOf('trappedJaguar:ground', { spot }), () => mergeParts([...groundParts(colours, rand), ...raftParts(colours, rand)]));
    pose.add(mergedMesh(coat, { cast: false, roughness: 0.9 }));
    const group = new Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    group.add(facing);
    group.add(mergedMesh(ground, { cast: false, roughness: 0.9 }));
    root.add(group);
    root.add(mistRing(tint, spot, anim));
  });
}
