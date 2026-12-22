// The sky temple of chapter 5: a round marble terrace above a sea of clouds. Three steps run down from its rim into the
// cloud, a railing with gold balls guards its sides (open towards the party and behind the boss), tall columns rise out
// of the cloud round the back, some joined by beams and some broken, and cloud towers close the view.
// `terrain` = { kind, seed, discRadius, columns: [[x, z, height, broken] ...], beams: [[i, j] ...] }.
import {
  BoxGeometry, CylinderGeometry, LatheGeometry, RingGeometry, SphereGeometry, TorusGeometry, Vector2,
} from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { mergedMesh, mergeParts } from '../merge.js';
import { seededRand } from '../textures.js';
import { cachedBuild, keyOf } from '../props/geometry-cache.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';

const CLOUD = { from: 10, to: 46, rings: 8, sectors: 40, y: -1.7, bump: 0.45, base: -5 };
const PUFFS = { near: 14, from: 15.5, to: 24, far: 11, farFrom: 25, farTo: 35 };
const DRIFT = { speed: 0.05, reach: 0.12 };
const STEP_PROFILE = [[8.55, -0.03], [9.05, -0.03], [9.1, -0.3], [9.8, -0.32], [9.85, -0.62], [10.55, -0.64], [10.6, -0.95], [11.3, -0.97], [11.1, -3.4]];
const RAIL = { radius: 8.3, height: 0.8, back: 0.42, front: 0.42, balusters: 17 };
const COLUMN = { radius: 0.52, foot: -3.4 };
const BASE_DROP = 0.35;

export function marbleColours({ dominant, secondaryA, secondaryB }) {
  return {
    marble: mixHex(dominant, WHITE, 0.15), shade: mixHex(mixHex(dominant, secondaryA, 0.35), BLACK, 0.18), deep: mixHex(mixHex(dominant, secondaryA, 0.5), BLACK, 0.45), gold: secondaryB,
  };
}

// ---------------------------------------------------------------- clouds

function cloudSheet(rand, colours) {
  const ring = new RingGeometry(CLOUD.from, CLOUD.to, CLOUD.sectors, CLOUD.rings).rotateX(-Math.PI / 2);
  const pos = ring.attributes.position;
  const [a, b] = [rand() * TAU, rand() * TAU];
  for (let i = 0; i < pos.count; i += 1) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    pos.setY(i, CLOUD.y + CLOUD.bump * Math.sin(x * 0.55 + a) * Math.cos(z * 0.5 + b));
  }
  ring.computeVertexNormals();
  return { geo: ring, paint: ({ x, y, z }) => mixHex(mixHex(colours.shade, colours.light, (y - CLOUD.y) / CLOUD.bump / 2 + 0.5), colours.far, Math.min(1, Math.max(0, (Math.hypot(x, z) - 16) / 22))) };
}

function puffParts(rand, colours) {
  const puff = (x, y, z, size) => ({ geo: new SphereGeometry(1, 10, 6), x, y, z, sx: size * 1.35, sy: size * 0.72, sz: size, ry: rand() * TAU });
  const near = Array.from({ length: PUFFS.near }, (_, i) => {
    const heading = ((i + rand() * 0.7) / PUFFS.near) * TAU;
    const radius = PUFFS.from + rand() * (PUFFS.to - PUFFS.from);
    const size = 1.5 + rand() * 1.5;
    return { ...puff(Math.cos(heading) * radius, CLOUD.y + 0.1, Math.sin(heading) * radius, size), gradient: [colours.shade, colours.light] };
  });
  const far = Array.from({ length: PUFFS.far }, (_, i) => {
    const heading = Math.PI * (1.04 + (0.92 * (i + 0.5)) / PUFFS.far);
    const radius = PUFFS.farFrom + rand() * (PUFFS.farTo - PUFFS.farFrom);
    const size = 3.4 + rand() * 3.4;
    return { ...puff(Math.cos(heading) * radius, CLOUD.y + rand() * 2.4, Math.sin(heading) * radius, size), gradient: [mixHex(colours.shade, colours.far, 0.45), mixHex(colours.light, colours.far, 0.2)] };
  });
  return [...near, ...far];
}

function addClouds(root, terrain, recipe, anim) {
  const colours = { light: mixHex(recipe.liquidColor, WHITE, 0.8), shade: mixHex(recipe.liquidColor, recipe.skyTop, 0.2), far: recipe.skyHorizon };
  const geometry = cachedBuild(recipe, keyOf('clouds', terrain), () => {
    const rand = seededRand(terrain.seed + 1);
    return mergeParts([cloudSheet(rand, colours), ...puffParts(rand, colours)]);
  });
  const clouds = mergedMesh(geometry, { flat: false, roughness: 1, emissive: recipe.liquidColor, emissiveIntensity: 0.26 });
  clouds.userData.part = 'clouds';
  root.add(clouds);
  anim.tickers.push((t) => { clouds.rotation.y = Math.sin(t * DRIFT.speed) * DRIFT.reach; });
}

// ---------------------------------------------------------------- steps and railing

// The two railed arcs, as [from, to] headings from +x through +z: the right side and the left side.
const railArcs = () => [[-Math.PI / 2 + RAIL.back, RAIL.front], [Math.PI - RAIL.front, (Math.PI * 3) / 2 - RAIL.back]];

