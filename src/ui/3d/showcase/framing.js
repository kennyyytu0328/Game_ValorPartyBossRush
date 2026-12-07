// Camera framing for the boss turntable: place and aim the camera from the rig's measured extent so the
// whole boss fits the square card at every turn of the pedestal.
import { Vector3 } from '../vendor/three-slim.js';
import { TAU } from '../constants.js';

const PITCH = 0.2;
const FLOOR_Y = -0.3;
// The boss itself fills this fraction of the square; the pedestal only has to stay inside it.
export const FILL_FRACTION = 0.8;
const PEDESTAL_FILL = 0.97;
const MIN_DISTANCE = 4;
// The camera must stay this far inside its far plane, beyond the boss's own depth.
const FAR_MARGIN = 2;
const DISTANCE_STEP = 0.1;
const AIM_STEP = 0.1;
const RING_SAMPLES = 16;

// Greatest height and greatest distance from the vertical axis over the vertices of visible meshes.
export function measureRig(root) {
  root.updateMatrixWorld(true);
  const point = new Vector3();
  let top = 0;
  let reach = 0;
  const visit = (node) => {
    if (!node.visible) return;
    const position = node.isMesh ? node.geometry.attributes.position : null;
    for (let i = 0; position && i < position.count; i += 1) {
      point.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      top = Math.max(top, point.y);
      reach = Math.max(reach, Math.hypot(point.x, point.z));
    }
    node.children.forEach(visit);
  };
  visit(root);
  return { top, reach };
}

function ringPoints(radius, y) {
  return Array.from({ length: RING_SAMPLES }, (_, i) => {
    const a = (i / RING_SAMPLES) * TAU;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  });
}

// Largest |ndc| any point reaches from a camera at `distance` aiming at `target`.
function spread(points, target, distance, tanHalf) {
  const eye = [0, target + distance * Math.sin(PITCH), distance * Math.cos(PITCH)];
  const forward = [-Math.sin(PITCH), -Math.cos(PITCH)];
  const up = [Math.cos(PITCH), -Math.sin(PITCH)];
  let widest = 0;
  for (const [x, y, z] of points) {
    const dy = y - eye[1];
    const dz = z - eye[2];
    const depth = dy * forward[0] + dz * forward[1];
    if (depth <= 0) return Infinity;
    widest = Math.max(widest, Math.abs(x) / (depth * tanHalf), Math.abs(dy * up[0] + dz * up[1]) / (depth * tanHalf));
  }
  return widest;
}

// Square viewport: the same half-angle applies both ways. The model's own top and widest ring (it spins, so
// the ring is the horizontal extent) must fit FILL_FRACTION; the pedestal's near edge must stay in view.
export function frameBoss({ top, reach, floorReach, fov, far }) {
  const maxDistance = far - reach - FAR_MARGIN;
  const tanHalf = Math.tan((fov * Math.PI) / 360);
  const model = [...ringPoints(reach, top), ...ringPoints(reach, 0)];
  const pedestal = ringPoints(Math.max(reach, floorReach), FLOOR_Y);
  const fitsAt = (target, distance) => spread(model, target, distance, tanHalf) <= FILL_FRACTION
    && spread(pedestal, target, distance, tanHalf) <= PEDESTAL_FILL;
  // Aim anywhere between the floor and the middle of the boss: the nearest camera that fits wins.
  let best = { distance: maxDistance, target: (top + FLOOR_Y) / 2 };
  for (let target = FLOOR_Y; target <= top / 2; target += AIM_STEP) {
    let distance = MIN_DISTANCE;
    while (distance < best.distance && !fitsAt(target, distance)) distance += DISTANCE_STEP;
    if (distance < best.distance) best = { distance, target };
  }
  const { distance, target } = best;
  return {
    position: [0, target + distance * Math.sin(PITCH), distance * Math.cos(PITCH)],
    target: [0, target, 0],
  };
}
