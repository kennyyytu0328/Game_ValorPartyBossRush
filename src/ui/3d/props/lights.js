import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { addShadowMesh } from '../model-parts.js';
import { glowSprite } from '../model-kit.js';
import { mixHex, stoneTint } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, CRYSTAL_HEIGHT, TAU, WHITE } from '../constants.js';
import { createSurfaceTexture } from '../textures.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts } from '../merge.js';

export function buildCrystalLantern(x, z, glowHex) {
  const g = new Group();
  g.position.set(x, 0, z);
  const stoneTex = createSurfaceTexture('stone');
  const stoneMat = new MeshStandardMaterial({
    color: 0x8a99ad, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.06, roughness: 0.78, flatShading: true,
  });
  const glowMat = new MeshStandardMaterial({
    color: glowHex, emissive: glowHex, emissiveIntensity: 1.35, roughness: 0.2,
  });
  addShadowMesh(g, new CylinderGeometry(0.28, 0.42, 0.35, 6), stoneMat, 0, 0.17, 0);
  addShadowMesh(g, new CylinderGeometry(0.14, 0.22, 1.35, 6), stoneMat, 0, 0.95, 0);
  const crystal = new Mesh(new OctahedronGeometry(0.28, 0), glowMat);
  crystal.position.set(0, CRYSTAL_HEIGHT, 0);
  g.add(crystal);
  const ring = new Mesh(new TorusGeometry(0.36, 0.04, 6, 16), stoneMat);
  ring.position.set(0, CRYSTAL_HEIGHT, 0);
  ring.rotation.y = Math.PI * 0.25;
  g.add(ring);
  return { group: g, crystal };
}

export function buildWarBrazier(x, z) {
  const g = new Group();
  g.position.set(x, 0, z);
  const ironMat = new MeshStandardMaterial({ color: 0x3b373a, roughness: 0.6, metalness: 0.5 });
  const fireMat = new MeshStandardMaterial({
    color: 0xffaa33, emissive: 0xff5500, emissiveIntensity: 1.7, roughness: 0.2,
  });
  addShadowMesh(g, new CylinderGeometry(0.45, 0.25, 0.95, 6), ironMat, 0, 0.48, 0);
  addShadowMesh(g, new CylinderGeometry(0.58, 0.35, 0.32, 6), ironMat, 0, 1.05, 0);
  const flame = new Mesh(new ConeGeometry(0.36, 0.85, 6), fireMat);
  flame.position.set(0, 1.55, 0);
  g.add(flame);
  return { group: g, flame };
}

const GLOW_SIZE = 2.8;
const GLOW_OPACITY = 0.55;
const PRONGS = 3;

// Pedestal, pole, collar and prongs of one lantern, all in the scene's stone colour.
function lanternStone(x, z, stone) {
  const base = mixHex(stone, BLACK, 0.18);
  const prongs = Array.from({ length: PRONGS }, (_, i) => {
    const heading = (i / PRONGS) * TAU + 0.5;
    return {
      geo: new ConeGeometry(0.05, 0.7, 4), x: x + Math.sin(heading) * 0.2, y: CRYSTAL_HEIGHT, z: z + Math.cos(heading) * 0.2,
      rx: Math.cos(heading) * 0.28, rz: -Math.sin(heading) * 0.28, color: stone,
    };
  });
  return [
    { geo: new CylinderGeometry(0.3, 0.46, 0.34, 6), x, y: 0.17, z, color: base },
    { geo: new CylinderGeometry(0.14, 0.22, 1.3, 6), x, y: 0.95, z, color: stone },
    { geo: new TorusGeometry(0.2, 0.05, 5, 12), x, y: 1.62, z, rx: Math.PI / 2, color: base },
    ...prongs,
  ];
}

