// Sculpted weapons and shields of the hero models: each hangs off the arm groups,
// merged per material for low draw calls, and floating/spinning foci join `orbitals`.
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from './vendor/three-slim.js';
import { addPart, mat } from './model-parts.js';
import { membrane, tube } from './model-kit.js';
import { mergeParts } from './merge.js';

const SWORD_BLADE = [[-0.055, 0], [0.055, 0], [0.045, 0.78], [0, 0.98], [-0.045, 0.78]];
const GREATSWORD_BLADE = [[-0.095, 0], [0.095, 0], [0.085, 1.05], [0, 1.34], [-0.085, 1.05]];
const DAGGER_BLADE = [[-0.04, 0], [0.04, 0], [0.065, 0.36], [0, 0.64], [-0.02, 0.34]];
const SABER_BLADE = [[-0.045, 0], [0.045, 0], [0.075, 0.56], [0.01, 0.96], [-0.04, 0.62]];
const KITE_SHIELD = [[-0.28, 0.38], [0.28, 0.38], [0.3, 0.04], [0.18, -0.26], [0, -0.44], [-0.18, -0.26], [-0.3, 0.04]];

const WEAPONS = {
  'sword-shield': ({ rightArm, leftArm, steelMat, trimMat, style }) => {
    const blade = mergeParts([
      { geo: membrane(SWORD_BLADE, 0.05), x: 0, y: 0, z: -0.025 },
    ]);
    addPart(rightArm, blade, steelMat, 0, -0.22, 0.24, 0.68, 0, 0);
    const hilt = mergeParts([
      { geo: new BoxGeometry(0.34, 0.07, 0.1), y: 0.01 },
      { geo: new CylinderGeometry(0.032, 0.036, 0.22, 6), y: -0.12 },
      { geo: new OctahedronGeometry(0.055, 0), y: -0.24 },
    ]);
    addPart(rightArm, hilt, trimMat, 0, -0.22, 0.24, 0.68, 0, 0);

    const shieldMat = mat(style.armor, { metalness: 0.45, roughness: 0.38, flat: false });
    addPart(leftArm, membrane(KITE_SHIELD, 0.09), shieldMat, 0.12, -0.18, 0.24, 0, 0.26, 0);
    const shieldTrim = mergeParts([
      { geo: new OctahedronGeometry(0.12, 0), z: 0.11 },
      { geo: new BoxGeometry(0.07, 0.56, 0.04), y: -0.02, z: 0.09 },
      { geo: new BoxGeometry(0.42, 0.07, 0.04), y: 0.08, z: 0.09 },
    ]);
    addPart(leftArm, shieldTrim, trimMat, 0.12, -0.18, 0.24, 0, 0.26, 0);
  },

  greatsword: ({ rightArm, trimMat, style }) => {
    const bladeMat = mat(style.projColor, {
      emissive: style.projColor, emissiveIntensity: 0.75, roughness: 0.24, metalness: 0.45, flat: false,
    });
    const blade = mergeParts([
      { geo: membrane(GREATSWORD_BLADE, 0.065), z: -0.032 },
    ]);
    addPart(rightArm, blade, bladeMat, 0, -0.24, 0.25, 0.72, 0, 0);
    const hilt = mergeParts([
      { geo: new BoxGeometry(0.48, 0.09, 0.12), y: 0.02 },
      { geo: new ConeGeometry(0.065, 0.16, 4), x: -0.24, y: 0.06, rz: 0.9 },
      { geo: new ConeGeometry(0.065, 0.16, 4), x: 0.24, y: 0.06, rz: -0.9 },
      { geo: new CylinderGeometry(0.038, 0.042, 0.3, 6), y: -0.16 },
      { geo: new OctahedronGeometry(0.07, 0), y: -0.32 },
    ]);
    addPart(rightArm, hilt, trimMat, 0, -0.24, 0.25, 0.72, 0, 0);
  },

  'star-staff': ({ rightArm, woodMat, trimMat, orbitals, style }) => {
    addPart(rightArm, new CylinderGeometry(0.042, 0.055, 1.42, 7), woodMat, 0, -0.16, 0.22, 0.24, 0, 0);
    const cradle = mergeParts([
      { geo: new TorusGeometry(0.068, 0.02, 5, 10), y: 0.56, rx: Math.PI / 2 },
      { geo: tube([[-0.04, 0.56, 0], [-0.18, 0.7, 0], [-0.12, 0.88, 0]], 0.026, { tubular: 6, radial: 5, endScale: 0.3 }) },
      { geo: tube([[0.04, 0.56, 0], [0.18, 0.7, 0], [0.12, 0.88, 0]], 0.026, { tubular: 6, radial: 5, endScale: 0.3 }) },
    ]);
    addPart(rightArm, cradle, trimMat, 0, -0.16, 0.22, 0.24, 0, 0);
    const orbMat = mat(style.projColor, { emissive: style.projColor, emissiveIntensity: 1.15, flat: false });
    const orb = addPart(rightArm, mergeParts([
      { geo: new OctahedronGeometry(0.15, 0) },
      { geo: new TorusGeometry(0.22, 0.022, 5, 12), rx: 0.65, ry: 0.4 },
    ]), orbMat, 0, 0.62, 0.42);
    orbitals.push(orb);
  },

  bow: ({ rightArm, leftArm, trimMat, style }) => {
    const bowMat = mat(style.armor, { roughness: 0.45, metalness: 0.25, flat: false });
    const bowGeo = mergeParts([
      {
        geo: tube([
          [0, -0.52, -0.08], [0, -0.34, 0.16], [0, 0, 0.22], [0, 0.34, 0.16], [0, 0.52, -0.08],
        ], 0.04, { tubular: 10, radial: 5, endScale: 0.75 }),
      },
      { geo: new CylinderGeometry(0.01, 0.01, 1.02, 4), z: -0.08 },
    ]);
    addPart(leftArm, bowGeo, bowMat, 0.04, -0.14, 0.26, 0, 0, 0);
    const arrowGeo = mergeParts([
      { geo: new CylinderGeometry(0.02, 0.02, 0.78, 5), rx: Math.PI / 2 },
      { geo: new ConeGeometry(0.06, 0.18, 4), z: 0.44, rx: Math.PI / 2 },
      { geo: new ConeGeometry(0.065, 0.14, 3), z: -0.34, rx: Math.PI / 2 },
    ]);
    addPart(rightArm, arrowGeo, trimMat, 0, -0.12, 0.28);
  },

  daggers: ({ rightArm, leftArm, trimMat, style }) => {
    const bladeMat = mat(style.projColor, {
      emissive: style.projColor, emissiveIntensity: 0.65, metalness: 0.65, roughness: 0.25, flat: false,
    });
    const blade = mergeParts([{ geo: membrane(DAGGER_BLADE, 0.04), z: -0.02 }]);
    const hilt = mergeParts([
      { geo: new BoxGeometry(0.18, 0.045, 0.065) },
      { geo: new CylinderGeometry(0.025, 0.028, 0.18, 5), y: -0.1 },
    ]);
    addPart(rightArm, blade, bladeMat, 0, -0.22, 0.22, 1.05, 0, 0);
    addPart(rightArm, hilt, trimMat, 0, -0.22, 0.22, 1.05, 0, 0);
    addPart(leftArm, blade.clone(), bladeMat, 0, -0.22, 0.22, 1.05, 0, 0);
    addPart(leftArm, hilt.clone(), trimMat, 0, -0.22, 0.22, 1.05, 0, 0);
  },

  'sun-staff': ({ rightArm, trimMat, orbitals, style }) => {
    const staffGeo = mergeParts([
      { geo: new CylinderGeometry(0.042, 0.052, 1.4, 7) },
      { geo: new TorusGeometry(0.065, 0.02, 5, 10), y: 0.56, rx: Math.PI / 2 },
      { geo: new TorusGeometry(0.22, 0.028, 5, 14, Math.PI * 1.35), y: 0.72, rz: -Math.PI * 0.18 },
    ]);
    addPart(rightArm, staffGeo, trimMat, 0, -0.16, 0.22, 0.24, 0, 0);
    const sunMat = mat(style.projColor, { emissive: style.projColor, emissiveIntensity: 1.1, flat: false });
    const sun = addPart(rightArm, mergeParts([
      { geo: new SphereGeometry(0.14, 9, 8) },
      { geo: new TorusGeometry(0.21, 0.02, 5, 12), rx: Math.PI / 2 },
    ]), sunMat, 0, 0.62, 0.4);
    orbitals.push(sun);
  },

  'hammer-shield': ({ rightArm, leftArm, woodMat, trimMat }) => {
    const headMat = mat(0x52734d, { roughness: 0.65, metalness: 0.25, flat: false });
    const shaftGeo = mergeParts([
      { geo: new CylinderGeometry(0.048, 0.055, 1.18, 7) },
      { geo: new TorusGeometry(0.065, 0.022, 5, 8), y: 0.42, rx: Math.PI / 2 },
    ]);
    addPart(rightArm, shaftGeo, woodMat, 0, -0.26, 0.26, 0.62, 0, 0);
    const headGeo = mergeParts([
      { geo: new BoxGeometry(0.34, 0.28, 0.44) },
      { geo: new CylinderGeometry(0.14, 0.18, 0.08, 6), z: 0.24, rx: Math.PI / 2 },
      { geo: new ConeGeometry(0.12, 0.18, 5), z: -0.28, rx: -Math.PI / 2 },
    ]);
    addPart(rightArm, headGeo, headMat, 0, -0.66, 0.54, 0.62, 0, 0);
    addPart(leftArm, new CylinderGeometry(0.36, 0.36, 0.08, 10), woodMat, 0.1, -0.16, 0.28, Math.PI / 2, 0, 0);
    const shieldTrim = mergeParts([
      { geo: new TorusGeometry(0.36, 0.032, 5, 12) },
      { geo: new SphereGeometry(0.11, 7, 6), z: 0.05 },
    ]);
    addPart(leftArm, shieldTrim, trimMat, 0.1, -0.16, 0.28);
  },

  'frost-scepter': ({ rightArm, trimMat, orbitals, style }) => {
    const iceMat = mat(style.projColor, {
      emissive: style.projColor, emissiveIntensity: 0.95, roughness: 0.16, metalness: 0.3, flat: false,
    });
    const shaft = mergeParts([
      { geo: new CylinderGeometry(0.038, 0.05, 1.34, 7) },
      { geo: new ConeGeometry(0.08, 0.22, 5), y: 0.68, rz: 0.45, x: -0.08 },
      { geo: new ConeGeometry(0.08, 0.22, 5), y: 0.68, rz: -0.45, x: 0.08 },
    ]);
    addPart(rightArm, shaft, trimMat, 0, -0.16, 0.22, 0.22, 0, 0);
    const shard = addPart(rightArm, mergeParts([
      { geo: new OctahedronGeometry(0.17, 0), sy: 1.45 },
      { geo: new TorusGeometry(0.21, 0.02, 5, 10), rx: 0.8 },
    ]), iceMat, 0, 0.6, 0.38);
    orbitals.push(shard);
  },

  'thunder-hammer': ({ rightArm, woodMat, trimMat }) => {
    const boltMat = mat(0xffe066, { emissive: 0xffb703, emissiveIntensity: 0.92, metalness: 0.55, roughness: 0.25, flat: false });
    addPart(rightArm, new CylinderGeometry(0.048, 0.055, 1.24, 7), woodMat, 0, -0.24, 0.26, 0.65, 0, 0);
    const head = mergeParts([
      { geo: new BoxGeometry(0.38, 0.28, 0.48) },
      { geo: new CylinderGeometry(0.14, 0.2, 0.1, 6), z: 0.27, rx: Math.PI / 2 },
      { geo: new CylinderGeometry(0.14, 0.2, 0.1, 6), z: -0.27, rx: -Math.PI / 2 },
    ]);
    addPart(rightArm, head, boltMat, 0, -0.66, 0.56, 0.65, 0, 0);
    const band = mergeParts([
      { geo: new BoxGeometry(0.41, 0.31, 0.12) },
      { geo: new OctahedronGeometry(0.08, 0), y: 0.17 },
    ]);
    addPart(rightArm, band, trimMat, 0, -0.66, 0.56, 0.65, 0, 0);
  },

  harp: ({ leftArm, trimMat, orbitals, style }) => {
    const harpGeo = mergeParts([
      { geo: tube([[0, -0.28, 0], [0.22, -0.05, 0], [0.16, 0.28, 0], [-0.14, 0.32, 0], [-0.18, -0.22, 0]], 0.036, { tubular: 10, radial: 5 }) },
      { geo: new CylinderGeometry(0.01, 0.01, 0.48, 4), x: -0.06, y: 0.02 },
      { geo: new CylinderGeometry(0.01, 0.01, 0.44, 4), x: 0.03, y: 0.01 },
      { geo: new CylinderGeometry(0.01, 0.01, 0.38, 4), x: 0.11, y: -0.01 },
    ]);
    const harp = addPart(leftArm, harpGeo, trimMat, 0.08, -0.1, 0.32, 0, 0.35, 0);
    orbitals.push(harp);
    const noteMat = mat(style.projColor, { emissive: style.projColor, emissiveIntensity: 1.0, flat: false });
    addPart(leftArm, new OctahedronGeometry(0.07, 0), noteMat, 0.08, 0.26, 0.32);
  },

  'storm-blades': ({ rightArm, leftArm, trimMat, style }) => {
    const bladeMat = mat(style.projColor, {
      emissive: style.projColor, emissiveIntensity: 0.9, metalness: 0.65, roughness: 0.22, flat: false,
    });
    const blade = mergeParts([{ geo: membrane(SABER_BLADE, 0.042), z: -0.02 }]);
    const guard = mergeParts([
      { geo: new TorusGeometry(0.09, 0.022, 5, 8), rx: Math.PI / 2 },
      { geo: new CylinderGeometry(0.028, 0.03, 0.2, 5), y: -0.11 },
    ]);
    addPart(rightArm, blade, bladeMat, 0, -0.24, 0.25, 0.92, 0, 0);
    addPart(rightArm, guard, trimMat, 0, -0.24, 0.25, 0.92, 0, 0);
    addPart(leftArm, blade.clone(), bladeMat, 0, -0.24, 0.25, 0.92, 0, 0);
    addPart(leftArm, guard.clone(), trimMat, 0, -0.24, 0.25, 0.92, 0, 0);
  },

  'trident-shell': ({ rightArm, leftArm, trimMat }) => {
    const seaMat = mat(0x5eead4, { emissive: 0x0d9488, emissiveIntensity: 0.65, metalness: 0.55, roughness: 0.25, flat: false });
    addPart(rightArm, new CylinderGeometry(0.04, 0.048, 1.42, 7), trimMat, 0, -0.3, 0.28, 0.6, 0, 0);
    const prongs = mergeParts([
      { geo: new ConeGeometry(0.065, 0.42, 5), y: 0.22 },
      { geo: tube([[0, 0, 0], [-0.15, 0.08, 0], [-0.16, 0.34, 0]], 0.032, { tubular: 6, radial: 5, endScale: 0.2 }) },
      { geo: tube([[0, 0, 0], [0.15, 0.08, 0], [0.16, 0.34, 0]], 0.032, { tubular: 6, radial: 5, endScale: 0.2 }) },
      { geo: new TorusGeometry(0.075, 0.022, 5, 8), rx: Math.PI / 2 },
    ]);
    addPart(rightArm, prongs, seaMat, 0, -0.92, 0.68, 0.6 + Math.PI, 0, 0);

    const shellMat = mat(0xfda4af, { roughness: 0.45, metalness: 0.15, flat: false });
    const shell = mergeParts([
      { geo: new SphereGeometry(0.38, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), rx: -Math.PI / 2 },
      { geo: new TorusGeometry(0.38, 0.03, 5, 12) },
    ]);
    addPart(leftArm, shell, shellMat, 0.1, -0.15, 0.28);
    addPart(leftArm, new SphereGeometry(0.09, 7, 6), trimMat, 0.1, -0.15, 0.62);
  },

  cannon: ({ rightArm, trimMat }) => {
    const barrelMat = mat(0x334155, { metalness: 0.72, roughness: 0.32, flat: false });
    const barrel = mergeParts([
      { geo: new CylinderGeometry(0.145, 0.17, 0.92, 10), rx: Math.PI / 2 },
      { geo: new CylinderGeometry(0.185, 0.15, 0.16, 10), z: 0.44, rx: Math.PI / 2 },
      { geo: new BoxGeometry(0.24, 0.22, 0.26), z: -0.34 },
    ]);
    addPart(rightArm, barrel, barrelMat, 0, -0.18, 0.42);
    const rings = mergeParts([
      { geo: new TorusGeometry(0.165, 0.026, 5, 10), z: 0.15 },
      { geo: new TorusGeometry(0.175, 0.026, 5, 10), z: -0.15 },
    ]);
    addPart(rightArm, rings, trimMat, 0, -0.18, 0.42);
    addPart(rightArm, new SphereGeometry(0.13, 8, 7), mat(0xff7a29, { emissive: 0xff5500, emissiveIntensity: 1.35, flat: false }), 0, -0.18, 0.92);
  },
};

export function attachHeroWeapon(rightArm, leftArm, style, orbitals) {
  const build = WEAPONS[style.weapon];
  if (!build) return;
  const steelMat = mat(0xd8e2ef, { roughness: 0.28, metalness: 0.72, flat: false });
  const trimMat = mat(style.trim, { roughness: 0.32, metalness: 0.58, emissive: style.trim, emissiveIntensity: 0.25, flat: false });
  const woodMat = mat(0x6b4423, { roughness: 0.82, flat: false });
  build({ rightArm, leftArm, steelMat, trimMat, woodMat, style, orbitals });
}
