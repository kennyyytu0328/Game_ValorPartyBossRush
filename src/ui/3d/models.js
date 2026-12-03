// Stylized articulated 3D character models for all 8 heroes, 3 bosses, and minions.
import {
  AdditiveBlending,
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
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
import { createLiquidTexture, createSurfaceTexture } from './textures.js';

const ROLE_RING = {
  tank: 0x3b82f6,
  fighter: 0xef4444,
  assassin: 0xa855f7,
  mage: 0x06b6d4,
  marksman: 0x22c55e,
  support: 0xf59e0b,
  enemy: 0xff4d4d,
};

const HERO_STYLE = {
  'shield-knight': {
    armor: 0x4b7be5, trim: 0xffd15c, cape: 0x1e3a8a, skin: 0xffdfc4, hair: 0xf5d07a,
    weapon: 'sword-shield', ranged: false, projColor: 0x7fd4ff,
  },
  'flame-swordsman': {
    armor: 0xc92a2a, trim: 0xff922b, cape: 0x5c1010, skin: 0xf7cfa8, hair: 0xff5429,
    weapon: 'greatsword', ranged: false, projColor: 0xff6b2b,
  },
  'star-mage': {
    armor: 0x2c3e99, trim: 0x6ce5ff, cape: 0x1a1f5c, skin: 0xffe4cc, hair: 0xd6e8ff,
    weapon: 'star-staff', ranged: true, projColor: 0x5ce6ff, hat: 'wizard',
  },
  'gale-ranger': {
    armor: 0x2b8a3e, trim: 0xb2f2bb, cape: 0x1b5e2a, skin: 0xffe0c2, hair: 0x6b4423,
    weapon: 'bow', ranged: true, projColor: 0x69f08a, hat: 'hood',
  },
  'shadow-blade': {
    armor: 0x3b2259, trim: 0xd06bff, cape: 0x201033, skin: 0xf5d6c6, hair: 0x23192d,
    weapon: 'daggers', ranged: false, projColor: 0xd06bff, hat: 'scarf',
  },
  'dawn-priest': {
    armor: 0xf4f1e6, trim: 0xffc93c, cape: 0xe6b800, skin: 0xffe2c6, hair: 0xf2c94c,
    weapon: 'sun-staff', ranged: true, projColor: 0xffe680, hat: 'halo',
  },
  'forest-guardian': {
    armor: 0x4f6d3a, trim: 0x8ce99a, cape: 0x2d4a22, skin: 0x8f6b47, hair: 0x3d7a37,
    weapon: 'hammer-shield', ranged: false, projColor: 0x8ce99a, hat: 'antlers',
  },
  'frost-queen': {
    armor: 0x228be6, trim: 0xa5f3fc, cape: 0x1971c2, skin: 0xfff0e6, hair: 0xdbf8ff,
    weapon: 'frost-scepter', ranged: true, projColor: 0x8ceeff, hat: 'crown',
  },
  'thunder-valkyrie': {
    armor: 0x3b499c, trim: 0xffe066, cape: 0x1e296b, skin: 0xffe4cc, hair: 0xffdf70,
    weapon: 'thunder-hammer', ranged: false, projColor: 0xffe066, hat: 'wings',
  },
  'starlight-bard': {
    armor: 0xdb2777, trim: 0xffe066, cape: 0x6b21a8, skin: 0xffe8d8, hair: 0xf472b6,
    weapon: 'harp', ranged: true, projColor: 0xf472b6, hat: 'halo',
  },
  'storm-duelist': {
    armor: 0x1d4ed8, trim: 0x7dd3fc, cape: 0x0f172a, skin: 0xf7d8ba, hair: 0xbae6fd,
    weapon: 'storm-blades', ranged: false, projColor: 0x38bdf8,
  },
  'ember-gunner': {
    armor: 0xc2410c, trim: 0xfbbf24, cape: 0x451a03, skin: 0xf4cea6, hair: 0x3b1705,
    weapon: 'cannon', ranged: true, projColor: 0xff7a29, hat: 'goggles',
  },
  'glacier-paladin': {
    armor: 0x38bdf8, trim: 0xe0f2fe, cape: 0x0c4a6e, skin: 0xfde4d0, hair: 0xe0f2fe,
    weapon: 'sword-shield', ranged: false, projColor: 0x7dd3fc, hat: 'crown',
  },
  'aurora-oracle': {
    armor: 0x10b981, trim: 0xa7f3d0, cape: 0x064e3b, skin: 0xf6d4b8, hair: 0xccfbf1,
    weapon: 'sun-staff', ranged: true, projColor: 0x5eead4, hat: 'halo',
  },
  'winter-berserker': {
    armor: 0x475569, trim: 0xe2e8f0, cape: 0x1e3a8a, skin: 0xefc29a, hair: 0xcbd5e1,
    weapon: 'greatsword', ranged: false, projColor: 0xbae6fd,
  },
};

function mat(color, opts = {}) {
  return new MeshStandardMaterial({
    color,
    map: opts.map ?? null,
    bumpMap: opts.bumpMap ?? null,
    bumpScale: opts.bumpScale ?? 0.06,
    emissiveMap: opts.emissiveMap ?? null,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.15,
    flatShading: opts.flat ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side,
  });
}

function addPart(parent, geo, material, x, y, z, rx = 0, ry = 0, rz = 0, flashList = null) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  if (flashList) flashList.push(m);
  return m;
}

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

