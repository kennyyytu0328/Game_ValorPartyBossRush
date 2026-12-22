// Shared by the landmarks: the one big thing behind a boss that makes its arena a place. A landmark is described as
// named pieces built round the origin; each piece becomes one cached mesh, placed by the row's spot
// [x, z, scale, rotation, lift]. `lift` raises it onto the slope of a terrain.
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, placed } from '../merge.js';

// pieces: [{ name, parts: () => [part], mesh: mergedMesh options }]. Returns the meshes, spot by spot.
export function addLandmark(root, kind, { spots }, recipe, pieces) {
  return spots.flatMap((spot) => pieces.map(({ name, parts, mesh: options }) => {
    const [x, z, scale, rotation = 0, lift = 0] = spot;
    const geometry = cachedBuild(recipe, keyOf(`${kind}-${name}`, spot), () => (
      placed(mergeParts(parts()), { x, y: lift, z, ry: rotation, sx: scale })));
    const mesh = mergedMesh(geometry, options);
    root.add(mesh);
    return mesh;
  }));
}
