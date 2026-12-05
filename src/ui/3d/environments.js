// Handcrafted stylized 3D arenas for each boss, inspired by vibrant 3/4-isometric fantasy RPG battlegrounds.
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
} from './vendor/three-slim.js';
import {
  createArenaBumpTexture,
  createArenaGroundTexture,
  createGlowTexture,
  createLiquidTexture,
} from './textures.js';
import { bossLook } from './appearance.js';
import { PROP_BUILDERS } from './props/index.js';

export const ENV_PRESETS = {
  'stone-golem': {
    sky: 0x1c3148,
    fog: 0x1e384b,
    fogDensity: 0.022,
    hemiSky: 0xb7ecff,
    hemiGround: 0x2b4a33,
    hemiInt: 1.05,
    sunColor: 0xfff0cf,
    sunInt: 1.55,
    rimColor: 0x4cc9ff,
    rimInt: 1.1,
    particleColor: 0xb8ff94,
    waterColor: 0x3b9ec7,
    ringColor: 0x62e5ff,
  },
  'spore-king': {
    sky: 0x130e2b,
    fog: 0x181136,
    fogDensity: 0.026,
    hemiSky: 0x8d7dff,
    hemiGround: 0x183834,
    hemiInt: 0.95,
    sunColor: 0xc2b0ff,
    sunInt: 1.2,
    rimColor: 0x42f5b3,
    rimInt: 1.6,
    particleColor: 0x6effc7,
    waterColor: 0x27b58c,
    ringColor: 0x57f7b8,
  },
  'goblin-chief': {
    sky: 0x2a1414,
    fog: 0x2e1714,
    fogDensity: 0.024,
    hemiSky: 0xffb37a,
    hemiGround: 0x3b2218,
    hemiInt: 0.95,
    sunColor: 0xffc68a,
    sunInt: 1.45,
    rimColor: 0xff5a26,
    rimInt: 1.5,
    particleColor: 0xffa63d,
    waterColor: 0xe64d19,
    ringColor: 0xff8a3d,
  },
  'lava-colossus': {
    sky: 0x260d10,
    fog: 0x2b1012,
    fogDensity: 0.025,
    hemiSky: 0xff9a66,
    hemiGround: 0x3b1512,
    hemiInt: 1.0,
    sunColor: 0xffb570,
    sunInt: 1.45,
    rimColor: 0xff5500,
    rimInt: 1.8,
    particleColor: 0xff9933,
    waterColor: 0xff5500,
    ringColor: 0xff7b29,
  },
  'flame-shaman': {
    sky: 0x240b18,
    fog: 0x290d1b,
    fogDensity: 0.026,
    hemiSky: 0xff9e7d,
    hemiGround: 0x36111e,
    hemiInt: 0.95,
    sunColor: 0xffc978,
    sunInt: 1.35,
    rimColor: 0xff7722,
    rimInt: 1.9,
    particleColor: 0xffcc4d,
    waterColor: 0xff621a,
    ringColor: 0xffb733,
  },
  'magma-dragon': {
    sky: 0x1f0708,
    fog: 0x26090b,
    fogDensity: 0.023,
    hemiSky: 0xff8855,
    hemiGround: 0x42100c,
    hemiInt: 1.0,
    sunColor: 0xffc266,
    sunInt: 1.55,
    rimColor: 0xff3b14,
    rimInt: 2.2,
    particleColor: 0xffd152,
    waterColor: 0xff4500,
    ringColor: 0xffd147,
  },
  'frost-yeti': {
    sky: 0x10233d,
    fog: 0x142b4a,
    fogDensity: 0.022,
    hemiSky: 0xdbf4ff,
    hemiGround: 0x234466,
    hemiInt: 1.15,
    sunColor: 0xe6f6ff,
    sunInt: 1.5,
    rimColor: 0x38bdf8,
    rimInt: 1.5,
    particleColor: 0xe0f2fe,
    waterColor: 0x38bdf8,
    ringColor: 0x7dd3fc,
  },
  'ice-lich': {
    sky: 0x0c1330,
    fog: 0x10193d,
    fogDensity: 0.025,
    hemiSky: 0xa5d8ff,
    hemiGround: 0x1b2854,
    hemiInt: 1.0,
    sunColor: 0xbce6ff,
    sunInt: 1.3,
    rimColor: 0x22d3ee,
    rimInt: 1.8,
    particleColor: 0x67e8f9,
    waterColor: 0x06b6d4,
    ringColor: 0x67e8f9,
  },
  'frost-wyrm': {
    sky: 0x091a33,
    fog: 0x0c2140,
    fogDensity: 0.022,
    hemiSky: 0xc2f0ff,
    hemiGround: 0x183454,
    hemiInt: 1.1,
    sunColor: 0xd8f3ff,
    sunInt: 1.55,
    rimColor: 0x2dd4bf,
    rimInt: 2.0,
    particleColor: 0x99f6e4,
    waterColor: 0x38bdf8,
    ringColor: 0x5eead4,
  },
  'abyss-gargoyle': {
    sky: 0x2a1148,
    fog: 0x2f1650,
    fogDensity: 0.018,
    hemiSky: 0xe6d6ff,
    hemiGround: 0x4a2d78,
    hemiInt: 1.25,
    sunColor: 0xf5ecff,
    sunInt: 1.75,
    rimColor: 0xa855f7,
    rimInt: 1.7,
    particleColor: 0xc084fc,
    waterColor: 0x7e22ce,
    ringColor: 0xc084fc,
  },
  'abyss-assassin': {
    sky: 0x231038,
    fog: 0x2a1446,
    fogDensity: 0.02,
    hemiSky: 0xecd4ff,
    hemiGround: 0x42266c,
    hemiInt: 1.2,
    sunColor: 0xf8e8ff,
    sunInt: 1.7,
    rimColor: 0xc026d3,
    rimInt: 1.9,
    particleColor: 0xe879f9,
    waterColor: 0x86198f,
    ringColor: 0xe879f9,
  },
  'void-mage': {
    sky: 0x1a0a30,
    fog: 0x200c3a,
    fogDensity: 0.021,
    hemiSky: 0xf0d0ff,
    hemiGround: 0x3a1f62,
    hemiInt: 1.15,
    sunColor: 0xfbe6ff,
    sunInt: 1.65,
    rimColor: 0xd946ef,
    rimInt: 2.1,
    particleColor: 0xf0abfc,
    waterColor: 0xa21caf,
    ringColor: 0xd946ef,
  },
};

