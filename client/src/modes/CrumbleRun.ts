import * as THREE from 'three';
import {
  CRUMBLE_DISAPPEAR_DELAY,
  CRUMBLE_FINISH_Z,
  CRUMBLE_KILL_Y,
  CRUMBLE_SAFE_PADS,
  CRUMBLE_TILE_SIZE,
  PLAYER_RADIUS,
  generateCrumbleTiles,
  type CrumbleTileDef,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { getCheckerTexture, getHalftonePlatformTexture } from '../engine/TextureGen';

interface CrumbleVisual {
  def: CrumbleTileDef;
  mesh: THREE.Mesh;
  mat: THREE.MeshToonMaterial;
  baseColor: THREE.Color;
  shattered: boolean;
}

export interface CrumblePhysicsResult {
  grounded: boolean;
  groundY: number;
  steppedKey: string | null;
  respawn?: { x: number; y: number; z: number };
  qualified: boolean;
}

export class CrumbleRunArena {
  public readonly group = new THREE.Group();
  private tiles = new Map<string, CrumbleVisual>();
  private onTileShatter?: (pos: THREE.Vector3, color: string) => void;

  constructor(onTileShatter?: (pos: THREE.Vector3, color: string) => void) {
    this.onTileShatter = onTileShatter;

    // Safe checkpoint pads & start/finish
    for (const def of CRUMBLE_SAFE_PADS) {
      const mat =
        def.kind === 'finish'
          ? createCelMaterial({ color: 0xffffff, map: getCheckerTexture('#FFFFFF', '#1A1429', 6, 4) })
          : createCelMaterial({ color: 0xffffff, map: getHalftonePlatformTexture(def.color) });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), mat);
      mesh.position.set(def.x, def.y, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.018);
      this.group.add(mesh);
    }

    // Finish arch
    const z = CRUMBLE_FINISH_Z - 2.0;
    const pillarMat = createCelMaterial({ color: '#06D6A0' });
    const goldMat = createCelMaterial({ color: '#FFE156' });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.2, 12), pillarMat);
      p.position.set(side * 7.8, 5.5, z);
      addInkOutline(p, 1.07);
      this.group.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.0, 0.9), goldMat);
    banner.position.set(0, 9.6, z);
    addInkOutline(banner, 1.05);
    this.group.add(banner);

    // Collapsing square tiles across 4 long islands!
    const tileGeo = new THREE.BoxGeometry(CRUMBLE_TILE_SIZE - 0.16, 0.42, CRUMBLE_TILE_SIZE - 0.16);
    for (const def of generateCrumbleTiles()) {
      const mat = createCelMaterial({ color: def.color });
      const mesh = new THREE.Mesh(tileGeo, mat);
      mesh.position.set(def.x, def.y - 0.21, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.045);
      this.group.add(mesh);
      this.tiles.set(def.key, {
        def,
        mesh,
        mat,
        baseColor: new THREE.Color(def.color),
        shattered: false,
      });
    }
  }

  public update(roundTime: number, brokenHexes: Record<string, number>): void {
    for (const [key, tile] of this.tiles) {
      const brokenAt = brokenHexes[key];
      if (brokenAt === undefined) {
        tile.mesh.visible = true;
        tile.mesh.scale.set(1, 1, 1);
        tile.mesh.position.set(tile.def.x, tile.def.y - 0.21, tile.def.z);
        tile.mat.color.copy(tile.baseColor);
        tile.mat.emissive.setHex(0x000000);
        tile.shattered = false;
        continue;
      }

      const elapsed = roundTime - brokenAt;
      if (elapsed >= CRUMBLE_DISAPPEAR_DELAY) {
        if (!tile.shattered) {
          tile.shattered = true;
          this.onTileShatter?.(new THREE.Vector3(tile.def.x, tile.def.y, tile.def.z), `#${tile.baseColor.getHexString()}`);
        }
        tile.mesh.visible = false;
      } else {
        tile.mesh.visible = true;
        const p = Math.max(0, elapsed / CRUMBLE_DISAPPEAR_DELAY);
        const flash = Math.sin(elapsed * 38) > 0 ? 1 : 0;
        tile.mat.color.copy(tile.baseColor).lerp(new THREE.Color('#FFFFFF'), flash * 0.72);
        const shake = 0.1 * p;
        tile.mesh.position.set(
          tile.def.x + (Math.random() - 0.5) * shake,
          tile.def.y - 0.21 - p * 0.22,
          tile.def.z + (Math.random() - 0.5) * shake
        );
      }
    }
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    roundTime: number,
    brokenHexes: Record<string, number>,
    isPlaying: boolean
  ): CrumblePhysicsResult {
    let grounded = false;
    let groundY = -50;
    let steppedKey: string | null = null;

    // Safe checkpoint pads
    for (const pad of CRUMBLE_SAFE_PADS) {
      const topY = pad.y + pad.h / 2;
      if (Math.abs(pos.x - pad.x) <= pad.w / 2 + PLAYER_RADIUS * 0.7 && Math.abs(pos.z - pad.z) <= pad.d / 2 + PLAYER_RADIUS * 0.7) {
        if (topY <= pos.y + 0.35 && topY > groundY) groundY = topY;
        if (pos.y <= topY + 0.24 && pos.y >= topY - 1.1 && vel.y <= 0.1) {
          pos.y = topY;
          vel.y = 0;
          grounded = true;
        }
      }
    }

    // Collapsing tiles
    const half = CRUMBLE_TILE_SIZE / 2 + PLAYER_RADIUS * 0.45;
    for (const [key, tile] of this.tiles) {
      const brokenAt = brokenHexes[key];
      if (brokenAt !== undefined && roundTime - brokenAt >= CRUMBLE_DISAPPEAR_DELAY) continue;
      if (Math.abs(pos.x - tile.def.x) <= half && Math.abs(pos.z - tile.def.z) <= half) {
        if (tile.def.y <= pos.y + 0.35 && tile.def.y > groundY) groundY = tile.def.y;
        if (pos.y <= tile.def.y + 0.25 && pos.y >= tile.def.y - 1.1 && vel.y <= 0.1) {
          pos.y = tile.def.y;
          vel.y = 0;
          grounded = true;
          if (isPlaying) steppedKey = key;
        }
      }
    }

    let respawn: CrumblePhysicsResult['respawn'];
    if (isPlaying && pos.y < CRUMBLE_KILL_Y) {
      // Respawn at last reached safe pad!
      let cp = CRUMBLE_SAFE_PADS[0];
      for (const p of CRUMBLE_SAFE_PADS) {
        if (p.kind !== 'finish' && pos.z <= p.z + 2) cp = p;
      }
      respawn = { x: (Math.random() - 0.5) * 6, y: cp.y + cp.h / 2 + 2.2, z: cp.z };
    }

    return {
      grounded,
      groundY,
      steppedKey,
      respawn,
      qualified: isPlaying && pos.z <= CRUMBLE_FINISH_Z && pos.y >= 0.8,
    };
  }
}
