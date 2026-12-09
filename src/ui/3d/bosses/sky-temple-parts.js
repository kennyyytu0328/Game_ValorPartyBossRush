// Shared pieces of the chapter 5 (Sky Temple) models: the palette, flat feathers and wings made of them, and the
// helpers that recolour a model when a boss transforms.
import { Group, TorusGeometry } from '../vendor/three-slim.js';
import { membrane, vertexMesh } from '../model-kit.js';

export const SKY_COLORS = {
  marble: 0xe9e2d2, marbleShade: 0xb8b09c, marbleDeep: 0x8a8272,
  gold: 0xe5b84a, goldDeep: 0x9a6c14, glow: 0xffe08a, glowDeep: 0xd9a21c,
  steel: 0xa8b8d0, steelDark: 0x5d6e88, storm: 0x3f5fa8, wind: 0xbfe4ff,
  hawk: 0x8a5a36, hawkDark: 0x4a3020, hawkCream: 0xf2e6cc, beak: 0xe0a82c,
};

const FEATHER_DEPTH = 0.05;
const FEATHER_SHOULDER = 0.22;
const FEATHER_BELLY = 0.7;
const FEATHER_TIP_FRACTION = 0.85;
const DEGREES = Math.PI / 180;

// Outline of one feather, root at the origin and the tip at +y, as a flat extrusion.
export function feather(length, width) {
  return membrane([
    [0, 0], [width, length * FEATHER_SHOULDER], [width * FEATHER_TIP_FRACTION, length * FEATHER_BELLY], [0, length],
    [-width * FEATHER_TIP_FRACTION, length * FEATHER_BELLY], [-width, length * FEATHER_SHOULDER],
  ], FEATHER_DEPTH);
}

// Merge parts of a wing: each row is a fan of feathers whose tips point from `from` degrees (0 = straight up) to
// `to` degrees (90 = straight out), mirrored by `side` (-1 left, +1 right). A row sits `z` behind the one before it.
export function featherFan(side, rows) {
  return rows.flatMap(({ count, length, width, from, to, color, x = 0, y = 0, z = 0 }) => Array.from({ length: count }, (_, i) => {
    const turn = (from + ((to - from) * i) / Math.max(1, count - 1)) * DEGREES;
    return { geo: feather(length, width), x: side * x, y, z: z + i * 0.004, rz: -side * turn, color };
  }));
}

// One feathered wing on `parent`: a group at `root` (x mirrored by `side`), leaned and swept by `pose`, holding one
// merged feather mesh built from `rows`. Shared by the three chapter 5 bosses.
export function featherWing(parent, flash, side, { root, pose, rows, material }) {
  const wing = new Group();
  wing.position.set(side * root.x, root.y, root.z);
  wing.rotation.set(pose.lean, side * pose.sweep, 0);
  const mesh = vertexMesh(wing, featherFan(side, rows), material, flash);
  parent.add(wing);
  return { wing, mesh };
}

const RING_TUBE = 0.06;

// A gold ring lying flat (round the y axis) at the given height; one merge part.
export function ringPart(radius, y, color, tube = RING_TUBE, x = 0, z = 0) {
  return { geo: new TorusGeometry(radius, tube, 6, 24), x, y, z, rx: Math.PI / 2, color };
}

// Point a material at a new look: diffuse multiplier, emissive colour and strength. The mesh's own baseEmissive is
// kept in step, so the hit flash restores to the new look.
export function setLook(mesh, { color, emissive, intensity }) {
  const { material } = mesh;
  if (color !== undefined) material.color.setHex(color);
  material.emissive.setHex(emissive);
  material.emissiveIntensity = intensity;
  if (mesh.userData.baseEmissive) mesh.userData.baseEmissive = { hex: emissive, intensity };
}
