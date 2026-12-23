import type { CostumeType, GameMode, PatternType } from './types.js';

export interface BeanPalette {
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  face: string;
}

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
    subtitle: '220 metrelik dev parkur! Kayan bantlar, tamponlar, sarkaçlar ve dar köprüleri aş!',
    badge: 'UZUN YARIŞ',
    color: '#FF4B6E',
  },
  doors: {
    title: 'KAPI KAOSU',
    subtitle: '9 sıra dev kapı duvarı! Kırılabilir kapıları parçala, kilitlilere çarpma!',
    badge: 'UZUN YARIŞ',
    color: '#FF6B35',
  },
  tiptoe: {
    title: 'DOĞRU YOL',
    subtitle: '18 sıralık gizli cam köprü! Sahte karolar kırılır, gerçekler parlar — ortada mola adası var!',
    badge: 'ZEKA + YARIŞ',
    color: '#8338EC',
  },
  climb: {
    title: 'SLİME TIRMANIŞI',
    subtitle: 'Alttan yükselen pembe slime’dan kaç! 5 katlı kuleyi tırmanıp zirveye ulaş!',
    badge: 'TIRMANIŞ',
    color: '#FF2E7E',
  },
  crumble: {
    title: 'ÇÖKEN KÖPRÜ',
    subtitle: 'Bastığın her karo arkandan çöker! Durmadan koş, zıpla ve bitişe uç!',
    badge: 'HIZ + KAOS',
    color: '#06D6A0',
  },
  spin: {
    title: 'DÖNEN ÇUBUK',
    subtitle: 'Hızlanan çubukların üzerinden zıpla, üst barlara dikkat et — düşmeyen kazanır!',
    badge: 'HAYATTA KALMA',
    color: '#FFB703',
  },
  hex: {
    title: 'ALTIGEN DÜŞÜŞ',
    subtitle: 'Bastığın altıgenler anında çatlayıp düşer! En son ayakta kalan tacı kapar!',
    badge: 'FİNAL',
    color: '#00D2C6',
  },
  ice_race: {
    title: 'BUZUL KAYDIRAĞI',
    subtitle: '210 metrelik kaygan buz pisti! Buz kristalleri, kaydıraklar ve zıplama pedleri!',
    badge: 'BUZ TEMASI',
    color: '#38BDF8',
  },
  volcano: {
    title: 'VOLKAN KAÇIŞI',
    subtitle: 'Kızgın lavların üstünde 200 metrelik volkan parkuru! Ateş sarkaçlarına dikkat!',
    badge: 'VOLKAN TEMASI',
    color: '#FF5400',
  },
  space: {
    title: 'UZAY İSTASYONU',
    subtitle: 'Düşük yerçekiminde dev sıçramalar! Asteroidlerin arasından bitişe uç!',
    badge: 'UZAY TEMASI',
    color: '#7C3AED',
  },
  candy: {
    title: 'ŞEKER DİYARI',
    subtitle: 'Dev donutlar ve süper zıplatan lokum tamponlarla dolu 205 metrelik tatlı kaos!',
    badge: 'ŞEKER TEMASI',
    color: '#FF66C4',
  },
  cyber_run: {
    title: 'SİBER NEON PİST',
    subtitle: 'Gece yarısı turbo hız bantları, neon portallar ve çift lazer çubukları!',
    badge: 'SİBER TEMA',
    color: '#00F5D4',
  },
  jungle: {
    title: 'ANTİK TAPINAK',
    subtitle: 'Palmiyeler ve antik taş sarkaçlar arasında 210 metrelik altın tapınak yarışı!',
    badge: 'ORMAN TEMASI',
    color: '#10B981',
  },
};

export const ALL_MODES: GameMode[] = [
  'race',
  'ice_race',
  'volcano',
  'space',
  'candy',
  'cyber_run',
  'jungle',
  'doors',
  'tiptoe',
  'climb',
  'crumble',
  'spin',
  'hex',
];

