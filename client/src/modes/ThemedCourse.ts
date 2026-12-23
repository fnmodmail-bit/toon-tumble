import * as THREE from 'three';
import { PLAYER_RADIUS, type BoxPlatformDef } from '@shared/constants';
import type { ThemedCourseDef } from '@shared/themedMaps';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { cloneGlb, loadGlbTemplate } from '../engine/ModelLoader';
import {
  getCheckerTexture,
  getConveyorTexture,
  getHalftonePlatformTexture,
  getHazardStripeTexture,
} from '../engine/TextureGen';

export interface ThemedPhysicsResult {
  grounded: boolean;
  groundY: number;
  conveyorVx: number;
  conveyorVz: number;
  carryDx: number;
  bounceY?: number;
  knockback?: { vx: number; vy: number; vz: number; sound: 'bumper_boing' | 'hit_heavy'; pos: THREE.Vector3 };
  respawn?: { x: number; y: number; z: number };
  qualified: boolean;
}

export class ThemedCourseArena {
  public readonly group = new THREE.Group();
  public readonly def: ThemedCourseDef;
  private movingMeshes = new Map<string, { mesh: THREE.Mesh; def: BoxPlatformDef; prevX: number }>();
  private conveyorTextures: { tex: THREE.CanvasTexture; vz: number }[] = [];
  private sweeperPivots: { pivot: THREE.Group; index: number }[] = [];
  private pendulumPivots: { pivot: THREE.Group; index: number }[] = [];
  private bumperMeshes: { mesh: THREE.Mesh; pulse: number }[] = [];
  private seaMesh: THREE.Mesh | null = null;

  constructor(def: ThemedCourseDef) {
    this.def = def;
    this.buildPlatforms();
    this.buildBumpers();
    this.buildSweepers();
    this.buildPendulums();
    this.buildBouncePads();
    this.buildFinishArch();
    this.buildSea();
    void this.loadBlenderProps();
  }

  private async loadBlenderProps(): Promise<void> {
    const template = await loadGlbTemplate(this.def.propUrl, 1.03);
    if (!template) return;
    for (const p of this.def.props) {
      const clone = cloneGlb(template);
      clone.position.set(p.x, p.y, p.z);
      if (p.scale) clone.scale.setScalar(p.scale);
      if (p.rotY) clone.rotation.y = p.rotY;
      this.group.add(clone);
    }
  }