function buildStoneGolem(body, flashMeshes, orbitals) {
  const stoneTex = createSurfaceTexture('moss-stone');
  const leafTex = createSurfaceTexture('foliage');
  const stoneMat = mat(0x9aa8ad, { map: stoneTex, bumpMap: stoneTex, bumpScale: 0.12, roughness: 0.88 });
  const mossMat = mat(0x8be08a, { map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.82 });
  const coreMat = mat(0xffb703, { emissive: 0xff8800, emissiveIntensity: 1.4, roughness: 0.25 });

  // Massive legs
  addPart(body, new BoxGeometry(0.7, 0.9, 0.7), stoneMat, -0.65, 0.45, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.7, 0.9, 0.7), stoneMat, 0.65, 0.45, 0, 0, 0, 0, flashMeshes);

  // Towering mossy boulder torso
  addPart(body, new DodecahedronGeometry(1.35, 0), stoneMat, 0, 1.85, 0, 0.1, 0.4, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(0.68, 0), mossMat, -0.95, 2.55, 0.1, 0.2, 0.5, 0.3, flashMeshes);
  addPart(body, new DodecahedronGeometry(0.68, 0), mossMat, 0.95, 2.55, -0.1, 0.4, 0.2, 0.1, flashMeshes);

  // Glowing amber rune core in chest
  const core = addPart(body, new OctahedronGeometry(0.42, 0), coreMat, 0, 1.95, 1.05);
  orbitals.push(core);

  // Head + glowing eyes
  addPart(body, new BoxGeometry(0.92, 0.68, 0.82), stoneMat, 0, 3.05, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.2, 0.12, 0.12), coreMat, -0.22, 3.08, 0.62);
  addPart(body, new BoxGeometry(0.2, 0.12, 0.12), coreMat, 0.22, 3.08, 0.62);

  // Giant articulated stone fists
  const rightArm = new Group();
  rightArm.position.set(-1.55, 2.25, 0.15);
  addPart(rightArm, new BoxGeometry(0.62, 1.15, 0.62), stoneMat, 0, -0.55, 0.1, 0, 0, 0.1, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.62, 0), stoneMat, 0, -1.25, 0.28, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.55, 2.25, 0.15);
  addPart(leftArm, new BoxGeometry(0.62, 1.15, 0.62), stoneMat, 0, -0.55, 0.1, 0, 0, -0.1, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.62, 0), stoneMat, 0, -1.25, 0.28, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.9 };
}