// ==================== PHYSICS CONSTANTS ====================
export const PLAYER_RADIUS = 0.52;
export const PLAYER_HEIGHT = 1.45;
export const GRAVITY = -28;
export const MOVE_SPEED = 9.4;
export const JUMP_VELOCITY = 11.4;
export const DIVE_SPEED = 14.2;
export const DIVE_UP_VELOCITY = 4.6;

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

// ==================== 1. LONG OBSTACLE RACE (220m 6-STAGE COURSE!) ====================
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
  // Stage 1: Start & Twin Conveyors
  { id: 'start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#4CC9F0', stripeColor: '#FFFFFF', kind: 'start' },
  { id: 'conv_l', x: -5.2, y: 0, z: -13, w: 6.2, h: 1.4, d: 18, color: '#FF595E', kind: 'conveyor', conveyorVx: 0, conveyorVz: 4.5 },
  { id: 'conv_r', x: 5.2, y: 0, z: -13, w: 6.2, h: 1.4, d: 18, color: '#06D6A0', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.2 },

  // Stage 2: Pinball Bumper Deck
  { id: 'deck_1', x: 0, y: 0.4, z: -33, w: 18, h: 1.5, d: 20, color: '#FFD166', stripeColor: '#FF9F1C', kind: 'checkpoint' },

  // Stage 3: Triple Moving Bridges
  { id: 'mov_1', x: 0, y: 0.8, z: -47.5, w: 6.5, h: 1.2, d: 6.5, color: '#8338EC', kind: 'moving', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.45, movePhase: 0 },
  { id: 'mov_2', x: 0, y: 1.2, z: -55.5, w: 6.5, h: 1.2, d: 6.5, color: '#FF006E', kind: 'moving', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.55, movePhase: Math.PI },
  { id: 'mov_3', x: 0, y: 1.4, z: -63.5, w: 6.8, h: 1.2, d: 6.5, color: '#3A86FF', kind: 'moving', moveAxis: 'x', moveAmp: 4.8, moveSpeed: 1.7, movePhase: Math.PI * 0.5 },

  // Stage 4: Sweeper & Pendulum Gauntlet
  { id: 'deck_2', x: 0, y: 1.6, z: -84, w: 16, h: 1.5, d: 32, color: '#00D2C6', stripeColor: '#FFFFFF', kind: 'checkpoint' },

  // Stage 5: Narrow Twin Balance Beams + Center Express Beam
  { id: 'beam_l', x: -5.5, y: 2.0, z: -112, w: 3.4, h: 1.2, d: 22, color: '#FF66C4', kind: 'normal' },
  { id: 'beam_c', x: 0, y: 2.2, z: -112, w: 2.8, h: 1.2, d: 22, color: '#FFE156', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.5 },
  { id: 'beam_r', x: 5.5, y: 2.0, z: -112, w: 3.4, h: 1.2, d: 22, color: '#FF66C4', kind: 'normal' },

  // Stage 6: Chaos Bumper & Sweeper Plaza
  { id: 'deck_3', x: 0, y: 2.2, z: -138, w: 18, h: 1.5, d: 28, color: '#8338EC', stripeColor: '#00F5D4', kind: 'checkpoint' },

  // Stage 7: Final High-Speed Boost Conveyors & Moving Leap
  { id: 'mov_4', x: 0, y: 2.6, z: -158, w: 7.2, h: 1.2, d: 8, color: '#FF9F1C', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.85, movePhase: 0.7 },
  { id: 'boost_l', x: -4.5, y: 3.0, z: -176, w: 5.2, h: 1.2, d: 24, color: '#06D6A0', kind: 'conveyor', conveyorVx: 0, conveyorVz: -5.5 },
  { id: 'boost_r', x: 4.5, y: 3.0, z: -176, w: 5.2, h: 1.2, d: 24, color: '#06D6A0', kind: 'conveyor', conveyorVx: 0, conveyorVz: -5.5 },

  // Grand Finish Podium!
  { id: 'finish', x: 0, y: 3.2, z: -198, w: 20, h: 1.8, d: 18, color: '#FFE156', stripeColor: '#1B1B2F', kind: 'finish' },
];

