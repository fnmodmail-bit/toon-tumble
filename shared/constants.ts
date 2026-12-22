import type { CostumeType, GameMode, PatternType } from './types.js';

export interface BeanPalette {
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  face: string;
}

// Curated Nintendo / Splatoon / Fall Guys vibrant cel-shaded palettes
export const BEAN_PALETTES: BeanPalette[] = [
  { name: 'Mercan', primary: '#FF4B6E', secondary: '#FFE156', accent: '#FFFFFF', face: '#FFF6EB' },
  { name: 'Turkuaz', primary: '#00D2C6', secondary: '#FF5E7E', accent: '#FFF3B0', face: '#F5FFFE' },
  { name: 'Mango', primary: '#FFB703', secondary: '#FB5607', accent: '#FFFFFF', face: '#FFFBEB' },
  { name: 'Üzüm', primary: '#8338EC', secondary: '#00F5D4', accent: '#FFE66D', face: '#F8F2FF' },
  { name: 'Fıstık', primary: '#52E052', secondary: '#FF9F1C', accent: '#FFFFFF', face: '#F4FFF4' },
  { name: 'Gök', primary: '#2EC4FF', secondary: '#FFDE59', accent: '#FFFFFF', face: '#F0FAFF' },
  { name: 'Şeker', primary: '#FF66C4', secondary: '#7BF1A8', accent: '#FFFFFF', face: '#FFF2FA' },
  { name: 'Mandalin', primary: '#FF6B35', secondary: '#2EC4B6', accent: '#FFF8E7', face: '#FFF5F0' },
  { name: 'Kraliyet', primary: '#3A86FF', secondary: '#FFBE0B', accent: '#FFFFFF', face: '#F2F7FF' },
  { name: 'Gece', primary: '#2B2D42', secondary: '#00F5D4', accent: '#FF4D6D', face: '#EDF2F4' },
];

export const COSTUME_OPTIONS: { id: CostumeType; label: string; tag: string }[] = [
  { id: 'none', label: 'Klasik', tag: 'Sade' },
  { id: 'vampire', label: 'Vampir', tag: 'Pelerin + Diş' },
  { id: 'knight', label: 'Şövalye', tag: 'Miğfer + Zırh' },
  { id: 'pirate', label: 'Korsan', tag: 'Şapka + Bant' },
  { id: 'astronaut', label: 'Astronot', tag: 'Kask + Jetpack' },
  { id: 'wizard', label: 'Büyücü', tag: 'Şapka + Atkı' },
  { id: 'cat', label: 'Kedi', tag: 'Kulak + Kuyruk' },
  { id: 'king', label: 'Kral', tag: 'Taç + Pelerin' },
  { id: 'cyber', label: 'Siber', tag: 'Vizör + Ünite' },
];

export const PATTERN_OPTIONS: { id: PatternType; label: string }[] = [
  { id: 'solid', label: 'Düz' },
  { id: 'stripes', label: 'Çizgili' },
  { id: 'spots', label: 'Benekli' },
  { id: 'star', label: 'Yıldızlı' },
];

export const MODE_INFO: Record<GameMode, { title: string; subtitle: string; badge: string; color: string }> = {
  race: {
    title: 'ENGELLİ KOŞU',
    subtitle: 'Dönen çubukları, sarkaçları ve bantları aş — bitiş çizgisine ilk sen ulaş!',
    badge: 'YARIŞ',
    color: '#FF4B6E',
  },
  doors: {
    title: 'KAPI KAOSU',
    subtitle: 'Kırılabilir kapıları bulup parçala, kilitli kapılara çarpma — bitişe ilk sen koş!',
    badge: 'YARIŞ',
    color: '#FF6B35',
  },
  tiptoe: {
    title: 'DOĞRU YOL',
    subtitle: 'Gizli güvenli yolu keşfet! Sahte karolar anında kırılır, gerçekler parlar!',
    badge: 'ZEKA + YARIŞ',
    color: '#8338EC',
  },
  spin: {
    title: 'DÖNEN ÇUBUK',
    subtitle: 'Hızlanan çubukların üzerinden zıpla, darbelere dikkat et — düşmeyen kazanır!',
    badge: 'HAYATTA KALMA',
    color: '#FFB703',
  },
  hex: {
    title: 'ALTIGEN DÜŞÜŞ',
    subtitle: 'Bastığın altıgenler anında çatlayıp düşer! En son ayakta kalan tacı kapar!',
    badge: 'FİNAL',
    color: '#00D2C6',
  },
};