function buildSporeKing(body, flashMeshes, orbitals) {
  const stalkMat = mat(0xd8cff0, { roughness: 0.72 });
  const capMat = mat(0x6d28d9, { emissive: 0x4c1d95, emissiveIntensity: 0.45, roughness: 0.45 });
  const glowMat = mat(0x42f5b3, { emissive: 0x2dd4bf, emissiveIntensity: 1.5, roughness: 0.2 });

  // Thick mushroom stalk body
  addPart(body, new CylinderGeometry(0.85, 1.15, 1.95, 9), stalkMat, 0, 1.0, 0, 0, 0, 0, flashMeshes);
  // Menacing glowing teal eyes
  addPart(body, new SphereGeometry(0.16, 8, 8), glowMat, -0.34, 1.35, 0.85);
  addPart(body, new SphereGeometry(0.16, 8, 8), glowMat, 0.34, 1.35, 0.85);

  // Giant bioluminescent mushroom cap
  addPart(body, new ConeGeometry(2.15, 1.45, 11), capMat, 0, 2.55, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(1.75, 1.9, 0.22, 11), glowMat, 0, 1.88, 0);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addPart(body, new SphereGeometry(0.24, 7, 7), glowMat, Math.cos(a) * 1.18, 2.42, Math.sin(a) * 1.18);
  }

  // Orbiting toxic spore pods
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const pod = addPart(body, new DodecahedronGeometry(0.24, 0), glowMat, Math.cos(a) * 2.1, 1.6, Math.sin(a) * 2.1);
    pod.userData.orbitAngle = a;
    pod.userData.orbitRadius = 2.1;
    orbitals.push(pod);
  }

  // Vine/mycelium arms
  const rightArm = new Group();
  rightArm.position.set(-1.1, 1.35, 0.2);
  addPart(rightArm, new CapsuleGeometry(0.22, 0.85, 4, 6), stalkMat, 0, -0.35, 0.2, 0.4, 0, 0.35, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.1, 1.35, 0.2);
  addPart(leftArm, new CapsuleGeometry(0.22, 0.85, 4, 6), stalkMat, 0, -0.35, 0.2, 0.4, 0, -0.35, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 3.7, radius: 1.9 };
}

function buildGoblinChief(body, flashMeshes, orbitals) {
  const skinMat = mat(0x5c9436, { roughness: 0.72 });
  const armorMat = mat(0x3a2e33, { roughness: 0.5, metalness: 0.5 });
  const capeMat = mat(0xb82525, { roughness: 0.8 });
  const goldMat = mat(0xffb703, { metalness: 0.65, roughness: 0.3 });
  const eyeMat = mat(0xff3b30, { emissive: 0xff2200, emissiveIntensity: 1.4 });

  // Sturdy warlord legs
  addPart(body, new CapsuleGeometry(0.28, 0.55, 4, 6), armorMat, -0.48, 0.45, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.28, 0.55, 4, 6), armorMat, 0.48, 0.45, 0, 0, 0, 0, flashMeshes);

  // Hulking armored torso + red cape
  addPart(body, new CylinderGeometry(0.85, 0.72, 1.35, 7), armorMat, 0, 1.42, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.5, 1.65, 0.16), capeMat, 0, 1.35, -0.68, 0.16, 0, 0);
  addPart(body, new SphereGeometry(0.48, 7, 7), armorMat, -1.05, 1.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.48, 7, 7), armorMat, 1.05, 1.95, 0, 0, 0, 0, flashMeshes);

  // Fierce goblin head + pointy ears + horned helm
  addPart(body, new SphereGeometry(0.58, 10, 10), skinMat, 0, 2.48, 0.12, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.16, 0.62, 5), skinMat, -0.62, 2.52, 0.08, 0, 0, 1.25);
  addPart(body, new ConeGeometry(0.16, 0.62, 5), skinMat, 0.62, 2.52, 0.08, 0, 0, -1.25);
  addPart(body, new SphereGeometry(0.1, 6, 6), eyeMat, -0.22, 2.52, 0.62);
  addPart(body, new SphereGeometry(0.1, 6, 6), eyeMat, 0.22, 2.52, 0.62);
  // Horned helm
  addPart(body, new CylinderGeometry(0.56, 0.62, 0.34, 8), armorMat, 0, 2.86, 0.08);
  addPart(body, new ConeGeometry(0.16, 0.75, 6), goldMat, -0.52, 3.25, 0.12, 0.15, 0, 0.55);
  addPart(body, new ConeGeometry(0.16, 0.75, 6), goldMat, 0.52, 3.25, 0.12, 0.15, 0, -0.55);

  // Right arm with giant jagged cleaver
  const rightArm = new Group();
  rightArm.position.set(-1.18, 1.85, 0.15);
  addPart(rightArm, new CapsuleGeometry(0.24, 0.72, 4, 6), skinMat, 0, -0.35, 0.1, 0.2, 0, 0.15, flashMeshes);
  addPart(rightArm, new BoxGeometry(0.26, 1.75, 0.45), mat(0xcbd5e1, { metalness: 0.75, roughness: 0.3 }), 0, -0.75, 0.78, 0.95, 0, 0);
  body.add(rightArm);

  // Left arm with war horn
  const leftArm = new Group();
  leftArm.position.set(1.18, 1.85, 0.15);
  addPart(leftArm, new CapsuleGeometry(0.24, 0.72, 4, 6), skinMat, 0, -0.35, 0.1, 0.2, 0, -0.15, flashMeshes);
  const horn = addPart(leftArm, new ConeGeometry(0.24, 0.85, 7), goldMat, 0.12, -0.45, 0.55, 1.2, 0, -0.3);
  orbitals.push(horn);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 3.9, radius: 1.85 };
}

