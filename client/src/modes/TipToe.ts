import * as THREE from 'three';
import {
  PLAYER_RADIUS,
  TIPTOE_COLS,
  TIPTOE_FINISH_Z,
  TIPTOE_KILL_Y,
  TIPTOE_MID_ROW,
  TIPTOE_START_Z,
  TIPTOE_TILE_SIZE,
  generateTipToeGrid,
  type TipToeTileDef,
} from '@shared/constants';
import { addInkOutline, createCelMaterial } from '../engine/CelRenderer';
import { getCheckerTexture, getHalftonePlatformTexture } from '../engine/TextureGen';

interface TipToeVisual {
  def: TipToeTileDef;
  mesh: THREE.Mesh;
  mat: THREE.MeshToonMaterial;
  shattered: boolean;
}

export interface TipToePhysicsResult {
  grounded: boolean;
  groundY: number;
  revealedKey?: string;
  revealedIsReal?: boolean;
  revealedPos?: THREE.Vector3;
  respawn?: { x: number; y: number; z: number };
  qualified: boolean;
}

export class TipToeArena {
  public readonly group = new THREE.Group();
  private tiles = new Map<string, TipToeVisual>();
  private onFakeBreak?: (pos: THREE.Vector3) => void;

  constructor(seed: number, onFakeBreak?: (pos: THREE.Vector3) => void) {
    this.onFakeBreak = onFakeBreak;
    const gridWidth = TIPTOE_COLS * TIPTOE_TILE_SIZE;

    // Start platform
    const startPad = new THREE.Mesh(
      new THREE.BoxGeometry(gridWidth + 1.5, 1.5, 11),
      createCelMaterial({ color: '#FFFFFF', map: getHalftonePlatformTexture('#4CC9F0') })
    );
    startPad.position.set(0, -0.75, TIPTOE_START_Z + 5.7);
    startPad.receiveShadow = true;
    addInkOutline(startPad, 1.02);
    this.group.add(startPad);

    // Finish platform
    const finishPad = new THREE.Mesh(
      new THREE.BoxGeometry(gridWidth + 1.5, 1.5, 11),
      createCelMaterial({ color: '#FFFFFF', map: getCheckerTexture('#FFFFFF', '#1A1429', 6, 3) })
    );
    finishPad.position.set(0, -0.75, TIPTOE_FINISH_Z - 4.2);
    finishPad.receiveShadow = true;
    addInkOutline(finishPad, 1.02);
    this.group.add(finishPad);

    // Finish arch
    const pillarMat = createCelMaterial({ color: '#8338EC' });
    const goldMat = createCelMaterial({ color: '#FFE156' });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.78, 7.6, 12), pillarMat);
      p.position.set(side * (gridWidth / 2), 3.8, TIPTOE_FINISH_Z - 2.2);
      addInkOutline(p, 1.07);
      this.group.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(gridWidth + 1.5, 1.8, 0.8), goldMat);
    banner.position.set(0, 7.6, TIPTOE_FINISH_Z - 2.2);
    addInkOutline(banner, 1.05);
    this.group.add(banner);

    // Mystery tiles grid (with glowing cyan midway checkpoint row!)
    const tileGeo = new THREE.BoxGeometry(TIPTOE_TILE_SIZE - 0.18, 0.42, TIPTOE_TILE_SIZE - 0.18);
    const defs = generateTipToeGrid(seed);
    for (const def of defs) {
      const mat = createCelMaterial({ color: def.isCheckpoint ? '#4CC9F0' : '#FFE156' });
      const mesh = new THREE.Mesh(tileGeo, mat);
      mesh.position.set(def.x, -0.21, def.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      addInkOutline(mesh, 1.045);
      this.group.add(mesh);

      this.tiles.set(def.key, { def, mesh, mat, shattered: false });
    }
  }

  public update(revealedTiles: Record<string, number>): void {
    for (const [key, tile] of this.tiles) {
      if (tile.def.isCheckpoint) {
        tile.mesh.visible = true;
        tile.mat.color.set('#4CC9F0');
        continue;
      }
      const revealed = revealedTiles[key] !== undefined;
      if (!revealed) {
        tile.mesh.visible = true;
        tile.mat.color.set('#FFE156');
        tile.mat.emissive.setHex(0x000000);
        tile.shattered = false;
      } else if (tile.def.isReal) {
        tile.mesh.visible = true;
        tile.mat.color.set('#52E052');
        tile.mat.emissive.set('#22C55E');
        tile.mat.emissiveIntensity = 0.28;
      } else {
        if (!tile.shattered) {
          tile.shattered = true;
          this.onFakeBreak?.(new THREE.Vector3(tile.def.x, 0, tile.def.z));
        }
        tile.mesh.visible = false;
      }
    }
  }

  public resolvePlayerPhysics(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    revealedTiles: Record<string, number>
  ): TipToePhysicsResult {
    const gridHalfW = (TIPTOE_COLS * TIPTOE_TILE_SIZE) / 2 + 0.8;
    let grounded = false;
    let groundY = -50;
    let revealedKey: string | undefined;
    let revealedIsReal: boolean | undefined;
    let revealedPos: THREE.Vector3 | undefined;

    // Start pad (slightly overlaps row 0 seam so players never slip through)
    if (Math.abs(pos.x) <= gridHalfW && pos.z >= TIPTOE_START_Z - 0.35 && pos.z <= TIPTOE_START_Z + 11.4) {
      groundY = 0;
      if (pos.y <= 0.22 && pos.y >= -1.1 && vel.y <= 0.1) {
        pos.y = 0;
        vel.y = 0;
        grounded = true;
      }
    }

    // Finish pad
    if (Math.abs(pos.x) <= gridHalfW && pos.z <= TIPTOE_FINISH_Z + 1.8 && pos.z >= TIPTOE_FINISH_Z - 10) {
      groundY = 0;
      if (pos.y <= 0.22 && pos.y >= -1.1 && vel.y <= 0.1) {
        pos.y = 0;
        vel.y = 0;
        grounded = true;
      }
    }

    // Mystery tiles
    const halfTile = TIPTOE_TILE_SIZE / 2 + PLAYER_RADIUS * 0.45;
    for (const [key, tile] of this.tiles) {
      const isRevealed = revealedTiles[key] !== undefined;
      if (isRevealed && !tile.def.isReal) continue; // broken fake tile!

      if (Math.abs(pos.x - tile.def.x) <= halfTile && Math.abs(pos.z - tile.def.z) <= halfTile) {
        if (tile.def.isReal) {
          groundY = 0;
          if (pos.y <= 0.24 && pos.y >= -1.1 && vel.y <= 0.1) {
            pos.y = 0;
            vel.y = 0;
            grounded = true;
            if (!isRevealed) {
              revealedKey = key;
              revealedIsReal = true;
              revealedPos = new THREE.Vector3(tile.def.x, 0, tile.def.z);
            }
          }
        } else if (pos.y <= 0.24 && pos.y >= -0.9 && vel.y <= 0.1) {
          // Stepped on fake tile -> shatter immediately!
          revealedKey = key;
          revealedIsReal = false;
          revealedPos = new THREE.Vector3(tile.def.x, 0, tile.def.z);
        }
      }
    }

    let respawn: TipToePhysicsResult['respawn'];
    if (pos.y < TIPTOE_KILL_Y) {
      const midZ = TIPTOE_START_Z - (TIPTOE_MID_ROW + 0.5) * TIPTOE_TILE_SIZE;
      const reachedMid = pos.z <= midZ + 1.2;
      respawn = {
        x: (Math.random() - 0.5) * 6,
        y: 2.4,
        z: reachedMid ? midZ : TIPTOE_START_Z + 4,
      };
    }

    return {
      grounded,
      groundY,
      revealedKey,
      revealedIsReal,
      revealedPos,
      respawn,
      qualified: pos.z <= TIPTOE_FINISH_Z && pos.y >= -0.5,
    };
  }
}
