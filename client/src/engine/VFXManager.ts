import * as THREE from 'three';
import { addInkOutline, createCelMaterial } from './CelRenderer';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVy: number;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
  scaleEnd: number;
}

const puffGeo = new THREE.SphereGeometry(0.24, 8, 8);
const starGeo = new THREE.OctahedronGeometry(0.22);
const confettiGeo = new THREE.PlaneGeometry(0.26, 0.16);
const ringGeo = new THREE.TorusGeometry(0.55, 0.08, 6, 16);

export class VFXManager {
  public readonly group = new THREE.Group();
  private particles: Particle[] = [];

  public spawnDust(pos: THREE.Vector3, count = 4, color = '#FFF8F0'): void {
    const mat = createCelMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(puffGeo, mat);
      m.position.set(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + 0.12 + Math.random() * 0.15,
        pos.z + (Math.random() - 0.5) * 0.45
      );
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 0.9 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 2.4,
        rotVx: 2,
        rotVy: 2,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.18,
        gravity: -1.5,
        scaleStart: 0.75 + Math.random() * 0.4,
        scaleEnd: 0.05,
      });
    }
  }

  public spawnImpactBurst(pos: THREE.Vector3, color = '#FFE156'): void {
    // Comic shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.position.y += 0.6;
    ring.rotation.x = Math.PI / 2;
    this.group.add(ring);
    this.particles.push({
      mesh: ring,
      vx: 0,
      vy: 0.5,
      vz: 0,
      rotVx: 0,
      rotVy: 4,
      life: 0,
      maxLife: 0.32,
      gravity: 0,
      scaleStart: 0.5,
      scaleEnd: 2.6,
    });

    // Flying cartoon stars
    const colors = [color, '#FFFFFF', '#FF4B6E'];
    for (let i = 0; i < 8; i++) {
      const mat = createCelMaterial({ color: colors[i % colors.length] });
      const m = new THREE.Mesh(starGeo, mat);
      addInkOutline(m, 1.15);
      m.position.copy(pos);
      m.position.y += 0.65;
      const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 4.5 + Math.random() * 3.5;
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 3.5 + Math.random() * 3.5,
        vz: Math.sin(ang) * spd,
        rotVx: 8,
        rotVy: 10,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.2,
        gravity: -16,
        scaleStart: 1.0,
        scaleEnd: 0.05,
      });
    }
  }

  public spawnConfetti(pos: THREE.Vector3, count = 42): void {
    const colors = ['#FF4B6E', '#FFE156', '#00D2C6', '#8338EC', '#52E052', '#FF9F1C'];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(confettiGeo, mat);
      m.position.set(
        pos.x + (Math.random() - 0.5) * 2.0,
        pos.y + 1.2 + Math.random() * 1.2,
        pos.z + (Math.random() - 0.5) * 2.0
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 6.5 + Math.random() * 7.5,
        vz: Math.sin(ang) * spd,
        rotVx: (Math.random() - 0.5) * 14,
        rotVy: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.1,
        gravity: -9.5,
        scaleStart: 1.1,
        scaleEnd: 0.4,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotVx * dt;
      p.mesh.rotation.y += p.rotVy * dt;
      const s = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, t);
      p.mesh.scale.setScalar(Math.max(0.01, s));
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
    }
    this.particles = [];
  }
}
