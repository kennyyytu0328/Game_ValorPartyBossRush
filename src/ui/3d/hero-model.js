// Stylized sculpted hero model: 3 body archetypes (heavy plate, arcane robe, agile tunic),
// multi-strand sculpted hair, detailed headgear, draped swaying cape, and articulated arms.
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  MeshBasicMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from './vendor/three-slim.js';
import { addDetail, addPart, mat } from './model-parts.js';
import { lathe, tube } from './model-kit.js';
import { mergeParts } from './merge.js';
import { HERO_STYLE } from './hero-styles.js';
import { createSkinTexture, createSurfaceTexture } from './textures.js';
import { BYTE, channelsOf } from './palette.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';
import { attachHeroWeapon } from './hero-weapons.js';

const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.72;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;

const GRADIENT_SPREAD = 0.3;
const HAIR_ROUGHNESS = 0.88;
const SKIN_SEEDS = Object.freeze({ skin: 31, hair: 37, cape: 41 });

const EYE_COLOR = 0x111827;
const HIGHLIGHT_COLOR = 0xffffff;
const HIGHLIGHT_RADIUS = 0.017;
const HIGHLIGHT_OFFSET = [0.013, 0.015, 0.032];
const EYE_POSITIONS = [[-0.095, 1.33, 0.255], [0.095, 1.33, 0.255]];
const EYE_RADIUS = 0.04;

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
  const painted = (color, pattern, seed, roughness, extra = {}) => mat(0xffffff, {
    map: gradientTexture(color, pattern, seed), roughness, metalness: 0, flat: false, ...extra,
  });
  return {
    armor: mat(style.armor, { map: armorTex, bumpMap: armorTex, bumpScale: 0.03, roughness: 0.44, metalness: 0.32, flat: false }),
    trim: mat(style.trim, { map: armorTex, metalness: 0.62, roughness: 0.28, flat: false }),
    cape: painted(style.cape, 'cloth', SKIN_SEEDS.cape, 0.84, { side: DoubleSide }),
    skin: painted(style.skin, 'none', SKIN_SEEDS.skin, 0.72),
    hair: painted(style.hair, 'none', SKIN_SEEDS.hair, HAIR_ROUGHNESS),
    dark: mat(0x1f2433, { roughness: 0.78, metalness: 0.12, flat: false }),
  };
}