  private buildPlatforms(): void {
    for (const p of this.def.platforms) {
      let mat: THREE.MeshToonMaterial;
      if (p.kind === 'conveyor') {
        const tex = getConveyorTexture(p.color).clone();
        tex.needsUpdate = true;
        tex.repeat.set(1, Math.max(2, Math.round(p.d / 5)));
        if ((p.conveyorVz ?? 0) > 0) {
          tex.rotation = Math.PI;
          tex.center.set(0.5, 0.5);
        }
        this.conveyorTextures.push({ tex, vz: p.conveyorVz ?? 0 });
        mat = createCelMaterial({ color: 0xffffff, map: tex });
      } else if (p.kind === 'finish') {
        mat = createCelMaterial({ color: 0xffffff, map: getCheckerTexture('#FFFFFF', '#1A1429', 6, 4) });
      } else {
        mat = createCelMaterial({ color: 0xffffff, map: getHalftonePlatformTexture(p.color) });
      }

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.015);
      this.group.add(mesh);

      if (p.kind === 'moving') {
        this.movingMeshes.set(p.id, { mesh, def: p, prevX: p.x });
      }
    }
  }

  private buildBumpers(): void {
    for (const b of this.def.bumpers) {
      const g = new THREE.Group();
      g.position.set(b.x, b.y, b.z);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius, b.radius * 0.88, b.height, 16),
        createCelMaterial({ color: b.color })
      );
      mesh.position.y = b.height / 2;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.07);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.radius * 1.01, 0.14, 8, 20),
        createCelMaterial({ color: '#FFE156', emissive: '#FFB703', emissiveIntensity: 0.3 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      mesh.add(ring);

      g.add(mesh);
      this.group.add(g);
      this.bumperMeshes.push({ mesh, pulse: 0 });
    }
  }

  private buildSweepers(): void {
    const hazardTex = getHazardStripeTexture('#FFE156', '#FF4B6E');
    this.def.sweepers.forEach((sw, index) => {
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.05, 1.6, 14),
        createCelMaterial({ color: '#2B2D42' })
      );
      hub.position.set(sw.x, sw.y - 0.1, sw.z);
      addInkOutline(hub, 1.08);
      this.group.add(hub);

      const pivot = new THREE.Group();
      pivot.position.set(sw.x, sw.y, sw.z);
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(sw.barRadius, sw.barRadius, sw.radius * 2, 12),
        createCelMaterial({ color: 0xffffff, map: hazardTex })
      );
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      addInkOutline(bar, 1.08);
      pivot.add(bar);
      this.group.add(pivot);
      this.sweeperPivots.push({ pivot, index });
    });
  }

  private buildPendulums(): void {
    this.def.pendulums.forEach((pen, index) => {
      const frameMat = createCelMaterial({ color: this.def.archColor });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(17, 0.9, 0.9), frameMat);
      topBar.position.set(pen.pivotX, pen.pivotY + 0.5, pen.pivotZ);
      addInkOutline(topBar, 1.06);
      this.group.add(topBar);

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 11, 10), frameMat);
        post.position.set(pen.pivotX + side * 8.2, pen.pivotY - 4.8, pen.pivotZ);
        addInkOutline(post, 1.07);
        this.group.add(post);
      }

      const pivot = new THREE.Group();
      pivot.position.set(pen.pivotX, pen.pivotY, pen.pivotZ);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, pen.length, 8), createCelMaterial({ color: '#FFFFFF' }));
      rod.position.y = -pen.length / 2;
      pivot.add(rod);

      const bob = new THREE.Mesh(new THREE.SphereGeometry(pen.bobRadius, 16, 14), createCelMaterial({ color: pen.color }));
      bob.position.y = -pen.length;
      bob.castShadow = true;
      addInkOutline(bob, 1.07);
      pivot.add(bob);
      this.group.add(pivot);
      this.pendulumPivots.push({ pivot, index });
    });
  }

  private buildBouncePads(): void {
    for (const bp of this.def.bouncePads) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(bp.radius, bp.radius * 1.08, 0.34, 18),
        createCelMaterial({ color: bp.color, emissive: bp.color, emissiveIntensity: 0.35 })
      );
      pad.position.set(bp.x, bp.y, bp.z);
      addInkOutline(pad, 1.07);
      this.group.add(pad);
    }
  }

  private buildFinishArch(): void {
    const finishPlat = this.def.platforms.find((p) => p.kind === 'finish');
    const baseY = finishPlat ? finishPlat.y + finishPlat.h / 2 : 3;
    const z = this.def.finishZ - 2.0;
    const pillarMat = createCelMaterial({ color: this.def.archColor });
    const goldMat = createCelMaterial({ color: '#FFE156' });

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.5, 12), pillarMat);
      p.position.set(side * 8.4, baseY + 4.2, z);
      addInkOutline(p, 1.07);
      this.group.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(18.2, 2.2, 0.9), goldMat);
    banner.position.set(0, baseY + 8.4, z);
    addInkOutline(banner, 1.05);
    this.group.add(banner);
  }

  private buildSea(): void {
    if (!this.def.seaColor) return;
    this.seaMesh = new THREE.Mesh(
      new THREE.BoxGeometry(120, 2, 280),
      createCelMaterial({ color: this.def.seaColor, emissive: this.def.seaColor, emissiveIntensity: 0.32 })
    );
    this.seaMesh.position.set(0, this.def.killY - 1.5, -95);
    this.group.add(this.seaMesh);
  }

  public update(dt: number, roundTime: number): void {
    if (this.seaMesh) {
      this.seaMesh.position.y = this.def.killY - 1.5 + Math.sin(roundTime * 2.2) * 0.25;
    }
    for (const c of this.conveyorTextures) {
      c.tex.offset.y -= Math.abs(c.vz) * dt * 0.22;
    }
    for (const item of this.movingMeshes.values()) {
      item.prevX = item.mesh.position.x;
      const offset = Math.sin(roundTime * (item.def.moveSpeed ?? 1) + (item.def.movePhase ?? 0)) * (item.def.moveAmp ?? 0);
      if (item.def.moveAxis === 'x') item.mesh.position.x = item.def.x + offset;
    }
    for (const sw of this.sweeperPivots) {
      const s = this.def.sweepers[sw.index];
      sw.pivot.rotation.y = -(roundTime * s.speed + s.phase);
    }
    for (const p of this.pendulumPivots) {
      const pen = this.def.pendulums[p.index];
      p.pivot.rotation.z = Math.sin(roundTime * pen.speed + pen.phase) * pen.maxAngle;
    }
    for (const b of this.bumperMeshes) {
      if (b.pulse > 0) {
        b.pulse = Math.max(0, b.pulse - dt * 5);
        const s = 1 + Math.sin(b.pulse * Math.PI) * 0.28;
        b.mesh.scale.set(s, 1 / Math.sqrt(s), s);
      } else {
        b.mesh.scale.set(1, 1, 1);
      }
    }
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    roundTime: number,
    isPlaying: boolean
  ): ThemedPhysicsResult {
    let grounded = false;
    let groundY = -50;
    let conveyorVx = 0;
    let conveyorVz = 0;
    let carryDx = 0;

    for (const p of this.def.platforms) {
      let px = p.x;
      let py = p.y;
      let dxCarry = 0;
      if (p.kind === 'moving') {
        const entry = this.movingMeshes.get(p.id);
        if (entry) {
          px = entry.mesh.position.x;
          py = entry.mesh.position.y;
          dxCarry = px - entry.prevX;
        }
      }
      const topY = py + p.h / 2;
      const inX = Math.abs(pos.x - px) <= p.w / 2 + PLAYER_RADIUS * 0.72;
      const inZ = Math.abs(pos.z - p.z) <= p.d / 2 + PLAYER_RADIUS * 0.72;
      if (inX && inZ) {
        if (topY <= pos.y + 0.35 && topY > groundY) groundY = topY;
        if (pos.y <= topY + 0.24 && pos.y >= topY - 1.1 && vel.y <= 0.1) {
          pos.y = topY;
          vel.y = 0;
          grounded = true;
          if (p.kind === 'conveyor') {
            conveyorVx = p.conveyorVx ?? 0;
            conveyorVz = p.conveyorVz ?? 0;
          }
          if (p.kind === 'moving') carryDx = dxCarry;
        }
      }
    }

    if (!isPlaying) {
      return { grounded, groundY, conveyorVx: 0, conveyorVz: 0, carryDx: 0, qualified: false };
    }

    // Bounce Pads!
    let bounceY: number | undefined;
    for (const bp of this.def.bouncePads) {
      if (Math.hypot(pos.x - bp.x, pos.z - bp.z) <= bp.radius + 0.3 && Math.abs(pos.y - bp.y) < 0.75) {
        bounceY = bp.boostY;
        grounded = false;
        break;
      }
    }

    let knockback: ThemedPhysicsResult['knockback'];
    this.def.bumpers.forEach((b, idx) => {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const dist = Math.hypot(dx, dz);
      const minDist = b.radius + PLAYER_RADIUS;
      if (dist < minDist && pos.y < b.y + b.height && pos.y + 1.4 > b.y) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const nz = dist > 0.01 ? dz / dist : 0;
        pos.x = b.x + nx * (minDist + 0.06);
        pos.z = b.z + nz * (minDist + 0.06);
        this.bumperMeshes[idx].pulse = 1;
        knockback = { vx: nx * b.force, vy: 6.2, vz: nz * b.force, sound: 'bumper_boing', pos: pos.clone() };
      }
    });

    if (!knockback) {
      for (const sw of this.def.sweepers) {
        const ang = roundTime * sw.speed + sw.phase;
        const dirX = Math.cos(ang);
        const dirZ = Math.sin(ang);
        const rx = pos.x - sw.x;
        const rz = pos.z - sw.z;
        const proj = rx * dirX + rz * dirZ;
        if (Math.abs(proj) <= sw.radius + 0.2) {
          const perp = Math.abs(-rx * dirZ + rz * dirX);
          if (perp < sw.barRadius + PLAYER_RADIUS && pos.y < sw.y + 0.45 && pos.y + 1.2 > sw.y - 0.45) {
            const sign = proj >= 0 ? 1 : -1;
            const tangSign = sw.speed >= 0 ? 1 : -1;
            knockback = { vx: -dirZ * sign * tangSign * 14.5, vy: 6.8, vz: dirX * sign * tangSign * 14.5, sound: 'hit_heavy', pos: pos.clone() };
            break;
          }
        }
      }
    }

    if (!knockback) {
      for (const pen of this.def.pendulums) {
        const ang = Math.sin(roundTime * pen.speed + pen.phase) * pen.maxAngle;
        const bobX = pen.pivotX + Math.sin(ang) * pen.length;
        const bobY = pen.pivotY - Math.cos(ang) * pen.length;
        const bobZ = pen.pivotZ;
        if (Math.hypot(pos.x - bobX, pos.y + 0.7 - bobY, pos.z - bobZ) < pen.bobRadius + PLAYER_RADIUS) {
          const swingDir = Math.cos(roundTime * pen.speed + pen.phase) >= 0 ? 1 : -1;
          knockback = { vx: swingDir * 15.5, vy: 6.5, vz: (pos.z - bobZ) * 4, sound: 'hit_heavy', pos: pos.clone() };
          break;
        }
      }
    }

    let respawn: ThemedPhysicsResult['respawn'];
    if (pos.y < this.def.killY) {
      let cp = this.def.checkpoints[0];
      for (const c of this.def.checkpoints) {
        if (pos.z <= c.z + 2) cp = c;
      }
      respawn = { x: (Math.random() - 0.5) * 6, y: cp.y + 2.5, z: cp.z };
    }

    const finishPlat = this.def.platforms.find((p) => p.kind === 'finish');
    const minFinY = finishPlat ? finishPlat.y - 0.5 : 1.0;
    const qualified = pos.z <= this.def.finishZ && pos.y >= minFinY;

    return { grounded, groundY, conveyorVx, conveyorVz, carryDx, bounceY, knockback, respawn, qualified };
  }
}