function buildGoblinMinion(body, flashMeshes) {
  const skinMat = mat(0x6ab04c, { roughness: 0.72 });
  const clothMat = mat(0x7f4f24, { roughness: 0.85 });
  const eyeMat = mat(0xffeb3b, { emissive: 0xff9800, emissiveIntensity: 1.0 });

  addPart(body, new CapsuleGeometry(0.12, 0.2, 4, 6), clothMat, -0.15, 0.18, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.12, 0.2, 4, 6), clothMat, 0.15, 0.18, 0, 0, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.25, 0.3, 0.5, 6), clothMat, 0, 0.58, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.26, 8, 8), skinMat, 0, 1.02, 0.04, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.08, 0.34, 4), skinMat, -0.3, 1.04, 0.02, 0, 0, 1.25);
  addPart(body, new ConeGeometry(0.08, 0.34, 4), skinMat, 0.3, 1.04, 0.02, 0, 0, -1.25);
  addPart(body, new SphereGeometry(0.05, 5, 5), eyeMat, -0.1, 1.04, 0.26);
  addPart(body, new SphereGeometry(0.05, 5, 5), eyeMat, 0.1, 1.04, 0.26);

  const rightArm = new Group();
  rightArm.position.set(-0.32, 0.72, 0.05);
  addPart(rightArm, new CapsuleGeometry(0.08, 0.24, 4, 5), skinMat, 0, -0.12, 0, 0, 0, 0, flashMeshes);
  addPart(rightArm, new ConeGeometry(0.07, 0.52, 4), mat(0xd1d5db, { metalness: 0.7 }), 0, -0.22, 0.25, 1.15, 0, 0);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.32, 0.72, 0.05);
  addPart(leftArm, new CapsuleGeometry(0.08, 0.24, 4, 5), skinMat, 0, -0.12, 0, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 1.55, radius: 0.65 };
}

function buildLavaColossus(body, flashMeshes, orbitals) {
  const magmaTex = createSurfaceTexture('magma-rock');
  const obsidianMat = mat(0xd8d0dc, {
    map: magmaTex, bumpMap: magmaTex, bumpScale: 0.12, emissive: 0xff5500, emissiveMap: magmaTex, emissiveIntensity: 0.5, roughness: 0.75, metalness: 0.25,
  });
  const magmaMat = mat(0xff6b2b, { emissive: 0xff4500, emissiveIntensity: 1.5, roughness: 0.2 });

  addPart(body, new BoxGeometry(0.75, 0.95, 0.75), obsidianMat, -0.68, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.75, 0.95, 0.75), obsidianMat, 0.68, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(1.42, 0), obsidianMat, 0, 1.92, 0, 0.2, 0.5, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.42, 1.05, 5), magmaMat, -1.15, 2.85, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.42, 1.05, 5), magmaMat, 1.15, 2.85, 0, 0, 0, -0.45);
  const core = addPart(body, new OctahedronGeometry(0.5, 0), magmaMat, 0, 1.98, 1.12);
  orbitals.push(core);

  addPart(body, new BoxGeometry(0.95, 0.72, 0.85), obsidianMat, 0, 3.15, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0xfef08a, { emissive: 0xffc300, emissiveIntensity: 1.6 }), -0.24, 3.18, 0.64);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0xfef08a, { emissive: 0xffc300, emissiveIntensity: 1.6 }), 0.24, 3.18, 0.64);

  const rightArm = new Group();
  rightArm.position.set(-1.62, 2.3, 0.15);
  addPart(rightArm, new BoxGeometry(0.66, 1.2, 0.66), obsidianMat, 0, -0.58, 0.1, 0, 0, 0.12, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.66, 0), magmaMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.62, 2.3, 0.15);
  addPart(leftArm, new BoxGeometry(0.66, 1.2, 0.66), obsidianMat, 0, -0.58, 0.1, 0, 0, -0.12, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.66, 0), magmaMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.95 };
}