export const ALL_MODES: GameMode[] = ['race', 'doors', 'tiptoe', 'spin', 'hex'];

// ==================== PHYSICS CONSTANTS ====================
export const PLAYER_RADIUS = 0.52;
export const PLAYER_HEIGHT = 1.45;
export const GRAVITY = -28;
export const MOVE_SPEED = 9.4;
export const JUMP_VELOCITY = 11.4;
export const DIVE_SPEED = 14.2;
export const DIVE_UP_VELOCITY = 4.6;

// ==================== SEEDED PRNG ====================
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ==================== RACE ARENA LAYOUT ====================
export interface BoxPlatformDef {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  stripeColor?: string;
  kind?: 'normal' | 'conveyor' | 'finish' | 'start' | 'checkpoint' | 'moving';
  conveyorVx?: number;
  conveyorVz?: number;
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface SweeperDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  barRadius: number;
  speed: number;
  phase: number;
  color: string;
}

export interface BumperDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  force: number;
  color: string;
}

export interface PendulumDef {
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  length: number;
  bobRadius: number;
  maxAngle: number;
  speed: number;
  phase: number;
  color: string;
}

export const RACE_PLATFORMS: BoxPlatformDef[] = [
  { id: 'start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#4CC9F0', stripeColor: '#FFFFFF', kind: 'start' },
  { id: 'conv_l', x: -5.2, y: 0, z: -13, w: 6.2, h: 1.4, d: 18, color: '#FF595E', kind: 'conveyor', conveyorVx: 0, conveyorVz: 4.5 },
  { id: 'conv_r', x: 5.2, y: 0, z: -13, w: 6.2, h: 1.4, d: 18, color: '#06D6A0', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.2 },
  { id: 'deck_1', x: 0, y: 0.4, z: -33, w: 18, h: 1.5, d: 20, color: '#FFD166', stripeColor: '#FF9F1C', kind: 'checkpoint' },
  { id: 'mov_1', x: 0, y: 0.8, z: -47.5, w: 6.5, h: 1.2, d: 6.5, color: '#8338EC', kind: 'moving', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.45, movePhase: 0 },
  { id: 'mov_2', x: 0, y: 1.2, z: -55.5, w: 6.5, h: 1.2, d: 6.5, color: '#FF006E', kind: 'moving', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.55, movePhase: Math.PI },
  { id: 'deck_2', x: 0, y: 1.4, z: -76, w: 16, h: 1.5, d: 32, color: '#00D2C6', stripeColor: '#FFFFFF', kind: 'checkpoint' },
  { id: 'bridge_l', x: -4.2, y: 1.8, z: -98, w: 4.6, h: 1.2, d: 12, color: '#FF9F1C', kind: 'conveyor', conveyorVx: 0, conveyorVz: -3.2 },
  { id: 'bridge_r', x: 4.2, y: 1.8, z: -98, w: 4.6, h: 1.2, d: 12, color: '#FF9F1C', kind: 'conveyor', conveyorVx: 0, conveyorVz: -3.2 },
  { id: 'finish', x: 0, y: 2.0, z: -112, w: 18, h: 1.6, d: 14, color: '#FFE156', stripeColor: '#1B1B2F', kind: 'finish' },
];