function buildAmbientParticles(colorHex, count = 70) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.5 + Math.random() * 11.5;
    pos[i * 3] = Math.cos(angle) * radius;
    pos[i * 3 + 1] = 0.5 + Math.random() * 4.5;
    pos[i * 3 + 2] = Math.sin(angle) * radius - 1.0;
    phases[i] = Math.random() * Math.PI * 2;
  }
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const mat = new PointsMaterial({
    size: 0.42,
    map: createGlowTexture('#ffffff', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)'),
    color: colorHex,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geo, mat);
  return { points, phases };
}

function envPreset(bossId) {
  const preset = ENV_PRESETS[bossId];
  if (!preset) throw new Error(`missing appearance: environment ${bossId}`);
  return preset;
}

export function buildArenaEnvironment(scene, bossId) {
  const look = bossLook(bossId);
  const preset = envPreset(bossId);
  scene.background = new Color(preset.sky);
  scene.fog = new FogExp2(preset.fog, preset.fogDensity);

  const root = new Group();
  scene.add(root);

  // Lighting setup: warm key light with soft shadows + sky/ground hemisphere + dramatic rim light
  const hemi = new HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiInt);
  root.add(hemi);

  const ambient = new AmbientLight(0xffffff, 0.22);
  root.add(ambient);

  const sun = new DirectionalLight(preset.sunColor, preset.sunInt);
  sun.position.set(9, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 42;
  const d = 12;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.001;
  root.add(sun);

  const rimLight = new PointLight(preset.rimColor, preset.rimInt, 24);
  rimLight.position.set(-6, 5, -7);
  root.add(rimLight);

  const spellLight = new PointLight(0xffe08a, 0, 18);
  spellLight.position.set(0, 3.5, 0);
  root.add(spellLight);

  // 1024px Hand-painted battleground disc with carved flagstone bump relief
  const groundTex = createArenaGroundTexture(bossId);
  const groundBump = createArenaBumpTexture();
  const groundMat = new MeshStandardMaterial({
    map: groundTex, bumpMap: groundBump, bumpScale: 0.14, roughness: 0.86, metalness: 0.06,
  });
  const ground = new Mesh(new CircleGeometry(14.5, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Outer surrounding floor so camera edges never show void
  const outerMat = new MeshStandardMaterial({ color: preset.fog, roughness: 1 });
  const outerFloor = new Mesh(new PlaneGeometry(80, 80), outerMat);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  root.add(outerFloor);

  // Glowing battle rune ring on ground
  const runeRingMat = new MeshBasicMaterial({
    color: preset.ringColor, transparent: true, opacity: 0.32, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
  const runeRing = new Mesh(new RingGeometry(4.6, 4.95, 48), runeRingMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.02;
  root.add(runeRing);

  // Flowing animated water / spore stream / lava river / frozen creek along back-right edge
  const { liquid } = look;
  const liquidTex = createLiquidTexture(liquid.kind);
  const waterMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: liquidTex,
    emissive: preset.waterColor,
    emissiveMap: liquidTex,
    emissiveIntensity: liquid.emissiveIntensity,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
  });
  const stream = new Mesh(new PlaneGeometry(18, 3.4), waterMat);
  stream.rotation.x = -Math.PI / 2;
  stream.rotation.z = -0.45;
  stream.position.set(6.5, 0.015, -6.5);
  root.add(stream);

  const animatedCrystals = [];
  const animatedFlames = [];

  const anim = { crystals: animatedCrystals, flames: animatedFlames };
  for (const prop of look.props) PROP_BUILDERS[prop.kind](root, prop, anim);

  // Drifting ambient 3D particles
  const ambientParticles = buildAmbientParticles(preset.particleColor, 72);
  root.add(ambientParticles.points);

  let spellFlash = 0;

  return {
    root,
    pulseSpellLight(colorHex, intensity = 3.2) {
      spellLight.color.setHex(colorHex);
      spellLight.intensity = intensity;
      spellFlash = intensity;
    },
    setThreat(progress) {
      if (progress === null) {
        runeRingMat.color.setHex(preset.ringColor);
        runeRingMat.opacity = 0.32;
      } else {
        runeRingMat.color.setHex(0xff3030);
        runeRingMat.opacity = 0.35 + progress * 0.48;
      }
    },
    update(dt, time) {
      runeRing.rotation.z = time * 0.14;
      liquidTex.offset.x = (liquidTex.offset.x + dt * liquid.flowSpeed) % 1;
      for (let i = 0; i < animatedCrystals.length; i += 1) {
        const c = animatedCrystals[i];
        c.position.y = 1.95 + Math.sin(time * 2.4 + i * 1.4) * 0.12;
        c.rotation.y = time * 1.1 + i;
      }
      for (let i = 0; i < animatedFlames.length; i += 1) {
        const f = animatedFlames[i];
        const flicker = 0.88 + Math.sin(time * 14 + i * 2.1) * 0.16;
        f.scale.set(1, flicker, 1);
      }
      // Drift ambient particles upward & gently sway
      const posAttr = ambientParticles.points.geometry.getAttribute('position');
      const { phases } = ambientParticles;
      for (let i = 0; i < phases.length; i += 1) {
        let y = posAttr.getY(i) + dt * 0.42;
        if (y > 5.2) y = 0.4;
        const x = posAttr.getX(i) + Math.sin(time * 1.2 + phases[i]) * dt * 0.25;
        posAttr.setXYZ(i, x, y, posAttr.getZ(i));
      }
      posAttr.needsUpdate = true;

      if (spellFlash > 0) {
        spellFlash = Math.max(0, spellFlash - dt * 5.5);
        spellLight.intensity = spellFlash;
      }
    },
  };
}

export { PROP_BUILDERS };