// Sculpted torso, boots, pauldrons and trim per body archetype, merged into 3 clean meshes.
function buildArchetypeParts(archetype, armorParts, trimParts, darkParts) {
  if (archetype === 'robe') {
    // Flowing arcane robe from ankle to collar + shoulder mantle
    armorParts.push(
      { geo: lathe([[0.42, 0.08], [0.37, 0.35], [0.28, 0.62], [0.24, 0.76], [0.3, 0.98], [0.26, 1.08], [0.16, 1.12]], 10) },
      { geo: lathe([[0.36, 0.94], [0.42, 1.02], [0.28, 1.11], [0.17, 1.14]], 10) },
    );
    // Boots peeking beneath the hem
    for (const sx of [-0.14, 0.14]) {
      darkParts.push({ geo: new SphereGeometry(0.11, 7, 6), x: sx, y: 0.08, z: 0.08, sx: 0.9, sy: 0.65, sz: 1.3 });
    }
    // Waist sash, central stole and collar clasp
    trimParts.push(
      { geo: new TorusGeometry(0.245, 0.042, 6, 12), y: 0.73, rx: Math.PI / 2 },
      { geo: new BoxGeometry(0.12, 0.64, 0.06), y: 0.42, z: 0.31, rx: -0.14 },
      { geo: new OctahedronGeometry(0.065, 0), y: 1.05, z: 0.25 },
      { geo: new TorusGeometry(0.19, 0.028, 5, 10), y: 1.1, rx: Math.PI / 2 },
    );
  } else if (archetype === 'agile') {
    // Slim fitted tunic + high boots + asymmetric shoulder guard + bandolier
    armorParts.push(
      { geo: lathe([[0.27, 0.42], [0.23, 0.65], [0.27, 0.88], [0.3, 1.02], [0.22, 1.1], [0.14, 1.12]], 10) },
      { geo: new SphereGeometry(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), x: -0.34, y: 1.0, rz: 0.35 },
    );
    for (const sx of [-0.15, 0.15]) {
      darkParts.push(
        { geo: lathe([[0.11, 0.02], [0.105, 0.26], [0.125, 0.34], [0.11, 0.48]], 8), x: sx },
        { geo: new SphereGeometry(0.11, 7, 5), x: sx, y: 0.06, z: 0.07, sx: 0.95, sy: 0.65, sz: 1.35 },
      );
      trimParts.push({ geo: new TorusGeometry(0.118, 0.022, 5, 8), x: sx, y: 0.32, rx: Math.PI / 2 });
    }
    // Belt, buckle, diagonal strap and collar trim
    trimParts.push(
      { geo: new TorusGeometry(0.245, 0.04, 6, 12), y: 0.63, rx: Math.PI / 2 },
      { geo: new BoxGeometry(0.11, 0.09, 0.06), y: 0.63, z: 0.25 },
      { geo: new BoxGeometry(0.07, 0.48, 0.05), x: 0.02, y: 0.86, z: 0.25, rz: 0.58 },
      { geo: new TorusGeometry(0.185, 0.025, 5, 10), y: 1.07, rx: Math.PI / 2 },
    );
  } else {
    // Heavy plate: sculpted breastplate, flared tasset skirt, layered pauldrons, armored boots
    armorParts.push(
      { geo: lathe([[0.34, 0.42], [0.28, 0.62], [0.26, 0.72], [0.34, 0.96], [0.31, 1.07], [0.18, 1.12]], 10) },
      { geo: new BoxGeometry(0.32, 0.26, 0.12), y: 0.88, z: 0.27 },
    );
    for (const sx of [-1, 1]) {
      armorParts.push(
        { geo: new SphereGeometry(0.21, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), x: sx * 0.36, y: 0.99, rz: -sx * 0.34 },
      );
      trimParts.push(
        { geo: new TorusGeometry(0.2, 0.028, 5, 10), x: sx * 0.37, y: 0.98, rx: Math.PI / 2, rz: -sx * 0.34 },
        { geo: new SphereGeometry(0.085, 6, 5), x: sx * 0.16, y: 0.29, z: 0.09 },
      );
      darkParts.push(
        { geo: lathe([[0.125, 0.02], [0.12, 0.26], [0.135, 0.36], [0.125, 0.48]], 8), x: sx * 0.16 },
        { geo: new SphereGeometry(0.12, 7, 5), x: sx * 0.16, y: 0.07, z: 0.08, sx: 1.0, sy: 0.7, sz: 1.35 },
      );
    }
    // Gorget, belt, buckle, chest crest
    trimParts.push(
      { geo: new TorusGeometry(0.21, 0.036, 6, 10), y: 1.09, rx: Math.PI / 2 },
      { geo: new TorusGeometry(0.275, 0.045, 6, 12), y: 0.66, rx: Math.PI / 2 },
      { geo: new BoxGeometry(0.14, 0.11, 0.07), y: 0.66, z: 0.28 },
      { geo: new OctahedronGeometry(0.075, 0), y: 0.9, z: 0.34 },
    );
  }
}

function buildCape(body, m) {
  const capePivot = new Group();
  capePivot.position.set(0, 1.04, -0.14);
  const profile = [
    new Vector2(0.18, 0.02),
    new Vector2(0.26, -0.18),
    new Vector2(0.36, -0.48),
    new Vector2(0.46, -0.82),
  ];
  // Partial lathe centred at -Z (phi = PI) gives a naturally draped, flared 3D cloak.
  const geo = new LatheGeometry(profile, 8, Math.PI - 0.64, 1.28);
  addPart(capePivot, geo, m.cape, 0, 0, 0);
  body.add(capePivot);
  return capePivot;
}

