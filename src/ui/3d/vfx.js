// 3D combat VFX manager: weapon-specific projectiles with glowing trails, tapered crescent slash arcs,
// arcane rune circles, lightning bolts, charge-up motes, crit starbursts, block ripples, and boss spectacles.
import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from './vendor/three-slim.js';
import { cached, createGlowTexture, finishTexture, makeCanvas } from './textures/core.js';

function createRuneCircleTexture() {
  return cached('vfx:rune-circle', () => {
    const { canvas, ctx } = makeCanvas(256);
    const cx = 128;
    const cy = 128;
    ctx.clearRect(0, 0, 256, 256);

    // Soft radial aura backing
    const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, 122);
    bg.addColorStop(0, 'rgba(255,255,255,0.28)');
    bg.addColorStop(0.65, 'rgba(255,255,255,0.1)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();

    // Inner 6-point arcane star
    for (let s = 0; s < 2; s += 1) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + (s * Math.PI) / 3;
        const x = cx + Math.cos(a) * 94;
        const y = cy + Math.sin(a) * 94;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 12 radial rune ticks between outer rings
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98);
      ctx.lineTo(cx + Math.cos(a) * 109, cy + Math.sin(a) * 109);
      ctx.stroke();
    }

    return finishTexture(canvas);
  });
}

function createSlashArcTexture() {
  return cached('vfx:slash-arc', () => {
    const { canvas, ctx } = makeCanvas(256);
    const cx = 128;
    const cy = 128;
    ctx.clearRect(0, 0, 256, 256);

    // Tapered glowing crescent blade wave
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 114, -Math.PI * 0.72, Math.PI * 0.36, false);
    ctx.arc(cx - 18, cy + 12, 92, Math.PI * 0.32, -Math.PI * 0.68, true);
    ctx.closePath();
    const grad = ctx.createRadialGradient(cx + 30, cy - 22, 16, cx, cy, 120);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.88)');
    grad.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Hot white inner edge along the leading arc
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 111, -Math.PI * 0.62, Math.PI * 0.28, false);
    ctx.stroke();
    ctx.restore();

    return finishTexture(canvas);
  });
}

function disposeEffectObject(obj) {
  obj.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) {
      if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
      else n.material.dispose();
    }
  });
}

const MIST_SEGMENTS = 7;
const MIST_RADIUS = 0.16;
const MIST_ARC_HEIGHT = 0.7;
const MIST_DRIFT = 0.35;

