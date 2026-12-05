// Arena assembly for each boss. Scenes with a colour recipe (SCENE_RECIPES) get a gradient sky, warm and cool
// lights, a textured outer floor, a shaped liquid with a shoreline and the new props; every other scene still
// takes the legacy path from ENV_PRESETS until its own recipe exists.
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
} from './vendor/three-slim.js';
import {
  createArenaBumpTexture,
  groundLayout,
  createArenaGroundTexture,
  createEdgeFadeTexture,
  createGlowTexture,
  createLiquidTexture,
  createOuterFloorTexture,
  seededRand,
} from './textures.js';
import { bossLook } from './appearance.js';
import { ENV_PRESETS } from './env-presets.js';
import { PROP_BUILDERS } from './props/index.js';
import { buildLiquidShape } from './props/water.js';
import { makeGroundRing, markerStyleFor, styleMarker } from './markers.js';
import { applyBattleBackground } from './sky.js';
import { addSceneLights } from './lighting.js';
import { SCENE_RECIPES } from './scene-recipes.js';
import { ARENA_DISC_RADIUS, CRYSTAL_HEIGHT, FLOOR_Y } from './constants.js';

const GROUND_SEGMENTS = 48;
const OUTER_SIZE = 80;
const PARTICLE_COUNT = 72;
const PARTICLE_SEED = 7;
const FLOATER_SPEED = 0.8;
const GROUND_ORDER = -2;
const RING_OPACITY = 0.32;

function buildAmbientParticles(colorHex, count = 70) {
  const rand = seededRand(PARTICLE_SEED);
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 2.5 + rand() * 11.5;
    pos[i * 3] = Math.cos(angle) * radius;
    pos[i * 3 + 1] = 0.5 + rand() * 4.5;
    pos[i * 3 + 2] = Math.sin(angle) * radius - 1.0;
    phases[i] = rand() * Math.PI * 2;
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

// ---------------------------------------------------------------- legacy path

function addLegacyLights(root, preset) {
  const hemi = new HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiInt);
  root.add(hemi);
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
}

function addGround(root, bossId, { feather }) {
  const groundMat = new MeshStandardMaterial({
    map: createArenaGroundTexture(bossId),
    bumpMap: createArenaBumpTexture(groundLayout(bossId)),
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.06,
    alphaMap: feather ? createEdgeFadeTexture() : null,
    transparent: feather,
  });
  const ground = new Mesh(new CircleGeometry(ARENA_DISC_RADIUS, GROUND_SEGMENTS), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  if (feather) ground.renderOrder = GROUND_ORDER;
  root.add(ground);
}

function addOuterFloor(root, material, receiveShadow) {
  const outerFloor = new Mesh(new PlaneGeometry(OUTER_SIZE, OUTER_SIZE), material);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = FLOOR_Y;
  outerFloor.receiveShadow = receiveShadow;
  root.add(outerFloor);
}

function legacyLiquid(root, preset, liquid) {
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
  return liquidTex;
}

function buildLegacySetting(scene, root, bossId, liquid) {
  const preset = envPreset(bossId);
  scene.background = new Color(preset.sky);
  scene.fog = new FogExp2(preset.fog, preset.fogDensity);
  addLegacyLights(root, preset);
  addGround(root, bossId, { feather: false });
  addOuterFloor(root, new MeshStandardMaterial({ color: preset.fog, roughness: 1 }), false);
  return { ringColor: preset.ringColor, particleColor: preset.particleColor, liquidTex: legacyLiquid(root, preset, liquid) };
}

// ---------------------------------------------------------------- recipe path

function buildRecipeSetting(scene, root, bossId, recipe, liquid) {
  applyBattleBackground(scene, recipe);
  addSceneLights(root, recipe);
  addGround(root, bossId, { feather: true });
  addOuterFloor(root, new MeshStandardMaterial({ map: createOuterFloorTexture(bossId, recipe), roughness: 1 }), true);
  const water = buildLiquidShape(liquid, recipe);
  root.add(water.group);
  return { ringColor: recipe.ringColor, particleColor: recipe.particleColor, liquidTex: water.tex };
}

// ---------------------------------------------------------------- shared update

function updateFloaters(floaters, time) {
  floaters.forEach((f) => {
    f.object.position.y = f.baseY + Math.sin(time * FLOATER_SPEED + f.phase) * f.bob;
  });
}

function updateParticles(ambient, dt, time) {
  const posAttr = ambient.points.geometry.getAttribute('position');
  const { phases } = ambient;
  for (let i = 0; i < phases.length; i += 1) {
    let y = posAttr.getY(i) + dt * 0.42;
    if (y > 5.2) y = 0.4;
    const x = posAttr.getX(i) + Math.sin(time * 1.2 + phases[i]) * dt * 0.25;
    posAttr.setXYZ(i, x, y, posAttr.getZ(i));
  }
  posAttr.needsUpdate = true;
}

// The object the battle scene drives: spell flashes, threat colour and the per-frame animation.
function buildController({ root, spellLight, runeRing, runeRingMat, setting, liquid, anim, particles }) {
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
        runeRingMat.color.setHex(setting.ringColor);
        runeRingMat.opacity = RING_OPACITY;
      } else {
        runeRingMat.color.setHex(0xff3030);
        runeRingMat.opacity = 0.35 + progress * 0.48;
      }
    },
    update(dt, time) {
      runeRing.rotation.y = time * 0.14;
      setting.liquidTex.offset.x = (setting.liquidTex.offset.x + dt * liquid.flowSpeed) % 1;
      anim.crystals.forEach((c, i) => {
        c.position.y = CRYSTAL_HEIGHT + Math.sin(time * 2.4 + i * 1.4) * 0.12;
        c.rotation.y = time * 1.1 + i;
      });
      anim.flames.forEach((f, i) => {
        f.scale.set(1, 0.88 + Math.sin(time * 14 + i * 2.1) * 0.16, 1);
      });
      updateFloaters(anim.floaters, time);
      updateParticles(particles, dt, time);
      if (spellFlash > 0) {
        spellFlash = Math.max(0, spellFlash - dt * 5.5);
        spellLight.intensity = spellFlash;
      }
    },
  };
}

export function buildArenaEnvironment(scene, bossId) {
  const look = bossLook(bossId);
  const recipe = SCENE_RECIPES[bossId];
  const root = new Group();
  scene.add(root);

  root.add(new AmbientLight(0xffffff, 0.22));
  const spellLight = new PointLight(0xffe08a, 0, 18);
  spellLight.position.set(0, 3.5, 0);
  root.add(spellLight);

  const { liquid } = look;
  const setting = recipe
    ? buildRecipeSetting(scene, root, bossId, recipe, liquid)
    : buildLegacySetting(scene, root, bossId, liquid);

  // Glowing battle rune ring on ground
  const { group: runeRing, mat: runeRingMat } = makeGroundRing({
    inner: 4.6, outer: 4.95, color: setting.ringColor, opacity: RING_OPACITY, segments: 48,
  });
  styleMarker(runeRing, markerStyleFor(recipe));
  runeRing.position.y = 0.02;
  root.add(runeRing);

  const anim = { crystals: [], flames: [], floaters: [] };
  for (const prop of look.props) PROP_BUILDERS[prop.kind](root, prop, anim, recipe);

  const particles = buildAmbientParticles(setting.particleColor, PARTICLE_COUNT);
  root.add(particles.points);
  return buildController({ root, spellLight, runeRing, runeRingMat, setting, liquid, anim, particles });
}

export { ENV_PRESETS, PROP_BUILDERS };