function buildHeadAndHair(body, m, style, flash) {
  // Sculpted head + neck + ears merged into one smooth skin mesh
  const skinGeo = mergeParts([
    { geo: new SphereGeometry(0.275, 14, 11), y: 1.33, z: 0.02 },
    { geo: new CylinderGeometry(0.095, 0.115, 0.16, 8), y: 1.12, z: 0.01 },
    { geo: new SphereGeometry(0.055, 6, 5), x: -0.265, y: 1.31, z: 0.01, sx: 0.65, sy: 1.0, sz: 0.85 },
    { geo: new SphereGeometry(0.055, 6, 5), x: 0.265, y: 1.31, z: 0.01, sx: 0.65, sy: 1.0, sz: 0.85 },
  ]);
  addPart(body, skinGeo, m.skin, 0, 0, 0, 0, 0, 0, flash);

  // Eyes + crisp highlights (2 meshes with userData.eyeHighlight = true)
  const eyeMat = new MeshBasicMaterial({ color: EYE_COLOR });
  const glintMat = new MeshBasicMaterial({ color: HIGHLIGHT_COLOR });
  const eyeParts = [];
  for (const [x, y, z] of EYE_POSITIONS) {
    eyeParts.push({ geo: new SphereGeometry(EYE_RADIUS, 7, 6), x, y, z });
    const [dx, dy, dz] = HIGHLIGHT_OFFSET;
    const glint = addDetail(body, new SphereGeometry(HIGHLIGHT_RADIUS, 6, 5), glintMat, x + dx, y + dy, z + dz);
    glint.userData.eyeHighlight = true;
  }
  // Subtle expressive brows merged with eye pupils (dark)
  eyeParts.push(
    { geo: new BoxGeometry(0.09, 0.02, 0.02), x: -0.1, y: 1.405, z: 0.265, rz: -0.12 },
    { geo: new BoxGeometry(0.09, 0.02, 0.02), x: 0.1, y: 1.405, z: 0.265, rz: 0.12 },
  );
  addDetail(body, mergeParts(eyeParts), eyeMat, 0, 0, 0);

  // Sculpted hair cap + face-framing side locks + bangs + style-specific crest/ponytail/long hair
  const hairParts = [
    { geo: new SphereGeometry(0.298, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), y: 1.35, z: -0.01 },
    // Side locks framing cheeks
    { geo: tube([[-0.22, 1.46, 0.16], [-0.25, 1.32, 0.18], [-0.21, 1.18, 0.15]], 0.052, { tubular: 6, radial: 5, endScale: 0.25 }) },
    { geo: tube([[0.22, 1.46, 0.16], [0.25, 1.32, 0.18], [0.21, 1.18, 0.15]], 0.052, { tubular: 6, radial: 5, endScale: 0.25 }) },
    // Swept front bangs
    { geo: tube([[-0.12, 1.54, 0.2], [-0.04, 1.48, 0.27], [0.06, 1.44, 0.26]], 0.055, { tubular: 6, radial: 5, endScale: 0.3 }) },
  ];

  const hs = style.hairStyle ?? 'short';
  if (hs === 'spiky') {
    hairParts.push(
      { geo: tube([[0, 1.56, 0.04], [0, 1.72, -0.04], [0, 1.82, -0.16]], 0.075, { tubular: 6, radial: 5, endScale: 0.15 }) },
      { geo: tube([[-0.14, 1.54, 0.0], [-0.24, 1.66, -0.08], [-0.3, 1.72, -0.18]], 0.065, { tubular: 6, radial: 5, endScale: 0.15 }) },
      { geo: tube([[0.14, 1.54, 0.0], [0.24, 1.66, -0.08], [0.3, 1.72, -0.18]], 0.065, { tubular: 6, radial: 5, endScale: 0.15 }) },
    );
  } else if (hs === 'ponytail') {
    hairParts.push(
      { geo: tube([[0, 1.46, -0.25], [0, 1.42, -0.44], [0.04, 1.18, -0.52], [0.06, 0.94, -0.46]], 0.09, { tubular: 8, radial: 6, endScale: 0.2 }) },
    );
  } else if (hs === 'long') {
    hairParts.push(
      { geo: tube([[-0.15, 1.42, -0.2], [-0.22, 1.18, -0.26], [-0.24, 0.88, -0.24]], 0.085, { tubular: 7, radial: 5, endScale: 0.35 }) },
      { geo: tube([[0.15, 1.42, -0.2], [0.22, 1.18, -0.26], [0.24, 0.88, -0.24]], 0.085, { tubular: 7, radial: 5, endScale: 0.35 }) },
      { geo: tube([[0, 1.44, -0.24], [0, 1.16, -0.3], [0, 0.84, -0.28]], 0.11, { tubular: 7, radial: 5, endScale: 0.45 }) },
    );
  } else if (hs === 'bob') {
    hairParts.push(
      { geo: tube([[-0.14, 1.4, -0.2], [-0.18, 1.24, -0.22], [-0.15, 1.12, -0.18]], 0.08, { tubular: 6, radial: 5, endScale: 0.45 }) },
      { geo: tube([[0.14, 1.4, -0.2], [0.18, 1.24, -0.22], [0.15, 1.12, -0.18]], 0.08, { tubular: 6, radial: 5, endScale: 0.45 }) },
    );
  }

  addPart(body, mergeParts(hairParts), m.hair, 0, 0, 0);
}

