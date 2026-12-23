import * as THREE from 'three';
import { cloneGlb, loadGlbTemplate } from './ModelLoader';

export const INK_COLOR = 0x1a1429;

let sharedGradientMap: THREE.DataTexture | null = null;
let sharedOutlineMaterial: THREE.MeshBasicMaterial | null = null;

/**
 * 4-band crisp Nintendo/Splatoon cel-shading gradient map.
 * No muddy smooth falloff — crisp comic lighting bands!
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  const data = new Uint8Array([
    118, 118, 118, 255, // shadow band (lifted & colorful, not black!)
    185, 185, 185, 255, // mid-tone band
    238, 238, 238, 255, // lit band
    255, 255, 255, 255, // crisp highlight band
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradientMap = tex;
  return tex;
}

export function getOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!sharedOutlineMaterial) {
    sharedOutlineMaterial = new THREE.MeshBasicMaterial({
      color: INK_COLOR,
      side: THREE.BackSide,
    });
  }
  return sharedOutlineMaterial;
}

/**
 * Creates a vibrant cel-shaded MeshToonMaterial with crisp 4-band gradient.
 */
export function createCelMaterial(params: {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: params.color ?? 0xffffff,
    map: params.map ?? null,
    gradientMap: getToonGradientMap(),
    emissive: params.emissive ?? 0x000000,
    emissiveIntensity: params.emissiveIntensity ?? 0,
    transparent: params.transparent ?? false,
    opacity: params.opacity ?? 1,
  });
}

/**
 * Adds a bold Nintendo/Splatoon inverted-hull ink outline to any mesh.
 */
