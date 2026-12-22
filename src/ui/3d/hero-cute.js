// The two-legged hero rig: a big head with shining eyes on a short round body, all from the hero's row in hero-styles.js.
// Head and hair live in hero-cute-head.js, then -headgear, -body and -weapons; it follows the rig contract in model-parts.js.
import { Group, LatheGeometry, MeshBasicMaterial, Vector2 } from './vendor/three-slim.js';
import { addDetail, addPart, keepLargestCasters } from './model-parts.js';
import { vertexMesh } from './model-kit.js';
import { mergeParts } from './merge.js';
import { WHITE } from './constants.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';
import { beardSkin, faceParts, glints, hairParts, headSkin } from './hero-cute-head.js';
import { headgearParts } from './hero-cute-headgear.js';
import { armParts, outfitParts, SHOULDER } from './hero-cute-body.js';
import { attachWeapon } from './hero-cute-weapons.js';

const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.72;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;
const NECK = [0, 0.86, 0];
const HEAD_TILT = 0.04;
const HEAD_NOD = 0.02;
const CAPE = { pivot: [0, 0.82, -0.05], profile: [[0.2, 0.0], [0.28, -0.16], [0.36, -0.42], [0.43, -0.66]], sweep: 2.5, rest: 0.05, sway: 0.05 };
const CLOTH = { roughness: 0.62, metalness: 0.04 };

function buildHead(body, m, style, flash) {
  const head = new Group();
  head.position.set(...NECK);
  body.add(head);
  const lower = { x: -NECK[0], y: -NECK[1], z: -NECK[2] };
  const shift = (part) => ({ ...part, x: (part.x ?? 0) + lower.x, y: (part.y ?? 0) + lower.y, z: (part.z ?? 0) + lower.z });
  addPart(head, mergeParts([shift({ geo: headSkin() })]), m.skin, 0, 0, 0, 0, 0, 0, flash);
  addPart(head, mergeParts([...hairParts(style.hairStyle, style.headgear), ...(style.beard ? [{ geo: beardSkin() }] : [])].map(shift)), m.hair, 0, 0, 0, 0, 0, 0, flash);
  const face = vertexMesh(head, faceParts(style).map(shift), { baseColor: style.eye, roughness: 0.45, metalness: 0 });
  face.castShadow = false;
  const shine = new MeshBasicMaterial({ color: WHITE });
  glints.forEach((glint) => { addDetail(head, mergeParts([shift({ geo: glint() })]), shine, 0, 0, 0).userData.eyeHighlight = true; });
  vertexMesh(head, headgearParts(style).map(shift), { baseColor: style.armor, ...CLOTH }, flash);
  return head;
}

function buildCape(body, m) {
  const pivot = new Group();
  pivot.position.set(...CAPE.pivot);
  const geo = new LatheGeometry(CAPE.profile.map(([r, y]) => new Vector2(r, y)), 10, Math.PI - CAPE.sweep / 2, CAPE.sweep);
  addPart(pivot, geo, m.cape, 0, 0, 0);
  body.add(pivot);
  return pivot;
}

function buildArm(body, style, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
  vertexMesh(arm, armParts(side, style.body, style), { baseColor: style.armor, ...CLOTH }, flash);
  body.add(arm);
  return arm;
}

export function createCuteRig(hero, style, materials) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const flashMeshes = [];
  const orbitals = [];
  vertexMesh(body, outfitParts(style), { baseColor: style.armor, ...CLOTH }, flashMeshes);
  const cape = buildCape(body, materials);
  const head = buildHead(body, materials, style, flashMeshes);
  const rightArm = buildArm(body, style, flashMeshes, -1);
  const leftArm = buildArm(body, style, flashMeshes, 1);
  attachWeapon(style.weapon, { rightArm, leftArm, style, orbitals });
  keepLargestCasters(body, MAX_SHADOW_CASTERS);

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
      cape.rotation.x = CAPE.rest + Math.sin(t * 2.7) * CAPE.sway;
      head.rotation.z = Math.sin(t * 0.9) * HEAD_TILT;
      head.rotation.x = Math.sin(t * 2.2) * HEAD_NOD;
    },
    ...attachSharedOverlays(root, OVERLAY_RADIUS, OVERLAY_HEIGHT, ROLE_RING[hero.role]),
  };
}
