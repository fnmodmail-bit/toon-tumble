import * as THREE from 'three';
import {
  DIVE_SPEED,
  DIVE_UP_VELOCITY,
  GRAVITY,
  JUMP_VELOCITY,
  MOVE_SPEED,
} from '@shared/constants';
import type { AnimState } from '@shared/types';
import { soundManager } from '../audio/SoundManager';

export class PlayerController {
  public pos = new THREE.Vector3(0, 1, 0);
  public vel = new THREE.Vector3();
  public rotY = Math.PI;
  public anim: AnimState = 'idle';
  public grounded = false;
  public groundY = 0;

  // Camera orbit
  public camYaw = 0;
  public camPitch = 0.38;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private camTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;

  // Touch virtual joystick vector (-1..1)
  private touchMoveX = 0;
  private touchMoveZ = 0;

  // Responsive platforming feel
  private keys = new Set<string>();
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private diveTimer = 0;
  private diveCooldown = 0;
  private stunTimer = 0;
  private emoteTimer = 0;
  private wasGrounded = false;
  private stepDustTimer = 0;

  public onJump?: (pos: THREE.Vector3) => void;
  public onLand?: (pos: THREE.Vector3) => void;
  public onDive?: (pos: THREE.Vector3) => void;
  public onEmote?: () => void;

