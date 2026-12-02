// 3D combat VFX manager: weapon-specific projectiles with trails, dual-layer slash arcs,
// crit starbursts, block ripples, interrupt shatters, ult spotlight pillars, and boss spectacles.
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
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from './vendor/three-slim.js';

export function createVfxManager(scene) {
  const root = new Group();
  scene.add(root);
  const effects = [];

  function addEffect(mesh, duration, onUpdate) {
    root.add(mesh);
    effects.push({ mesh, elapsed: 0, duration, onUpdate });
  }

  function spawnRing(x, z, colorHex, startR, endR, duration = 0.55, y = 0.08) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.9, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const mesh = new Mesh(new RingGeometry(0.65, 1.0, 32), mat);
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
      const mat = new MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
      });
      const m = new Mesh(new OctahedronGeometry(size, 0), mat);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const vx = Math.cos(a) * speed * (0.6 + Math.random() * 0.6);
      const vy = speed * (0.4 + Math.random() * 0.7);
      const vz = Math.sin(a) * speed * (0.6 + Math.random() * 0.6);
      group.add(m);
      items.push({ m, mat, vx, vy, vz });
    }
    addEffect(group, duration, (t, dt) => {
      for (const it of items) {
        it.m.position.x += it.vx * dt;
        it.m.position.y += it.vy * dt;
        it.m.position.z += it.vz * dt;
        it.vy -= 9.5 * dt;
        it.m.rotation.x += dt * 7;
        it.m.rotation.y += dt * 5;
        it.mat.opacity = Math.max(0, 1 - t);
      }
    });
  }

  function spawnTrailDot(pos, colorHex, size = 0.12) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.72, blending: AdditiveBlending, depthWrite: false,
    });
    const dot = new Mesh(new SphereGeometry(size, 6, 6), mat);
    dot.position.copy(pos);
    addEffect(dot, 0.18, (t) => {
      dot.scale.setScalar(1 - t * 0.85);
      mat.opacity = 0.72 * (1 - t);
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
    if (style === 'arrow') {
      const shaft = new Mesh(new CylinderGeometry(0.035, 0.035, 0.85, 5), mat);
      shaft.rotation.x = Math.PI / 2;
      const tip = new Mesh(new ConeGeometry(0.11, 0.3, 5), coreMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.5;
      group.add(shaft, tip);
    } else if (style === 'ice') {
      const spear = new Mesh(new ConeGeometry(0.16, 0.95, 4), mat);
      spear.rotation.x = Math.PI / 2;
      const inner = new Mesh(new ConeGeometry(0.08, 0.7, 4), coreMat);
      inner.rotation.x = Math.PI / 2;
      group.add(spear, inner);
    } else if (style === 'cannon') {
      const shell = new Mesh(new DodecahedronGeometry(size * 1.35, 0), mat);
      const glow = new Mesh(new SphereGeometry(size * 0.75, 6, 6), coreMat);
      group.add(shell, glow);
    } else if (style === 'star') {
      const star = new Mesh(new OctahedronGeometry(size * 1.25, 0), mat);
      const ring = new Mesh(new TorusGeometry(size * 1.3, 0.04, 5, 12), coreMat);
      group.add(star, ring);
    } else {
      group.add(new Mesh(new SphereGeometry(size, 8, 8), mat), new Mesh(new SphereGeometry(size * 0.52, 6, 6), coreMat));
    }
    return group;
  }

  function spawnProjectile(fromPos, toPos, colorHex, size = 0.22, duration = 0.26, style = 'orb') {
    const mesh = buildProjectileMesh(style, colorHex, size);
    const start = fromPos.clone().add(new Vector3(0, 1.15, 0));
    const end = toPos.clone().add(new Vector3(0, 1.2, 0));
    mesh.position.copy(start);
    mesh.lookAt(end);
    let trailAcc = 0;
    addEffect(mesh, duration, (t, dt) => {
      const prev = mesh.position.clone();
      mesh.position.lerpVectors(start, end, t);
      mesh.position.y += Math.sin(t * Math.PI) * (style === 'cannon' ? 1.1 : 0.6);
      if (style === 'arrow' || style === 'ice') {
        mesh.lookAt(mesh.position.clone().add(mesh.position.clone().sub(prev)));
      } else {
        mesh.rotation.x += dt * 10;
        mesh.rotation.y += dt * 8;
      }
      trailAcc += dt;
      if (trailAcc >= 0.035 && t < 0.92) {
        trailAcc = 0;
        spawnTrailDot(mesh.position, colorHex, size * 0.58);
      }
      if (t >= 0.99) {
        spawnBurst(end, colorHex, style === 'cannon' ? 9 : 6, 3.8, 0.12, 0.32);
        if (style === 'cannon') spawnRing(end.x, end.z, colorHex, 0.25, 1.6, 0.35);
      }
    });
  }

  function spawnSlash(targetPos, colorHex = 0xfff3b0, scale = 1.0) {
    const group = new Group();
    group.position.copy(targetPos).add(new Vector3(0, 1.15, 0.3));
    const outerMat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.95, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const innerMat = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.95, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const outer = new Mesh(new TorusGeometry(0.95 * scale, 0.11 * scale, 6, 16, Math.PI * 0.9), outerMat);
    const inner = new Mesh(new TorusGeometry(0.95 * scale, 0.045 * scale, 6, 16, Math.PI * 0.85), innerMat);
    group.add(outer, inner);
    const tilt = (Math.random() - 0.5) * 1.4;
    group.rotation.set(0.3, 0, tilt);
    addEffect(group, 0.26, (t) => {
      group.rotation.z = tilt + t * 2.4;
      group.scale.setScalar(0.75 + t * 0.65);
      outerMat.opacity = 1 - t;
      innerMat.opacity = Math.max(0, 1 - t * 1.3);
    });
    spawnBurst(targetPos.clone().add(new Vector3(0, 1.1, 0.2)), colorHex, 4, 3.4, 0.09 * scale, 0.26);
  }

  // Golden crossed light flare for critical hits!
  function spawnCritStar(targetPos) {
    const group = new Group();
    group.position.copy(targetPos).add(new Vector3(0, 1.35, 0.35));
    const matA = new MeshBasicMaterial({
      color: 0xffe066, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
    });
    const matB = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false,
    });
    const bar1 = new Mesh(new BoxGeometry(2.4, 0.14, 0.14), matA);
    const bar2 = new Mesh(new BoxGeometry(0.14, 2.4, 0.14), matA);
    const core = new Mesh(new OctahedronGeometry(0.34, 0), matB);
    group.add(bar1, bar2, core);
    group.rotation.z = Math.PI * 0.25;
    addEffect(group, 0.34, (t) => {
      const pop = t < 0.3 ? 0.4 + (t / 0.3) * 1.0 : 1.4 - ((t - 0.3) / 0.7) * 0.4;
      group.scale.setScalar(pop);
      group.rotation.z = Math.PI * 0.25 + t * 0.8;
      matA.opacity = 1 - t;
      matB.opacity = Math.max(0, 1 - t * 1.4);
    });
    spawnBurst(targetPos.clone().add(new Vector3(0, 1.35, 0.2)), 0xffe066, 9, 5.2, 0.15, 0.38);
  }

  // Glowing cyan deflection ripple when a shield/mitigate blocks heavy boss damage
  function spawnBlockWave(pos) {
    const mat = new MeshBasicMaterial({
      color: 0x5cd6ff, transparent: true, opacity: 0.9, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const shield = new Mesh(new RingGeometry(0.45, 0.95, 6), mat);
    shield.position.copy(pos).add(new Vector3(0, 1.15, -0.4));
    addEffect(shield, 0.42, (t) => {
      shield.scale.setScalar(0.7 + t * 1.5);
      shield.rotation.z = t * 1.2;
      mat.opacity = 0.95 * (1 - t);
    });
    spawnBurst(pos.clone().add(new Vector3(0, 1.1, -0.3)), 0x7fd4ff, 8, 4.4, 0.12, 0.35);
  }

  // Golden-cyan shattering impact when interrupting a boss cast
  function spawnInterruptBurst(pos) {
    spawnRing(pos.x, pos.z, 0xffe066, 0.5, 4.2, 0.5, 0.8);
    spawnBurst(pos.clone().add(new Vector3(0, 2.0, 0)), 0x7fd4ff, 14, 6.8, 0.22, 0.55);
    spawnBurst(pos.clone().add(new Vector3(0, 2.0, 0)), 0xffe066, 10, 5.4, 0.18, 0.48);
  }

  // Dramatic tall spotlight beam + rotating rune ring under an ultimate caster
  function spawnUltPillar(pos, colorHex = 0xffe066) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.62, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const beam = new Mesh(new CylinderGeometry(0.9, 1.1, 8.5, 14, 1, true), mat);
    beam.position.set(pos.x, 4.25, pos.z);
    addEffect(beam, 0.62, (t) => {
      beam.rotation.y += 0.16;
      const s = 0.6 + Math.sin(t * Math.PI) * 0.7;
      beam.scale.set(s, 1, s);
      mat.opacity = 0.62 * (1 - t);
    });
    spawnRing(pos.x, pos.z, colorHex, 0.5, 2.8, 0.6);
  }

  function spawnHealPillar(pos, colorHex = 0x5cf09a) {
    const mat = new MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.5, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const mesh = new Mesh(new CylinderGeometry(0.65, 0.85, 3.2, 12, 1, true), mat);
    mesh.position.set(pos.x, 1.6, pos.z);
    addEffect(mesh, 0.65, (t) => {
      mesh.rotation.y += 0.12;
      const s = 0.85 + t * 0.35;
      mesh.scale.set(s, 1 + t * 0.2, s);
      mat.opacity = 0.55 * (1 - t);
    });
    spawnRing(pos.x, pos.z, colorHex, 0.4, 1.4, 0.55);
  }

  function playUltimateVisual(name, { heroPositions = [], enemyPositions = [], targetPos = null, casterPos = null }) {
    const enemyCenter = enemyPositions[0] ?? new Vector3(0, 0, -4.2);
    const heroCenter = new Vector3(0, 0, 2.65);

    switch (name) {
      case 'dome': {
        const mat = new MeshBasicMaterial({
          color: 0x5cd6ff, transparent: true, opacity: 0.45, side: DoubleSide, blending: AdditiveBlending, depthWrite: false, wireframe: true,
        });
        const dome = new Mesh(new IcosahedronGeometry(5.8, 2), mat);
        dome.position.set(0, 0.4, 2.65);
        addEffect(dome, 0.85, (t) => {
          const s = 0.2 + 0.95 * (1 - (1 - t) * (1 - t));
          dome.scale.set(s, s * 0.65, s);
          dome.rotation.y = t * 1.4;
          mat.opacity = 0.5 * (1 - t);
        });
        spawnRing(0, 2.65, 0xffe066, 0.8, 6.4, 0.75);
        break;
      }
      case 'fire-sweep': {
        spawnRing(enemyCenter.x, enemyCenter.z, 0xff5a1f, 0.8, 6.5, 0.65, 0.25);
        spawnRing(enemyCenter.x, enemyCenter.z, 0xffd166, 0.5, 5.2, 0.5, 0.6);
        for (const p of enemyPositions) spawnBurst(p.clone().add(new Vector3(0, 1.2, 0)), 0xff6b2b, 12, 5.8, 0.22, 0.55);
        break;
      }
      case 'meteors': {
        const count = 6;
        for (let i = 0; i < count; i += 1) {
          const target = enemyPositions[i % Math.max(1, enemyPositions.length)] ?? enemyCenter;
          const end = target.clone().add(new Vector3((Math.random() - 0.5) * 3.2, 0.2, (Math.random() - 0.5) * 2.2));
          const start = end.clone().add(new Vector3(-2.5 + Math.random() * 2, 9.5 + i * 1.1, -2.5));
          const mat = new MeshBasicMaterial({ color: 0xff6b2b });
          const meteor = new Mesh(new DodecahedronGeometry(0.45, 0), mat);
          meteor.position.copy(start);
          let impacted = false;
          let trailAcc = 0;
          addEffect(meteor, 0.55 + i * 0.06, (t, dt) => {
            meteor.position.lerpVectors(start, end, t * t);
            meteor.rotation.x += 0.25;
            meteor.rotation.z += 0.2;
            trailAcc += dt;
            if (trailAcc >= 0.04 && t < 0.9) {
              trailAcc = 0;
              spawnTrailDot(meteor.position, 0xff922b, 0.22);
            }
            if (t > 0.92 && !impacted) {
              impacted = true;
              spawnRing(end.x, end.z, 0xff7b29, 0.3, 2.8, 0.45);
              spawnBurst(end, 0xffaa33, 9, 5.2, 0.18, 0.45);
            }
          });
        }
        break;
      }
      case 'blizzard': {
        spawnRing(enemyCenter.x, enemyCenter.z, 0x8ceeff, 1.0, 6.5, 0.85, 0.15);
        for (let i = 0; i < 18; i += 1) {
          const start = new Vector3(
            enemyCenter.x + (Math.random() - 0.5) * 7,
            7 + Math.random() * 4,
            enemyCenter.z + (Math.random() - 0.5) * 4,
          );
          const mat = new MeshBasicMaterial({
            color: 0xa5f3fc, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false,
          });
          const shard = new Mesh(new ConeGeometry(0.16, 0.75, 4), mat);
          shard.rotation.x = Math.PI;
          shard.position.copy(start);
          addEffect(shard, 0.75, (t, dt) => {
            shard.position.y -= 12 * dt;
            shard.rotation.y += 8 * dt;
            mat.opacity = 1 - t * 0.7;
          });
        }
        break;
      }
      case 'slash': {
        const p = targetPos ?? enemyCenter;
        spawnSlash(p, 0xd06bff, 2.0);
        spawnSlash(p, 0xffffff, 1.7);
        spawnCritStar(p);
        break;
      }
      case 'wind': {
        const p = casterPos ?? heroCenter;
        spawnRing(p.x, p.z, 0x69f08a, 0.4, 2.6, 0.6, 0.5);
        spawnRing(p.x, p.z, 0xb2f2bb, 0.4, 2.2, 0.75, 1.2);
        break;
      }
      case 'light-wave':
      case 'leaf-wave': {
        const color = name === 'leaf-wave' ? 0x5cf09a : 0xffe066;
        for (const p of heroPositions) spawnHealPillar(p, color);
        spawnRing(0, 2.65, color, 0.8, 6.4, 0.75);
        break;
      }
      case 'fist': {
        const p = targetPos ?? heroCenter;
        spawnRing(p.x, p.z, 0xff5a26, 0.4, 4.4, 0.65, 0.12);
        spawnRing(p.x, p.z, 0xffd166, 0.2, 3.0, 0.5, 0.2);
        spawnBurst(p.clone().add(new Vector3(0, 0.6, 0)), 0xff8c42, 16, 6.8, 0.24, 0.55);
        break;
      }
      case 'poison-cloud': {
        for (let i = 0; i < 10; i += 1) {
          const mat = new MeshBasicMaterial({
            color: i % 2 === 0 ? 0x6eff8d : 0x9b5de5, transparent: true, opacity: 0.62, depthWrite: false,
          });
          const puff = new Mesh(new SphereGeometry(0.65, 8, 8), mat);
          const ox = (Math.random() - 0.5) * 7.0;
          const oz = 1.6 + Math.random() * 2.4;
          puff.position.set(ox, 0.6, oz);
          addEffect(puff, 0.9, (t) => {
            puff.position.y = 0.6 + t * 2.0;
            puff.scale.setScalar(0.6 + t * 1.5);
            mat.opacity = 0.65 * (1 - t);
          });
        }
        spawnRing(0, 2.65, 0x6eff8d, 0.8, 6.6, 0.75);
        break;
      }
      case 'shockwave':
      case 'boss-wave': {
        const p = enemyCenter;
        spawnRing(p.x, p.z, 0xff3b30, 1.0, 8.5, 0.7, 0.4);
        spawnRing(p.x, p.z, 0xffa63d, 0.8, 6.5, 0.55, 0.8);
        break;
      }
      default: {
        const p = targetPos ?? enemyCenter;
        spawnCritStar(p);
        spawnRing(p.x, p.z, 0xffe066, 0.4, 3.2, 0.5);
        break;
      }
    }
  }

  return {
    spawnRing,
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
          effects.splice(i, 1);
        }
      }
    },
    dispose() {
      for (const fx of effects) root.remove(fx.mesh);
      effects.length = 0;
    },
  };
}