function buildFlameShaman(body, flashMeshes, orbitals) {
  const robeMat = mat(0x991b1b, { roughness: 0.7 });
  const goldMat = mat(0xfbbf24, { metalness: 0.65, roughness: 0.3 });
  const fireMat = mat(0xff8800, { emissive: 0xff4500, emissiveIntensity: 1.55, roughness: 0.2 });

  addPart(body, new ConeGeometry(1.15, 2.3, 8), robeMat, 0, 1.35, 0, 0, 0, 0, flashMeshes);
  addPart(body, new TorusGeometry(0.95, 0.12, 6, 16), goldMat, 0, 2.15, 0, Math.PI / 2, 0, 0);
  addPart(body, new ConeGeometry(0.75, 1.15, 7), mat(0x450a0a), 0, 2.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.14, 6, 6), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.6 }), -0.22, 2.75, 0.54);
  addPart(body, new SphereGeometry(0.14, 6, 6), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.6 }), 0.22, 2.75, 0.54);

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const orb = addPart(body, new SphereGeometry(0.24, 8, 8), fireMat, Math.cos(a) * 1.85, 2.0, Math.sin(a) * 1.85);
    orb.userData.orbitAngle = a;
    orb.userData.orbitRadius = 1.85;
    orbitals.push(orb);
  }

  const rightArm = new Group();
  rightArm.position.set(-0.98, 2.05, 0.18);
  addPart(rightArm, new CylinderGeometry(0.08, 0.08, 2.4, 6), goldMat, 0, 0.1, 0.35, 0.25, 0, 0);
  addPart(rightArm, new OctahedronGeometry(0.38, 0), fireMat, 0, 1.35, 0.65);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.98, 2.05, 0.18);
  addPart(leftArm, new CapsuleGeometry(0.18, 0.72, 4, 6), robeMat, 0, -0.28, 0.2, 0.4, 0, -0.3, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.1, radius: 1.75 };
}

function buildMagmaDragon(body, flashMeshes, orbitals) {
  const scaleTex = createSurfaceTexture('dragon-scale');
  const lavaTex = createLiquidTexture('lava');
  const scaleMat = mat(0x94a3b8, {
    map: scaleTex, bumpMap: scaleTex, bumpScale: 0.12, roughness: 0.48, metalness: 0.42,
  });
  const wingMat = mat(0xdc2626, {
    map: lavaTex, emissive: 0xb91c1c, emissiveMap: lavaTex, emissiveIntensity: 0.65, roughness: 0.55,
  });
  const magmaMat = mat(0xffffff, {
    map: lavaTex, emissive: 0xff5500, emissiveMap: lavaTex, emissiveIntensity: 1.35, roughness: 0.25,
  });
  const hornMat = mat(0xffd15c, { metalness: 0.65, roughness: 0.28 });

  addPart(body, new DodecahedronGeometry(1.38, 1), scaleMat, 0, 1.65, -0.1, 0.2, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.92, 10, 10), magmaMat, 0, 1.48, 0.62);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, -0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, 0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.45, 2.2, 6), scaleMat, 0, 0.95, -1.75, -1.25, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.48, 0.65, 1.05, 8), scaleMat, 0, 2.75, 0.45, 0.35, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.02, 0.76, 1.35), scaleMat, 0, 3.35, 0.95, 0.1, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.18, 1.25, 6), hornMat, -0.44, 4.08, 0.42, -0.48, 0, 0.35);
  addPart(body, new ConeGeometry(0.18, 1.25, 6), hornMat, 0.44, 4.08, 0.42, -0.48, 0, -0.35);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.8 }), -0.34, 3.45, 1.56);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xfef08a, { emissive: 0xffe066, emissiveIntensity: 1.8 }), 0.34, 3.45, 1.56);

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const ember = addPart(body, new OctahedronGeometry(0.22, 0), magmaMat, Math.cos(a) * 2.2, 2.2, Math.sin(a) * 2.2);
    ember.userData.orbitAngle = a;
    ember.userData.orbitRadius = 2.2;
    orbitals.push(ember);
  }

  // Sculpted 2-segment bat-like fiery wings with dark armored leading edge
  const rightArm = new Group();
  rightArm.position.set(-1.1, 2.35, -0.2);
  addPart(rightArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, -0.82, 0.42, -0.22, 0.22, -0.32, 0.32, flashMeshes);
  addPart(rightArm, new ConeGeometry(0.75, 1.45, 4), wingMat, -1.95, 0.72, -0.48, 0.22, -0.32, 1.22, flashMeshes);
  addPart(rightArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, -1.1, 1.05, -0.25, 0.22, -0.32, 0.32);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.1, 2.35, -0.2);
  addPart(leftArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, 0.82, 0.42, -0.22, 0.22, 0.32, -0.32, flashMeshes);
  addPart(leftArm, new ConeGeometry(0.75, 1.45, 4), wingMat, 1.95, 0.72, -0.48, 0.22, 0.32, -1.22, flashMeshes);
  addPart(leftArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, 1.1, 1.05, -0.25, 0.22, 0.32, -0.32);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.55, radius: 2.15 };
}

