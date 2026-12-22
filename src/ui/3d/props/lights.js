import {
  ConeGeometry,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { glowSprite } from '../model-kit.js';
import { mixHex, stoneTint } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, CRYSTAL_HEIGHT, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts } from '../merge.js';

// Lanterns and braziers are slim enough to stand nearer the fight than any other solid prop.
export function isSlimLight(node) {
  for (let at = node; at; at = at.parent) if (at.userData.slimLight) return true;
  return false;
}

function addLight(root, node) {
  node.userData.slimLight = true;
  root.add(node);
  return node;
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
  const glow = roleColour(recipe, color);
  const geometry = cachedBuild(recipe, keyOf('lanterns', { spots }), () => {
    const stone = stoneTint(recipe);
    return mergeParts(spots.flatMap(([x, z]) => lanternStone(x, z, stone)));
  });
  addLight(root, mergedMesh(geometry, { cast: true, roughness: 0.75 }));
  for (const [x, z] of spots) {
    const crystal = buildRecipeLantern(x, z, glow);
    addLight(root, crystal);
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
export function addBraziers(root, { spots }, anim, recipe) {
  const fire = recipe.secondaryB;
  const iron = mixHex(recipe.secondaryA, BLACK, IRON_DARKEN);
  const geometry = cachedBuild(recipe, keyOf('braziers', { spots }), () => mergeParts(spots.flatMap(([x, z]) => brazierIron(x, z, iron))));
  addLight(root, mergedMesh(geometry, { cast: true, roughness: 0.6 }));
  for (const [x, z] of spots) {
    const material = new MeshStandardMaterial({
      color: mixHex(fire, BLACK, FIRE_DEEPEN), emissive: fire, emissiveIntensity: FLAME_EMISSIVE, roughness: FLAME_ROUGHNESS, flatShading: true,
    });
    const flame = new Mesh(new ConeGeometry(FLAME_RADIUS, FLAME_LENGTH, FLAME_SIDES), material);
    flame.position.set(x, FLAME_HEIGHT, z);
    addLight(root, flame);
    anim.flames.push(flame);
    const halo = glowSprite(fire, FLAME_GLOW_SIZE);
    halo.material.opacity = FLAME_GLOW_OPACITY;
    halo.position.set(x, FLAME_HEIGHT, z);
    addLight(root, halo);
  }
}
