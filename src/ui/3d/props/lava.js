// Props of the lava fields (chapter 2): clusters of basalt stalagmites. The colour comes from the scene recipe
// role the row names; the cluster shapes come from the spots, so no two scenes grow the same spikes.
import { ConeGeometry } from '../vendor/three-slim.js';
import { jitter } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { createSurfaceTexture } from '../textures.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, vary } from '../merge.js';

const SPIKES_PER_CLUSTER = 5;
const SPIKE_RADIUS = 0.34;
const SPIKE_SIDES = 6;
const SPIKE_SEGMENTS = 2;
const SPIKE_JITTER = 0.07;
const TALL_SPIKE = 2.1;
const SHORT_SPIKE = 0.9;
const SPIKE_SPREAD = 0.55;
const SPIKE_LEAN = 0.16;
const BASALT_LIGHTEN = 0.14;
const SHADE_RANGE = 0.18;

// One cluster: a tall central spike and shorter ones round it, leaning away from the middle.
function clusterParts(rand, [x, z, scale], colour) {
  return Array.from({ length: SPIKES_PER_CLUSTER }, (_, i) => {
    const centre = i === 0;
    const heading = (i / SPIKES_PER_CLUSTER) * TAU + vary(rand, 0.5);
    const reach = centre ? 0 : (0.35 + rand() * SPIKE_SPREAD) * scale;
    const height = (centre ? TALL_SPIKE : SHORT_SPIKE + rand() * (TALL_SPIKE - SHORT_SPIKE) * 0.6) * scale;
    const radius = SPIKE_RADIUS * scale * (centre ? 1.15 : 0.7 + rand() * 0.3);
    const shade = rand() < 0.5 ? WHITE : BLACK;
    return {
      geo: jitter(new ConeGeometry(1, 1, SPIKE_SIDES, SPIKE_SEGMENTS), SPIKE_JITTER, Math.floor(rand() * SEED_RANGE)),
      x: x + Math.cos(heading) * reach, y: height / 2, z: z + Math.sin(heading) * reach,
      sx: radius, sy: height, sz: radius,
      rx: centre ? 0 : Math.sin(heading) * SPIKE_LEAN, rz: centre ? 0 : -Math.cos(heading) * SPIKE_LEAN,
      ry: rand() * TAU,
      color: mixHex(colour, shade, rand() * SHADE_RANGE),
    };
  });
}

export function addStalagmites(root, params, _anim, recipe) {
  if (!recipe) throw new Error('missing appearance: stalagmites need a scene recipe');
  const colour = mixHex(roleColour(recipe, params.color), WHITE, BASALT_LIGHTEN);
  const geometry = cachedBuild(recipe, keyOf('stalagmites', params), () => {
    const rand = propRand('stalagmites', params);
    return mergeParts(params.spots.flatMap((spot) => clusterParts(rand, spot, colour)));
  });
  root.add(mergedMesh(geometry, { cast: true, map: createSurfaceTexture('stone'), bump: 0.1, roughness: 0.85 }));
}