function buildEmberImp(body, flashMeshes) {
  const impMat = mat(0xea580c, { emissive: 0x9a3412, emissiveIntensity: 0.45, roughness: 0.65 });
  const hornMat = mat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.9 });
  addPart(body, new SphereGeometry(0.36, 8, 8), impMat, 0, 0.85, 0, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, -0.24, 1.25, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, 0.24, 1.25, 0, 0, 0, -0.45);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, -0.12, 0.9, 0.32);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, 0.12, 0.9, 0.32);
  const rightArm = new Group();
  rightArm.position.set(-0.36, 0.82, 0);
  addPart(rightArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.36, 0.82, 0);
  addPart(leftArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.6, radius: 0.65 };
}

function buildFrostYeti(body, flashMeshes, orbitals) {
  const iceTex = createSurfaceTexture('ice-rock');
  const furMat = mat(0xdbf4ff, { roughness: 0.78 });
  const iceMat = mat(0x7dd3fc, {
    map: iceTex, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.2,
  });

  addPart(body, new BoxGeometry(0.76, 0.96, 0.76), furMat, -0.7, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.76, 0.96, 0.76), furMat, 0.7, 0.48, 0, 0, 0, 0, flashMeshes);
  addPart(body, new DodecahedronGeometry(1.45, 0), furMat, 0, 1.95, 0, 0.15, 0.4, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.36, 1.1, 5), iceMat, -1.15, 2.9, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.36, 1.1, 5), iceMat, 1.15, 2.9, 0, 0, 0, -0.45);
  const core = addPart(body, new OctahedronGeometry(0.42, 0), iceMat, 0, 2.0, 1.15);
  orbitals.push(core);

  addPart(body, new BoxGeometry(0.95, 0.76, 0.86), furMat, 0, 3.18, 0.2, 0, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 }), -0.24, 3.22, 0.65);
  addPart(body, new BoxGeometry(0.24, 0.13, 0.12), mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.7 }), 0.24, 3.22, 0.65);

  const rightArm = new Group();
  rightArm.position.set(-1.62, 2.32, 0.15);
  addPart(rightArm, new BoxGeometry(0.64, 1.2, 0.64), furMat, 0, -0.58, 0.1, 0, 0, 0.12, flashMeshes);
  addPart(rightArm, new DodecahedronGeometry(0.68, 0), iceMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.62, 2.32, 0.15);
  addPart(leftArm, new BoxGeometry(0.64, 1.2, 0.64), furMat, 0, -0.58, 0.1, 0, 0, -0.12, flashMeshes);
  addPart(leftArm, new DodecahedronGeometry(0.68, 0), iceMat, 0, -1.32, 0.3, 0, 0, 0, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.35, radius: 1.95 };
}

