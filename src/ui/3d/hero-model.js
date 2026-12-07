// Stylized hero model: smooth-shaded organic parts, painted gradient skin, hair and cloth, eyes with a highlight.
// Shape, weapon, headgear and colours are the hero's HERO_STYLE; only shading and textures live here.
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from './vendor/three-slim.js';
import { addDetail, addPart, mat } from './model-parts.js';
import { HERO_STYLE } from './hero-styles.js';
import { createSkinTexture, createSurfaceTexture } from './textures.js';
import { BYTE, channelsOf } from './palette.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';
import { attachHeroWeapon } from './hero-weapons.js';

const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.72;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;

// Gradient textures run lighter at the top and darker at the bottom by the same per-channel amount, so the
// top/bottom midpoint is exactly the style colour. The amount is a fraction of the headroom to the nearer
// end of the channel (min(c, 255 - c)), which keeps both stops inside 0..255.
const GRADIENT_SPREAD = 0.3;
// Matte, so hair reads the same soft way on every hero.
const HAIR_ROUGHNESS = 0.9;
const SKIN_SEEDS = Object.freeze({ skin: 31, hair: 37, cape: 41 });

// Segment counts of the organic parts (limbs, head); torso, hair caps and headgear keep their original geometry.
const LIMB_SEGMENTS = [6, 12];
const HEAD_SEGMENTS = [18, 14];
const EYE_SEGMENTS = [6, 6];

const EYE_COLOR = 0x111827;
const HIGHLIGHT_COLOR = 0xffffff;
const HIGHLIGHT_RADIUS = 0.016;
const HIGHLIGHT_OFFSET = [0.012, 0.014, 0.03];
const EYE_POSITIONS = [[-0.1, 1.33, 0.26], [0.1, 1.33, 0.26]];
const EYE_RADIUS = 0.038;

const channelHex = (value) => Math.round(value).toString(16).padStart(2, '0');
const stopOf = (channels) => `#${channels.map(channelHex).join('')}`;

export function gradientStops(color) {
  const channels = channelsOf(color);
  const delta = channels.map((c) => GRADIENT_SPREAD * Math.min(c, BYTE - c));
  return {
    top: stopOf(channels.map((c, i) => c + delta[i])),
    bottom: stopOf(channels.map((c, i) => c - delta[i])),
  };
}

function gradientTexture(color, pattern, seed) {
  return createSkinTexture({ ...gradientStops(color), pattern, seed });
}

// Fresh materials per rig: dimming and flashing mutate them. The textures are cached and shared.
function heroMaterials(style) {
  const armorTex = createSurfaceTexture('armor');
  const painted = (color, pattern, seed, roughness) => mat(0xffffff, { map: gradientTexture(color, pattern, seed), roughness, metalness: 0, flat: false });
  return {
    armor: mat(style.armor, { map: armorTex, bumpMap: armorTex, bumpScale: 0.03, roughness: 0.48, metalness: 0.28 }),
    trim: mat(style.trim, { map: armorTex, metalness: 0.55, roughness: 0.32 }),
    cape: painted(style.cape, 'cloth', SKIN_SEEDS.cape, 0.85),
    skin: painted(style.skin, 'none', SKIN_SEEDS.skin, 0.72),
    hair: painted(style.hair, 'none', SKIN_SEEDS.hair, HAIR_ROUGHNESS),
    dark: mat(0x1f2433, { roughness: 0.8, flat: false }),
  };
}

function buildBody(body, m, flash) {
  const leg = () => new CapsuleGeometry(0.12, 0.26, ...LIMB_SEGMENTS);
  addPart(body, leg(), m.dark, -0.15, 0.24, 0, 0, 0, 0, flash);
  addPart(body, leg(), m.dark, 0.15, 0.24, 0, 0, 0, 0, flash);
  addPart(body, new CylinderGeometry(0.28, 0.34, 0.66, 7), m.armor, 0, 0.74, 0, 0, 0, 0, flash);
  addPart(body, new BoxGeometry(0.68, 0.14, 0.38), m.trim, 0, 1.0, 0, 0, 0, 0, flash);
  addPart(body, new BoxGeometry(0.56, 0.68, 0.08), m.cape, 0, 0.68, -0.26, 0.18, 0, 0);
}

function buildFace(body, m, flash) {
  addPart(body, new SphereGeometry(0.28, ...HEAD_SEGMENTS), m.skin, 0, 1.32, 0.02, 0, 0, 0, flash);
  const eyeMat = new MeshBasicMaterial({ color: EYE_COLOR });
  const glintMat = new MeshBasicMaterial({ color: HIGHLIGHT_COLOR });
  for (const [x, y, z] of EYE_POSITIONS) {
    addDetail(body, new SphereGeometry(EYE_RADIUS, ...EYE_SEGMENTS), eyeMat, x, y, z);
    const [dx, dy, dz] = HIGHLIGHT_OFFSET;
    const glint = addDetail(body, new SphereGeometry(HIGHLIGHT_RADIUS, ...EYE_SEGMENTS), glintMat, x + dx, y + dy, z + dz);
    glint.userData.eyeHighlight = true;
  }
}

const cap = (portion) => new SphereGeometry(0.31, 8, 8, 0, Math.PI * 2, 0, Math.PI * portion);
const goggleLens = () => mat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.8 });

