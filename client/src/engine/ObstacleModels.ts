import * as THREE from 'three';
import { cloneGlb, loadGlbTemplate } from './ModelLoader';

export function attachBumperModel(parent: THREE.Object3D, radius: number, height: number, color: string): void {
  void loadGlbTemplate('/models/obs_bumper.glb', 1.04).then((tpl) => {
    if (!tpl) return;
    const m = cloneGlb(tpl);
    m.scale.set(radius, height / 1.4, radius);
    const cap = m.getObjectByName('BumperCap') as THREE.Mesh | undefined;
    if (cap && (cap.material as THREE.MeshToonMaterial).isMeshToonMaterial) {
      (cap.material as THREE.MeshToonMaterial).color.set(color);
    }
    parent.add(m);
  });
}

export function attachFinishArchModel(parent: THREE.Object3D, x: number, baseY: number, z: number, scale = 1.0): void {
  void loadGlbTemplate('/models/obs_finish_arch.glb', 1.02, ['ArchBulb']).then((tpl) => {
    if (!tpl) return;
    const m = cloneGlb(tpl);
    m.position.set(x, baseY, z);
    m.scale.setScalar(scale);
    parent.add(m);
  });
}

export function attachSweeperHubModel(parent: THREE.Object3D, x: number, y: number, z: number): void {
  void loadGlbTemplate('/models/obs_sweeper_hub.glb', 1.04).then((tpl) => {
    if (!tpl) return;
    const m = cloneGlb(tpl);
    m.position.set(x, y - 0.85, z);
    parent.add(m);
  });
}

export function attachPendulumBobModel(parent: THREE.Object3D, radius: number, yOffset: number, color: string): void {
  void loadGlbTemplate('/models/obs_pendulum_bob.glb', 1.04).then((tpl) => {
    if (!tpl) return;
    const m = cloneGlb(tpl);
    m.position.set(0, yOffset, 0);
    m.scale.setScalar(radius);
    m.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.name === 'Sphere') {
        const mat = (obj as THREE.Mesh).material as THREE.MeshToonMaterial;
        if (mat.isMeshToonMaterial) mat.color.set(color);
      }
    });
    parent.add(m);
  });
}

export function attachBouncePadModel(parent: THREE.Object3D, x: number, y: number, z: number, radius: number): void {
  void loadGlbTemplate('/models/obs_bounce_pad.glb', 1.04).then((tpl) => {
    if (!tpl) return;
    const m = cloneGlb(tpl);
    m.position.set(x, y - 0.08, z);
    m.scale.set(radius, 1.0, radius);
    parent.add(m);
  });
}
