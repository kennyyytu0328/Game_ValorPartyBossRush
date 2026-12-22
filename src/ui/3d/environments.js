// Arena assembly for each boss. Every scene has a colour recipe (SCENE_RECIPES): it gets warm and cool lights, a
// painted ground with a feathered edge and its props. Round that lies either a terrain (terrain/) or a textured outer
// floor with a shaped liquid and its shoreline.
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
} from './vendor/three-slim.js';
import {
  createGlowTexture,
  createOuterFloorTexture,
  seededRand,
} from './textures.js';
import { bossLook } from './appearance.js';
import { PROP_BUILDERS } from './props/index.js';
import { buildLiquidShape } from './props/water.js';
import { makeGroundRing, markerStyleFor, styleMarker } from './markers.js';
import { applyBattleBackground } from './sky.js';
import { addSceneLights, applyLightingOverrides, phaseLightingOverrides } from './lighting.js';
import { sceneRecipe } from './scene-recipes.js';
import { buildProps, makeGroundDisc, stepProps } from './scenery-parts.js';
import { buildTerrain } from './terrain/index.js';
import { FLOOR_Y } from './constants.js';

const OUTER_SIZE = 80;
const PARTICLE_COUNT = 72;
const PARTICLE_SEED = 7;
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

function addOuterFloor(root, material) {
  const outerFloor = new Mesh(new PlaneGeometry(OUTER_SIZE, OUTER_SIZE), material);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = FLOOR_Y;
  outerFloor.receiveShadow = true;
  root.add(outerFloor);
}

// ---------------------------------------------------------------- setting

function buildSetting(scene, root, bossId, recipe, { liquid, terrain }) {
  applyBattleBackground(scene, recipe);
  const lights = addSceneLights(root, recipe, { heroFill: true });
  root.add(makeGroundDisc(bossId, terrain?.discRadius));
  const setting = { ringColor: recipe.ringColor, particleColor: recipe.particleColor, liquidTex: null, lights };
  if (!liquid) return setting; // a scene with a terrain: the terrain is its outer floor and its water
  addOuterFloor(root, new MeshStandardMaterial({ map: createOuterFloorTexture(bossId, recipe), roughness: 1 }));
  const water = buildLiquidShape(liquid, recipe);
  root.add(water.group);
  return { ...setting, liquidTex: water.tex };
}

// ---------------------------------------------------------------- shared update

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
function buildController({ root, recipe, spellLight, runeRing, runeRingMat, setting, liquid, anim, particles }) {
  let spellFlash = 0;
  return {
    root,
    pulseSpellLight(colorHex, intensity = 3.2) {
      spellLight.color.setHex(colorHex);
      spellLight.intensity = intensity;
      spellFlash = intensity;
    },
    setPhase(phase) {
      applyLightingOverrides(setting.lights, phaseLightingOverrides(recipe, phase));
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
      if (setting.liquidTex) setting.liquidTex.offset.x = (setting.liquidTex.offset.x + dt * liquid.flowSpeed) % 1;
      stepProps(anim, time);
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
  const recipe = sceneRecipe(bossId);
  const root = new Group();
  scene.add(root);

  root.add(new AmbientLight(0xffffff, 0.22));
  const spellLight = new PointLight(0xffe08a, 0, 18);
  spellLight.position.set(0, 3.5, 0);
  root.add(spellLight);

  const { liquid, terrain } = look;
  const setting = buildSetting(scene, root, bossId, recipe, look);

  // Glowing battle rune ring on ground
  const { group: runeRing, mat: runeRingMat } = makeGroundRing({
    inner: 4.6, outer: 4.95, color: setting.ringColor, opacity: RING_OPACITY, segments: 48,
  });
  styleMarker(runeRing, markerStyleFor(recipe));
  runeRing.position.y = 0.02;
  root.add(runeRing);

  const anim = buildProps(root, look.props, recipe);
  if (terrain) buildTerrain(root, terrain, recipe, anim);

  const particles = buildAmbientParticles(setting.particleColor, PARTICLE_COUNT);
  root.add(particles.points);
  return buildController({ root, recipe, spellLight, runeRing, runeRingMat, setting, liquid, anim, particles });
}

export { PROP_BUILDERS };