export const RACE_BUMPERS: BumperDef[] = [
  { x: -4.5, y: 1.15, z: -29, radius: 1.35, height: 1.8, force: 16, color: '#FF4B6E' },
  { x: 4.5, y: 1.15, z: -29, radius: 1.35, height: 1.8, force: 16, color: '#FF4B6E' },
  { x: 0, y: 1.15, z: -34, radius: 1.65, height: 2.0, force: 18, color: '#8338EC' },
  { x: -4.2, y: 1.15, z: -38.5, radius: 1.35, height: 1.8, force: 16, color: '#00D2C6' },
  { x: 4.2, y: 1.15, z: -38.5, radius: 1.35, height: 1.8, force: 16, color: '#00D2C6' },
];

export const RACE_SWEEPERS: SweeperDef[] = [
  { x: 0, y: 2.65, z: -68, radius: 6.8, barRadius: 0.42, speed: 1.85, phase: 0, color: '#FF4B6E' },
  { x: 0, y: 2.65, z: -83, radius: 6.8, barRadius: 0.42, speed: -2.05, phase: 1.2, color: '#FFB703' },
];

export const RACE_PENDULUMS: PendulumDef[] = [
  { pivotX: 0, pivotY: 11.5, pivotZ: -75.5, length: 8.2, bobRadius: 1.45, maxAngle: 0.92, speed: 2.1, phase: 0, color: '#FF006E' },
  { pivotX: 0, pivotY: 11.5, pivotZ: -98, length: 7.8, bobRadius: 1.35, maxAngle: 0.95, speed: 2.35, phase: Math.PI * 0.5, color: '#8338EC' },
];

export const RACE_FINISH_Z = -106.5;
export const RACE_KILL_Y = -12;

export const RACE_CHECKPOINTS = [
  { z: 4, y: 1.2 },
  { z: -25, y: 1.8 },
  { z: -62, y: 2.8 },
];

// ==================== DOOR DASH (KAPI KAOSU) LAYOUT ====================
export const DOORS_TRACK_WIDTH = 20;
export const DOORS_FINISH_Z = -96;
export const DOORS_KILL_Y = -12;

export interface DoorWallRow {
  row: number;
  z: number;
  doors: { key: string; col: number; x: number; w: number; breakable: boolean }[];
}

export function generateDoorRows(seed: number): DoorWallRow[] {
  const rng = mulberry32(seed || 12345);
  const rowConfigs = [
    { z: -14, count: 5, breakableCount: 3 },
    { z: -31, count: 5, breakableCount: 2 },
    { z: -48, count: 4, breakableCount: 2 },
    { z: -65, count: 4, breakableCount: 2 },
    { z: -82, count: 3, breakableCount: 1 },
  ];

  return rowConfigs.map((cfg, rowIdx) => {
    const indices = Array.from({ length: cfg.count }, (_, i) => i);
    // Shuffle
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const breakSet = new Set(indices.slice(0, cfg.breakableCount));
    const doorW = (DOORS_TRACK_WIDTH - 1.6) / cfg.count;
    const startX = -((cfg.count - 1) * doorW) / 2;

    const doors = Array.from({ length: cfg.count }, (_, col) => ({
      key: `${rowIdx}:${col}`,
      col,
      x: startX + col * doorW,
      w: doorW - 0.35,
      breakable: breakSet.has(col),
    }));
    return { row: rowIdx, z: cfg.z, doors };
  });
}

// ==================== TIP TOE (DOĞRU YOL) LAYOUT ====================
export const TIPTOE_COLS = 7;
export const TIPTOE_ROWS = 11;
export const TIPTOE_TILE_SIZE = 2.65;
export const TIPTOE_START_Z = -6;
export const TIPTOE_FINISH_Z = TIPTOE_START_Z - TIPTOE_ROWS * TIPTOE_TILE_SIZE - 1.5;
export const TIPTOE_KILL_Y = -10;

export interface TipToeTileDef {
  key: string;
  row: number;
  col: number;
  x: number;
  z: number;
  isReal: boolean;
}

