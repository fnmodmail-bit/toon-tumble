import * as THREE from 'three';
import { BEAN_PALETTES } from '@shared/constants';
import type { AnimState, BeanCosmetics } from '@shared/types';
import { cloneGlb, getCostumeModelUrl, loadGlbTemplate } from './ModelLoader';
import { getBeanBodyTexture, getBlobShadowTexture } from './TextureGen';

const sharedShadowGeo = new THREE.PlaneGeometry(1.42, 1.42);

export class BeanCharacter {
  public readonly root = new THREE.Group();
  public readonly visual = new THREE.Group();
  private bodyMesh: THREE.Mesh | null = null;
  private faceMesh: THREE.Mesh | null = null;
  private leftEye: THREE.Object3D | null = null;
  private rightEye: THREE.Object3D | null = null;
  private leftArm: THREE.Object3D | null = null;
  private rightArm: THREE.Object3D | null = null;
  private leftFoot: THREE.Object3D | null = null;
  private rightFoot: THREE.Object3D | null = null;
  private armLBasePos = new THREE.Vector3();
  private armRBasePos = new THREE.Vector3();
  private footLBasePos = new THREE.Vector3();
  private footRBasePos = new THREE.Vector3();

  private costumeGroup = new THREE.Group();
  private capeMesh: THREE.Object3D | null = null;
  private tailMesh: THREE.Object3D | null = null;
  private blobShadow: THREE.Mesh;
  private nameSprite: THREE.Sprite | null = null;

  private cosmetics: BeanCosmetics;
  private playerName: string;
  private isHost: boolean;
  private costumeLoadToken = 0;

  private walkPhase = Math.random() * Math.PI * 2;
  private blinkTimer = 2 + Math.random() * 3;
  private squashY = 1;
  private squashVel = 0;

  constructor(name: string, cosmetics: BeanCosmetics, isHost = false, showNameTag = true) {
    this.playerName = name;
    this.cosmetics = { ...cosmetics };
    this.isHost = isHost;

    this.root.add(this.visual);
    this.visual.add(this.costumeGroup);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: getBlobShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    this.blobShadow = new THREE.Mesh(sharedShadowGeo, shadowMat);
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.position.y = 0.04;
    this.root.add(this.blobShadow);

    if (showNameTag) {
      this.setNameTag(name, isHost);
    }

    void this.loadBaseModel();
    void this.loadCostumeModel();
  }

  private getPalette() {
    return BEAN_PALETTES[this.cosmetics.colorIndex % BEAN_PALETTES.length] ?? BEAN_PALETTES[0];
  }

  private async loadBaseModel(): Promise<void> {
    const template = await loadGlbTemplate('/models/bean_base.glb', 1.045, ['Eye', 'Blush']);
    if (!template) return;

    const rig = cloneGlb(template);
    this.visual.add(rig);

    this.bodyMesh = (rig.getObjectByName('Body') as THREE.Mesh) ?? null;
    this.faceMesh = (rig.getObjectByName('Face') as THREE.Mesh) ?? null;
    this.leftEye = rig.getObjectByName('EyeL') ?? null;
    this.rightEye = rig.getObjectByName('EyeR') ?? null;
    this.leftArm = rig.getObjectByName('ArmL') ?? null;
    this.rightArm = rig.getObjectByName('ArmR') ?? null;
    this.leftFoot = rig.getObjectByName('FootL') ?? null;
    this.rightFoot = rig.getObjectByName('FootR') ?? null;

    if (this.leftArm) this.armLBasePos.copy(this.leftArm.position);
    if (this.rightArm) this.armRBasePos.copy(this.rightArm.position);
    if (this.leftFoot) this.footLBasePos.copy(this.leftFoot.position);
    if (this.rightFoot) this.footRBasePos.copy(this.rightFoot.position);

    this.applyBodyColors();
  }

