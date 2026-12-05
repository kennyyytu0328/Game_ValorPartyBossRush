// Stylized articulated 3D character models for all 8 heroes, 3 bosses, and minions.
import {
  AdditiveBlending,
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from './vendor/three-slim.js';
import { addPart, mat } from './model-parts.js';
import { bossLook, minionLook } from './appearance.js';
import { HERO_STYLE } from './hero-styles.js';
import { ENEMY_BUILDERS } from './bosses/index.js';
import { BOSS_BY_ID } from '../../data/bosses.js';
import { createSurfaceTexture } from './textures.js';

const ROLE_RING = {
  tank: 0x3b82f6,
  fighter: 0xef4444,
  assassin: 0xa855f7,
  mage: 0x06b6d4,
  marksman: 0x22c55e,
  support: 0xf59e0b,
  enemy: 0xff4d4d,
};

function attachSharedOverlays(root, radius, height, ringColor) {
  // Base ground ring
  const ringMat = new MeshBasicMaterial({
    color: ringColor, transparent: true, opacity: 0.55, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
  const baseRing = new Mesh(new RingGeometry(radius * 0.78, radius * 1.02, 28), ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  root.add(baseRing);

  // Focus / Threat outer ring (hidden unless focused or targeted)
  const focusMat = new MeshBasicMaterial({
    color: 0xffc83d, transparent: true, opacity: 0.9, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
  const focusRing = new Mesh(new RingGeometry(radius * 1.08, radius * 1.32, 32), focusMat);
  focusRing.rotation.x = -Math.PI / 2;
  focusRing.position.y = 0.04;
  focusRing.visible = false;
  root.add(focusRing);

  // Translucent 3D shield dome
  const shieldDome = new Mesh(
    new IcosahedronGeometry(radius * 1.32, 1),
    new MeshStandardMaterial({
      color: 0x5cd6ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      wireframe: false,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = height * 0.52;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Freeze ice crystal cage
  const freezeCage = new Mesh(
    new OctahedronGeometry(radius * 1.25, 0),
    new MeshStandardMaterial({
      color: 0x99f6ff,
      emissive: 0x38e8ff,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      flatShading: true,
    }),
  );
  freezeCage.position.y = height * 0.5;
  freezeCage.scale.set(1, 1.25, 1);
  freezeCage.visible = false;
  root.add(freezeCage);

  // Status aura ring (poison / haste / atkUp / mitigate)
  const auraMat = new MeshBasicMaterial({
    color: 0x9be564, transparent: true, opacity: 0.7, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
  const statusAura = new Mesh(new TorusGeometry(radius * 0.95, 0.055, 8, 24), auraMat);
  statusAura.rotation.x = Math.PI / 2;
  statusAura.position.y = 0.32;
  statusAura.visible = false;
  root.add(statusAura);

  // Stagger spinning stars overhead
  const staggerGroup = new Group();
  staggerGroup.position.y = height + 0.35;
  staggerGroup.visible = false;
  const starMat = new MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const star = new Mesh(new OctahedronGeometry(0.14, 0), starMat);
    star.position.set(Math.cos(a) * radius * 0.55, 0, Math.sin(a) * radius * 0.55);
    staggerGroup.add(star);
  }
  root.add(staggerGroup);

  return { baseRing, ringMat, focusRing, focusMat, shieldDome, freezeCage, statusAura, auraMat, staggerGroup };
}

function attachHeroWeapon(rightArm, leftArm, style, orbitals) {
  const steelMat = mat(0xd8e2ef, { roughness: 0.3, metalness: 0.7 });
  const trimMat = mat(style.trim, { roughness: 0.35, metalness: 0.55, emissive: style.trim, emissiveIntensity: 0.25 });
  const woodMat = mat(0x6b4423, { roughness: 0.85 });

  switch (style.weapon) {
    case 'sword-shield': {
      addPart(rightArm, new BoxGeometry(0.1, 0.95, 0.14), steelMat, 0, -0.35, 0.32, 0.65, 0, 0);
      addPart(rightArm, new BoxGeometry(0.32, 0.08, 0.14), trimMat, 0, -0.05, 0.12, 0.65, 0, 0);
      addPart(leftArm, new BoxGeometry(0.55, 0.78, 0.12), mat(style.armor, { metalness: 0.4 }), 0.1, -0.15, 0.28, 0, 0.25, 0);
      addPart(leftArm, new OctahedronGeometry(0.14, 0), trimMat, 0.12, -0.15, 0.36);
      break;
    }
    case 'greatsword': {
      const fireMat = mat(0xff6b2b, { emissive: 0xff4500, emissiveIntensity: 0.85, roughness: 0.25 });
      addPart(rightArm, new BoxGeometry(0.16, 1.35, 0.08), fireMat, 0, -0.42, 0.38, 0.72, 0, 0);
      addPart(rightArm, new BoxGeometry(0.42, 0.1, 0.12), trimMat, 0, -0.02, 0.14, 0.72, 0, 0);
      break;
    }
    case 'star-staff': {
      addPart(rightArm, new CylinderGeometry(0.05, 0.06, 1.45, 6), woodMat, 0, -0.15, 0.22, 0.25, 0, 0);
      const orb = addPart(rightArm, new OctahedronGeometry(0.2, 0), mat(0x5ce6ff, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }), 0, 0.62, 0.42);
      orbitals.push(orb);
      break;
    }
    case 'bow': {
      addPart(leftArm, new TorusGeometry(0.45, 0.045, 6, 16, Math.PI * 1.15), mat(0x45b36b, { roughness: 0.6 }), 0, -0.1, 0.32, 0, Math.PI / 2, -0.55);
      addPart(rightArm, new CylinderGeometry(0.025, 0.025, 0.7, 5), trimMat, 0, -0.1, 0.28, Math.PI / 2, 0, 0);
      break;
    }
    case 'daggers': {
      const bladeMat = mat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 0.7, metalness: 0.6 });
      addPart(rightArm, new ConeGeometry(0.08, 0.65, 4), bladeMat, 0, -0.25, 0.28, 1.1, 0, 0);
      addPart(leftArm, new ConeGeometry(0.08, 0.65, 4), bladeMat, 0, -0.25, 0.28, 1.1, 0, 0);
      break;
    }
    case 'sun-staff': {
      addPart(rightArm, new CylinderGeometry(0.05, 0.06, 1.4, 6), trimMat, 0, -0.15, 0.22, 0.25, 0, 0);
      const sun = addPart(rightArm, new SphereGeometry(0.18, 10, 10), mat(0xffe066, { emissive: 0xffb703, emissiveIntensity: 1.1 }), 0, 0.6, 0.4);
      orbitals.push(sun);
      break;
    }
    case 'hammer-shield': {
      addPart(rightArm, new CylinderGeometry(0.06, 0.06, 1.15, 6), woodMat, 0, -0.28, 0.28, 0.6, 0, 0);
      addPart(rightArm, new BoxGeometry(0.36, 0.28, 0.45), mat(0x52734d, { roughness: 0.8 }), 0, -0.68, 0.56, 0.6, 0, 0);
      addPart(leftArm, new CylinderGeometry(0.36, 0.36, 0.1, 7), woodMat, 0.08, -0.15, 0.28, Math.PI / 2, 0, 0);
      break;
    }
    case 'frost-scepter': {
      const iceMat = mat(0x99f6ff, { emissive: 0x38bdf8, emissiveIntensity: 1.0, roughness: 0.15 });
      addPart(rightArm, new CylinderGeometry(0.045, 0.055, 1.35, 6), iceMat, 0, -0.15, 0.22, 0.22, 0, 0);
      const shard = addPart(rightArm, new OctahedronGeometry(0.22, 0), iceMat, 0, 0.58, 0.38);
      orbitals.push(shard);
      break;
    }
    case 'thunder-hammer': {
      const boltMat = mat(0xffe066, { emissive: 0xffb703, emissiveIntensity: 0.9, metalness: 0.5 });
      addPart(rightArm, new CylinderGeometry(0.055, 0.06, 1.25, 6), woodMat, 0, -0.25, 0.28, 0.65, 0, 0);
      addPart(rightArm, new BoxGeometry(0.42, 0.3, 0.52), boltMat, 0, -0.68, 0.58, 0.65, 0, 0);
      break;
    }
    case 'harp': {
      const harp = addPart(leftArm, new TorusGeometry(0.32, 0.045, 6, 14), trimMat, 0.08, -0.1, 0.32, 0, 0.4, 0);
      orbitals.push(harp);
      break;
    }
    case 'storm-blades': {
      const boltBlade = mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.95, metalness: 0.7 });
      addPart(rightArm, new BoxGeometry(0.08, 0.95, 0.12), boltBlade, 0, -0.32, 0.32, 0.95, 0, 0);
      addPart(leftArm, new BoxGeometry(0.08, 0.95, 0.12), boltBlade, 0, -0.32, 0.32, 0.95, 0, 0);
      break;
    }
    case 'cannon': {
      addPart(rightArm, new CylinderGeometry(0.14, 0.16, 0.95, 8), mat(0x334155, { metalness: 0.7 }), 0, -0.18, 0.42, Math.PI / 2, 0, 0);
      addPart(rightArm, new SphereGeometry(0.14, 7, 7), mat(0xff7a29, { emissive: 0xff5500, emissiveIntensity: 1.3 }), 0, -0.18, 0.92);
      break;
    }
    default: break;
  }
}

export function createHeroModel(hero) {
  const style = HERO_STYLE[hero.id] ?? HERO_STYLE['shield-knight'];
  const root = new Group();
  const body = new Group();
  root.add(body);

  const flashMeshes = [];
  const orbitals = [];

  const armorTex = createSurfaceTexture('armor');
  const armorMat = mat(style.armor, { map: armorTex, bumpMap: armorTex, bumpScale: 0.03, roughness: 0.48, metalness: 0.28 });
  const trimMat = mat(style.trim, { map: armorTex, metalness: 0.55, roughness: 0.32 });
  const capeMat = mat(style.cape, { roughness: 0.85 });
  const skinMat = mat(style.skin, { roughness: 0.72, flat: false });
  const hairMat = mat(style.hair, { roughness: 0.7 });
  const darkMat = mat(0x1f2433, { roughness: 0.8 });

  // Legs
  addPart(body, new CapsuleGeometry(0.12, 0.26, 4, 6), darkMat, -0.15, 0.24, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.12, 0.26, 4, 6), darkMat, 0.15, 0.24, 0, 0, 0, 0, flashMeshes);

  // Torso & shoulder pauldrons
  addPart(body, new CylinderGeometry(0.28, 0.34, 0.66, 7), armorMat, 0, 0.74, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.68, 0.14, 0.38), trimMat, 0, 1.0, 0, 0, 0, 0, flashMeshes);

  // Flowing back cape
  addPart(body, new BoxGeometry(0.56, 0.68, 0.08), capeMat, 0, 0.68, -0.26, 0.18, 0, 0);

  // Head + expressive eyes
  addPart(body, new SphereGeometry(0.28, 10, 10), skinMat, 0, 1.32, 0.02, 0, 0, 0, flashMeshes);
  const eyeMat = new MeshBasicMaterial({ color: 0x111827 });
  addPart(body, new SphereGeometry(0.038, 6, 6), eyeMat, -0.1, 1.33, 0.26);
  addPart(body, new SphereGeometry(0.038, 6, 6), eyeMat, 0.1, 1.33, 0.26);

  // Hair / Headgear
  if (style.hat === 'wizard') {
    addPart(body, new CylinderGeometry(0.42, 0.42, 0.06, 10), armorMat, 0, 1.54, 0);
    addPart(body, new ConeGeometry(0.28, 0.62, 8), armorMat, 0, 1.84, -0.04, -0.15, 0, 0);
  } else if (style.hat === 'crown') {
    addPart(body, new CylinderGeometry(0.24, 0.2, 0.22, 6), mat(0x99f6ff, { emissive: 0x38bdf8, emissiveIntensity: 0.7 }), 0, 1.62, 0);
  } else if (style.hat === 'halo') {
    const halo = addPart(body, new TorusGeometry(0.26, 0.035, 6, 16), mat(0xffe066, { emissive: 0xffc300, emissiveIntensity: 1.1 }), 0, 1.72, 0, Math.PI / 2, 0, 0);
    orbitals.push(halo);
  } else if (style.hat === 'antlers') {
    addPart(body, new ConeGeometry(0.06, 0.42, 5), mat(0x7f5539), -0.22, 1.68, 0, 0, 0, 0.45);
    addPart(body, new ConeGeometry(0.06, 0.42, 5), mat(0x7f5539), 0.22, 1.68, 0, 0, 0, -0.45);
  } else if (style.hat === 'hood') {
    addPart(body, new SphereGeometry(0.32, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat, 0, 1.36, -0.03);
  } else if (style.hat === 'scarf') {
    addPart(body, new TorusGeometry(0.22, 0.07, 6, 12), trimMat, 0, 1.12, 0.02, Math.PI / 2, 0, 0);
    addPart(body, new SphereGeometry(0.3, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.36, -0.02);
  } else if (style.hat === 'wings') {
    addPart(body, new SphereGeometry(0.31, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, 0, 1.36, -0.02);
    addPart(body, new BoxGeometry(0.36, 0.12, 0.06), trimMat, -0.34, 1.54, 0, 0, 0, 0.55);
    addPart(body, new BoxGeometry(0.36, 0.12, 0.06), trimMat, 0.34, 1.54, 0, 0, 0, -0.55);
  } else if (style.hat === 'goggles') {
    addPart(body, new SphereGeometry(0.31, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, 0, 1.36, -0.02);
    addPart(body, new CylinderGeometry(0.08, 0.08, 0.08, 8), mat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.8 }), -0.11, 1.48, 0.24, Math.PI / 2, 0, 0);
    addPart(body, new CylinderGeometry(0.08, 0.08, 0.08, 8), mat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.8 }), 0.11, 1.48, 0.24, Math.PI / 2, 0, 0);
  } else {
    // Helmet / spiky hair
    addPart(body, new SphereGeometry(0.31, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, 0, 1.36, -0.02);
    addPart(body, new ConeGeometry(0.09, 0.34, 5), trimMat, 0, 1.66, -0.06, -0.35, 0, 0);
  }

  // Articulated arms
  const rightArm = new Group();
  rightArm.position.set(-0.38, 0.96, 0.05);
  addPart(rightArm, new CapsuleGeometry(0.095, 0.32, 4, 6), armorMat, 0, -0.18, 0, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.38, 0.96, 0.05);
  addPart(leftArm, new CapsuleGeometry(0.095, 0.32, 4, 6), armorMat, 0, -0.18, 0, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  attachHeroWeapon(rightArm, leftArm, style, orbitals);

  const overlays = attachSharedOverlays(root, 0.72, 1.9, ROLE_RING[hero.role] ?? 0x60a5fa);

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
    headHeight: 2.15,
    ...overlays,
  };
}

// The minion id is the key of unit.def inside the boss's minions table (matched by identity).
function minionIdOf(unit, bossId) {
  const minions = BOSS_BY_ID[bossId]?.minions ?? {};
  const found = Object.keys(minions).find((id) => minions[id] === unit.def);
  if (!found) throw new Error(`missing appearance: minion of ${bossId}`);
  return found;
}

export function createEnemyModel(unit, bossId) {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const flashMeshes = [];
  const orbitals = [];

  const look = unit.kind === 'minion' ? minionLook(minionIdOf(unit, bossId)) : bossLook(bossId);
  const built = ENEMY_BUILDERS[look.model](body, flashMeshes, orbitals);
  const overlays = attachSharedOverlays(root, built.radius, built.headHeight * 0.85, ROLE_RING.enemy);

  return {
    id: unit.id,
    side: 'enemy',
    kind: unit.kind,
    root,
    body,
    leftArm: built.leftArm,
    rightArm: built.rightArm,
    orbitals,
    flashMeshes,
    ranged: look.ranged,
    projColor: look.projColor,
    headHeight: built.headHeight,
    ...overlays,
  };
}

export { ENEMY_BUILDERS };