export function generateTipToeGrid(seed: number): TipToeTileDef[] {
  const rng = mulberry32((seed || 98765) + 77);
  const realSet = new Set<string>();

  // Carve a guaranteed connected winding path from row 0 to row TIPTOE_ROWS - 1
  let col = Math.floor(rng() * (TIPTOE_COLS - 2)) + 1;
  realSet.add(`0:${col}`);
  for (let row = 0; row < TIPTOE_ROWS; row++) {
    realSet.add(`${row}:${col}`);
    // Optional sideways jog (1-2 steps)
    if (row > 0 && row < TIPTOE_ROWS - 1 && rng() < 0.62) {
      const dir = rng() < 0.5 ? -1 : 1;
      const steps = rng() < 0.45 ? 2 : 1;
      for (let s = 0; s < steps; s++) {
        const nextCol = Math.max(0, Math.min(TIPTOE_COLS - 1, col + dir));
        if (nextCol !== col) {
          col = nextCol;
          realSet.add(`${row}:${col}`);
        }
      }
    }
    if (row + 1 < TIPTOE_ROWS) {
      realSet.add(`${row + 1}:${col}`);
    }
  }

  const tiles: TipToeTileDef[] = [];
  const halfCols = (TIPTOE_COLS - 1) / 2;
  for (let row = 0; row < TIPTOE_ROWS; row++) {
    for (let c = 0; c < TIPTOE_COLS; c++) {
      const key = `${row}:${c}`;
      tiles.push({
        key,
        row,
        col: c,
        x: (c - halfCols) * TIPTOE_TILE_SIZE,
        z: TIPTOE_START_Z - (row + 0.5) * TIPTOE_TILE_SIZE,
        isReal: realSet.has(key),
      });
    }
  }
  return tiles;
}

// ==================== HEX DROP ARENA LAYOUT ====================
export const HEX_LAYERS = 4;
export const HEX_GRID_RADIUS = 4;
export const HEX_TILE_RADIUS = 1.48;
export const HEX_TILE_GAP = 1.07;
export const HEX_LAYER_HEIGHT = 6.2;
export const HEX_DISAPPEAR_DELAY = 0.68;
export const HEX_KILL_Y = -8;
export const HEX_LAYER_COLORS = ['#FF4B6E', '#FFB703', '#00D2C6', '#8338EC'];

export interface HexTileCoord {
  key: string;
  layer: number;
  q: number;
  r: number;
  x: number;
  y: number;
  z: number;
}

export function generateHexTiles(): HexTileCoord[] {
  const tiles: HexTileCoord[] = [];
  const size = HEX_TILE_RADIUS * HEX_TILE_GAP;
  for (let layer = 0; layer < HEX_LAYERS; layer++) {
    const y = (HEX_LAYERS - 1 - layer) * HEX_LAYER_HEIGHT;
    for (let q = -HEX_GRID_RADIUS; q <= HEX_GRID_RADIUS; q++) {
      const r1 = Math.max(-HEX_GRID_RADIUS, -q - HEX_GRID_RADIUS);
      const r2 = Math.min(HEX_GRID_RADIUS, -q + HEX_GRID_RADIUS);
      for (let r = r1; r <= r2; r++) {
        const x = size * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
        const z = size * (1.5 * r);
        tiles.push({
          key: `${layer}:${q}:${r}`,
          layer,
          q,
          r,
          x,
          y,
          z,
        });
      }
    }
  }
  return tiles;
}

// ==================== SPIN SURVIVAL ARENA LAYOUT ====================
export const SPIN_INNER_RADIUS = 2.6;
export const SPIN_OUTER_RADIUS = 11.8;
export const SPIN_FLOOR_Y = 0;
export const SPIN_KILL_Y = -9;

export function getSpinAngles(roundTime: number): { lowerAngle: number; upperAngle: number; lowerSpeed: number } {
  const t = Math.max(0, roundTime);
  const cappedT = Math.min(t, 45);
  const extraT = Math.max(0, t - 45);
  const lowerAngle = 1.15 * cappedT + 0.0225 * cappedT * cappedT + (1.15 + 0.045 * 45) * extraT;
  const lowerSpeed = 1.15 + 0.045 * cappedT;
  const upperAngle = -0.78 * t - 0.008 * cappedT * cappedT;
  return { lowerAngle, upperAngle, lowerSpeed };
}
