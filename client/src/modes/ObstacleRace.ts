import * as THREE from 'three';
import {
  PLAYER_RADIUS,
  RACE_BUMPERS,
  RACE_CHECKPOINTS,
  RACE_FINISH_Z,
  RACE_KILL_Y,
  RACE_PENDULUMS,
  RACE_PLATFORMS,
  RACE_SWEEPERS,
  type BoxPlatformDef,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import {
  getCheckerTexture,
  getConveyorTexture,
  getHalftonePlatformTexture,
  getHazardStripeTexture,
} from '../engine/TextureGen';

export interface RacePhysicsResult {
  grounded: boolean;
  groundY: number;
  conveyorVx: number;
  conveyorVz: number;
  carryDx: number;
  knockback?: { vx: number; vy: number; vz: number; sound: 'bumper_boing' | 'hit_heavy'; pos: THREE.Vector3 };
  respawn?: { x: number; y: number; z: number };
  qualified: boolean;
}

export class ObstacleRaceArena {
  public readonly group = new THREE.Group();
  private movingMeshes = new Map<string, { mesh: THREE.Mesh; def: BoxPlatformDef; prevX: number }>();
  private conveyorTextures: { tex: THREE.CanvasTexture; vz: number }[] = [];
  private sweeperPivots: { pivot: THREE.Group; index: number }[] = [];
  private pendulumPivots: { pivot: THREE.Group; index: number }[] = [];
  private bumperMeshes: { mesh: THREE.Mesh; pulse: number }[] = [];

  constructor() {
    this.buildPlatforms();
    this.buildBumpers();
    this.buildSweepers();
    this.buildPendulums();
    this.buildFinishArch();
  }

  private buildPlatforms(): void {
    for (const def of RACE_PLATFORMS) {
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
        const tex = getCheckerTexture('#FFFFFF', '#1A1429', 6, 4);
        mat = createCelMaterial({ color: 0xffffff, map: tex });
      } else {
        const tex = getHalftonePlatformTexture(def.color);
        mat = createCelMaterial({ color: 0xffffff, map: tex });
      }

      const geo = new THREE.BoxGeometry(def.w, def.h, def.d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(def.x, def.y, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.018);
      this.group.add(mesh);

      // Decorative side trim bumpers on start/checkpoints
      if (def.kind === 'start' || def.kind === 'checkpoint') {
        const trimMat = createCelMaterial({ color: def.stripeColor ?? '#FFFFFF' });
        for (const side of [-1, 1]) {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, def.d + 0.1), trimMat);
          trim.position.set(side * (def.w / 2 - 0.15), def.h / 2 + 0.12, 0);
          addInkOutline(trim, 1.08);
          mesh.add(trim);
        }
      }

      if (def.kind === 'moving') {
        this.movingMeshes.set(def.id, { mesh, def, prevX: def.x });
      }
    }
  }

  private buildBumpers(): void {
    for (const b of RACE_BUMPERS) {
      const group = new THREE.Group();
      group.position.set(b.x, b.y, b.z);

      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius, b.radius * 0.88, b.height, 16),
        createCelMaterial({ color: b.color })
      );
      mesh.position.y = b.height / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      addInkOutline(mesh, 1.07);

      // Glowing yellow ring band around bumper
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.radius * 1.01, 0.14, 8, 20),
        createCelMaterial({ color: '#FFE156', emissive: '#FFB703', emissiveIntensity: 0.25 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      mesh.add(ring);

      group.add(mesh);
      this.group.add(group);
      this.bumperMeshes.push({ mesh, pulse: 0 });
    }
  }

  private buildSweepers(): void {
    const hazardTex = getHazardStripeTexture('#FFE156', '#FF4B6E');
    RACE_SWEEPERS.forEach((sw, index) => {
      // Center hub
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.05, 1.6, 14),
        createCelMaterial({ color: '#2B2D42' })
      );
      hub.position.set(sw.x, sw.y - 0.1, sw.z);
      hub.castShadow = true;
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

      // End caps
      const capMat = createCelMaterial({ color: sw.color });
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(sw.barRadius * 1.25, 10, 10), capMat);
        cap.position.x = side * sw.radius;
        addInkOutline(cap, 1.1);
        pivot.add(cap);
      }

      this.group.add(pivot);
      this.sweeperPivots.push({ pivot, index });
    });
  }

  private buildPendulums(): void {
    RACE_PENDULUMS.forEach((pen, index) => {
      // Overhead gantry frame
      const frameMat = createCelMaterial({ color: '#FFE156' });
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

      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, pen.length, 8),
        createCelMaterial({ color: '#FFFFFF' })
      );
      rod.position.y = -pen.length / 2;
      addInkOutline(rod, 1.15);
      pivot.add(rod);

      const bob = new THREE.Mesh(
        new THREE.SphereGeometry(pen.bobRadius, 16, 14),
        createCelMaterial({ color: pen.color })
      );
      bob.position.y = -pen.length;
      bob.castShadow = true;
      addInkOutline(bob, 1.07);
      pivot.add(bob);

      this.group.add(pivot);
      this.pendulumPivots.push({ pivot, index });
    });
  }

  private buildFinishArch(): void {
    const z = RACE_FINISH_Z - 1.5;
    const pillarMat = createCelMaterial({ color: '#FF4B6E' });
    const goldMat = createCelMaterial({ color: '#FFE156' });

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.5, 12), pillarMat);
      p.position.set(side * 7.8, 6.2, z);
      p.castShadow = true;
      addInkOutline(p, 1.07);
      this.group.add(p);
    }

    const banner = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.2, 0.9), goldMat);
    banner.position.set(0, 10.2, z);
    banner.castShadow = true;
    addInkOutline(banner, 1.05);
    this.group.add(banner);

    // Floating giant crown icon above finish
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(1.15), createCelMaterial({ color: '#00F5D4' }));
    crown.position.set(0, 12.6, z);
    addInkOutline(crown, 1.1);
    this.group.add(crown);
  }

  public update(dt: number, roundTime: number): void {
    // Scroll conveyor textures
    for (const c of this.conveyorTextures) {
      c.tex.offset.y -= Math.abs(c.vz) * dt * 0.22;
    }

    // Update moving platforms
    for (const item of this.movingMeshes.values()) {
      item.prevX = item.mesh.position.x;
      const offset = Math.sin(roundTime * (item.def.moveSpeed ?? 1) + (item.def.movePhase ?? 0)) * (item.def.moveAmp ?? 0);
      if (item.def.moveAxis === 'x') item.mesh.position.x = item.def.x + offset;
      if (item.def.moveAxis === 'y') item.mesh.position.y = item.def.y + offset;
    }

    // Update sweepers
    for (const sw of this.sweeperPivots) {
      const def = RACE_SWEEPERS[sw.index];
      sw.pivot.rotation.y = -(roundTime * def.speed + def.phase);
    }

    // Update pendulums
    for (const p of this.pendulumPivots) {
      const def = RACE_PENDULUMS[p.index];
      p.pivot.rotation.z = Math.sin(roundTime * def.speed + def.phase) * def.maxAngle;
    }

    // Decay bumper scale bounce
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
    roundTime: number
  ): RacePhysicsResult {
    let grounded = false;
    let groundY = -50;
    let conveyorVx = 0;
    let conveyorVz = 0;
    let carryDx = 0;

    // Platform top surface + shadow height
    for (const def of RACE_PLATFORMS) {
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
        if (topY <= pos.y + 0.35 && topY > groundY) {
          groundY = topY;
        }
        if (pos.y <= topY + 0.22 && pos.y >= topY - 1.1 && vel.y <= 0.1) {
          pos.y = topY;
          vel.y = 0;
          grounded = true;
          if (def.kind === 'conveyor') {
            conveyorVx = def.conveyorVx ?? 0;
            conveyorVz = def.conveyorVz ?? 0;
          }
          if (def.kind === 'moving') {
            carryDx = dxCarry;
          }
        }
      }
    }

    let knockback: RacePhysicsResult['knockback'];

    // Bumpers
    RACE_BUMPERS.forEach((b, idx) => {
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
        knockback = {
          vx: nx * b.force,
          vy: 6.2,
          vz: nz * b.force,
          sound: 'bumper_boing',
          pos: pos.clone(),
        };
      }
    });

    // Sweepers
    if (!knockback) {
      for (const sw of RACE_SWEEPERS) {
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
            knockback = {
              vx: -dirZ * sign * tangSign * 14.5,
              vy: 6.8,
              vz: dirX * sign * tangSign * 14.5,
              sound: 'hit_heavy',
              pos: pos.clone(),
            };
            break;
          }
        }
      }
    }

    // Pendulums
    if (!knockback) {
      for (const pen of RACE_PENDULUMS) {
        const ang = Math.sin(roundTime * pen.speed + pen.phase) * pen.maxAngle;
        const bobX = pen.pivotX + Math.sin(ang) * pen.length;
        const bobY = pen.pivotY - Math.cos(ang) * pen.length;
        const bobZ = pen.pivotZ;
        const dist = Math.hypot(pos.x - bobX, pos.y + 0.7 - bobY, pos.z - bobZ);
        if (dist < pen.bobRadius + PLAYER_RADIUS) {
          const swingDir = Math.cos(roundTime * pen.speed + pen.phase) >= 0 ? 1 : -1;
          knockback = {
            vx: swingDir * 15.5,
            vy: 6.5,
            vz: (pos.z - bobZ) * 4,
            sound: 'hit_heavy',
            pos: pos.clone(),
          };
          break;
        }
      }
    }

    // Respawn if fell
    let respawn: RacePhysicsResult['respawn'];
    if (pos.y < RACE_KILL_Y) {
      let cp = RACE_CHECKPOINTS[0];
      for (const c of RACE_CHECKPOINTS) {
        if (pos.z <= c.z + 2) cp = c;
      }
      respawn = { x: (Math.random() - 0.5) * 6, y: cp.y + 2.5, z: cp.z };
    }

    const qualified = pos.z <= RACE_FINISH_Z && pos.y >= 1.2;

    return { grounded, groundY, conveyorVx, conveyorVz, carryDx, knockback, respawn, qualified };
  }
}