  constructor(domElement: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        this.jumpBufferTimer = 0.15;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.triggerDive();
      }
      if (e.code === 'KeyF' || e.code === 'KeyE') {
        this.triggerEmote();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else if (e.button === 2) {
        this.triggerDive();
      }
    });

    domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.14, 1.08);
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    // Touch camera orbit on the 3D canvas
    domElement.addEventListener(
      'touchstart',
      (e) => {
        if (this.camTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        this.camTouchId = t.identifier;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
      },
      { passive: true }
    );

    domElement.addEventListener(
      'touchmove',
      (e) => {
        if (this.camTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.camTouchId) {
            const dx = t.clientX - this.lastTouchX;
            const dy = t.clientY - this.lastTouchY;
            this.lastTouchX = t.clientX;
            this.lastTouchY = t.clientY;
            this.camYaw -= dx * 0.0065;
            this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.14, 1.08);
            break;
          }
        }
      },
      { passive: true }
    );

    const endCamTouch = (e: TouchEvent) => {
      if (this.camTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.camTouchId) {
          this.camTouchId = null;
          break;
        }
      }
    };
    domElement.addEventListener('touchend', endCamTouch, { passive: true });
    domElement.addEventListener('touchcancel', endCamTouch, { passive: true });
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMoveX = x;
    this.touchMoveZ = z;
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.15;
  }

  public triggerDive(): void {
    if (this.diveCooldown > 0 || this.stunTimer > 0) return;
    this.diveTimer = 0.42;
    this.diveCooldown = 0.95;
    const fx = Math.sin(this.rotY);
    const fz = Math.cos(this.rotY);
    this.vel.x = fx * DIVE_SPEED;
    this.vel.z = fz * DIVE_SPEED;
    this.vel.y = Math.max(this.vel.y, DIVE_UP_VELOCITY);
    this.grounded = false;
    soundManager.play('dive', { volume: 0.9 });
    this.onDive?.(this.pos.clone());
  }

  public triggerEmote(): void {
    if (this.emoteTimer > 0) return;
    this.emoteTimer = 1.1;
    soundManager.play('emote', { volume: 0.8 });
    this.onEmote?.();
  }

  public reset(x: number, y: number, z: number, rotY = Math.PI, camYaw = 0): void {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.rotY = rotY;
    this.camYaw = camYaw;
    this.camPitch = 0.38;
    this.anim = 'idle';
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.diveTimer = 0;
    this.diveCooldown = 0;
    this.stunTimer = 0;
    this.emoteTimer = 0;
  }

  public applyKnockback(vx: number, vy: number, vz: number, stunSec = 0.55): void {
    this.vel.set(vx, vy, vz);
    this.grounded = false;
    this.stunTimer = Math.max(this.stunTimer, stunSec);
    this.diveTimer = 0;
  }

  public stepInput(dt: number, canMove: boolean, gravityScale = 1.0, frictionScale = 1.0): void {
    if (this.keys.has('KeyQ')) this.camYaw += dt * 2.1;

    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.diveTimer = Math.max(0, this.diveTimer - dt);
    this.diveCooldown = Math.max(0, this.diveCooldown - dt);
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.emoteTimer = Math.max(0, this.emoteTimer - dt);

    if (this.grounded) {
      this.coyoteTimer = 0.12;
    }

    let ix = 0;
    let iz = 0;
    if (canMove && this.stunTimer <= 0 && this.diveTimer <= 0) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
      if (Math.hypot(this.touchMoveX, this.touchMoveZ) > 0.08) {
        ix = this.touchMoveX;
        iz = this.touchMoveZ;
      }
    }

    const len = Math.hypot(ix, iz);
    if (len > 0.01) {
      const mag = Math.min(1, len);
      ix /= len;
      iz /= len;
      const cosY = Math.cos(this.camYaw);
      const sinY = Math.sin(this.camYaw);
      const worldX = ix * cosY + iz * sinY;
      const worldZ = -ix * sinY + iz * cosY;

      const accel = (this.grounded ? 15 * frictionScale : 7.5);
      this.vel.x += (worldX * MOVE_SPEED * mag - this.vel.x) * Math.min(1, dt * accel);
      this.vel.z += (worldZ * MOVE_SPEED * mag - this.vel.z) * Math.min(1, dt * accel);

      const targetRot = Math.atan2(worldX, worldZ);
      let diff = targetRot - this.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.rotY += diff * Math.min(1, dt * 15);
    } else if (this.diveTimer <= 0 && this.stunTimer <= 0) {
      const friction = this.grounded ? 12 * frictionScale : 2.2;
      this.vel.x *= Math.exp(-friction * dt);
      this.vel.z *= Math.exp(-friction * dt);
    } else {
      this.vel.x *= Math.exp(-2.1 * dt);
      this.vel.z *= Math.exp(-2.1 * dt);
    }

    if (canMove && this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.stunTimer <= 0) {
      this.vel.y = JUMP_VELOCITY * (gravityScale < 0.8 ? 1.12 : 1.0);
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.diveTimer = 0;
      soundManager.play('jump', { volume: 0.78 });
      this.onJump?.(this.pos.clone());
    }

    this.vel.y += GRAVITY * gravityScale * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;
  }

  public finalizeFrame(dt: number, grounded: boolean, groundY: number, conveyorVx = 0, conveyorVz = 0, carryDx = 0): void {
    this.grounded = grounded;
    this.groundY = groundY;
    if (grounded) {
      this.pos.x += conveyorVx * dt + carryDx;
      this.pos.z += conveyorVz * dt;
    }

    if (grounded && !this.wasGrounded) {
      soundManager.play('land', { volume: 0.65 });
      this.onLand?.(this.pos.clone());
    }
    this.wasGrounded = grounded;

    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (grounded && hSpeed > 2.2) {
      this.stepDustTimer -= dt;
      if (this.stepDustTimer <= 0) {
        this.stepDustTimer = 0.22;
        soundManager.play('step', { volume: 0.32 });
      }
    }

    if (this.stunTimer > 0) {
      this.anim = 'ragdoll';
    } else if (this.diveTimer > 0) {
      this.anim = 'dive';
    } else if (!grounded) {
      this.anim = this.vel.y > 0.5 ? 'jump' : 'fall';
    } else if (this.emoteTimer > 0 && hSpeed < 1.2) {
      this.anim = 'emote';
    } else if (hSpeed > 0.8) {
      this.anim = 'run';
    } else {
      this.anim = 'idle';
    }
  }

  public updateCamera(camera: THREE.PerspectiveCamera, targetPos: THREE.Vector3, dt: number): void {
    const dist = window.innerWidth < 760 ? 11.5 : 10.2;
    const horiz = Math.cos(this.camPitch) * dist;
    const vert = Math.sin(this.camPitch) * dist + 2.1;

    const desired = new THREE.Vector3(
      targetPos.x + Math.sin(this.camYaw) * horiz,
      targetPos.y + vert,
      targetPos.z + Math.cos(this.camYaw) * horiz
    );
    camera.position.lerp(desired, Math.min(1, dt * 11));
    camera.lookAt(targetPos.x, targetPos.y + 1.2, targetPos.z);
  }
}
