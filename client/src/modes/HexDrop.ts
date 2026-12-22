import * as THREE from 'three';
import {
  HEX_DISAPPEAR_DELAY,
  HEX_KILL_Y,
  HEX_LAYER_COLORS,
  HEX_TILE_RADIUS,
  generateHexTiles,
  type HexTileCoord,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';

interface HexVisual {
  coord: HexTileCoord;
  mesh: THREE.Mesh;
  mat: THREE.MeshToonMaterial;
  baseColor: THREE.Color;
  shattered: boolean;
}

export interface HexPhysicsResult {
  grounded: boolean;
  groundY: number;
  steppedKey: string | null;
  eliminated: boolean;
}

export class HexDropArena {
  public readonly group = new THREE.Group();
  private tiles = new Map<string, HexVisual>();
  private slimeMesh: THREE.Mesh;
  private onTileShatter?: (pos: THREE.Vector3, color: string) => void;

  constructor(onTileShatter?: (pos: THREE.Vector3, color: string) => void) {
    this.onTileShatter = onTileShatter;
    const hexGeo = new THREE.CylinderGeometry(HEX_TILE_RADIUS * 0.96, HEX_TILE_RADIUS * 0.92, 0.42, 6);
    const coords = generateHexTiles();

    for (const coord of coords) {
      const colorHex = HEX_LAYER_COLORS[coord.layer % HEX_LAYER_COLORS.length];
      const mat = createCelMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(hexGeo, mat);
      mesh.position.set(coord.x, coord.y - 0.21, coord.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.055);
      this.group.add(mesh);

      this.tiles.set(coord.key, {
        coord,
        mesh,
        mat,
        baseColor: new THREE.Color(colorHex),
        shattered: false,
      });
    }

    // Bubbling cel-shaded slime ocean below
    const slimeGeo = new THREE.CylinderGeometry(42, 42, 1, 32);
    const slimeMat = createCelMaterial({
      color: '#FF4D94',
      emissive: '#FF2A78',
      emissiveIntensity: 0.25,
    });
    this.slimeMesh = new THREE.Mesh(slimeGeo, slimeMat);
    this.slimeMesh.position.y = HEX_KILL_Y - 1.2;
    this.group.add(this.slimeMesh);
  }

  public update(roundTime: number, brokenHexes: Record<string, number>): void {
    this.slimeMesh.position.y = HEX_KILL_Y - 1.2 + Math.sin(roundTime * 2.2) * 0.25;

    for (const [key, tile] of this.tiles) {
      const brokenAt = brokenHexes[key];
      if (brokenAt === undefined) {
        tile.mesh.visible = true;
        tile.mesh.scale.set(1, 1, 1);
        tile.mesh.position.set(tile.coord.x, tile.coord.y - 0.21, tile.coord.z);
        tile.mat.color.copy(tile.baseColor);
        tile.mat.emissive.setHex(0x000000);
        tile.shattered = false;
        continue;
      }

      const elapsed = roundTime - brokenAt;
      if (elapsed >= HEX_DISAPPEAR_DELAY) {
        if (!tile.shattered) {
          tile.shattered = true;
          this.onTileShatter?.(
            new THREE.Vector3(tile.coord.x, tile.coord.y, tile.coord.z),
            `#${tile.baseColor.getHexString()}`
          );
        }
        tile.mesh.visible = false;
      } else {
        tile.mesh.visible = true;
        const p = Math.max(0, elapsed / HEX_DISAPPEAR_DELAY);
        // Flash bright white/coral & shake furiously before disappearing
        const flash = Math.sin(elapsed * 38) > 0 ? 1 : 0;
        tile.mat.color.copy(tile.baseColor).lerp(new THREE.Color('#FFFFFF'), flash * 0.72);
        tile.mat.emissive.setHex(flash ? 0xff4b6e : 0x000000);
        tile.mat.emissiveIntensity = flash * 0.45;
        const shake = 0.09 * p;
        tile.mesh.position.set(
          tile.coord.x + (Math.random() - 0.5) * shake,
          tile.coord.y - 0.21 - p * 0.22,
          tile.coord.z + (Math.random() - 0.5) * shake
        );
        const s = 1 - p * 0.25;
        tile.mesh.scale.set(s, 1, s);
      }
    }
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    roundTime: number,
    brokenHexes: Record<string, number>
  ): HexPhysicsResult {
    let grounded = false;
    let groundY = -50;
    let steppedKey: string | null = null;

    for (const [key, tile] of this.tiles) {
      const brokenAt = brokenHexes[key];
      if (brokenAt !== undefined && roundTime - brokenAt >= HEX_DISAPPEAR_DELAY) continue;

      const dist = Math.hypot(pos.x - tile.coord.x, pos.z - tile.coord.z);
      if (dist <= HEX_TILE_RADIUS * 1.02) {
        if (tile.coord.y <= pos.y + 0.35 && tile.coord.y > groundY) {
          groundY = tile.coord.y;
        }
        if (pos.y <= tile.coord.y + 0.25 && pos.y >= tile.coord.y - 1.1 && vel.y <= 0.1) {
          pos.y = tile.coord.y;
          vel.y = 0;
          grounded = true;
          steppedKey = key;
        }
      }
    }

    return {
      grounded,
      groundY,
      steppedKey,
      eliminated: pos.y < HEX_KILL_Y,
    };
  }
}
