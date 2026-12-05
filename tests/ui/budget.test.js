import { describe, it, expect, vi } from 'vitest';
import { Group, Mesh, BoxGeometry, MeshStandardMaterial } from '../../src/ui/3d/vendor/three-slim.js';
import { countTree, disposeRenderer, disposeTree } from '../../src/ui/3d/budget.js';
import { mixHex } from '../../src/ui/3d/palette.js';
import { addPart, addDetail, flashRig, clearFlash } from '../../src/ui/3d/model-parts.js';

const BOX_TRIANGLES = 12;
const GLOW_HEX = 0x5b21b6;
const GLOW_INTENSITY = 0.4;
const FLASH_AMOUNT = 0.85;
const DARK_BODY = 0x302040;
const LIGHT_BODY = 0xc8c8c8;
const LIGHT_FLASH_MAX = 0.25;
const GOLEM_STONE = 0xb4bcc4;
const DARK_FLASH_MIN = 0.8;
const MAPPED_FLASH_MIN = 0.7;
const WHITE = 0xffffff;

function box(material = new MeshStandardMaterial()) {
  return new Mesh(new BoxGeometry(1, 1, 1), material);
}

describe('countTree', () => {
  it('counts visible meshes only, with triangles and shadow casters', () => {
    const root = new Group();
    const shown = box();
    const caster = box();
    caster.castShadow = true;
    const hidden = box();
    hidden.visible = false;
    const hiddenGroup = new Group();
    hiddenGroup.visible = false;
    hiddenGroup.add(box());
    root.add(shown, caster, hidden, hiddenGroup);

    expect(countTree(root)).toEqual({ meshes: 2, triangles: 2 * BOX_TRIANGLES, shadowCasters: 1 });
  });

  it('skips meshes whose material is hidden', () => {
    const root = new Group();
    const material = new MeshStandardMaterial();
    material.visible = false;
    root.add(box(material));
    expect(countTree(root)).toEqual({ meshes: 0, triangles: 0, shadowCasters: 0 });
  });
});

describe('disposeTree', () => {
  it('disposes a shared geometry and material once', () => {
    const geo = new BoxGeometry(1, 1, 1);
    const material = new MeshStandardMaterial();
    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSpy = vi.spyOn(material, 'dispose');
    const root = new Group();
    root.add(new Mesh(geo, material), new Mesh(geo, material));

    disposeTree(root);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
  });
});

describe('disposeRenderer', () => {
  it('frees the renderer resources first and then gives the WebGL context back', () => {
    const calls = [];
    const renderer = { dispose: () => calls.push('dispose'), forceContextLoss: () => calls.push('forceContextLoss') };

    disposeRenderer(renderer);

    expect(calls).toEqual(['dispose', 'forceContextLoss']);
  });
});

describe('hit flash', () => {
  function glowingPart(list, color = DARK_BODY) {
    const material = new MeshStandardMaterial({ color, emissive: GLOW_HEX, emissiveIntensity: GLOW_INTENSITY });
    return addPart(new Group(), new BoxGeometry(1, 1, 1), material, 0, 0, 0, 0, 0, 0, list);
  }

  it('restores the part own glow after flashing white', () => {
    const list = [];
    const part = glowingPart(list);

    flashRig(list, FLASH_AMOUNT, { damped: true });
    expect(part.material.emissiveIntensity).toBeGreaterThanOrEqual(DARK_FLASH_MIN);
    expect(part.material.emissive.getHex()).toBe(WHITE);

    clearFlash(list);
    expect(part.material.emissive.getHex()).toBe(GLOW_HEX);
    expect(part.material.emissiveIntensity).toBe(GLOW_INTENSITY);
  });

  it('flashes a light body weakly and a dark body strongly, and clearFlash restores both exactly', () => {
    const list = [];
    const light = glowingPart(list, LIGHT_BODY);
    const dark = glowingPart(list, DARK_BODY);

    flashRig(list, FLASH_AMOUNT, { damped: true });
    expect(light.material.emissiveIntensity).toBeLessThanOrEqual(LIGHT_FLASH_MAX);
    expect(dark.material.emissiveIntensity).toBeGreaterThanOrEqual(DARK_FLASH_MIN);

    clearFlash(list);
    for (const part of [light, dark]) {
      expect(part.material.emissive.getHex()).toBe(GLOW_HEX);
      expect(part.material.emissiveIntensity).toBe(GLOW_INTENSITY);
    }
  });

  it('damps by the painted colour of a mapped body, falling back to colour alone without baseColor', () => {
    const robeBase = mixHex(0x6a34d8, 0x1c0b45, 0.5);
    const robeMap = { userData: { baseColor: robeBase } };
    const list = [];
    const robe = glowingPart(list, 0xffffff);
    robe.material.map = robeMap;
    const bare = glowingPart(list, 0xffffff);
    bare.material.map = { userData: {} };

    flashRig(list, FLASH_AMOUNT, { damped: true });
    expect(robe.material.emissiveIntensity).toBeGreaterThanOrEqual(MAPPED_FLASH_MIN);
    expect(bare.material.emissiveIntensity).toBeLessThanOrEqual(LIGHT_FLASH_MAX);
  });

  it('damps the golem stone body hard but never to nothing', () => {
    const list = [];
    const stone = glowingPart(list, GOLEM_STONE);
    flashRig(list, FLASH_AMOUNT, { damped: true });
    expect(stone.material.emissiveIntensity).toBeLessThanOrEqual(LIGHT_FLASH_MAX);
    expect(stone.material.emissiveIntensity).toBeGreaterThan(0);
  });

  it('does not damp by default, so heroes keep the plain flash on a light body', () => {
    const list = [];
    const light = glowingPart(list, LIGHT_BODY);
    flashRig(list, FLASH_AMOUNT);
    expect(light.material.emissiveIntensity).toBe(FLASH_AMOUNT);
    clearFlash(list);
    expect(light.material.emissiveIntensity).toBe(GLOW_INTENSITY);
  });

  it('addDetail makes a non-shadow mesh and never joins a flash list', () => {
    const detail = addDetail(new Group(), new BoxGeometry(1, 1, 1), new MeshStandardMaterial(), 1, 2, 3);
    expect(detail.castShadow).toBe(false);
    expect(detail.position.y).toBe(2);
    expect(detail.userData.baseEmissive).toBeUndefined();
  });
});