// Sculpted headgear by style.hat; adds parts into the shared armor/trim pools or dedicated accent meshes.
function appendHeadgear(body, style, armorParts, trimParts, orbitals) {
  switch (style.hat) {
    case 'wizard': {
      armorParts.push(
        { geo: lathe([[0.48, 1.52], [0.46, 1.56], [0.29, 1.59], [0.24, 1.62]], 12) },
        { geo: tube([[0, 1.56, 0], [0, 1.82, -0.05], [0.04, 2.02, -0.16], [0.1, 2.1, -0.28]], 0.25, { tubular: 8, radial: 8, endScale: 0.06 }) },
      );
      trimParts.push(
        { geo: new TorusGeometry(0.255, 0.032, 5, 12), y: 1.59, rx: Math.PI / 2 },
        { geo: new BoxGeometry(0.1, 0.09, 0.05), y: 1.6, z: 0.26 },
      );
      break;
    }
    case 'crown': {
      const crownMat = mat(0x99f6ff, { emissive: 0x38bdf8, emissiveIntensity: 0.72, metalness: 0.5, roughness: 0.2, flat: false });
      const crownParts = [{ geo: new TorusGeometry(0.23, 0.03, 5, 12), y: 1.58, rx: Math.PI / 2 }];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const h = i === 0 ? 0.24 : 0.16;
        crownParts.push({ geo: new ConeGeometry(0.055, h, 4), x: Math.sin(a) * 0.22, y: 1.62 + h * 0.4, z: Math.cos(a) * 0.22 });
      }
      addPart(body, mergeParts(crownParts), crownMat, 0, 0, 0);
      break;
    }
    case 'halo': {
      const haloMat = mat(0xffe066, { emissive: 0xffc300, emissiveIntensity: 1.15, flat: false });
      const haloParts = [{ geo: new TorusGeometry(0.28, 0.03, 6, 16), rx: Math.PI / 2 }];
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        haloParts.push({ geo: new OctahedronGeometry(0.048, 0), x: Math.cos(a) * 0.34, z: Math.sin(a) * 0.34 });
      }
      const halo = addPart(body, mergeParts(haloParts), haloMat, 0, 1.76, 0);
      orbitals.push(halo);
      break;
    }
    case 'antlers': {
      const antlerMat = mat(0x7f5539, { roughness: 0.78, flat: false });
      const parts = [];
      for (const sx of [-1, 1]) {
        parts.push(
          { geo: tube([[sx * 0.14, 1.54, 0], [sx * 0.26, 1.72, -0.02], [sx * 0.38, 1.94, 0.04]], 0.044, { tubular: 6, radial: 5, endScale: 0.22 }) },
          { geo: tube([[sx * 0.24, 1.7, -0.01], [sx * 0.2, 1.84, 0.1]], 0.028, { tubular: 4, radial: 4, endScale: 0.2 }) },
          { geo: tube([[sx * 0.31, 1.81, 0.01], [sx * 0.43, 1.86, -0.06]], 0.026, { tubular: 4, radial: 4, endScale: 0.2 }) },
        );
      }
      addPart(body, mergeParts(parts), antlerMat, 0, 0, 0);
      break;
    }
    case 'hood': {
      armorParts.push(
        { geo: new SphereGeometry(0.325, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.64), y: 1.36, z: -0.03 },
        { geo: tube([[0, 1.52, -0.22], [0, 1.48, -0.38], [0, 1.38, -0.48]], 0.14, { tubular: 5, radial: 6, endScale: 0.15 }) },
      );
      trimParts.push({ geo: new TorusGeometry(0.295, 0.025, 5, 12), y: 1.35, z: 0.06, rx: 0.22 });
      break;
    }
    case 'scarf': {
      trimParts.push(
        { geo: new TorusGeometry(0.22, 0.072, 6, 12), y: 1.12, z: 0.02, rx: Math.PI / 2 },
        { geo: tube([[-0.08, 1.12, -0.2], [-0.14, 0.96, -0.36], [-0.18, 0.76, -0.44]], 0.06, { tubular: 6, radial: 5, endScale: 0.45 }) },
        { geo: tube([[0.06, 1.1, -0.21], [0.12, 0.92, -0.34], [0.14, 0.78, -0.4]], 0.05, { tubular: 6, radial: 5, endScale: 0.45 }) },
      );
      break;
    }
    case 'wings': {
      trimParts.push({ geo: new TorusGeometry(0.285, 0.022, 5, 12), y: 1.49, rx: Math.PI / 2 });
      for (const sx of [-1, 1]) {
        trimParts.push(
          { geo: tube([[sx * 0.27, 1.49, 0.02], [sx * 0.44, 1.62, -0.06], [sx * 0.56, 1.78, -0.14]], 0.048, { tubular: 5, radial: 5, endScale: 0.18 }) },
          { geo: tube([[sx * 0.28, 1.46, -0.02], [sx * 0.42, 1.54, -0.1], [sx * 0.52, 1.64, -0.18]], 0.038, { tubular: 5, radial: 5, endScale: 0.18 }) },
          { geo: tube([[sx * 0.27, 1.43, -0.05], [sx * 0.38, 1.47, -0.14], [sx * 0.44, 1.52, -0.2]], 0.03, { tubular: 4, radial: 4, endScale: 0.18 }) },
        );
      }
      break;
    }
    case 'goggles': {
      const lensMat = mat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.15, flat: false });
      trimParts.push(
        { geo: new TorusGeometry(0.285, 0.024, 5, 12), y: 1.47, rx: Math.PI / 2 },
        { geo: new TorusGeometry(0.082, 0.022, 5, 10), x: -0.11, y: 1.48, z: 0.255 },
        { geo: new TorusGeometry(0.082, 0.022, 5, 10), x: 0.11, y: 1.48, z: 0.255 },
      );
      addPart(body, mergeParts([
        { geo: new CylinderGeometry(0.068, 0.068, 0.05, 8), x: -0.11, y: 1.48, z: 0.255, rx: Math.PI / 2 },
        { geo: new CylinderGeometry(0.068, 0.068, 0.05, 8), x: 0.11, y: 1.48, z: 0.255, rx: Math.PI / 2 },
      ]), lensMat, 0, 0, 0);
      break;
    }
    default: {
      // Knightly open-face crest helm + sweeping curved plume
      trimParts.push(
        { geo: new TorusGeometry(0.285, 0.026, 5, 12), y: 1.48, rx: Math.PI / 2 },
        { geo: new BoxGeometry(0.045, 0.12, 0.04), y: 1.44, z: 0.28 },
        { geo: tube([[0, 1.62, 0.04], [0, 1.78, -0.08], [0, 1.72, -0.28], [0, 1.56, -0.38]], 0.065, { tubular: 7, radial: 5, endScale: 0.2 }) },
      );
      break;
    }
  }
}