function buildIceLich(body, flashMeshes, orbitals) {
  const robeMat = mat(0x1e3a8a, { roughness: 0.65 });
  const trimMat = mat(0x7dd3fc, { metalness: 0.55, roughness: 0.25 });
  const crystalMat = mat(0xa5f3fc, { emissive: 0x06b6d4, emissiveIntensity: 1.4, roughness: 0.18 });

  addPart(body, new ConeGeometry(1.12, 2.35, 8), robeMat, 0, 1.38, 0, 0, 0, 0, flashMeshes);
  addPart(body, new TorusGeometry(0.92, 0.11, 6, 16), trimMat, 0, 2.18, 0, Math.PI / 2, 0, 0);
  addPart(body, new ConeGeometry(0.72, 1.15, 7), mat(0x0f172a), 0, 2.98, 0, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.16, 0.65, 5), crystalMat, -0.32, 3.62, 0, 0, 0, 0.25);
  addPart(body, new ConeGeometry(0.16, 0.65, 5), crystalMat, 0.32, 3.62, 0, 0, 0, -0.25);
  addPart(body, new SphereGeometry(0.13, 6, 6), mat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.8 }), -0.22, 2.78, 0.52);
  addPart(body, new SphereGeometry(0.13, 6, 6), mat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.8 }), 0.22, 2.78, 0.52);

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const shard = addPart(body, new OctahedronGeometry(0.24, 0), crystalMat, Math.cos(a) * 1.85, 2.05, Math.sin(a) * 1.85);
    shard.userData.orbitAngle = a;
    shard.userData.orbitRadius = 1.85;
    orbitals.push(shard);
  }

  const rightArm = new Group();
  rightArm.position.set(-0.98, 2.08, 0.18);
  addPart(rightArm, new CylinderGeometry(0.08, 0.08, 2.45, 6), trimMat, 0, 0.1, 0.35, 0.25, 0, 0);
  addPart(rightArm, new OctahedronGeometry(0.38, 0), crystalMat, 0, 1.38, 0.65);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(0.98, 2.08, 0.18);
  addPart(leftArm, new CapsuleGeometry(0.18, 0.72, 4, 6), robeMat, 0, -0.28, 0.2, 0.4, 0, -0.3, flashMeshes);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.15, radius: 1.75 };
}

function buildFrostWyrm(body, flashMeshes, orbitals) {
  const scaleTex = createSurfaceTexture('dragon-scale');
  const iceTex = createLiquidTexture('ice');
  const scaleMat = mat(0x7dd3fc, {
    map: scaleTex, bumpMap: scaleTex, bumpScale: 0.12, roughness: 0.35, metalness: 0.45,
  });
  const wingMat = mat(0x0284c7, {
    map: iceTex, emissive: 0x0369a1, emissiveMap: iceTex, emissiveIntensity: 0.7, roughness: 0.4,
  });
  const crystalMat = mat(0xe0f2fe, {
    map: iceTex, emissive: 0x38bdf8, emissiveMap: iceTex, emissiveIntensity: 1.3, roughness: 0.18,
  });
  const hornMat = mat(0xbae6fd, { metalness: 0.55, roughness: 0.22 });

  addPart(body, new DodecahedronGeometry(1.38, 1), scaleMat, 0, 1.65, -0.1, 0.2, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.92, 10, 10), crystalMat, 0, 1.48, 0.62);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, -0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new CapsuleGeometry(0.32, 0.65, 4, 6), scaleMat, 0.78, 0.5, 0.25, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.45, 2.2, 6), scaleMat, 0, 0.95, -1.75, -1.25, 0, 0, flashMeshes);
  addPart(body, new CylinderGeometry(0.48, 0.65, 1.05, 8), scaleMat, 0, 2.75, 0.45, 0.35, 0, 0, flashMeshes);
  addPart(body, new BoxGeometry(1.02, 0.76, 1.35), scaleMat, 0, 3.35, 0.95, 0.1, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.18, 1.3, 6), hornMat, -0.44, 4.1, 0.42, -0.48, 0, 0.35);
  addPart(body, new ConeGeometry(0.18, 1.3, 6), hornMat, 0.44, 4.1, 0.42, -0.48, 0, -0.35);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xe0f2fe, { emissive: 0x5eead4, emissiveIntensity: 1.9 }), -0.34, 3.45, 1.56);
  addPart(body, new SphereGeometry(0.14, 7, 7), mat(0xe0f2fe, { emissive: 0x5eead4, emissiveIntensity: 1.9 }), 0.34, 3.45, 1.56);

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const shard = addPart(body, new OctahedronGeometry(0.24, 0), crystalMat, Math.cos(a) * 2.2, 2.25, Math.sin(a) * 2.2);
    shard.userData.orbitAngle = a;
    shard.userData.orbitRadius = 2.2;
    orbitals.push(shard);
  }

  const rightArm = new Group();
  rightArm.position.set(-1.1, 2.35, -0.2);
  addPart(rightArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, -0.82, 0.42, -0.22, 0.22, -0.32, 0.32, flashMeshes);
  addPart(rightArm, new ConeGeometry(0.75, 1.45, 4), wingMat, -1.95, 0.72, -0.48, 0.22, -0.32, 1.22, flashMeshes);
  addPart(rightArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, -1.1, 1.05, -0.25, 0.22, -0.32, 0.32);
  body.add(rightArm);

  const leftArm = new Group();
  leftArm.position.set(1.1, 2.35, -0.2);
  addPart(leftArm, new BoxGeometry(1.6, 1.15, 0.12), wingMat, 0.82, 0.42, -0.22, 0.22, 0.32, -0.32, flashMeshes);
  addPart(leftArm, new ConeGeometry(0.75, 1.45, 4), wingMat, 1.95, 0.72, -0.48, 0.22, 0.32, -1.22, flashMeshes);
  addPart(leftArm, new BoxGeometry(2.35, 0.16, 0.18), hornMat, 1.1, 1.05, -0.25, 0.22, 0.32, -0.32);
  body.add(leftArm);

  return { leftArm, rightArm, headHeight: 4.55, radius: 2.15 };
}

