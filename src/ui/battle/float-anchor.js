// Where an enemy's floating numbers start, in the enemy area's own pixels.
// A number rises FLOAT_RISE_PX from its start, so the start may not sit higher than that above the top bar's
// bottom edge. When the head is higher than that (tall boss, short screen) the start moves beside the body
// instead of sliding down onto the face.
export const FLOAT_RISE_PX = 64;
export const FLOAT_LIFT_PX = 24;
export const FLOAT_SIDE_GAP_PX = 84; // clears the body by the widest inward stagger (3 steps of 24px) plus half a number
const FLOAT_EDGE_PX = 30;

export const floatFloor = (topBarBottom) => topBarBottom + FLOAT_RISE_PX + FLOAT_LIFT_PX;

const clampX = (x, areaWidth) => Math.max(FLOAT_EDGE_PX, Math.min(areaWidth - FLOAT_EDGE_PX, x));

export function floatAnchor({ head, halfWidth, areaWidth, floorY }) {
  if (head.y >= floorY) return { x: clampX(head.x, areaWidth), y: head.y };
  const reach = halfWidth + FLOAT_SIDE_GAP_PX;
  const side = head.x + reach + FLOAT_EDGE_PX <= areaWidth ? 1 : -1;
  return { x: clampX(head.x + side * reach, areaWidth), y: floorY };
}
