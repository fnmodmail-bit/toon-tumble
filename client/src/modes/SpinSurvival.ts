import * as THREE from 'three';
import {
  PLAYER_RADIUS,
  SPIN_INNER_RADIUS,
  SPIN_KILL_Y,
  SPIN_OUTER_RADIUS,
  getSpinAngles,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { getHalftonePlatformTexture, getHazardStripeTexture } from '../engine/TextureGen';

export interface SpinPhysicsResult {
  grounded: boolean;
  groundY: number;
  knockback?: { vx: number; vy: number; vz: number; sound: 'hit_heavy'; pos: THREE.Vector3 };
  eliminated: boolean;
}

export class SpinSurvivalArena {
  public readonly group = new THREE.Group();
  private lowerPivot = new THREE.Group();
  private upperPivot = new THREE.Group();
  private slimeMesh: THREE.Mesh;

  constructor() {
    // Circular ring floor made from ExtrudeGeometry with center hole
    const shape = new THREE.Shape();
    shape.absarc(0, 0, SPIN_OUTER_RADIUS, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, SPIN_INNER_RADIUS, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2 });
    floorGeo.rotateX(Math.PI / 2);
    const floorMat = createCelMaterial({ color: '#FFFFFF', map: getHalftonePlatformTexture('#00D2C6') });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = 0;
    floor.receiveShadow = true;
    addInkOutline(floor, 1.015);
    this.group.add(floor);

    // Outer yellow/coral warning trim ring
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(SPIN_OUTER_RADIUS, 0.28, 8, 42),
      createCelMaterial({ color: '#FFE156' })
    );
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.04;
    addInkOutline(outerRim, 1.07);
    this.group.add(outerRim);

    // Central turbine hub
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(SPIN_INNER_RADIUS, SPIN_INNER_RADIUS * 1.05, 5.2, 20),
      createCelMaterial({ color: '#2B2D42' })
    );
    hub.position.y = 2.0;
    hub.castShadow = true;
    addInkOutline(hub, 1.04);
    this.group.add(hub);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(SPIN_INNER_RADIUS * 0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      createCelMaterial({ color: '#FF4B6E' })
    );
    cap.position.y = 4.55;
    addInkOutline(cap, 1.05);
    this.group.add(cap);

    // Lower fast jump bar (extends along +X in local pivot)
    const barLen = SPIN_OUTER_RADIUS - SPIN_INNER_RADIUS + 0.6;
    const lowerBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, barLen, 12),
      createCelMaterial({ color: '#FFFFFF', map: getHazardStripeTexture('#FFE156', '#FF4B6E') })
    );
    lowerBar.rotation.z = Math.PI / 2;
    lowerBar.position.set(SPIN_INNER_RADIUS + barLen / 2 - 0.2, 0.56, 0);
    lowerBar.castShadow = true;
    addInkOutline(lowerBar, 1.09);
    this.lowerPivot.add(lowerBar);

    const lowerTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 12, 10),
      createCelMaterial({ color: '#FF4B6E' })
    );
    lowerTip.position.set(SPIN_OUTER_RADIUS + 0.3, 0.56, 0);
    addInkOutline(lowerTip, 1.1);
    this.lowerPivot.add(lowerTip);
    this.group.add(this.lowerPivot);

    // Upper heavy knockback bar (sits at jump height — you can stand/run under it, but jumping into it knocks you!)
    const upperBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, barLen, 14),
      createCelMaterial({ color: '#8338EC' })
    );
    upperBar.rotation.z = Math.PI / 2;
    upperBar.position.set(SPIN_INNER_RADIUS + barLen / 2 - 0.2, 2.22, 0);
    upperBar.castShadow = true;
    addInkOutline(upperBar, 1.07);
    this.upperPivot.add(upperBar);

    const upperTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 12, 10),
      createCelMaterial({ color: '#00F5D4' })
    );
    upperTip.position.set(SPIN_OUTER_RADIUS + 0.3, 2.22, 0);
    addInkOutline(upperTip, 1.09);
    this.upperPivot.add(upperTip);
    this.group.add(this.upperPivot);

    // Bubbling slime below
    this.slimeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 42, 1, 32),
      createCelMaterial({ color: '#FF4D94', emissive: '#FF2A78', emissiveIntensity: 0.25 })
    );
    this.slimeMesh.position.y = SPIN_KILL_Y - 1.2;
    this.group.add(this.slimeMesh);
  }

  public update(roundTime: number): void {
    const { lowerAngle, upperAngle } = getSpinAngles(roundTime);
    this.lowerPivot.rotation.y = -lowerAngle;
    this.upperPivot.rotation.y = -upperAngle;
    this.slimeMesh.position.y = SPIN_KILL_Y - 1.2 + Math.sin(roundTime * 2.5) * 0.28;
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    roundTime: number,
    isPlaying: boolean
  ): SpinPhysicsResult {
    const r = Math.hypot(pos.x, pos.z);
    let grounded = false;
    let groundY = -50;

    if (r >= SPIN_INNER_RADIUS - 0.1 && r <= SPIN_OUTER_RADIUS + PLAYER_RADIUS * 0.6) {
      groundY = 0;
      if (pos.y <= 0.24 && pos.y >= -1.1 && vel.y <= 0.1) {
        pos.y = 0;
        vel.y = 0;
        grounded = true;
      }
    }

    // Push out of center hub
    const minR = SPIN_INNER_RADIUS + PLAYER_RADIUS;
    if (r < minR && pos.y < 4.5 && pos.y > -2) {
      const nx = r > 0.01 ? pos.x / r : 1;
      const nz = r > 0.01 ? pos.z / r : 0;
      pos.x = nx * minR;
      pos.z = nz * minR;
    }

    // Never knock back or eliminate before round actually starts (intro/countdown)
    if (!isPlaying) {
      return { grounded, groundY, eliminated: false };
    }

    const { lowerAngle, upperAngle, lowerSpeed } = getSpinAngles(roundTime);
    let knockback: SpinPhysicsResult['knockback'];

    // Lower spinning bar collision (jumpable! Grace period of 0.35s at round start)
    if (roundTime > 0.35) {
      const dirX = Math.cos(lowerAngle);
      const dirZ = Math.sin(lowerAngle);
      const proj = pos.x * dirX + pos.z * dirZ;
      if (proj > SPIN_INNER_RADIUS - 0.2 && proj < SPIN_OUTER_RADIUS + 0.5) {
        const perp = Math.abs(-pos.x * dirZ + pos.z * dirX);
        if (perp < 0.36 + PLAYER_RADIUS && pos.y < 0.88 && pos.y > -0.6) {
          const push = 9.5 + lowerSpeed * 2.1;
          const outX = r > 0.01 ? pos.x / r : 1;
          const outZ = r > 0.01 ? pos.z / r : 0;
          knockback = {
            vx: -dirZ * push + outX * 5.2,
            vy: 6.4,
            vz: dirX * push + outZ * 5.2,
            sound: 'hit_heavy',
            pos: pos.clone(),
          };
        }
      }
    }

    // Upper bar collision (you can safely walk under it at y = 0; it knocks you if you jump into it!)
    if (!knockback && roundTime > 0.35) {
      const dirX = Math.cos(upperAngle);
      const dirZ = Math.sin(upperAngle);
      const proj = pos.x * dirX + pos.z * dirZ;
      if (proj > SPIN_INNER_RADIUS - 0.2 && proj < SPIN_OUTER_RADIUS + 0.5) {
        const perp = Math.abs(-pos.x * dirZ + pos.z * dirX);
        if (perp < 0.55 + PLAYER_RADIUS && pos.y > 0.42 && pos.y < 2.85) {
          const outX = r > 0.01 ? pos.x / r : 1;
          const outZ = r > 0.01 ? pos.z / r : 0;
          knockback = {
            vx: dirZ * 10.5 + outX * 6.0,
            vy: 4.5,
            vz: -dirX * 10.5 + outZ * 6.0,
            sound: 'hit_heavy',
            pos: pos.clone(),
          };
        }
      }
    }

    return {
      grounded,
      groundY,
      knockback,
      eliminated: pos.y < SPIN_KILL_Y,
    };
  }
}