function buildFrostWisp(body, flashMeshes) {
  const wispMat = mat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.2 });
  const eyeMat = mat(0xe0f2fe, { emissive: 0xffffff, emissiveIntensity: 1.5 });
  addPart(body, new OctahedronGeometry(0.42, 0), wispMat, 0, 0.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, -0.12, 0.98, 0.3);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, 0.12, 0.98, 0.3);
  const rightArm = new Group();
  rightArm.position.set(-0.38, 0.9, 0);
  addPart(rightArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.38, 0.9, 0);
  addPart(leftArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.65, radius: 0.65 };
}

export function createEnemyModel(unit, bossId) {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const flashMeshes = [];
  const orbitals = [];

  let built;
  if (unit.kind === 'minion') {
    built = bossId === 'flame-shaman'
      ? buildEmberImp(body, flashMeshes)
      : bossId === 'ice-lich'
        ? buildFrostWisp(body, flashMeshes)
        : buildGoblinMinion(body, flashMeshes);
  } else if (bossId === 'spore-king') {
    built = buildSporeKing(body, flashMeshes, orbitals);
  } else if (bossId === 'goblin-chief') {
    built = buildGoblinChief(body, flashMeshes, orbitals);
  } else if (bossId === 'lava-colossus') {
    built = buildLavaColossus(body, flashMeshes, orbitals);
  } else if (bossId === 'flame-shaman') {
    built = buildFlameShaman(body, flashMeshes, orbitals);
  } else if (bossId === 'magma-dragon') {
    built = buildMagmaDragon(body, flashMeshes, orbitals);
  } else if (bossId === 'frost-yeti') {
    built = buildFrostYeti(body, flashMeshes, orbitals);
  } else if (bossId === 'ice-lich') {
    built = buildIceLich(body, flashMeshes, orbitals);
  } else if (bossId === 'frost-wyrm') {
    built = buildFrostWyrm(body, flashMeshes, orbitals);
  } else {
    built = buildStoneGolem(body, flashMeshes, orbitals);
  }

  const overlays = attachSharedOverlays(root, built.radius, built.headHeight * 0.85, ROLE_RING.enemy);
  const isFrostBoss = bossId === 'frost-yeti' || bossId === 'ice-lich' || bossId === 'frost-wyrm';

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
    ranged: (unit.kind === 'boss' && (bossId === 'spore-king' || bossId === 'flame-shaman' || bossId === 'magma-dragon' || bossId === 'ice-lich' || bossId === 'frost-wyrm'))
      || (unit.kind === 'minion' && (bossId === 'flame-shaman' || bossId === 'ice-lich')),
    projColor: bossId === 'spore-king' ? 0x52ffc8 : isFrostBoss ? 0x7dd3fc : 0xff7043,
    headHeight: built.headHeight,
    ...overlays,
  };
}