export function addInkOutline(mesh: THREE.Mesh, scale = 1.055): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial());
  outline.scale.setScalar(scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

export type WorldTheme = 'sunny' | 'ice' | 'volcano' | 'space' | 'candy' | 'cyber' | 'jungle';

const THEME_PALETTES: Record<
  WorldTheme,
  { top: string; mid: string; horizon: string; bottom: string; fog: string; sun: string }
> = {
  sunny: { top: '#2B8CFF', mid: '#7CE0FF', horizon: '#FFF0C2', bottom: '#FF9EBB', fog: '#9CE6FF', sun: '#FFF6DC' },
  ice: { top: '#1E3A8A', mid: '#38BDF8', horizon: '#E0F2FE', bottom: '#C4B5FD', fog: '#BAE6FD', sun: '#E0F7FF' },
  volcano: { top: '#2A0A18', mid: '#9A1C2C', horizon: '#FF6B35', bottom: '#FF3B00', fog: '#8A2B2B', sun: '#FFD0A6' },
  space: { top: '#09071A', mid: '#241452', horizon: '#5B21B6', bottom: '#1E1B4B', fog: '#1E1340', sun: '#D8CCFF' },
  candy: { top: '#F472B6', mid: '#FBCFE8', horizon: '#FEF3C7', bottom: '#A7F3D0', fog: '#FBD5E8', sun: '#FFF5FA' },
  cyber: { top: '#0D0628', mid: '#3B0764', horizon: '#FF006E', bottom: '#00D2C6', fog: '#2B0A4E', sun: '#C4F8FF' },
  jungle: { top: '#0F766E', mid: '#34D399', horizon: '#FDE68A', bottom: '#F59E0B', fog: '#A7F3D0', sun: '#FFF0B3' },
};

export class CelWorldEnvironment {
  public readonly group = new THREE.Group();
  private skyMat!: THREE.ShaderMaterial;
  private clouds: { mesh: THREE.Group; baseX: number; speed: number; amp: number; phase: number }[] = [];
  private balloons: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  private blimps: { mesh: THREE.Group; radius: number; speed: number; y: number; phase: number; centerZ: number }[] = [];
  private currentTheme: WorldTheme = 'sunny';

  constructor() {
    this.buildSkyDome();
    this.buildClouds();
    this.buildFloatingBalloons();
    void this.loadBlimps();
  }

  private async loadBlimps(): Promise<void> {
    const tpl = await loadGlbTemplate('/models/env_blimp.glb', 1.025);
    if (!tpl) return;
    const specs = [
      { radius: 46, speed: 0.14, y: 26, phase: 0, centerZ: -45, scale: 1.45 },
      { radius: 58, speed: -0.11, y: 34, phase: 2.3, centerZ: -110, scale: 1.65 },
      { radius: 50, speed: 0.12, y: 29, phase: 4.4, centerZ: -165, scale: 1.35 },
    ];
    for (const s of specs) {
      const m = cloneGlb(tpl);
      m.scale.setScalar(s.scale);
      this.group.add(m);
      this.blimps.push({ mesh: m, radius: s.radius, speed: s.speed, y: s.y, phase: s.phase, centerZ: s.centerZ });
    }
  }

  public setTheme(theme: WorldTheme, scene: THREE.Scene, sun: THREE.DirectionalLight): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const p = THEME_PALETTES[theme];
    this.skyMat.uniforms.topColor.value.set(p.top);
    this.skyMat.uniforms.midColor.value.set(p.mid);
    this.skyMat.uniforms.horizonColor.value.set(p.horizon);
    this.skyMat.uniforms.bottomColor.value.set(p.bottom);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(p.fog);
    }
    sun.color.set(p.sun);
  }

  private buildSkyDome(): void {
    const geo = new THREE.SphereGeometry(280, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#2B8CFF') },
        midColor: { value: new THREE.Color('#7CE0FF') },
        horizonColor: { value: new THREE.Color('#FFF0C2') },
        bottomColor: { value: new THREE.Color('#FF9EBB') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = vWorldPos.y;
          vec3 col;
          if (h > 0.25) {
            col = mix(midColor, topColor, smoothstep(0.25, 0.85, h));
          } else if (h > -0.05) {
            col = mix(horizonColor, midColor, smoothstep(-0.05, 0.25, h));
          } else {
            col = mix(bottomColor, horizonColor, smoothstep(-0.5, -0.05, h));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(geo, this.skyMat);
    this.group.add(sky);
  }

  private buildClouds(): void {
    const cloudMat = createCelMaterial({ color: '#FFFFFF' });
    const puffGeo = new THREE.SphereGeometry(1, 14, 12);

    for (let i = 0; i < 22; i++) {
      const c = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        const s = p === 1 ? 3.8 : 2.5 + (p % 2) * 0.6;
        m.scale.set(s * 1.25, s * 0.82, s);
        m.position.set((p - (puffs - 1) / 2) * 3.1, p === 1 ? 0.9 : 0, (p % 2) * 0.8);
        addInkOutline(m, 1.045);
        c.add(m);
      }
      const angle = (i / 22) * Math.PI * 2;
      const dist = 58 + (i % 4) * 22;
      const x = Math.cos(angle) * dist;
      const y = 16 + (i % 5) * 7;
      const z = Math.sin(angle) * dist - 45;
      c.position.set(x, y, z);
      this.group.add(c);
      this.clouds.push({ mesh: c, baseX: x, speed: 0.12 + (i % 3) * 0.05, amp: 5 + (i % 4) * 2, phase: i * 0.9 });
    }
  }

  private buildFloatingBalloons(): void {
    const colors = ['#FF4B6E', '#FFB703', '#00D2C6', '#8338EC', '#52E052', '#FF66C4'];
    const sphereGeo = new THREE.SphereGeometry(3.2, 16, 14);
    const basketGeo = new THREE.BoxGeometry(1.5, 1.2, 1.5);
    const basketMat = createCelMaterial({ color: '#D4A373' });

    for (let i = 0; i < 10; i++) {
      const b = new THREE.Group();
      const mat = createCelMaterial({ color: colors[i % colors.length] });
      const top = new THREE.Mesh(sphereGeo, mat);
      top.scale.set(1, 1.22, 1);
      addInkOutline(top, 1.05);
      b.add(top);

      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.y = -5.1;
      addInkOutline(basket, 1.08);
      b.add(basket);

      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (26 + (i % 3) * 14);
      const y = 8 + (i % 4) * 6;
      const z = 10 - i * 15;
      b.position.set(x, y, z);
      this.group.add(b);
      this.balloons.push({ mesh: b, baseY: y, phase: i * 1.1 });
    }
  }

  public update(t: number): void {
    for (const c of this.clouds) {
      c.mesh.position.x = c.baseX + Math.sin(t * c.speed + c.phase) * c.amp;
    }
    for (const b of this.balloons) {
      b.mesh.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * 1.6;
      b.mesh.rotation.y = Math.sin(t * 0.35 + b.phase) * 0.25;
    }
    for (const bl of this.blimps) {
      const ang = t * bl.speed + bl.phase;
      bl.mesh.position.set(
        Math.cos(ang) * bl.radius,
        bl.y + Math.sin(t * 0.8 + bl.phase) * 1.4,
        bl.centerZ + Math.sin(ang) * bl.radius
      );
      // Face tangent travel direction
      bl.mesh.rotation.y = -ang + (bl.speed >= 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
}

export function createCelScene(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  env: CelWorldEnvironment;
} {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#9CE6FF', 95, 240);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 420);

  // Warm Nintendo-style key sun + pastel hemisphere fill
  const hemi = new THREE.HemisphereLight('#FFFBF0', '#7B6CF6', 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#FFF6DC', 1.65);
  sun.position.set(32, 58, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 190;
  const d = 48;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(sun.target);

  // Crisp rim backlight for cel silhouette pop
  const rim = new THREE.DirectionalLight('#66E0FF', 0.55);
  rim.position.set(-28, 22, -40);
  scene.add(rim);

  const env = new CelWorldEnvironment();
  scene.add(env.group);

  return { renderer, scene, camera, sun, env };
}
