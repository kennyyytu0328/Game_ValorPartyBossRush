// The hub look shared by the title and the hero turntable: the arcane-sanctuary floor and a sky built from the hub recipe.
import { CircleGeometry, Mesh, MeshStandardMaterial } from '../vendor/three-slim.js';
import { createTitleBumpTexture, createTitleFloorTexture } from '../textures.js';
import { mixHex, roleBackdrop, ROLE_HEX } from '../palette.js';
import { sceneRecipe } from '../scene-recipes.js';

const FLOOR_SEGMENTS = 48;
const FLOOR_BUMP_SCALE = 0.14;
const FLOOR_ROUGHNESS = 0.78;
const FLOOR_METALNESS = 0.14;
// How far a hero's role colour pulls the hub's horizon towards itself.
const ROLE_HORIZON_MIX = 0.25;

export function addHubFloor(parent, { radius, y = 0 }) {
  const floor = new Mesh(
    new CircleGeometry(radius, FLOOR_SEGMENTS),
    new MeshStandardMaterial({
      map: createTitleFloorTexture(),
      bumpMap: createTitleBumpTexture(),
      bumpScale: FLOOR_BUMP_SCALE,
      roughness: FLOOR_ROUGHNESS,
      metalness: FLOOR_METALNESS,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  parent.add(floor);
  return floor;
}

// The hub recipe tinted for one hero role: the sky leans towards the role's colour and so does the rim light.
export function roleRecipe(role) {
  const hub = sceneRecipe('hub');
  const tint = ROLE_HEX[role];
  if (tint === undefined) return hub;
  return {
    ...hub,
    skyTop: roleBackdrop(role).sky,
    skyHorizon: mixHex(hub.skyHorizon, tint, ROLE_HORIZON_MIX),
    rim: { ...hub.rim, color: tint },
  };
}
