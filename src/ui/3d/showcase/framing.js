// Camera framing for the boss turntable: place and aim the camera from the rig's measured extent so the
// whole boss fits the square card at every turn of the pedestal.
import { Vector3 } from '../vendor/three-slim.js';

const PITCH = 0.2;
const FLOOR_Y = -0.3;
const MARGIN = 1.07;
const MIN_DISTANCE = 4;
const MAX_DISTANCE = 80;
const DISTANCE_STEP = 0.1;
const RING_SAMPLES = 16;
const FULL_TURN = Math.PI * 2;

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
    const a = (i / RING_SAMPLES) * FULL_TURN;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  });
}

function fits(points, target, distance, tanHalf) {
  const eye = [0, target + distance * Math.sin(PITCH), distance * Math.cos(PITCH)];
  const forward = [0, -Math.sin(PITCH), -Math.cos(PITCH)];
  const up = [0, Math.cos(PITCH), -Math.sin(PITCH)];
  return points.every(([x, y, z]) => {
    const rel = [x - eye[0], y - eye[1], z - eye[2]];
    const depth = rel[1] * forward[1] + rel[2] * forward[2];
    const v = rel[1] * up[1] + rel[2] * up[2];
    return depth > 0 && Math.abs(x) <= depth * tanHalf && Math.abs(v) <= depth * tanHalf;
  });
}

// Square viewport: the same half-angle applies both ways. `floorReach` keeps the pedestal's near edge in view.
export function frameBoss({ top, reach, floorReach, fov }) {
  const tanHalf = Math.tan((fov * Math.PI) / 360) / MARGIN;
  const target = (top + FLOOR_Y) / 2;
  const points = [...ringPoints(reach, top), ...ringPoints(Math.max(reach, floorReach), FLOOR_Y)];
  let distance = MIN_DISTANCE;
  while (distance < MAX_DISTANCE && !fits(points, target, distance, tanHalf)) distance += DISTANCE_STEP;
  return {
    position: [0, target + distance * Math.sin(PITCH), distance * Math.cos(PITCH)],
    target: [0, target, 0],
  };
}