export const RACE_BUMPERS: BumperDef[] = [
  { x: -4.5, y: 1.15, z: -29, radius: 1.35, height: 1.8, force: 16, color: '#FF4B6E' },
  { x: 4.5, y: 1.15, z: -29, radius: 1.35, height: 1.8, force: 16, color: '#FF4B6E' },
  { x: 0, y: 1.15, z: -34, radius: 1.65, height: 2.0, force: 18, color: '#8338EC' },
  { x: -4.2, y: 1.15, z: -38.5, radius: 1.35, height: 1.8, force: 16, color: '#00D2C6' },
  { x: 4.2, y: 1.15, z: -38.5, radius: 1.35, height: 1.8, force: 16, color: '#00D2C6' },
  // Plaza 3 bumpers
  { x: -5.0, y: 2.95, z: -131, radius: 1.5, height: 2.0, force: 17, color: '#FF4B6E' },
  { x: 5.0, y: 2.95, z: -131, radius: 1.5, height: 2.0, force: 17, color: '#FF4B6E' },
  { x: 0, y: 2.95, z: -138, radius: 1.75, height: 2.1, force: 19, color: '#FFE156' },
  { x: -4.5, y: 2.95, z: -145, radius: 1.45, height: 2.0, force: 17, color: '#00D2C6' },
  { x: 4.5, y: 2.95, z: -145, radius: 1.45, height: 2.0, force: 17, color: '#00D2C6' },
];

export const RACE_SWEEPERS: SweeperDef[] = [
  { x: 0, y: 2.85, z: -76, radius: 6.8, barRadius: 0.42, speed: 1.85, phase: 0, color: '#FF4B6E' },
  { x: 0, y: 2.85, z: -91, radius: 6.8, barRadius: 0.42, speed: -2.05, phase: 1.2, color: '#FFB703' },
  { x: 0, y: 3.45, z: -138, radius: 7.4, barRadius: 0.42, speed: 2.15, phase: 0.4, color: '#00F5D4' },
];

export const RACE_PENDULUMS: PendulumDef[] = [
  { pivotX: 0, pivotY: 11.7, pivotZ: -83.5, length: 8.2, bobRadius: 1.45, maxAngle: 0.92, speed: 2.1, phase: 0, color: '#FF006E' },
  { pivotX: 0, pivotY: 12.2, pivotZ: -112, length: 8.0, bobRadius: 1.4, maxAngle: 0.96, speed: 2.25, phase: Math.PI * 0.5, color: '#8338EC' },
  { pivotX: 0, pivotY: 13.0, pivotZ: -172, length: 8.0, bobRadius: 1.45, maxAngle: 0.94, speed: 2.4, phase: 1.0, color: '#FF4B6E' },
  { pivotX: 0, pivotY: 13.0, pivotZ: -181, length: 8.0, bobRadius: 1.45, maxAngle: 0.94, speed: -2.3, phase: 2.2, color: '#FFE156' },
];

export const RACE_FINISH_Z = -191;
export const RACE_KILL_Y = -12;

export const RACE_CHECKPOINTS = [
  { z: 4, y: 1.2 },
  { z: -25, y: 1.8 },
  { z: -70, y: 2.9 },
  { z: -127, y: 3.5 },
  { z: -166, y: 4.2 },
];

// ==================== 2. LONG DOOR DASH (9 CHAOTIC GATE ROWS, 175m!) ====================
export const DOORS_TRACK_WIDTH = 20;
export const DOORS_FINISH_Z = -168;
export const DOORS_KILL_Y = -12;

export interface DoorWallRow {
  row: number;
  z: number;
  doors: { key: string; col: number; x: number; w: number; breakable: boolean }[];
}