function buildArms(body, m, style, flash) {
  const archetype = style.body ?? 'heavy';
  const arm = (x) => {
    const group = new Group();
    group.position.set(x, 0.96, 0.05);
    const armParts = archetype === 'robe'
      ? [
          { geo: lathe([[0.125, -0.34], [0.105, -0.16], [0.09, 0.0]], 8) },
          { geo: new SphereGeometry(0.075, 6, 5), y: -0.37 },
        ]
      : [
          { geo: new CapsuleGeometry(0.088, 0.28, 5, 8), y: -0.18 },
          { geo: new TorusGeometry(0.095, 0.022, 5, 8), y: -0.28, rx: Math.PI / 2 },
          { geo: new SphereGeometry(0.08, 6, 5), y: -0.37 },
        ];
    addPart(group, mergeParts(armParts), m.armor, 0, 0, 0, 0, 0, 0, flash);
    body.add(group);
    return group;
  };
  return { rightArm: arm(-0.39), leftArm: arm(0.39) };
}

function boxVolume(mesh) {
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new Vector3());
  return size.x * size.y * size.z * mesh.scale.x * mesh.scale.y * mesh.scale.z;
}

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

  const armorParts = [];
  const trimParts = [];
  const darkParts = [];
  buildArchetypeParts(style.body ?? 'heavy', armorParts, trimParts, darkParts);
  appendHeadgear(body, style, armorParts, trimParts, orbitals);

  addPart(body, mergeParts(armorParts), m.armor, 0, 0, 0, 0, 0, 0, flashMeshes);
  addPart(body, mergeParts(trimParts), m.trim, 0, 0, 0, 0, 0, 0, flashMeshes);
  addPart(body, mergeParts(darkParts), m.dark, 0, 0, 0, 0, 0, 0, flashMeshes);

  const capePivot = buildCape(body, m);
  buildHeadAndHair(body, m, style, flashMeshes);
  const { rightArm, leftArm } = buildArms(body, m, style, flashMeshes);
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
    attackStyle: style.attackStyle,
    projColor: style.projColor,
    headHeight: HEAD_HEIGHT,
    idle: (t) => {
      capePivot.rotation.x = 0.08 + Math.sin(t * 2.7) * 0.06;
    },
    ...overlays,
  };
}