export function createVfxManager(scene) {
  const root = new Group();
  scene.add(root);
  const effects = [];
  const glowTex = createGlowTexture();
  const runeTex = createRuneCircleTexture();
  const slashTex = createSlashArcTexture();

  function addEffect(mesh, duration, onUpdate) {
    root.add(mesh);
    effects.push({ mesh, elapsed: 0, duration, onUpdate });
  }

  function makeGlowSprite(colorHex, size, opacity = 0.9) {
    const mat = new SpriteMaterial({
      map: glowTex, color: colorHex, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false,
    });
    const sprite = new Sprite(mat);
    sprite.scale.set(size, size, 1);
    return { sprite, mat };
  }

  function spawnGlowFlash(pos, colorHex, size = 1.6, duration = 0.22) {
    const { sprite, mat } = makeGlowSprite(colorHex, size, 0.95);
    sprite.position.copy(pos);
    addEffect(sprite, duration, (t) => {
      const s = size * (0.45 + Math.sin(t * Math.PI) * 0.95);
      sprite.scale.set(s, s, 1);
      mat.opacity = 0.95 * (1 - t);
    });
  }

  function spawnRuneCircle(x, z, colorHex, radius = 2.0, duration = 0.72, y = 0.06) {
    const mat = new MeshBasicMaterial({
      map: runeTex, color: colorHex, transparent: true, opacity: 0.92, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const mesh = new Mesh(new PlaneGeometry(radius * 2, radius * 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    addEffect(mesh, duration, (t, dt) => {
      const easeIn = Math.min(1, t / 0.22);
      const s = 0.35 + 0.65 * (1 - (1 - easeIn) * (1 - easeIn));
      mesh.scale.set(s, s, 1);
      mesh.rotation.z += dt * 1.45;
      mat.opacity = t < 0.7 ? 0.92 : 0.92 * (1 - (t - 0.7) / 0.3);
    });
  }

  function spawnChargeMotes(pos, colorHex, count = 7, radius = 1.6, duration = 0.45) {
    const group = new Group();
    group.position.copy(pos).add(new Vector3(0, 1.1, 0));
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const { sprite, mat } = makeGlowSprite(colorHex, 0.32, 0.85);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const startR = radius * (0.75 + Math.random() * 0.5);
      const startY = (Math.random() - 0.35) * 1.3;
      sprite.position.set(Math.cos(angle) * startR, startY, Math.sin(angle) * startR);
      group.add(sprite);
      items.push({ sprite, mat, angle, startR, startY });
    }
    addEffect(group, duration, (t) => {
      const inv = 1 - t;
      for (const it of items) {
        const a = it.angle + t * 2.4;
        const r = it.startR * inv * inv;
        it.sprite.position.set(Math.cos(a) * r, it.startY * inv + t * 0.25, Math.sin(a) * r);
        const s = 0.34 * (0.4 + Math.sin(t * Math.PI) * 0.8);
        it.sprite.scale.set(s, s, 1);
        it.mat.opacity = 0.9 * Math.sin(t * Math.PI);
      }
    });
  }

  function spawnRisingMotes(pos, colorHex, count = 8, spread = 0.9, height = 2.8, duration = 0.65) {
    const group = new Group();
    group.position.copy(pos);
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const { sprite, mat } = makeGlowSprite(colorHex, 0.28, 0.9);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      const speed = height * (0.7 + Math.random() * 0.6);
      sprite.position.set(Math.cos(a) * r, 0.2 + Math.random() * 0.5, Math.sin(a) * r);
      group.add(sprite);
      items.push({ sprite, mat, a, r, speed });
    }
    addEffect(group, duration, (t, dt) => {
      for (const it of items) {
        it.a += dt * 2.2;
        it.sprite.position.x = Math.cos(it.a) * it.r;
        it.sprite.position.z = Math.sin(it.a) * it.r;
        it.sprite.position.y += it.speed * dt;
        it.mat.opacity = 0.9 * (1 - t);
      }
    });
  }

  // A drifting green mist line from one hero to the next (the plague spreading): a soft arc of wide, faint tubes.
  function spawnMistLine(fromPos, toPos, colorHex = 0x9bd23c, duration = 0.9) {
    const group = new Group();
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false,
    });
    const segments = MIST_SEGMENTS;
    const pts = [];
    for (let i = 0; i <= segments; i += 1) {
      const k = i / segments;
      const p = new Vector3().lerpVectors(fromPos, toPos, k);
      p.y += Math.sin(k * Math.PI) * MIST_ARC_HEIGHT;
      pts.push(p);
    }
    const up = new Vector3(0, 1, 0);
    for (let i = 0; i < segments; i += 1) {
      const delta = new Vector3().subVectors(pts[i + 1], pts[i]);
      const tube = new Mesh(new CylinderGeometry(MIST_RADIUS, MIST_RADIUS, delta.length(), 6), mat);
      tube.position.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5);
      tube.quaternion.setFromUnitVectors(up, delta.normalize());
      group.add(tube);
    }
    addEffect(group, duration, (t) => {
      mat.opacity = 0.55 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
      group.position.y = t * MIST_DRIFT;
    });
  }

  function spawnLightningBolt(fromPos, toPos, colorHex = 0xffe066, duration = 0.36) {
    const group = new Group();
    const outerMat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false,
    });
    const coreMat = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
    });
    const segments = 6;
    const pts = [];
    for (let i = 0; i <= segments; i += 1) {
      const p = new Vector3().lerpVectors(fromPos, toPos, i / segments);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * 1.1;
        p.z += (Math.random() - 0.5) * 1.1;
      }
      pts.push(p);
    }
    const up = new Vector3(0, 1, 0);
    for (let i = 0; i < segments; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const delta = new Vector3().subVectors(b, a);
      const len = delta.length();
      const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5);
      const outer = new Mesh(new CylinderGeometry(0.11, 0.11, len, 5), outerMat);
      const core = new Mesh(new CylinderGeometry(0.045, 0.045, len, 5), coreMat);
      outer.position.copy(mid);
      core.position.copy(mid);
      outer.quaternion.setFromUnitVectors(up, delta.clone().normalize());
      core.quaternion.copy(outer.quaternion);
      group.add(outer, core);
    }
    addEffect(group, duration, (t) => {
      const flicker = t < 0.45 ? 0.8 + Math.sin(t * 60) * 0.2 : 1 - (t - 0.45) / 0.55;
      outerMat.opacity = Math.max(0, 0.92 * flicker);
      coreMat.opacity = Math.max(0, flicker);
    });
  }

  function spawnRing(x, z, colorHex, startR, endR, duration = 0.55, y = 0.08) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.9, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const mesh = new Mesh(new RingGeometry(0.68, 1.0, 32), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    addEffect(mesh, duration, (t) => {
      const s = startR + (endR - startR) * (1 - (1 - t) * (1 - t));
      mesh.scale.set(s, s, 1);
      mat.opacity = 0.9 * (1 - t);
    });
  }

  function spawnBurst(pos, colorHex, count = 8, speed = 4.2, size = 0.14, duration = 0.45) {
    const group = new Group();
    group.position.copy(pos);
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const useGlow = i % 2 === 0;
      let m;
      let mat;
      if (useGlow) {
        ({ sprite: m, mat } = makeGlowSprite(colorHex, size * 3.1, 1));
      } else {
        mat = new MeshBasicMaterial({
          color: colorHex, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
        });
        m = new Mesh(new OctahedronGeometry(size, 0), mat);
      }
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const vx = Math.cos(a) * speed * (0.6 + Math.random() * 0.6);
      const vy = speed * (0.4 + Math.random() * 0.7);
      const vz = Math.sin(a) * speed * (0.6 + Math.random() * 0.6);
      group.add(m);
      items.push({ m, mat, vx, vy, vz, useGlow });
    }
    addEffect(group, duration, (t, dt) => {
      for (const it of items) {
        it.m.position.x += it.vx * dt;
        it.m.position.y += it.vy * dt;
        it.m.position.z += it.vz * dt;
        it.vy -= 9.5 * dt;
        if (!it.useGlow) {
          it.m.rotation.x += dt * 7;
          it.m.rotation.y += dt * 5;
        }
        it.mat.opacity = Math.max(0, 1 - t);
      }
    });
  }

  function spawnTrailDot(pos, colorHex, size = 0.14) {
    const { sprite, mat } = makeGlowSprite(colorHex, size * 3.4, 0.78);
    sprite.position.copy(pos);
    addEffect(sprite, 0.2, (t) => {
      const s = size * 3.4 * (1 - t * 0.8);
      sprite.scale.set(s, s, 1);
      mat.opacity = 0.78 * (1 - t);
    });
  }

  function buildProjectileMesh(style, colorHex, size) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.96, blending: AdditiveBlending, depthWrite: false,
    });
    const coreMat = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false,
    });
    const group = new Group();
    const { sprite: halo } = makeGlowSprite(colorHex, size * 5.2, 0.72);
    group.add(halo);
    if (style === 'arrow') {
      const shaft = new Mesh(new CylinderGeometry(0.03, 0.03, 0.95, 5), mat);
      shaft.rotation.x = Math.PI / 2;
      const tip = new Mesh(new ConeGeometry(0.11, 0.34, 5), coreMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.54;
      const fletch = new Mesh(new ConeGeometry(0.14, 0.24, 3), mat);
      fletch.rotation.x = Math.PI / 2;
      fletch.position.z = -0.38;
      group.add(shaft, tip, fletch);
    } else if (style === 'ice') {
      const spear = new Mesh(new ConeGeometry(0.16, 1.05, 4), mat);
      spear.rotation.x = Math.PI / 2;
      const inner = new Mesh(new ConeGeometry(0.075, 0.78, 4), coreMat);
      inner.rotation.x = Math.PI / 2;
      const tail = new Mesh(new ConeGeometry(0.11, 0.35, 4), mat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.z = -0.58;
      group.add(spear, inner, tail);
    } else if (style === 'cannon') {
      const shell = new Mesh(new DodecahedronGeometry(size * 1.35, 0), mat);
      const glow = new Mesh(new SphereGeometry(size * 0.78, 6, 6), coreMat);
      const ring = new Mesh(new TorusGeometry(size * 1.45, 0.035, 5, 12), mat);
      group.add(shell, glow, ring);
    } else if (style === 'star') {
      const star = new Mesh(new OctahedronGeometry(size * 1.25, 0), mat);
      const ring1 = new Mesh(new TorusGeometry(size * 1.35, 0.04, 5, 14), coreMat);
      const ring2 = new Mesh(new TorusGeometry(size * 1.1, 0.03, 5, 12), mat);
      ring2.rotation.x = Math.PI / 2;
      group.add(star, ring1, ring2);
    } else {
      group.add(new Mesh(new SphereGeometry(size, 8, 8), mat), new Mesh(new SphereGeometry(size * 0.52, 6, 6), coreMat));
    }
    return group;
  }

  function spawnProjectile(fromPos, toPos, colorHex, size = 0.22, duration = 0.28, style = 'orb') {
    const mesh = buildProjectileMesh(style, colorHex, size);
    const start = fromPos.clone().add(new Vector3(0, 1.15, 0));
    const end = toPos.clone().add(new Vector3(0, 1.2, 0));
    mesh.position.copy(start);
    mesh.lookAt(end);
    let trailAcc = 0;
    addEffect(mesh, duration, (t, dt) => {
      const prev = mesh.position.clone();
      mesh.position.lerpVectors(start, end, t);
      mesh.position.y += Math.sin(t * Math.PI) * (style === 'cannon' ? 1.15 : 0.55);
      if (style === 'arrow' || style === 'ice') {
        mesh.lookAt(mesh.position.clone().add(mesh.position.clone().sub(prev)));
      } else {
        mesh.rotation.x += dt * 10;
        mesh.rotation.y += dt * 8;
      }
      trailAcc += dt;
      if (trailAcc >= 0.028 && t < 0.92) {
        trailAcc = 0;
        spawnTrailDot(mesh.position, colorHex, size * 0.65);
      }
      if (t >= 0.99) {
        spawnGlowFlash(end, colorHex, style === 'cannon' ? 2.4 : 1.45, 0.2);
        spawnBurst(end, colorHex, style === 'cannon' ? 11 : 6, 4.0, 0.12, 0.34);
        if (style === 'cannon') spawnRing(end.x, end.z, colorHex, 0.25, 1.85, 0.38);
      }
    });
  }

  function spawnSlash(targetPos, colorHex = 0xfff3b0, scale = 1.0) {
    const group = new Group();
    const hitPos = targetPos.clone().add(new Vector3(0, 1.18, 0.3));
    group.position.copy(hitPos);
    const outerMat = new MeshBasicMaterial({
      map: slashTex, color: colorHex, transparent: true, opacity: 0.98, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const innerMat = new MeshBasicMaterial({
      map: slashTex, color: 0xffffff, transparent: true, opacity: 0.95, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const outer = new Mesh(new PlaneGeometry(2.55 * scale, 2.55 * scale), outerMat);
    const inner = new Mesh(new PlaneGeometry(2.15 * scale, 2.15 * scale), innerMat);
    inner.position.z = 0.03;
    group.add(outer, inner);
    const tilt = (Math.random() - 0.5) * 1.5;
    group.rotation.set(0.28, 0, tilt);
    addEffect(group, 0.28, (t) => {
      const ease = 1 - (1 - t) * (1 - t);
      group.rotation.z = tilt + ease * 2.55;
      group.scale.setScalar(0.62 + ease * 0.78);
      outerMat.opacity = 1 - t;
      innerMat.opacity = Math.max(0, 1 - t * 1.35);
    });
    spawnGlowFlash(hitPos, colorHex, 1.35 * scale, 0.18);
    spawnBurst(hitPos, colorHex, 5, 3.8, 0.09 * scale, 0.28);
  }

  // Golden crossed light flare + glow bloom for critical hits!
  function spawnCritStar(targetPos) {
    const hitPos = targetPos.clone().add(new Vector3(0, 1.35, 0.35));
    const group = new Group();
    group.position.copy(hitPos);
    const matA = new MeshBasicMaterial({
      color: 0xffe066, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
    });
    const matB = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
    });
    const bar1 = new Mesh(new BoxGeometry(2.65, 0.14, 0.14), matA);
    const bar2 = new Mesh(new BoxGeometry(0.14, 2.65, 0.14), matA);
    const core = new Mesh(new OctahedronGeometry(0.36, 0), matB);
    group.add(bar1, bar2, core);
    group.rotation.z = Math.PI * 0.25;
    addEffect(group, 0.36, (t) => {
      const pop = t < 0.28 ? 0.35 + (t / 0.28) * 1.15 : 1.5 - ((t - 0.28) / 0.72) * 0.5;
      group.scale.setScalar(pop);
      group.rotation.z = Math.PI * 0.25 + t * 0.9;
      matA.opacity = 1 - t;
      matB.opacity = Math.max(0, 1 - t * 1.35);
    });
    spawnGlowFlash(hitPos, 0xffe066, 2.5, 0.28);
    spawnBurst(targetPos.clone().add(new Vector3(0, 1.35, 0.2)), 0xffe066, 10, 5.4, 0.14, 0.4);
  }

  // Glowing cyan deflection ripple when a shield/mitigate blocks heavy boss damage
  function spawnBlockWave(pos) {
    const shieldPos = pos.clone().add(new Vector3(0, 1.15, -0.4));
    const mat = new MeshBasicMaterial({
      color: 0x5cd6ff, transparent: true, opacity: 0.92, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const shield = new Mesh(new RingGeometry(0.45, 0.98, 6), mat);
    shield.position.copy(shieldPos);
    addEffect(shield, 0.44, (t) => {
      shield.scale.setScalar(0.65 + t * 1.6);
      shield.rotation.z = t * 1.3;
      mat.opacity = 0.95 * (1 - t);
    });
    spawnGlowFlash(shieldPos, 0x7fd4ff, 1.9, 0.26);
    spawnBurst(pos.clone().add(new Vector3(0, 1.1, -0.3)), 0x7fd4ff, 9, 4.5, 0.12, 0.36);
  }

  // Golden-cyan shattering impact when interrupting a boss cast
  function spawnInterruptBurst(pos) {
    spawnRuneCircle(pos.x, pos.z, 0xffe066, 2.8, 0.55, 0.14);
    spawnRing(pos.x, pos.z, 0xffe066, 0.5, 4.5, 0.52, 0.8);
    spawnGlowFlash(pos.clone().add(new Vector3(0, 2.0, 0)), 0xffe066, 3.6, 0.32);
    spawnBurst(pos.clone().add(new Vector3(0, 2.0, 0)), 0x7fd4ff, 14, 6.8, 0.2, 0.55);
    spawnBurst(pos.clone().add(new Vector3(0, 2.0, 0)), 0xffe066, 12, 5.6, 0.16, 0.48);
  }

  // Dramatic tall spotlight beam + rotating rune circle + rising motes under an ultimate caster
  function spawnUltPillar(pos, colorHex = 0xffe066) {
    const outerMat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.56, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const innerMat = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.45, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const group = new Group();
    group.position.set(pos.x, 0, pos.z);
    const outer = new Mesh(new CylinderGeometry(0.95, 1.15, 9.0, 16, 1, true), outerMat);
    outer.position.y = 4.5;
    const inner = new Mesh(new CylinderGeometry(0.42, 0.52, 9.0, 12, 1, true), innerMat);
    inner.position.y = 4.5;
    group.add(outer, inner);
    addEffect(group, 0.68, (t) => {
      group.rotation.y += 0.16;
      const s = 0.55 + Math.sin(t * Math.PI) * 0.75;
      group.scale.set(s, 1, s);
      outerMat.opacity = 0.56 * (1 - t);
      innerMat.opacity = 0.45 * (1 - t);
    });
    spawnRuneCircle(pos.x, pos.z, colorHex, 2.2, 0.72, 0.08);
    spawnRing(pos.x, pos.z, colorHex, 0.5, 3.0, 0.6);
    spawnRisingMotes(pos, colorHex, 10, 1.1, 3.8, 0.65);
  }

  function spawnHealPillar(pos, colorHex = 0x5cf09a) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.48, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const mesh = new Mesh(new CylinderGeometry(0.65, 0.85, 3.4, 14, 1, true), mat);
    mesh.position.set(pos.x, 1.7, pos.z);
    addEffect(mesh, 0.68, (t) => {
      mesh.rotation.y += 0.12;
      const s = 0.85 + t * 0.35;
      mesh.scale.set(s, 1 + t * 0.2, s);
      mat.opacity = 0.5 * (1 - t);
    });
    spawnRuneCircle(pos.x, pos.z, colorHex, 1.25, 0.62, 0.07);
    spawnRisingMotes(pos, colorHex, 6, 0.7, 2.4, 0.6);
  }

  function playUltimateVisual(name, { heroPositions = [], enemyPositions = [], targetPos = null, casterPos = null }) {
    const enemyCenter = enemyPositions[0] ?? new Vector3(0, 0, -4.2);
    const heroCenter = new Vector3(0, 0, 2.65);

    switch (name) {
      case 'dome': {
        const wireMat = new MeshBasicMaterial({
          color: 0x5cd6ff, transparent: true, opacity: 0.5, side: DoubleSide, blending: AdditiveBlending, depthWrite: false, wireframe: true,
        });
        const shellMat = new MeshBasicMaterial({
          color: 0x38bdf8, transparent: true, opacity: 0.18, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
        });
        const group = new Group();
        group.position.set(0, 0.4, 2.65);
        group.add(
          new Mesh(new IcosahedronGeometry(5.8, 2), wireMat),
          new Mesh(new SphereGeometry(5.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), shellMat),
        );
        addEffect(group, 0.9, (t) => {
          const s = 0.2 + 0.95 * (1 - (1 - t) * (1 - t));
          group.scale.set(s, s * 0.65, s);
          group.rotation.y = t * 1.4;
          wireMat.opacity = 0.52 * (1 - t);
          shellMat.opacity = 0.2 * (1 - t);
        });
        spawnRuneCircle(0, 2.65, 0x5cd6ff, 5.2, 0.85, 0.08);
        spawnRing(0, 2.65, 0xffe066, 0.8, 6.4, 0.75);
        for (const p of heroPositions) spawnRisingMotes(p, 0x7fd4ff, 5, 0.7, 2.2, 0.65);
        break;
      }
      case 'fire-sweep': {
        spawnRuneCircle(enemyCenter.x, enemyCenter.z, 0xff5a1f, 4.2, 0.7, 0.1);
        spawnRing(enemyCenter.x, enemyCenter.z, 0xff5a1f, 0.8, 6.8, 0.68, 0.25);
        spawnRing(enemyCenter.x, enemyCenter.z, 0xffd166, 0.5, 5.4, 0.52, 0.6);
        spawnSlash(enemyCenter, 0xff5a1f, 2.8);
        spawnSlash(enemyCenter, 0xffd166, 2.2);
        for (const p of enemyPositions) {
          spawnGlowFlash(p.clone().add(new Vector3(0, 1.3, 0)), 0xff6b2b, 2.6, 0.3);
          spawnBurst(p.clone().add(new Vector3(0, 1.2, 0)), 0xff6b2b, 12, 5.8, 0.2, 0.55);
        }
        break;
      }
      case 'meteors': {
        const count = 7;
        for (let i = 0; i < count; i += 1) {
          const target = enemyPositions[i % Math.max(1, enemyPositions.length)] ?? enemyCenter;
          const end = target.clone().add(new Vector3((Math.random() - 0.5) * 3.2, 0.2, (Math.random() - 0.5) * 2.2));
          const start = end.clone().add(new Vector3(-2.5 + Math.random() * 2, 9.8 + i * 1.05, -2.5));
          const meteorGroup = new Group();
          const mat = new MeshBasicMaterial({ color: 0xff6b2b });
          const core = new Mesh(new DodecahedronGeometry(0.45, 0), mat);
          const { sprite: halo } = makeGlowSprite(0xff922b, 2.2, 0.85);
          meteorGroup.add(core, halo);
          meteorGroup.position.copy(start);
          spawnRuneCircle(end.x, end.z, 0xff5a1f, 1.4, 0.58 + i * 0.06, 0.08);
          let impacted = false;
          let trailAcc = 0;
          addEffect(meteorGroup, 0.55 + i * 0.06, (t, dt) => {
            meteorGroup.position.lerpVectors(start, end, t * t);
            core.rotation.x += 0.25;
            core.rotation.z += 0.2;
            trailAcc += dt;
            if (trailAcc >= 0.032 && t < 0.9) {
              trailAcc = 0;
              spawnTrailDot(meteorGroup.position, 0xff922b, 0.24);
            }
            if (t > 0.92 && !impacted) {
              impacted = true;
              spawnGlowFlash(end.clone().add(new Vector3(0, 0.6, 0)), 0xffaa33, 3.0, 0.28);
              spawnRing(end.x, end.z, 0xff7b29, 0.3, 3.0, 0.48);
              spawnBurst(end, 0xffaa33, 10, 5.4, 0.17, 0.48);
            }
          });
        }
        break;
      }
      case 'blizzard': {
        spawnRuneCircle(enemyCenter.x, enemyCenter.z, 0x8ceeff, 4.8, 0.88, 0.09);
        spawnRing(enemyCenter.x, enemyCenter.z, 0x8ceeff, 1.0, 6.8, 0.85, 0.15);
        spawnRing(enemyCenter.x, enemyCenter.z, 0xe0f2fe, 0.6, 5.2, 0.72, 1.4);
        for (let i = 0; i < 22; i += 1) {
          const start = new Vector3(
            enemyCenter.x + (Math.random() - 0.5) * 7.2,
            7 + Math.random() * 4.5,
            enemyCenter.z + (Math.random() - 0.5) * 4.2,
          );
          const mat = new MeshBasicMaterial({
            color: i % 3 === 0 ? 0xffffff : 0xa5f3fc, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false,
          });
          const shard = new Mesh(new ConeGeometry(0.16, 0.82, 4), mat);
          shard.rotation.x = Math.PI;
          shard.position.copy(start);
          addEffect(shard, 0.78, (t, dt) => {
            shard.position.y -= 12.5 * dt;
            shard.rotation.y += 9 * dt;
            mat.opacity = 1 - t * 0.7;
          });
        }
        for (const p of enemyPositions) spawnGlowFlash(p.clone().add(new Vector3(0, 1.2, 0)), 0x8ceeff, 2.2, 0.35);
        break;
      }
      case 'slash': {
        const p = targetPos ?? enemyCenter;
        spawnSlash(p, 0xd06bff, 2.35);
        spawnSlash(p, 0x7dd3fc, 2.05);
        spawnSlash(p, 0xffffff, 1.85);
        spawnCritStar(p);
        spawnRing(p.x, p.z, 0xd06bff, 0.4, 3.4, 0.46, 0.2);
        break;
      }
      case 'wind': {
        const p = casterPos ?? heroCenter;
        spawnRuneCircle(p.x, p.z, 0x69f08a, 2.4, 0.78, 0.08);
        spawnRing(p.x, p.z, 0x69f08a, 0.4, 2.8, 0.6, 0.4);
        spawnRing(p.x, p.z, 0xb2f2bb, 0.4, 2.5, 0.72, 1.1);
        spawnRing(p.x, p.z, 0x69f08a, 0.3, 2.1, 0.82, 1.9);
        spawnRisingMotes(p, 0xb2f2bb, 12, 1.5, 3.6, 0.78);
        break;
      }
      case 'light-wave':
      case 'leaf-wave': {
        const color = name === 'leaf-wave' ? 0x5cf09a : 0xffe066;
        for (const p of heroPositions) spawnHealPillar(p, color);
        spawnRuneCircle(0, 2.65, color, 4.8, 0.85, 0.08);
        spawnRing(0, 2.65, color, 0.8, 6.6, 0.75);
        break;
      }
      case 'burst': {
        const p = targetPos ?? enemyCenter;
        const sky = p.clone().add(new Vector3(0.4, 9.5, -0.4));
        const impact = p.clone().add(new Vector3(0, 0.8, 0));
        spawnLightningBolt(sky, impact, 0xffe066, 0.42);
        spawnLightningBolt(sky.clone().add(new Vector3(-1.1, 0, 0.6)), impact, 0x7dd3fc, 0.34);
        spawnRuneCircle(p.x, p.z, 0xffe066, 2.6, 0.56, 0.1);
        spawnRing(p.x, p.z, 0xffe066, 0.4, 4.2, 0.52, 0.16);
        spawnGlowFlash(impact.clone().add(new Vector3(0, 0.6, 0)), 0xffe066, 3.4, 0.3);
        spawnBurst(impact, 0xffe066, 14, 6.2, 0.18, 0.48);
        break;
      }
      case 'valor-burst': {
        const p = targetPos ?? enemyCenter;
        const core = p.clone().add(new Vector3(0, 1.4, 0));
        spawnRuneCircle(p.x, p.z, 0xffd166, 3.4, 0.7, 0.1);
        spawnRing(p.x, p.z, 0xffd166, 0.4, 6.2, 0.7, 0.1);
        spawnRing(p.x, p.z, 0xffffff, 0.2, 4.2, 0.5, 0.3);
        spawnGlowFlash(core, 0xfff1b8, 4.6, 0.4);
        spawnBurst(core, 0xffd166, 22, 7.4, 0.24, 0.65);
        break;
      }
      case 'fist': {
        const p = targetPos ?? heroCenter;
        spawnRuneCircle(p.x, p.z, 0xff5a26, 3.2, 0.65, 0.09);
        spawnRing(p.x, p.z, 0xff5a26, 0.4, 4.8, 0.65, 0.12);
        spawnRing(p.x, p.z, 0xffd166, 0.2, 3.2, 0.5, 0.24);
        spawnGlowFlash(p.clone().add(new Vector3(0, 1.0, 0)), 0xff8c42, 3.4, 0.3);
        spawnBurst(p.clone().add(new Vector3(0, 0.6, 0)), 0xff8c42, 16, 6.8, 0.22, 0.55);
        break;
      }
      case 'poison-cloud': {
        spawnRuneCircle(0, 2.65, 0x6eff8d, 4.6, 0.88, 0.08);
        for (let i = 0; i < 12; i += 1) {
          const mat = new MeshBasicMaterial({
            color: i % 2 === 0 ? 0x6eff8d : 0x9b5de5, transparent: true, opacity: 0.62, depthWrite: false,
          });
          const puff = new Mesh(new SphereGeometry(0.65, 8, 8), mat);
          const ox = (Math.random() - 0.5) * 7.2;
          const oz = 1.5 + Math.random() * 2.5;
          puff.position.set(ox, 0.6, oz);
          addEffect(puff, 0.92, (t) => {
            puff.position.y = 0.6 + t * 2.1;
            puff.scale.setScalar(0.6 + t * 1.55);
            mat.opacity = 0.65 * (1 - t);
          });
        }
        spawnRing(0, 2.65, 0x6eff8d, 0.8, 6.6, 0.75);
        break;
      }
      case 'shockwave':
      case 'boss-wave': {
        const p = enemyCenter;
        spawnRuneCircle(p.x, p.z, 0xff3b30, 4.5, 0.75, 0.12);
        spawnRing(p.x, p.z, 0xff3b30, 1.0, 9.0, 0.72, 0.35);
        spawnRing(p.x, p.z, 0xffa63d, 0.8, 7.0, 0.58, 0.75);
        spawnRing(p.x, p.z, 0xff3b30, 0.5, 5.2, 0.45, 1.25);
        spawnGlowFlash(p.clone().add(new Vector3(0, 1.6, 0)), 0xff4d4f, 4.0, 0.34);
        spawnBurst(p.clone().add(new Vector3(0, 1.2, 0)), 0xff6b35, 16, 7.2, 0.2, 0.55);
        break;
      }
      default: {
        const p = targetPos ?? enemyCenter;
        spawnCritStar(p);
        spawnRuneCircle(p.x, p.z, 0xffe066, 2.2, 0.5, 0.08);
        spawnRing(p.x, p.z, 0xffe066, 0.4, 3.2, 0.5);
        break;
      }
    }
  }

  return {
    spawnRing,
    spawnRuneCircle,
    spawnChargeMotes,
    spawnRisingMotes,
    spawnGlowFlash,
    spawnLightningBolt,
    spawnMistLine,
    spawnBurst,
    spawnProjectile,
    spawnSlash,
    spawnCritStar,
    spawnBlockWave,
    spawnInterruptBurst,
    spawnUltPillar,
    spawnHealPillar,
    playUltimateVisual,
    update(dt) {
      for (let i = effects.length - 1; i >= 0; i -= 1) {
        const fx = effects[i];
        fx.elapsed += dt;
        const t = Math.min(1, fx.elapsed / fx.duration);
        fx.onUpdate(t, dt);
        if (fx.elapsed >= fx.duration) {
          root.remove(fx.mesh);
          disposeEffectObject(fx.mesh);
          effects.splice(i, 1);
        }
      }
    },
    dispose() {
      for (const fx of effects) {
        root.remove(fx.mesh);
        disposeEffectObject(fx.mesh);
      }
      effects.length = 0;
    },
  };
}