// Headgear by style.hat; the fall-through (no hat) is the helmet with its spike.
const HATS = {
  wizard: (body, m) => {
    addPart(body, new CylinderGeometry(0.42, 0.42, 0.06, 10), m.armor, 0, 1.54, 0);
    addPart(body, new ConeGeometry(0.28, 0.62, 8), m.armor, 0, 1.84, -0.04, -0.15, 0, 0);
  },
  crown: (body) => {
    addPart(body, new CylinderGeometry(0.24, 0.2, 0.22, 6), mat(0x99f6ff, { emissive: 0x38bdf8, emissiveIntensity: 0.7 }), 0, 1.62, 0);
  },
  halo: (body, _m, orbitals) => {
    const halo = addPart(body, new TorusGeometry(0.26, 0.035, 6, 16), mat(0xffe066, { emissive: 0xffc300, emissiveIntensity: 1.1 }), 0, 1.72, 0, Math.PI / 2, 0, 0);
    orbitals.push(halo);
  },
  antlers: (body) => {
    const antler = mat(0x7f5539);
    addPart(body, new ConeGeometry(0.06, 0.42, 5), antler, -0.22, 1.68, 0, 0, 0, 0.45);
    addPart(body, new ConeGeometry(0.06, 0.42, 5), antler, 0.22, 1.68, 0, 0, 0, -0.45);
  },
  hood: (body, m) => {
    addPart(body, new SphereGeometry(0.32, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), m.armor, 0, 1.36, -0.03);
  },
  scarf: (body, m) => {
    addPart(body, new TorusGeometry(0.22, 0.07, 6, 12), m.trim, 0, 1.12, 0.02, Math.PI / 2, 0, 0);
    addPart(body, cap(0.55), m.hair, 0, 1.36, -0.02);
  },
  wings: (body, m) => {
    addPart(body, cap(0.58), m.hair, 0, 1.36, -0.02);
    addPart(body, new BoxGeometry(0.36, 0.12, 0.06), m.trim, -0.34, 1.54, 0, 0, 0, 0.55);
    addPart(body, new BoxGeometry(0.36, 0.12, 0.06), m.trim, 0.34, 1.54, 0, 0, 0, -0.55);
  },
  goggles: (body, m) => {
    addPart(body, cap(0.56), m.hair, 0, 1.36, -0.02);
    addPart(body, new CylinderGeometry(0.08, 0.08, 0.08, 8), goggleLens(), -0.11, 1.48, 0.24, Math.PI / 2, 0, 0);
    addPart(body, new CylinderGeometry(0.08, 0.08, 0.08, 8), goggleLens(), 0.11, 1.48, 0.24, Math.PI / 2, 0, 0);
  },
  helmet: (body, m) => {
    addPart(body, cap(0.58), m.hair, 0, 1.36, -0.02);
    addPart(body, new ConeGeometry(0.09, 0.34, 5), m.trim, 0, 1.66, -0.06, -0.35, 0, 0);
  },
};

function buildArms(body, m, flash) {
  const arm = (x) => {
    const group = new Group();
    group.position.set(x, 0.96, 0.05);
    addPart(group, new CapsuleGeometry(0.095, 0.32, ...LIMB_SEGMENTS), m.armor, 0, -0.18, 0, 0, 0, 0, flash);
    body.add(group);
    return group;
  };
  return { rightArm: arm(-0.38), leftArm: arm(0.38) };
}

function boxVolume(mesh) {
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new Vector3());
  return size.x * size.y * size.z * mesh.scale.x * mesh.scale.y * mesh.scale.z;
}

// Small parts stop casting shadows: only the largest few body parts keep casting.
function keepLargestCasters(body, max) {
  const casters = [];
  body.traverse((node) => { if (node.isMesh && node.castShadow) casters.push(node); });
  const ranked = casters.map((node) => [node, boxVolume(node)]).sort((a, b) => b[1] - a[1]);
  ranked.slice(max).forEach(([node]) => { node.castShadow = false; });
}

export function createHeroModel(hero) {
  const style = HERO_STYLE[hero.id];
  if (!style) throw new Error(`missing appearance: hero style ${hero.id}`);
  const ringColor = ROLE_RING[hero.role];
  if (ringColor === undefined) throw new Error(`missing appearance: role ring ${hero.role}`);
  const root = new Group();
  const body = new Group();
  root.add(body);

  const flashMeshes = [];
  const orbitals = [];
  const m = heroMaterials(style);

  buildBody(body, m, flashMeshes);
  buildFace(body, m, flashMeshes);
  (HATS[style.hat] ?? HATS.helmet)(body, m, orbitals);
  const { rightArm, leftArm } = buildArms(body, m, flashMeshes);
  attachHeroWeapon(rightArm, leftArm, style, orbitals);
  keepLargestCasters(body, MAX_SHADOW_CASTERS);

  const overlays = attachSharedOverlays(root, OVERLAY_RADIUS, OVERLAY_HEIGHT, ringColor);

  return {
    id: hero.id,
    side: 'hero',
    kind: 'hero',
    root,
    body,
    leftArm,
    rightArm,
    orbitals,
    flashMeshes,
    ranged: style.ranged,
    projColor: style.projColor,
    headHeight: HEAD_HEIGHT,
    ...overlays,
  };
}