  private applyBodyColors(): void {
    const pal = this.getPalette();
    if (this.bodyMesh) {
      const mat = this.bodyMesh.material as THREE.MeshToonMaterial;
      mat.color.set('#FFFFFF');
      mat.map = getBeanBodyTexture(pal, this.cosmetics.pattern);
      mat.needsUpdate = true;
    }
    if (this.faceMesh) {
      (this.faceMesh.material as THREE.MeshToonMaterial).color.set(pal.face);
    }
    const setMeshColor = (obj: THREE.Object3D | null, hex: string) => {
      if (!obj) return;
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.parent === obj.parent || child === obj) {
          const m = child as THREE.Mesh;
          if ((m.material as THREE.MeshToonMaterial).isMeshToonMaterial) {
            (m.material as THREE.MeshToonMaterial).color.set(hex);
          }
        }
      });
    };
    setMeshColor(this.leftArm, pal.primary);
    setMeshColor(this.rightArm, pal.primary);
    setMeshColor(this.leftFoot, pal.secondary);
    setMeshColor(this.rightFoot, pal.secondary);
  }

  private async loadCostumeModel(): Promise<void> {
    const token = ++this.costumeLoadToken;
    while (this.costumeGroup.children.length > 0) {
      this.costumeGroup.remove(this.costumeGroup.children[0]);
    }
    this.capeMesh = null;
    this.tailMesh = null;

    const url = getCostumeModelUrl(this.cosmetics.costume);
    if (!url) return;

    const template = await loadGlbTemplate(url, 1.04, ['Fang', 'EyePatch', 'Medallion']);
    if (!template || token !== this.costumeLoadToken) return;

    const clone = cloneGlb(template);
    this.costumeGroup.add(clone);
    this.capeMesh = clone.getObjectByName('Cape') ?? null;
    this.tailMesh = clone.getObjectByName('Tail') ?? null;
  }

  public updateCosmetics(cosmetics: BeanCosmetics): void {
    const colorOrPatChanged =
      cosmetics.colorIndex !== this.cosmetics.colorIndex ||
      cosmetics.pattern !== this.cosmetics.pattern;
    const costumeChanged = cosmetics.costume !== this.cosmetics.costume;

    if (!colorOrPatChanged && !costumeChanged) return;
    this.cosmetics = { ...cosmetics };

    if (colorOrPatChanged) {
      this.applyBodyColors();
    }
    if (costumeChanged) {
      void this.loadCostumeModel();
    }
  }

  public setNameTag(name: string, isHost = false): void {
    if (this.nameSprite && this.playerName === name && this.isHost === isHost) return;
    this.playerName = name;
    this.isHost = isHost;
    if (this.nameSprite) {
      this.root.remove(this.nameSprite);
      this.nameSprite.material.map?.dispose();
      this.nameSprite.material.dispose();
    }

    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 72;
    const ctx = canvas.getContext('2d')!;

    ctx.font = '900 28px "Fredoka", "Nunito", system-ui, sans-serif';
    const textW = ctx.measureText(name).width;
    const crownPad = isHost ? 32 : 0;
    const w = Math.min(320, textW + crownPad + 44);
    const x = (340 - w) / 2;

    ctx.fillStyle = '#1A1429';
    roundRect(ctx, x, 14, w, 46, 22);
    ctx.fill();
    ctx.fillStyle = isHost ? '#FFE156' : '#FFFFFF';
    roundRect(ctx, x + 4, 18, w - 8, 38, 18);
    ctx.fill();

    if (isHost) {
      const cx = x + 22;
      const cy = 44;
      ctx.fillStyle = '#FF2E7E';
      ctx.strokeStyle = '#1A1429';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx - 12, cy - 14);
      ctx.lineTo(cx - 4, cy - 7);
      ctx.lineTo(cx, cy - 17);
      ctx.lineTo(cx + 4, cy - 7);
      ctx.lineTo(cx + 12, cy - 14);
      ctx.lineTo(cx + 10, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#1A1429';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 170 + crownPad / 2, 38, w - crownPad - 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    this.nameSprite = new THREE.Sprite(mat);
    this.nameSprite.position.set(0, 2.42, 0);
    this.nameSprite.scale.set(2.5, 0.54, 1);
    this.root.add(this.nameSprite);
  }

  public triggerSquash(targetY: number): void {
    this.squashY = targetY;
    this.squashVel = 0;
  }

  public setShadowHeight(groundY: number): void {
    const heightAbove = Math.max(0, this.root.position.y - groundY);
    this.blobShadow.position.y = groundY - this.root.position.y + 0.04;
    const scale = Math.max(0.32, 1.0 - heightAbove * 0.11);
    this.blobShadow.scale.setScalar(scale);
    (this.blobShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.78 - heightAbove * 0.1);
  }

  public update(dt: number, anim: AnimState, speed = 0): void {
    const stiffness = 140;
    const damping = 13;
    const force = (1 - this.squashY) * stiffness;
    this.squashVel += force * dt;
    this.squashVel *= Math.exp(-damping * dt);
    this.squashY += this.squashVel * dt;
    const invXZ = 1 / Math.sqrt(Math.max(0.5, this.squashY));
    this.visual.scale.set(invXZ, this.squashY, invXZ);

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.2 + Math.random() * 3.5;
    }
    const blinking = this.blinkTimer < 0.12;
    if (this.leftEye) this.leftEye.scale.y = blinking ? 0.15 : 1;
    if (this.rightEye) this.rightEye.scale.y = blinking ? 0.15 : 1;

    if (this.capeMesh) {
      const targetFlutter =
        anim === 'run' || anim === 'dive'
          ? 0.25 + Math.sin(this.walkPhase * 1.4) * 0.1
          : 0.04 + Math.sin(this.walkPhase) * 0.03;
      this.capeMesh.rotation.x = THREE.MathUtils.lerp(this.capeMesh.rotation.x, targetFlutter, Math.min(1, dt * 10));
    }
    if (this.tailMesh) {
      this.tailMesh.rotation.z = Math.sin(this.walkPhase * 1.4) * 0.28;
    }

    let targetPitch = 0;
    let targetRoll = 0;

    if (anim === 'run') {
      this.walkPhase += dt * (10 + speed * 0.7);
      const s = Math.sin(this.walkPhase);
      if (this.leftFoot) {
        this.leftFoot.position.z = this.footLBasePos.z + s * 0.24;
        this.leftFoot.position.y = this.footLBasePos.y + Math.max(0, s) * 0.14;
      }
      if (this.rightFoot) {
        this.rightFoot.position.z = this.footRBasePos.z - s * 0.24;
        this.rightFoot.position.y = this.footRBasePos.y + Math.max(0, -s) * 0.14;
      }
      if (this.leftArm) {
        this.leftArm.rotation.x = -s * 0.9;
        this.leftArm.rotation.z = 0.14;
      }
      if (this.rightArm) {
        this.rightArm.rotation.x = s * 0.9;
        this.rightArm.rotation.z = -0.14;
      }
      targetPitch = 0.16;
      targetRoll = s * 0.08;
    } else if (anim === 'jump' || anim === 'fall') {
      this.walkPhase += dt * 12;
      if (this.leftArm) {
        this.leftArm.rotation.z = -2.2 - Math.sin(this.walkPhase) * 0.15;
        this.leftArm.rotation.x = 0;
      }
      if (this.rightArm) {
        this.rightArm.rotation.z = 2.2 + Math.sin(this.walkPhase) * 0.15;
        this.rightArm.rotation.x = 0;
      }
      targetPitch = anim === 'jump' ? -0.1 : 0.12;
    } else if (anim === 'dive') {
      targetPitch = 1.25;
      if (this.leftArm) {
        this.leftArm.rotation.z = -2.5;
        this.leftArm.rotation.x = 0;
      }
      if (this.rightArm) {
        this.rightArm.rotation.z = 2.5;
        this.rightArm.rotation.x = 0;
      }
    } else if (anim === 'ragdoll') {
      this.walkPhase += dt * 16;
      targetPitch = Math.sin(this.walkPhase) * 1.1;
      targetRoll = Math.cos(this.walkPhase * 1.2) * 1.1;
    } else if (anim === 'celebrate' || anim === 'emote') {
      this.walkPhase += dt * 11;
      const bounce = Math.abs(Math.sin(this.walkPhase));
      this.visual.position.y = bounce * 0.32;
      if (this.leftArm) {
        this.leftArm.rotation.z = -2.3 - Math.sin(this.walkPhase * 2) * 0.3;
        this.leftArm.rotation.x = 0;
      }
      if (this.rightArm) {
        this.rightArm.rotation.z = 2.3 + Math.sin(this.walkPhase * 2) * 0.3;
        this.rightArm.rotation.x = 0;
      }
    } else {
      this.walkPhase += dt * 3.0;
      this.visual.position.y = 0;
      if (this.leftArm) {
        this.leftArm.rotation.z = -0.08 - Math.sin(this.walkPhase) * 0.05;
        this.leftArm.rotation.x = 0;
      }
      if (this.rightArm) {
        this.rightArm.rotation.z = 0.08 + Math.sin(this.walkPhase) * 0.05;
        this.rightArm.rotation.x = 0;
      }
      if (this.leftFoot) this.leftFoot.position.copy(this.footLBasePos);
      if (this.rightFoot) this.rightFoot.position.copy(this.footRBasePos);
    }

    if (anim !== 'celebrate' && anim !== 'emote') {
      this.visual.position.y = THREE.MathUtils.lerp(this.visual.position.y, 0, Math.min(1, dt * 14));
    }

    this.visual.rotation.x = THREE.MathUtils.lerp(this.visual.rotation.x, targetPitch, Math.min(1, dt * 14));
    this.visual.rotation.z = THREE.MathUtils.lerp(this.visual.rotation.z, targetRoll, Math.min(1, dt * 14));
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