function buildRecipeLantern(x, z, glowHex) {
  const glowMat = new MeshStandardMaterial({
    color: glowHex, emissive: glowHex, emissiveIntensity: 1.4, roughness: 0.2, flatShading: true,
  });
  const gem = new OctahedronGeometry(0.26, 0);
  gem.scale(1, 1.5, 1);
  const crystal = new Mesh(gem, glowMat);
  crystal.position.set(x, CRYSTAL_HEIGHT, z);
  const halo = glowSprite(glowHex, GLOW_SIZE);
  halo.material.opacity = GLOW_OPACITY;
  crystal.add(halo);
  return crystal;
}

export function addLanterns(root, { spots, color }, anim, recipe) {
  if (!recipe) {
    for (const [x, z] of spots) {
      const l = buildCrystalLantern(x, z, color);
      root.add(l.group);
      anim.crystals.push(l.crystal);
    }
    return;
  }
  const glow = roleColour(recipe, color);
  const geometry = cachedBuild(recipe, keyOf('lanterns', { spots }), () => {
    const stone = stoneTint(recipe);
    return mergeParts(spots.flatMap(([x, z]) => lanternStone(x, z, stone)));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.75 }));
  for (const [x, z] of spots) {
    const crystal = buildRecipeLantern(x, z, glow);
    root.add(crystal);
    anim.crystals.push(crystal);
  }
}

const FLAME_HEIGHT = 1.55;
const FLAME_GLOW_SIZE = 2.6;
const FLAME_GLOW_OPACITY = 0.45;
const IRON_DARKEN = 0.78;
const FIRE_DEEPEN = 0.45; // the flame's body colour is the fire colour darkened, so its glow is what shows
const FLAME_EMISSIVE = 1.1;
const FLAME_RADIUS = 0.36;
const FLAME_LENGTH = 0.85;
const FLAME_SIDES = 6;
const FLAME_ROUGHNESS = 0.2;

function brazierIron(x, z, iron) {
  return [
    { geo: new CylinderGeometry(0.45, 0.25, 0.95, 6), x, y: 0.48, z, color: iron },
    { geo: new CylinderGeometry(0.58, 0.35, 0.32, 6), x, y: 1.05, z, color: mixHex(iron, WHITE, 0.08) },
    { geo: new TorusGeometry(0.5, 0.05, 4, 10), x, y: 1.22, z, rx: Math.PI / 2, color: iron },
  ];
}

// Iron bowls merged into one mesh; each flame is its own mesh because the arena flickers it (anim.flames).
function addRecipeBraziers(root, { spots }, anim, recipe) {
  const fire = recipe.secondaryB;
  const iron = mixHex(recipe.secondaryA, BLACK, IRON_DARKEN);
  const geometry = cachedBuild(recipe, keyOf('braziers', { spots }), () => mergeParts(spots.flatMap(([x, z]) => brazierIron(x, z, iron))));
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.6 }));
  for (const [x, z] of spots) {
    const material = new MeshStandardMaterial({
      color: mixHex(fire, BLACK, FIRE_DEEPEN), emissive: fire, emissiveIntensity: FLAME_EMISSIVE, roughness: FLAME_ROUGHNESS, flatShading: true,
    });
    const flame = new Mesh(new ConeGeometry(FLAME_RADIUS, FLAME_LENGTH, FLAME_SIDES), material);
    flame.position.set(x, FLAME_HEIGHT, z);
    root.add(flame);
    anim.flames.push(flame);
    const halo = glowSprite(fire, FLAME_GLOW_SIZE);
    halo.material.opacity = FLAME_GLOW_OPACITY;
    halo.position.set(x, FLAME_HEIGHT, z);
    root.add(halo);
  }
}

export function addBraziers(root, params, anim, recipe) {
  if (recipe) {
    addRecipeBraziers(root, params, anim, recipe);
    return;
  }
  for (const [x, z] of params.spots) {
    const b = buildWarBrazier(x, z);
    root.add(b.group);
    anim.flames.push(b.flame);
  }
}
