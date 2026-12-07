// Role ring colours and the overlays every rig shares (rings, shield dome, freeze cage, status aura, stagger stars).
import {
  AdditiveBlending,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  TorusGeometry,
} from './vendor/three-slim.js';
import { makeGroundRing } from './markers.js';

export const ROLE_RING = {
  tank: 0x3b82f6,
  fighter: 0xef4444,
  assassin: 0xa855f7,
  mage: 0x06b6d4,
  marksman: 0x22c55e,
  support: 0xf59e0b,
  enemy: 0xff4d4d,
};

export function attachSharedOverlays(root, radius, height, ringColor) {
  // Base ground ring
  const { group: baseRing, mat: ringMat } = makeGroundRing({
    inner: radius * 0.78, outer: radius * 1.02, color: ringColor, opacity: 0.55, segments: 28,
  });
  baseRing.position.y = 0.03;
  baseRing.userData.sharedOverlay = true;
  root.add(baseRing);

  // Focus / Threat outer ring (hidden unless focused or targeted)
  const { group: focusRing, mat: focusMat } = makeGroundRing({
    inner: radius * 1.08, outer: radius * 1.32, color: 0xffc83d, opacity: 0.9, segments: 32,
  });
  focusRing.position.y = 0.04;
  focusRing.userData.sharedOverlay = true;
  focusRing.visible = false;
  root.add(focusRing);

  // Translucent 3D shield dome
  const shieldDome = new Mesh(
    new IcosahedronGeometry(radius * 1.32, 1),
    new MeshStandardMaterial({
      color: 0x5cd6ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      wireframe: false,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = height * 0.52;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Freeze ice crystal cage
  const freezeCage = new Mesh(
    new OctahedronGeometry(radius * 1.25, 0),
    new MeshStandardMaterial({
      color: 0x99f6ff,
      emissive: 0x38e8ff,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      flatShading: true,
    }),
  );
  freezeCage.position.y = height * 0.5;
  freezeCage.scale.set(1, 1.25, 1);
  freezeCage.visible = false;
  root.add(freezeCage);

  // Status aura ring (poison / haste / atkUp / mitigate)
  const auraMat = new MeshBasicMaterial({
    color: 0x9be564, transparent: true, opacity: 0.7, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
  const statusAura = new Mesh(new TorusGeometry(radius * 0.95, 0.055, 8, 24), auraMat);
  statusAura.rotation.x = Math.PI / 2;
  statusAura.position.y = 0.32;
  statusAura.visible = false;
  root.add(statusAura);

  // Stagger spinning stars overhead
  const staggerGroup = new Group();
  staggerGroup.position.y = height + 0.35;
  staggerGroup.visible = false;
  const starMat = new MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const star = new Mesh(new OctahedronGeometry(0.14, 0), starMat);
    star.position.set(Math.cos(a) * radius * 0.55, 0, Math.sin(a) * radius * 0.55);
    staggerGroup.add(star);
  }
  root.add(staggerGroup);

  return { baseRing, ringMat, focusRing, focusMat, shieldDome, freezeCage, statusAura, auraMat, staggerGroup };
}
