import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Scene } from '../../src/ui/3d/vendor/three-slim.js';
import { addSceneLights, applyLightingOverrides, phaseLightingOverrides } from '../../src/ui/3d/lighting.js';
import { SCENE_RECIPES, sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { createStage } from '../../src/ui/battle/stage.js';
import { stubDom, unstubDom } from './fake-dom.js';

const BASE = sceneRecipe('stone-golem');
const DARK_KEY = 0x301020;
const DARK_INTENSITY = 0.4;
const RIM_INTENSITY = 2.5;
const withPhase2 = { ...BASE, phase2: { key: { color: DARK_KEY, intensity: DARK_INTENSITY }, rim: { intensity: RIM_INTENSITY } } };

describe('phase lighting overrides', () => {
  it('finds the override for a phase and returns null when the recipe has none', () => {
    expect(phaseLightingOverrides(withPhase2, 2)).toBe(withPhase2.phase2);
    expect(phaseLightingOverrides(BASE, 2)).toBeNull();
    expect(phaseLightingOverrides(withPhase2, 3)).toBeNull();
  });

  it('applies only the named values to the lights', () => {
    const lights = addSceneLights(new Scene(), withPhase2);
    const before = { fill: lights.hemi.intensity, rimColor: lights.rim.color.getHex(), keyIntensity: lights.sun.intensity };
    applyLightingOverrides(lights, phaseLightingOverrides(withPhase2, 2));
    expect(lights.sun.color.getHex()).toBe(DARK_KEY);
    expect(lights.sun.intensity).toBe(DARK_INTENSITY);
    expect(lights.rim.intensity).toBe(RIM_INTENSITY);
    expect(lights.rim.color.getHex()).toBe(before.rimColor);
    expect(lights.hemi.intensity).toBe(before.fill);
    expect(before.keyIntensity).not.toBe(DARK_INTENSITY);
  });

  it('is a no-op without overrides', () => {
    const lights = addSceneLights(new Scene(), BASE);
    const keyColor = lights.sun.color.getHex();
    applyLightingOverrides(lights, null);
    expect(lights.sun.color.getHex()).toBe(keyColor);
  });

  it('only the fallen angel recipe has a phase2 override, and every phase key is frozen', () => {
    const withPhase = Object.entries(SCENE_RECIPES).filter(([, r]) => Object.keys(r).some((k) => /^phase\d+$/.test(k)));
    expect(withPhase.map(([id]) => id)).toEqual(['fallen-angel']);
    const phase2 = SCENE_RECIPES['fallen-angel'].phase2;
    expect(Object.isFrozen(phase2)).toBe(true);
    Object.values(phase2).forEach((part) => expect(Object.isFrozen(part)).toBe(true));
  });
});

describe('stage phase cue', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  function makeStage(scene3d) {
    const arena = document.createElement('div');
    const viewEl = { classList: { add() {} }, querySelector: (sel) => (sel.includes('arena') ? arena : null) };
    const stage = createStage({ viewEl, audio: { play() {}, stopAll() {} }, loop: { isPaused: () => true, hold() {} }, strong: true, scene3d });
    return { stage, arena };
  }
  const state = { boss: { def: { abilities: [] } } };

  it('shows the hint banner and tells the 3D scene, even while the loop is paused', () => {
    const scene3d = { setPhase: vi.fn(), setThreat() {} };
    const { stage, arena } = makeStage(scene3d);
    stage.present([{ kind: 'phase', phase: 2, hint: '魔王變強了' }], state);
    expect(scene3d.setPhase).toHaveBeenCalledWith(2);
    expect(arena.textContent).toContain('魔王變強了');
    stage.dispose();
  });

  it('with no hint it still changes the scene but shows no banner', () => {
    const scene3d = { setPhase: vi.fn(), setThreat() {} };
    const { stage, arena } = makeStage(scene3d);
    stage.present([{ kind: 'phase', phase: 2, hint: null }], state);
    expect(scene3d.setPhase).toHaveBeenCalledWith(2);
    expect(arena.byTag('div').some((n) => n.className === 'phase-banner')).toBe(false);
    stage.dispose();
  });
});