function railParts(colours) {
  const at = (heading) => ({ x: Math.cos(heading) * RAIL.radius, z: Math.sin(heading) * RAIL.radius });
  return railArcs().flatMap(([from, to]) => {
    // A torus turns from +x through +y; laid flat by +90 degrees it runs from +x through +z.
    const bar = (y, tube) => ({ geo: new TorusGeometry(RAIL.radius, tube, 4, 20, to - from).rotateX(Math.PI / 2), y, ry: -from, color: colours.marble });
    const balusters = Array.from({ length: RAIL.balusters }, (_, i) => from + ((i + 0.5) / RAIL.balusters) * (to - from)).map((heading) => ({
      geo: new LatheGeometry([[0.07, 0], [0.12, 0.22], [0.06, 0.5], [0.09, RAIL.height]].map(([r, y]) => new Vector2(r, y)), 6), ...at(heading), gradient: [colours.shade, colours.marble],
    }));
    const posts = [from, (from + to) / 2, to].flatMap((heading) => [
      { geo: new BoxGeometry(0.42, 1.0, 0.42), ...at(heading), y: 0.5, ry: -heading, gradient: [colours.shade, colours.marble] },
      { geo: new SphereGeometry(0.2, 8, 5), ...at(heading), y: 1.16, color: colours.gold },
    ]);
    return [bar(0.1, 0.1), bar(RAIL.height, 0.11), ...balusters, ...posts];
  });
}

const stepPart = (colours) => ({
  geo: new LatheGeometry(STEP_PROFILE.map(([r, y]) => new Vector2(r, y)).reverse(), 56),
  paint: ({ y }) => (y < -1.2 ? colours.deep : mixHex(colours.marble, colours.shade, Math.min(1, -y * 0.8))),
});

// ---------------------------------------------------------------- columns

function columnParts(rand, [x, z, height, broken = false], colours) {
  const { radius, foot } = COLUMN;
  const drum = (from, to, low, high, segs, extra) => ({ geo: new CylinderGeometry(high, low, to - from, segs), x, y: (from + to) / 2, z, ...extra });
  const shaft = {
    geo: new CylinderGeometry(radius * 0.84, radius, height - 0.3, 20, broken ? 3 : 1), x, y: 0.3 + (height - 0.3) / 2, z,
    paint: (p) => mixHex(mixHex(colours.shade, colours.marble, Math.min(1, p.y / height + 0.3)), colours.deep, Math.round(Math.atan2(p.z - z, p.x - x) / (TAU / 20)) % 2 ? 0.22 : 0),
  };
  const base = [drum(foot, 0, radius * 1.9, radius * 1.7, 10, { gradient: [colours.deep, colours.shade] }), drum(0, BASE_DROP, radius * 1.5, radius * 1.25, 14, { color: colours.marble })];
  if (broken) {
    const chunk = { geo: jitter(new CylinderGeometry(radius * 0.8, radius * 0.86, 0.9, 10), 0.08, Math.floor(rand() * SEED_RANGE)), x: x + 0.1, y: height + 0.75, z, rz: 0.35, rx: 0.2, gradient: [colours.shade, colours.marble] };
    return [...base, { ...shaft, geo: jitter(shaft.geo, 0.05, Math.floor(rand() * SEED_RANGE)) }, chunk];
  }
  return [
    ...base, shaft, drum(height, height + 0.12, radius * 0.95, radius * 1.05, 14, { color: colours.gold }), drum(height + 0.12, height + 0.42, radius * 0.95, radius * 1.45, 14, { color: colours.marble }),
    { geo: new BoxGeometry(radius * 3.1, 0.22, radius * 3.1), x, y: height + 0.53, z, color: colours.marble },
  ];
}

function beamParts(a, b, colours) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const [length, y] = [Math.hypot(dx, dz) + 1.5, Math.min(a[2], b[2]) + 0.64];
  const place = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ry: -Math.atan2(dz, dx) };
  return [
    { geo: new BoxGeometry(length, 0.55, 1.05), ...place, y: y + 0.28, gradient: [colours.shade, colours.marble] },
    { geo: new BoxGeometry(length + 0.3, 0.2, 1.35), ...place, y: y + 0.65, color: colours.marble }, { geo: new BoxGeometry(length + 0.02, 0.12, 1.1), ...place, y: y + 0.3, color: colours.gold },
  ];
}

export function buildTerrace(root, terrain, recipe, anim) {
  const colours = marbleColours(recipe);
  addClouds(root, terrain, recipe, anim);
  const steps = mergedMesh(cachedBuild(recipe, keyOf('steps', terrain), () => mergeParts([stepPart(colours), ...railParts(colours)])), { cast: true, roughness: 0.55 });
  steps.userData.part = 'steps';
  const columns = mergedMesh(cachedBuild(recipe, keyOf('columns', terrain), () => {
    const rand = seededRand(terrain.seed);
    const { columns: spots, beams = [] } = terrain;
    return mergeParts([...spots.flatMap((spot) => columnParts(rand, spot, colours)), ...beams.flatMap(([i, j]) => beamParts(spots[i], spots[j], colours))]);
  }), { cast: true, roughness: 0.6 });
  columns.userData.part = 'columns';
  root.add(steps, columns);
}
