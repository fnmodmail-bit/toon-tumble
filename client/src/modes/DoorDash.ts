import * as THREE from 'three';
import {
  DOORS_FINISH_Z,
  DOORS_KILL_Y,
  DOORS_TRACK_WIDTH,
  PLAYER_RADIUS,
  generateDoorRows,
  type DoorWallRow,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { getCheckerTexture, getHalftonePlatformTexture } from '../engine/TextureGen';

export interface DoorPhysicsResult {
  grounded: boolean;
  groundY: number;
  smashedKey?: string;
  smashedPos?: THREE.Vector3;
  bonk?: { vx: number; vy: number; vz: number; pos: THREE.Vector3 };
  respawn?: { x: number; y: number; z: number };
  qualified: boolean;
}

export class DoorDashArena {
  public readonly group = new THREE.Group();
  private rows: DoorWallRow[];
  private doorMeshes = new Map<string, { mesh: THREE.Mesh; smashed: boolean }>();

  constructor(seed: number) {
    this.rows = generateDoorRows(seed);
    this.buildTrack();
    this.buildDoorWalls();
    this.buildFinishArch();
  }

  private buildTrack(): void {
    // Extended 190m long colorful cel-shaded race track (z = +10 to z = -180)
    const trackLen = 190;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(DOORS_TRACK_WIDTH, 1.5, trackLen),
      createCelMaterial({ color: '#FFFFFF', map: getHalftonePlatformTexture('#FF9F1C') })
    );
    floor.position.set(0, -0.75, -85);
    floor.receiveShadow = true;
    addInkOutline(floor, 1.006);
    this.group.add(floor);

    // Side guardrails
    const railMat = createCelMaterial({ color: '#FFE156' });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, trackLen), railMat);
      rail.position.set(side * (DOORS_TRACK_WIDTH / 2 + 0.2), 0.65, -85);
      addInkOutline(rail, 1.04);
      this.group.add(rail);
    }

    // Checkered finish strip
    const finishPad = new THREE.Mesh(
      new THREE.BoxGeometry(DOORS_TRACK_WIDTH - 0.4, 0.14, 12),
      createCelMaterial({ color: '#FFFFFF', map: getCheckerTexture('#FFFFFF', '#1A1429', 6, 3) })
    );
    finishPad.position.set(0, 0.04, DOORS_FINISH_Z - 4.5);
    finishPad.receiveShadow = true;
    this.group.add(finishPad);
  }

  private buildDoorWalls(): void {
    const frameMat = createCelMaterial({ color: '#2EC4FF' });
    const doorColors = ['#FF4B6E', '#FF66C4', '#8338EC', '#00D2C6', '#FF6B35'];

    for (const row of this.rows) {
      // Overhead header beam
      const header = new THREE.Mesh(new THREE.BoxGeometry(DOORS_TRACK_WIDTH + 0.6, 1.1, 1.1), frameMat);
      header.position.set(0, 4.35, row.z);
      addInkOutline(header, 1.04);
      this.group.add(header);

      const dColor = doorColors[row.row % doorColors.length];
      for (const d of row.doors) {
        // Side pillar between doors
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.2, 0.9), frameMat);
        pillar.position.set(d.x - d.w / 2 - 0.17, 2.1, row.z);
        addInkOutline(pillar, 1.08);
        this.group.add(pillar);

        // Door panel
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(d.w, 3.6, 0.48),
          createCelMaterial({ color: dColor })
        );
        panel.position.set(d.x, 1.85, row.z);
        panel.castShadow = true;
        panel.receiveShadow = true;
        addInkOutline(panel, 1.04);

        // Decorative star/emblem stripe on door
        const badge = new THREE.Mesh(
          new THREE.BoxGeometry(d.w * 0.52, 0.72, 0.56),
          createCelMaterial({ color: '#FFE156' })
        );
        badge.position.set(0, 0.15, 0);
        panel.add(badge);

        this.group.add(panel);
        this.doorMeshes.set(d.key, { mesh: panel, smashed: false });
      }
    }
  }

  private buildFinishArch(): void {
    const z = DOORS_FINISH_Z - 1.5;
    const pillarMat = createCelMaterial({ color: '#FF4B6E' });
    const goldMat = createCelMaterial({ color: '#FFE156' });

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.2, 12), pillarMat);
      p.position.set(side * 8.6, 4.1, z);
      addInkOutline(p, 1.07);
      this.group.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(18.5, 2.0, 0.9), goldMat);
    banner.position.set(0, 8.2, z);
    addInkOutline(banner, 1.05);
    this.group.add(banner);
  }

  public update(smashedDoors: Record<string, number>): void {
    for (const [key, entry] of this.doorMeshes) {
      const isSmashed = smashedDoors[key] !== undefined;
      entry.smashed = isSmashed;
      entry.mesh.visible = !isSmashed;
    }
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    smashedDoors: Record<string, number>
  ): DoorPhysicsResult {
    let grounded = false;
    let groundY = -50;

    // Keep inside side rails
    const maxX = DOORS_TRACK_WIDTH / 2 - PLAYER_RADIUS - 0.15;
    if (pos.x < -maxX) {
      pos.x = -maxX;
      vel.x = Math.max(0, vel.x);
    } else if (pos.x > maxX) {
      pos.x = maxX;
      vel.x = Math.min(0, vel.x);
    }

    if (pos.z <= 10.5 && pos.z >= -180.5) {
      groundY = 0;
      if (pos.y <= 0.22 && pos.y >= -1.1 && vel.y <= 0.1) {
        pos.y = 0;
        vel.y = 0;
        grounded = true;
      }
    }

    let smashedKey: string | undefined;
    let smashedPos: THREE.Vector3 | undefined;
    let bonk: DoorPhysicsResult['bonk'];

    // Check door wall collisions
    for (const row of this.rows) {
      if (Math.abs(pos.z - row.z) < 0.72 + PLAYER_RADIUS && pos.y < 3.7) {
        for (const d of row.doors) {
          if (Math.abs(pos.x - d.x) <= d.w / 2 + 0.15) {
            if (smashedDoors[d.key] !== undefined) break; // already open!
            if (d.breakable) {
              smashedKey = d.key;
              smashedPos = new THREE.Vector3(d.x, 1.6, row.z);
            } else {
              // Solid door bonk!
              const pushZ = pos.z >= row.z ? 1 : -1;
              pos.z = row.z + pushZ * (0.76 + PLAYER_RADIUS);
              bonk = {
                vx: (Math.random() - 0.5) * 3,
                vy: 4.5,
                vz: pushZ * 9.5,
                pos: pos.clone(),
              };
            }
            break;
          }
        }
      }
    }

    let respawn: DoorPhysicsResult['respawn'];
    if (pos.y < DOORS_KILL_Y) {
      respawn = { x: 0, y: 2.5, z: 5 };
    }

    return {
      grounded,
      groundY,
      smashedKey,
      smashedPos,
      bonk,
      respawn,
      qualified: pos.z <= DOORS_FINISH_Z && pos.y >= -0.5,
    };
  }
}