export function generateDoorRows(seed: number): DoorWallRow[] {
  const rng = mulberry32(seed || 12345);
  const rowConfigs = [
    { z: -14, count: 6, breakableCount: 3 },
    { z: -32, count: 5, breakableCount: 3 },
    { z: -50, count: 5, breakableCount: 2 },
    { z: -68, count: 5, breakableCount: 2 },
    { z: -86, count: 4, breakableCount: 2 },
    { z: -104, count: 4, breakableCount: 2 },
    { z: -122, count: 4, breakableCount: 2 },
    { z: -140, count: 3, breakableCount: 1 },
    { z: -156, count: 3, breakableCount: 1 },
  ];

  return rowConfigs.map((cfg, rowIdx) => {
    const indices = Array.from({ length: cfg.count }, (_, i) => i);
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

// ==================== 3. LONG TIP TOE (18 ROWS + MIDWAY CHECKPOINT ISLAND!) ====================
export const TIPTOE_COLS = 7;
export const TIPTOE_ROWS = 18;
export const TIPTOE_MID_ROW = 9; // Safe checkpoint island right across row 9!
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
  isCheckpoint: boolean;
}

export function generateTipToeGrid(seed: number): TipToeTileDef[] {
  const rng = mulberry32((seed || 98765) + 77);
  const realSet = new Set<string>();

  let col = Math.floor(rng() * (TIPTOE_COLS - 2)) + 1;
  realSet.add(`0:${col}`);
  for (let row = 0; row < TIPTOE_ROWS; row++) {
    if (row === TIPTOE_MID_ROW) {
      // Entire midway row is solid checkpoint bridge!
      for (let c = 0; c < TIPTOE_COLS; c++) realSet.add(`${row}:${c}`);
      col = Math.floor(rng() * (TIPTOE_COLS - 2)) + 1;
      if (row + 1 < TIPTOE_ROWS) realSet.add(`${row + 1}:${col}`);
      continue;
    }
    realSet.add(`${row}:${col}`);
    if (row > 0 && row < TIPTOE_ROWS - 1 && rng() < 0.65) {
      const dir = rng() < 0.5 ? -1 : 1;
      const steps = rng() < 0.48 ? 2 : 1;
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
        isCheckpoint: row === TIPTOE_MID_ROW,
      });
    }
  }
  return tiles;
}

