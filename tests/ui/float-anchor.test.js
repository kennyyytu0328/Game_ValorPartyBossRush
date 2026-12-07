import { describe, it, expect } from 'vitest';
import { floatAnchor, floatFloor, FLOAT_RISE_PX, FLOAT_LIFT_PX, FLOAT_SIDE_GAP_PX } from '../../src/ui/battle/float-anchor.js';

const AREA = { width: 1000, topBarBottom: -86 };

describe('floatFloor', () => {
  it('keeps the start low enough that a rising number stays under the top bar', () => {
    expect(floatFloor(-86)).toBe(-86 + FLOAT_RISE_PX + FLOAT_LIFT_PX);
    expect(floatFloor(40) - FLOAT_LIFT_PX - FLOAT_RISE_PX).toBe(40);
  });
});

describe('floatAnchor', () => {
  const floor = floatFloor(AREA.topBarBottom);

  it('starts at the top of the head when there is room above it', () => {
    const a = floatAnchor({ head: { x: 500, y: floor + 60 }, halfWidth: 80, areaWidth: AREA.width, floorY: floor });
    expect(a).toEqual({ x: 500, y: floor + 60 });
  });

  it('moves beside the body, not onto the face, when the head is above the floor', () => {
    const a = floatAnchor({ head: { x: 500, y: floor - 50 }, halfWidth: 80, areaWidth: AREA.width, floorY: floor });
    expect(a.y).toBe(floor);
    expect(a.x).toBe(500 + 80 + FLOAT_SIDE_GAP_PX);
  });

  it('uses the left side when the right side would leave the area', () => {
    const a = floatAnchor({ head: { x: 930, y: floor - 50 }, halfWidth: 80, areaWidth: AREA.width, floorY: floor });
    expect(a.x).toBe(930 - 80 - FLOAT_SIDE_GAP_PX);
  });

  it('never leaves the area horizontally', () => {
    const a = floatAnchor({ head: { x: -40, y: 10 }, halfWidth: 10, areaWidth: AREA.width, floorY: floor });
    expect(a.x).toBeGreaterThanOrEqual(0);
    const b = floatAnchor({ head: { x: 1040, y: 10 }, halfWidth: 10, areaWidth: AREA.width, floorY: floor });
    expect(b.x).toBeLessThanOrEqual(AREA.width);
  });

  it('keeps the side start inside the area on both edges', () => {
    const right = floatAnchor({ head: { x: 995, y: floor - 50 }, halfWidth: 200, areaWidth: AREA.width, floorY: floor });
    expect(right.x).toBeGreaterThanOrEqual(0);
    expect(right.x).toBeLessThanOrEqual(AREA.width);
    const left = floatAnchor({ head: { x: 5, y: floor - 50 }, halfWidth: 200, areaWidth: AREA.width, floorY: floor });
    expect(left.x).toBeGreaterThanOrEqual(0);
    expect(left.x).toBeLessThanOrEqual(AREA.width);
  });

  it('keeps every start at or below the floor', () => {
    for (const y of [-300, -60, 0, floor, floor + 1, 500]) {
      const a = floatAnchor({ head: { x: 500, y }, halfWidth: 60, areaWidth: AREA.width, floorY: floor });
      expect(a.y).toBeGreaterThanOrEqual(floor);
    }
  });
});
