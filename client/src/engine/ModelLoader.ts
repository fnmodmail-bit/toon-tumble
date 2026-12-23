import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CostumeType } from '@shared/types';
import { addInkOutline, createCelMaterial } from './CelRenderer';

const loader = new GLTFLoader();
const templateCache = new Map<string, THREE.Group>();
const inFlight = new Map<string, Promise<THREE.Group | null>>();

function stylizeBlenderModel(root: THREE.Object3D, outlineScale = 1.045, skipOutlineNames: string[] = []): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  for (const mesh of meshes) {
    const oldMat = mesh.material as THREE.MeshStandardMaterial | undefined;
    const baseColor = oldMat?.color ? oldMat.color.clone() : new THREE.Color('#FFFFFF');
    const emissive = oldMat?.emissive ? oldMat.emissive.clone() : new THREE.Color('#000000');
    const emissiveIntensity = oldMat?.emissiveIntensity ?? 0;

    mesh.material = createCelMaterial({
      color: baseColor,
      emissive,
      emissiveIntensity,
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const skip = skipOutlineNames.some((n) => mesh.name.startsWith(n));
    if (!skip && outlineScale > 1.0) {
      addInkOutline(mesh, outlineScale);
    }
  }
}

export async function loadGlbTemplate(
  url: string,
  outlineScale = 1.045,
  skipOutlineNames: string[] = []
): Promise<THREE.Group | null> {
  const existing = templateCache.get(url);
  if (existing) return existing;

  const pending = inFlight.get(url);
  if (pending) return pending;

  const p = new Promise<THREE.Group | null>((resolve) => {
    loader.load(
      url,
      (gltf) => {
        const group = gltf.scene;
        stylizeBlenderModel(group, outlineScale, skipOutlineNames);
        templateCache.set(url, group);
        inFlight.delete(url);
        resolve(group);
      },
      undefined,
      () => {
        inFlight.delete(url);
        resolve(null);
      }
    );
  });

  inFlight.set(url, p);
  return p;
}

export function cloneGlb(template: THREE.Group): THREE.Group {
  const clone = template.clone(true);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });
  return clone;
}

export function getCostumeModelUrl(costume: CostumeType): string | null {
  if (costume === 'none') return null;
  return `/models/costume_${costume}.glb`;
}

/**
 * Only preload the 2 essential base models on startup so mobile 4G connections
 * connect to Socket.IO immediately without saturating HTTP connections!
 * Individual costumes load lazily on demand and are cached afterwards.
 */
export async function preloadAllModels(): Promise<void> {
  await Promise.all([
    loadGlbTemplate('/models/bean_base.glb', 1.045, ['Eye', 'Blush']),
    loadGlbTemplate('/models/lobby_stage.glb', 1.018, ['ArchBulb', 'StageLEDRing', 'CenterPad']),
  ]);
}