// ==================== 4. NEW MAP: SLIME CLIMB (VERTICAL 5-TIER ASCENDING COURSE!) ====================
export const CLIMB_PLATFORMS: BoxPlatformDef[] = [
  // Tier 1: Base Start Pad + Ascending Step Ramps
  { id: 'c_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 12, color: '#4CC9F0', kind: 'start' },
  { id: 'c_step1', x: 0, y: 1.4, z: -7, w: 14, h: 1.4, d: 10, color: '#FFD166', kind: 'normal' },
  { id: 'c_step2', x: 0, y: 2.8, z: -18, w: 14, h: 1.4, d: 10, color: '#FF9F1C', kind: 'normal' },

  // Tier 2: Moving Bridge Ascent
  { id: 'c_mov1', x: 0, y: 4.2, z: -29, w: 7.5, h: 1.2, d: 7.5, color: '#8338EC', kind: 'moving', moveAxis: 'x', moveAmp: 5.0, moveSpeed: 1.5, movePhase: 0 },
  { id: 'c_tier2', x: 0, y: 5.4, z: -43, w: 16, h: 1.5, d: 18, color: '#06D6A0', kind: 'normal' },

  // Tier 3: Twin Narrow Beams Climb
  { id: 'c_beam_l', x: -4.6, y: 6.8, z: -58, w: 3.6, h: 1.2, d: 12, color: '#FF66C4', kind: 'normal' },
  { id: 'c_beam_r', x: 4.6, y: 6.8, z: -58, w: 3.6, h: 1.2, d: 12, color: '#FF66C4', kind: 'normal' },
  { id: 'c_tier3', x: 0, y: 8.2, z: -74, w: 16, h: 1.5, d: 18, color: '#FFD166', kind: 'normal' },

  // Tier 4: Double Moving Ledge + Conveyor Climb
  { id: 'c_mov2', x: 0, y: 9.6, z: -88, w: 6.8, h: 1.2, d: 7.5, color: '#FF006E', kind: 'moving', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.75, movePhase: 1.1 },
  { id: 'c_conv', x: 0, y: 11.0, z: -104, w: 10, h: 1.4, d: 22, color: '#FF595E', kind: 'conveyor', conveyorVx: 0, conveyorVz: 3.4 },

  // Tier 5: Summit Crown Arena!
  { id: 'c_finish', x: 0, y: 12.2, z: -124, w: 18, h: 1.6, d: 16, color: '#FFE156', kind: 'finish' },
];

export const CLIMB_SWEEPERS: SweeperDef[] = [
  { x: 0, y: 6.65, z: -43, radius: 6.8, barRadius: 0.42, speed: 1.8, phase: 0, color: '#FF4B6E' },
  { x: 0, y: 9.45, z: -74, radius: 6.8, barRadius: 0.42, speed: -2.0, phase: 1.4, color: '#8338EC' },
];

export const CLIMB_BUMPERS: BumperDef[] = [
  { x: -4.2, y: 2.1, z: -7, radius: 1.3, height: 1.8, force: 15, color: '#FF4B6E' },
  { x: 4.2, y: 3.5, z: -18, radius: 1.3, height: 1.8, force: 15, color: '#00D2C6' },
  { x: 0, y: 11.7, z: -102, radius: 1.5, height: 2.0, force: 17, color: '#FFE156' },
];

export const CLIMB_FINISH_Z = -117.5;
export const CLIMB_SLIME_START_Y = -5.5;
export const CLIMB_SLIME_SPEED = 0.27; // rises steadily up the 12m tower!

export function getClimbSlimeY(roundTime: number): number {
  return CLIMB_SLIME_START_Y + Math.max(0, roundTime - 2.0) * CLIMB_SLIME_SPEED;
}

// ==================== 5. NEW MAP: CRUMBLE RUN (165m COLLAPSING-TILE SPRINT!) ====================
export const CRUMBLE_TILE_SIZE = 3.0;
export const CRUMBLE_DISAPPEAR_DELAY = 0.72;
export const CRUMBLE_FINISH_Z = -158;
export const CRUMBLE_KILL_Y = -11;

export interface CrumbleTileDef {
  key: string;
  x: number;
  y: number;
  z: number;
  color: string;
}

export function generateCrumbleTiles(): CrumbleTileDef[] {
  const tiles: CrumbleTileDef[] = [];
  const sections = [
    { startZ: -8, rows: 10, cols: 6, y: 0, color: '#FF4B6E' },
    { startZ: -44, rows: 10, cols: 5, y: 0.5, color: '#FFB703' },
    { startZ: -80, rows: 10, cols: 5, y: 1.0, color: '#00D2C6' },
    { startZ: -116, rows: 11, cols: 4, y: 1.5, color: '#8338EC' },
  ];
  sections.forEach((sec, sIdx) => {
    const halfC = (sec.cols - 1) / 2;
    for (let r = 0; r < sec.rows; r++) {
      for (let c = 0; c < sec.cols; c++) {
        tiles.push({
          key: `cr:${sIdx}:${r}:${c}`,
          x: (c - halfC) * CRUMBLE_TILE_SIZE,
          y: sec.y,
          z: sec.startZ - r * CRUMBLE_TILE_SIZE,
          color: sec.color,
        });
      }
    }
  });
  return tiles;
}

export const CRUMBLE_SAFE_PADS: BoxPlatformDef[] = [
  { id: 'cr_start', x: 0, y: -0.75, z: 2, w: 18, h: 1.5, d: 14, color: '#4CC9F0', kind: 'start' },
  { id: 'cr_pad1', x: 0, y: -0.5, z: -39.5, w: 16, h: 1.5, d: 6.5, color: '#FFE156', kind: 'checkpoint' },
  { id: 'cr_pad2', x: 0, y: 0.0, z: -75.5, w: 16, h: 1.5, d: 6.5, color: '#FFE156', kind: 'checkpoint' },
  { id: 'cr_pad3', x: 0, y: 0.5, z: -111.5, w: 14, h: 1.5, d: 6.5, color: '#FFE156', kind: 'checkpoint' },
  { id: 'cr_finish', x: 0, y: 0.75, z: -162, w: 18, h: 1.6, d: 14, color: '#52E052', kind: 'finish' },
];

// ==================== 6. HEX DROP ARENA LAYOUT ====================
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
        tiles.push({ key: `${layer}:${q}:${r}`, layer, q, r, x, y, z });
      }
    }
  }
  return tiles;
}

// ==================== 7. SPIN SURVIVAL ARENA LAYOUT ====================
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
