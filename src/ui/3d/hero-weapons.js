// Weapons of the hero models: each hangs off the arm groups, and floating or spinning ones join `orbitals`.
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from './vendor/three-slim.js';
import { addPart, mat } from './model-parts.js';

// One builder per weapon; each gets the arms, the shared metal / trim / wood materials, the style and the orbital list.
const WEAPONS = {
  'sword-shield': ({ rightArm, leftArm, steelMat, trimMat, style }) => {
    addPart(rightArm, new BoxGeometry(0.1, 0.95, 0.14), steelMat, 0, -0.35, 0.32, 0.65, 0, 0);
    addPart(rightArm, new BoxGeometry(0.32, 0.08, 0.14), trimMat, 0, -0.05, 0.12, 0.65, 0, 0);
    addPart(leftArm, new BoxGeometry(0.55, 0.78, 0.12), mat(style.armor, { metalness: 0.4 }), 0.1, -0.15, 0.28, 0, 0.25, 0);
    addPart(leftArm, new OctahedronGeometry(0.14, 0), trimMat, 0.12, -0.15, 0.36);
  },
  greatsword: ({ rightArm, trimMat }) => {
    const fireMat = mat(0xff6b2b, { emissive: 0xff4500, emissiveIntensity: 0.85, roughness: 0.25 });
    addPart(rightArm, new BoxGeometry(0.16, 1.35, 0.08), fireMat, 0, -0.42, 0.38, 0.72, 0, 0);
    addPart(rightArm, new BoxGeometry(0.42, 0.1, 0.12), trimMat, 0, -0.02, 0.14, 0.72, 0, 0);
  },
  'star-staff': ({ rightArm, woodMat, orbitals }) => {
    addPart(rightArm, new CylinderGeometry(0.05, 0.06, 1.45, 6), woodMat, 0, -0.15, 0.22, 0.25, 0, 0);
    const orb = addPart(rightArm, new OctahedronGeometry(0.2, 0), mat(0x5ce6ff, { emissive: 0x38bdf8, emissiveIntensity: 1.2 }), 0, 0.62, 0.42);
    orbitals.push(orb);
  },
  bow: ({ rightArm, leftArm, trimMat }) => {
    addPart(leftArm, new TorusGeometry(0.45, 0.045, 6, 16, Math.PI * 1.15), mat(0x45b36b, { roughness: 0.6 }), 0, -0.1, 0.32, 0, Math.PI / 2, -0.55);
    addPart(rightArm, new CylinderGeometry(0.025, 0.025, 0.7, 5), trimMat, 0, -0.1, 0.28, Math.PI / 2, 0, 0);
  },
  daggers: ({ rightArm, leftArm }) => {
    const bladeMat = mat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 0.7, metalness: 0.6 });
    addPart(rightArm, new ConeGeometry(0.08, 0.65, 4), bladeMat, 0, -0.25, 0.28, 1.1, 0, 0);
    addPart(leftArm, new ConeGeometry(0.08, 0.65, 4), bladeMat, 0, -0.25, 0.28, 1.1, 0, 0);
  },
  'sun-staff': ({ rightArm, trimMat, orbitals }) => {
    addPart(rightArm, new CylinderGeometry(0.05, 0.06, 1.4, 6), trimMat, 0, -0.15, 0.22, 0.25, 0, 0);
    const sun = addPart(rightArm, new SphereGeometry(0.18, 10, 10), mat(0xffe066, { emissive: 0xffb703, emissiveIntensity: 1.1 }), 0, 0.6, 0.4);
    orbitals.push(sun);
  },
  'hammer-shield': ({ rightArm, leftArm, woodMat }) => {
    addPart(rightArm, new CylinderGeometry(0.06, 0.06, 1.15, 6), woodMat, 0, -0.28, 0.28, 0.6, 0, 0);
    addPart(rightArm, new BoxGeometry(0.36, 0.28, 0.45), mat(0x52734d, { roughness: 0.8 }), 0, -0.68, 0.56, 0.6, 0, 0);
    addPart(leftArm, new CylinderGeometry(0.36, 0.36, 0.1, 7), woodMat, 0.08, -0.15, 0.28, Math.PI / 2, 0, 0);
  },
  'frost-scepter': ({ rightArm, orbitals }) => {
    const iceMat = mat(0x99f6ff, { emissive: 0x38bdf8, emissiveIntensity: 1.0, roughness: 0.15 });
    addPart(rightArm, new CylinderGeometry(0.045, 0.055, 1.35, 6), iceMat, 0, -0.15, 0.22, 0.22, 0, 0);
    const shard = addPart(rightArm, new OctahedronGeometry(0.22, 0), iceMat, 0, 0.58, 0.38);
    orbitals.push(shard);
  },
  'thunder-hammer': ({ rightArm, woodMat }) => {
    const boltMat = mat(0xffe066, { emissive: 0xffb703, emissiveIntensity: 0.9, metalness: 0.5 });
    addPart(rightArm, new CylinderGeometry(0.055, 0.06, 1.25, 6), woodMat, 0, -0.25, 0.28, 0.65, 0, 0);
    addPart(rightArm, new BoxGeometry(0.42, 0.3, 0.52), boltMat, 0, -0.68, 0.58, 0.65, 0, 0);
  },
  harp: ({ leftArm, trimMat, orbitals }) => {
    const harp = addPart(leftArm, new TorusGeometry(0.32, 0.045, 6, 14), trimMat, 0.08, -0.1, 0.32, 0, 0.4, 0);
    orbitals.push(harp);
  },
  'storm-blades': ({ rightArm, leftArm }) => {
    const boltBlade = mat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.95, metalness: 0.7 });
    addPart(rightArm, new BoxGeometry(0.08, 0.95, 0.12), boltBlade, 0, -0.32, 0.32, 0.95, 0, 0);
    addPart(leftArm, new BoxGeometry(0.08, 0.95, 0.12), boltBlade, 0, -0.32, 0.32, 0.95, 0, 0);
  },
  'trident-shell': ({ rightArm, leftArm, trimMat }) => {
    const seaMat = mat(0x5eead4, { emissive: 0x0d9488, emissiveIntensity: 0.5, metalness: 0.5 });
    addPart(rightArm, new CylinderGeometry(0.045, 0.05, 1.4, 6), trimMat, 0, -0.3, 0.3, 0.6, 0, 0);
    addPart(rightArm, new ConeGeometry(0.14, 0.34, 3), seaMat, 0, -0.98, 0.74, 0.6 + Math.PI, 0, 0);
    addPart(leftArm, new SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xfda4af, { roughness: 0.5 }), 0.1, -0.15, 0.3, -Math.PI / 2, 0, 0);
  },
  cannon: ({ rightArm }) => {
    addPart(rightArm, new CylinderGeometry(0.14, 0.16, 0.95, 8), mat(0x334155, { metalness: 0.7 }), 0, -0.18, 0.42, Math.PI / 2, 0, 0);
    addPart(rightArm, new SphereGeometry(0.14, 7, 7), mat(0xff7a29, { emissive: 0xff5500, emissiveIntensity: 1.3 }), 0, -0.18, 0.92);
  },
};

export function attachHeroWeapon(rightArm, leftArm, style, orbitals) {
  const build = WEAPONS[style.weapon];
  if (!build) return;
  const steelMat = mat(0xd8e2ef, { roughness: 0.3, metalness: 0.7 });
  const trimMat = mat(style.trim, { roughness: 0.35, metalness: 0.55, emissive: style.trim, emissiveIntensity: 0.25 });
  const woodMat = mat(0x6b4423, { roughness: 0.85 });
  build({ rightArm, leftArm, steelMat, trimMat, woodMat, style, orbitals });
}
