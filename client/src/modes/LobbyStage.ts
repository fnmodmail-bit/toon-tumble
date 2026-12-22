import * as THREE from 'three';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { cloneGlb, loadGlbTemplate } from '../engine/ModelLoader';

export class LobbyStage {
  public readonly group = new THREE.Group();
  private stageRoot = new THREE.Group();
  private podiumGroup = new THREE.Group();
  private beamLeft!: THREE.Mesh;
  private beamRight!: THREE.Mesh;
  private floatingStars: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];

  constructor() {
    this.group.add(this.stageRoot);
    void this.loadBlenderStage();
    this.buildSpotlightBeams();
    this.buildFloatingStars();
    this.buildVictoryPodium();
  }

  private async loadBlenderStage(): Promise<void> {
    const template = await loadGlbTemplate('/models/lobby_stage.glb', 1.018, ['ArchBulb', 'StageLEDRing', 'CenterPad']);
    if (!template) return;
    const clone = cloneGlb(template);
    this.stageRoot.add(clone);
  }

  private buildSpotlightBeams(): void {
    // Soft translucent game-show spotlight cones sweeping gently from the studio towers!
    const coneGeo = new THREE.ConeGeometry(3.2, 11.5, 20, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#FFF6B8',
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.beamLeft = new THREE.Mesh(coneGeo, coneMat);
    this.beamLeft.position.set(-4.2, 3.4, -1.6);
    this.beamLeft.rotation.z = -0.62;
    this.beamLeft.rotation.x = 0.25;
    this.group.add(this.beamLeft);

    this.beamRight = new THREE.Mesh(coneGeo, coneMat);
    this.beamRight.position.set(4.2, 3.4, -1.6);
    this.beamRight.rotation.z = 0.62;
    this.beamRight.rotation.x = 0.25;
    this.group.add(this.beamRight);
  }

  private buildFloatingStars(): void {
    const starGeo = new THREE.OctahedronGeometry(0.55);
    const colors = ['#FFD633', '#00F5D4', '#FF2E7E', '#7C3AED'];
    const positions = [
      [-6.8, 5.2, -5.0],
      [6.8, 5.6, -5.0],
      [-4.2, 8.2, -6.5],
      [4.4, 8.0, -6.5],
    ];
    positions.forEach(([x, y, z], i) => {
      const m = new THREE.Mesh(starGeo, createCelMaterial({ color: colors[i % colors.length] }));
      m.position.set(x, y, z);
      addInkOutline(m, 1.12);
      this.group.add(m);
      this.floatingStars.push({ mesh: m, baseY: y, phase: i * 1.4 });
    });
  }

  private buildVictoryPodium(): void {
    const steps = [
      { x: 0, h: 2.2, color: '#FFD633' },
      { x: -2.9, h: 1.4, color: '#CBD5E1' },
      { x: 2.9, h: 0.9, color: '#F4A261' },
    ];
    for (const s of steps) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.38, s.h, 18), createCelMaterial({ color: s.color }));
      m.position.set(s.x, s.h / 2, -0.8);
      m.castShadow = true;
      m.receiveShadow = true;
      addInkOutline(m, 1.05);
      this.podiumGroup.add(m);
    }
    this.podiumGroup.visible = false;
    this.group.add(this.podiumGroup);
  }

  public setPodiumMode(isPodium: boolean): void {
    this.podiumGroup.visible = isPodium;
  }

  public update(dt: number, t: number): void {
    this.beamLeft.rotation.z = -0.62 + Math.sin(t * 0.7) * 0.14;
    this.beamRight.rotation.z = 0.62 - Math.sin(t * 0.7 + 1.1) * 0.14;
    for (const s of this.floatingStars) {
      s.mesh.position.y = s.baseY + Math.sin(t * 1.6 + s.phase) * 0.45;
      s.mesh.rotation.y += dt * 1.4;
    }
  }
}
