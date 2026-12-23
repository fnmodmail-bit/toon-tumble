import * as THREE from 'three';
import {
  CLIMB_BUMPERS,
  CLIMB_FINISH_Z,
  CLIMB_PLATFORMS,
  CLIMB_SWEEPERS,
  PLAYER_RADIUS,
  getClimbSlimeY,
  type BoxPlatformDef,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import {
  getCheckerTexture,
  getConveyorTexture,
  getHalftonePlatformTexture,
  getHazardStripeTexture,
} from '../engine/TextureGen';

export interface ClimbPhysicsResult {
  grounded: boolean;
  groundY: number;
  conveyorVx: number;
  conveyorVz: number;
  carryDx: number;
  knockback?: { vx: number; vy: number; vz: number; sound: 'bumper_boing' | 'hit_heavy'; pos: THREE.Vector3 };
  eliminated: boolean;
  qualified: boolean;
}

export class SlimeClimbArena {
  public readonly group = new THREE.Group();
  private movingMeshes = new Map<string, { mesh: THREE.Mesh; def: BoxPlatformDef; prevX: number }>();
  private conveyorTextures: { tex: THREE.CanvasTexture; vz: number }[] = [];
  private sweeperPivots: { pivot: THREE.Group; index: number }[] = [];
  private bumperMeshes: { mesh: THREE.Mesh; pulse: number }[] = [];
  private slimeMesh: THREE.Mesh;

  constructor() {
    this.buildPlatforms();
    this.buildBumpers();
    this.buildSweepers();
    this.buildSummitArch();

    // Giant rising pink cel-shaded slime sea!
    this.slimeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(85, 4, 210),
      createCelMaterial({ color: '#FF2E7E', emissive: '#FF006E', emissiveIntensity: 0.3 })
    );
    this.slimeMesh.position.set(0, getClimbSlimeY(0) - 2, -62);
    this.group.add(this.slimeMesh);
  }

  private buildPlatforms(): void {
    for (const def of CLIMB_PLATFORMS) {
      let mat: THREE.MeshToonMaterial;
      if (def.kind === 'conveyor') {
        const tex = getConveyorTexture(def.color).clone();
        tex.needsUpdate = true;
        tex.repeat.set(1, Math.max(2, Math.round(def.d / 5)));
        if ((def.conveyorVz ?? 0) > 0) {
          tex.rotation = Math.PI;
          tex.center.set(0.5, 0.5);
        }
        this.conveyorTextures.push({ tex, vz: def.conveyorVz ?? 0 });
        mat = createCelMaterial({ color: 0xffffff, map: tex });
      } else if (def.kind === 'finish') {
        mat = createCelMaterial({ color: 0xffffff, map: getCheckerTexture('#FFFFFF', '#1A1429', 6, 4) });
      } else {
        mat = createCelMaterial({ color: 0xffffff, map: getHalftonePlatformTexture(def.color) });
      }

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), mat);
      mesh.position.set(def.x, def.y, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.018);
      this.group.add(mesh);

      if (def.kind === 'moving') {
        this.movingMeshes.set(def.id, { mesh, def, prevX: def.x });
      }
    }
  }

  private buildBumpers(): void {
    for (const b of CLIMB_BUMPERS) {
      const group = new THREE.Group();
      group.position.set(b.x, b.y, b.z);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius, b.radius * 0.88, b.height, 16),
        createCelMaterial({ color: b.color })
      );
      mesh.position.y = b.height / 2;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.07);
      group.add(mesh);
      this.group.add(group);
      this.bumperMeshes.push({ mesh, pulse: 0 });
    }
  }

  private buildSweepers(): void {
    const hazardTex = getHazardStripeTexture('#FFE156', '#FF4B6E');
    CLIMB_SWEEPERS.forEach((sw, index) => {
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

  private buildSummitArch(): void {
    const z = CLIMB_FINISH_Z - 2.0;
    const pillarMat = createCelMaterial({ color: '#FF2E7E' });
    const goldMat = createCelMaterial({ color: '#FFE156' });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.5, 12), pillarMat);
      p.position.set(side * 7.8, 16.5, z);
      addInkOutline(p, 1.07);
      this.group.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.2, 0.9), goldMat);
    banner.position.set(0, 20.6, z);
    addInkOutline(banner, 1.05);
    this.group.add(banner);
  }

  public update(dt: number, roundTime: number): void {
    this.slimeMesh.position.y = getClimbSlimeY(roundTime) - 2 + Math.sin(roundTime * 2.5) * 0.18;

    for (const c of this.conveyorTextures) {
      c.tex.offset.y -= Math.abs(c.vz) * dt * 0.22;
    }
    for (const item of this.movingMeshes.values()) {
      item.prevX = item.mesh.position.x;
      const offset = Math.sin(roundTime * (item.def.moveSpeed ?? 1) + (item.def.movePhase ?? 0)) * (item.def.moveAmp ?? 0);
      if (item.def.moveAxis === 'x') item.mesh.position.x = item.def.x + offset;
    }
    for (const sw of this.sweeperPivots) {
      const def = CLIMB_SWEEPERS[sw.index];
      sw.pivot.rotation.y = -(roundTime * def.speed + def.phase);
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
  ): ClimbPhysicsResult {
    let grounded = false;
    let groundY = -50;
    let conveyorVx = 0;
    let conveyorVz = 0;
    let carryDx = 0;

    for (const def of CLIMB_PLATFORMS) {
      let px = def.x;
      let py = def.y;
      let dxCarry = 0;
      if (def.kind === 'moving') {
        const entry = this.movingMeshes.get(def.id);
        if (entry) {
          px = entry.mesh.position.x;
          py = entry.mesh.position.y;
          dxCarry = px - entry.prevX;
        }
      }
      const topY = py + def.h / 2;
      const inX = Math.abs(pos.x - px) <= def.w / 2 + PLAYER_RADIUS * 0.72;
      const inZ = Math.abs(pos.z - def.z) <= def.d / 2 + PLAYER_RADIUS * 0.72;
      if (inX && inZ) {
        if (topY <= pos.y + 0.35 && topY > groundY) groundY = topY;
        if (pos.y <= topY + 0.25 && pos.y >= topY - 1.1 && vel.y <= 0.1) {
          pos.y = topY;
          vel.y = 0;
          grounded = true;
          if (def.kind === 'conveyor') {
            conveyorVx = def.conveyorVx ?? 0;
            conveyorVz = def.conveyorVz ?? 0;
          }
          if (def.kind === 'moving') carryDx = dxCarry;
        }
      }
    }

    if (!isPlaying) {
      return { grounded, groundY, conveyorVx: 0, conveyorVz: 0, carryDx: 0, eliminated: false, qualified: false };
    }

    let knockback: ClimbPhysicsResult['knockback'];
    CLIMB_BUMPERS.forEach((b, idx) => {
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
        knockback = { vx: nx * b.force, vy: 6.0, vz: nz * b.force, sound: 'bumper_boing', pos: pos.clone() };
      }
    });

    if (!knockback) {
      for (const sw of CLIMB_SWEEPERS) {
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
            knockback = { vx: -dirZ * sign * tangSign * 14, vy: 6.5, vz: dirX * sign * tangSign * 14, sound: 'hit_heavy', pos: pos.clone() };
            break;
          }
        }
      }
    }

    const slimeY = getClimbSlimeY(roundTime);
    const eliminated = pos.y < slimeY;
    const qualified = pos.z <= CLIMB_FINISH_Z && pos.y >= 12.2;

    return { grounded, groundY, conveyorVx, conveyorVz, carryDx, knockback, eliminated, qualified };
  }
}
