import {
  BEAN_PALETTES,
  CLIMB_FINISH_Z,
  CLIMB_PLATFORMS,
  COSTUME_OPTIONS,
  CRUMBLE_DISAPPEAR_DELAY,
  CRUMBLE_FINISH_Z,
  CRUMBLE_KILL_Y,
  CRUMBLE_SAFE_PADS,
  CRUMBLE_TILE_SIZE,
  DOORS_FINISH_Z,
  DOORS_TRACK_WIDTH,
  GRAVITY,
  HEX_DISAPPEAR_DELAY,
  HEX_KILL_Y,
  HEX_TILE_RADIUS,
  JUMP_VELOCITY,
  MOVE_SPEED,
  PATTERN_OPTIONS,
  RACE_BUMPERS,
  RACE_CHECKPOINTS,
  RACE_FINISH_Z,
  RACE_KILL_Y,
  RACE_PLATFORMS,
  RACE_SWEEPERS,
  SPIN_INNER_RADIUS,
  SPIN_KILL_Y,
  SPIN_OUTER_RADIUS,
  TIPTOE_FINISH_Z,
  TIPTOE_KILL_Y,
  TIPTOE_START_Z,
  TIPTOE_TILE_SIZE,
  generateCrumbleTiles,
  generateDoorRows,
  generateHexTiles,
  generateTipToeGrid,
  getClimbSlimeY,
  getSpinAngles,
  type DoorWallRow,
  type HexTileCoord,
  type TipToeTileDef,
} from '../../shared/constants.js';
import { THEMED_COURSES, isThemedCourseMode, type ThemedCourseDef } from '../../shared/themedMaps.js';
import type { GameMode, PlayerState } from '../../shared/types.js';

const BOT_NAMES = [
  'Pofuduk',
  'Zıpzıp',
  'Tonton',
  'Şimşek',
  'Mochi',
  'Turbo',
  'Puding',
  'Bisküvi',
  'Lokum',
  'Karamel',
  'Fıstık',
  'Gofret',
];

const ALL_HEX_TILES: HexTileCoord[] = generateHexTiles();
const ALL_CRUMBLE_TILES = generateCrumbleTiles();

export interface BotMemory {
  laneBias: number;
  skill: number;
  jumpCooldown: number;
  stunTimer: number;
}

export function createBotPlayer(index: number): { player: PlayerState; mem: BotMemory } {
  const id = `bot_${index}_${Math.random().toString(36).slice(2, 6)}`;
  const name = BOT_NAMES[index % BOT_NAMES.length];
  const colorIndex = Math.floor(Math.random() * BEAN_PALETTES.length);
  const costume = COSTUME_OPTIONS[Math.floor(Math.random() * COSTUME_OPTIONS.length)].id;
  const pattern = PATTERN_OPTIONS[Math.floor(Math.random() * PATTERN_OPTIONS.length)].id;

  const player: PlayerState = {
    id,
    name,
    isBot: true,
    isHost: false,
    cosmetics: { colorIndex, costume, pattern },
    x: 0,
    y: 1,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rotY: Math.PI,
    anim: 'idle',
    qualified: false,
    eliminated: false,
    finishTime: null,
    score: 0,
    roundsWon: 0,
    emoteTime: 0,
  };

  const mem: BotMemory = {
    laneBias: (Math.random() - 0.5) * 6,
    skill: 0.72 + Math.random() * 0.25,
    jumpCooldown: 0,
    stunTimer: 0,
  };

  return { player, mem };
}

export interface BotWorldHooks {
  roundSeed: number;
  brokenHexes: Record<string, number>;
  smashedDoors: Record<string, number>;
  revealedTiles: Record<string, number>;
  onHexStep: (key: string) => void;
  onDoorSmash: (key: string) => void;
  onTipToeReveal: (key: string) => void;
  onQualify: (bot: PlayerState) => void;
  onEliminate: (bot: PlayerState) => void;
}

export function stepBotAI(
  bot: PlayerState,
  mem: BotMemory,
  mode: GameMode,
  dt: number,
  roundTime: number,
  hooks: BotWorldHooks
): void {
  if (bot.qualified || bot.eliminated) {
    bot.anim = bot.qualified ? 'celebrate' : 'idle';
    return;
  }

  mem.jumpCooldown = Math.max(0, mem.jumpCooldown - dt);
  mem.stunTimer = Math.max(0, mem.stunTimer - dt);

  if (mode === 'race') {
    stepRaceBot(bot, mem, dt, roundTime, hooks.onQualify);
  } else if (isThemedCourseMode(mode)) {
    stepThemedBot(bot, mem, THEMED_COURSES[mode], dt, roundTime, hooks.onQualify);
  } else if (mode === 'doors') {
    stepDoorsBot(bot, mem, dt, hooks);
  } else if (mode === 'tiptoe') {
    stepTipToeBot(bot, mem, dt, hooks);
  } else if (mode === 'climb') {
    stepClimbBot(bot, mem, dt, roundTime, hooks);
  } else if (mode === 'crumble') {
    stepCrumbleBot(bot, mem, dt, roundTime, hooks);
  } else if (mode === 'hex') {
    stepHexBot(bot, mem, dt, roundTime, hooks.brokenHexes, hooks.onHexStep, hooks.onEliminate);
  } else if (mode === 'spin') {
    stepSpinBot(bot, mem, dt, roundTime, hooks.onEliminate);
  }
}

const doorCache = new Map<number, DoorWallRow[]>();
function getCachedDoors(seed: number): DoorWallRow[] {
  let rows = doorCache.get(seed);
  if (!rows) {
    rows = generateDoorRows(seed);
    if (doorCache.size > 20) doorCache.clear();
    doorCache.set(seed, rows);
  }
  return rows;
}

const tipToeCache = new Map<number, TipToeTileDef[]>();
function getCachedTipToe(seed: number): TipToeTileDef[] {
  let grid = tipToeCache.get(seed);
  if (!grid) {
    grid = generateTipToeGrid(seed);
    if (tipToeCache.size > 20) tipToeCache.clear();
    tipToeCache.set(seed, grid);
  }
  return grid;
}

function stepDoorsBot(bot: PlayerState, mem: BotMemory, dt: number, hooks: BotWorldHooks): void {
  const rows = getCachedDoors(hooks.roundSeed);
  // Find next upcoming row
  let targetX = mem.laneBias;
  const nextRow = rows.find((r) => r.z < bot.z - 0.5);
  if (nextRow) {
    // If any door in this row is already smashed, head straight for it!
    const openDoor = nextRow.doors.find((d) => hooks.smashedDoors[d.key] !== undefined);
    if (openDoor) {
      targetX = openDoor.x;
    } else {
      // Otherwise pick a door biased by lane (sometimes guesses wrong like real players!)
      const idx = Math.abs(Math.round(mem.laneBias + nextRow.row)) % nextRow.doors.length;
      targetX = nextRow.doors[idx].x;
    }
  }

  const speed = MOVE_SPEED * (0.78 + mem.skill * 0.2);
  if (mem.stunTimer <= 0) {
    const dx = targetX - bot.x;
    bot.vx += (Math.max(-1, Math.min(1, dx * 0.7)) * speed - bot.vx) * Math.min(1, dt * 7);
    bot.vz += (-speed - bot.vz) * Math.min(1, dt * 7);
  } else {
    bot.vx *= Math.exp(-3 * dt);
    bot.vz *= Math.exp(-3 * dt);
  }

  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  const maxX = DOORS_TRACK_WIDTH / 2 - 0.8;
  bot.x = Math.max(-maxX, Math.min(maxX, bot.x));
  if (bot.y <= 0) {
    bot.y = 0;
    bot.vy = 0;
  }

  // Door wall check
  for (const row of rows) {
    if (Math.abs(bot.z - row.z) < 1.1) {
      for (const d of row.doors) {
        if (Math.abs(bot.x - d.x) <= d.w / 2 + 0.15) {
          if (hooks.smashedDoors[d.key] !== undefined) break;
          if (d.breakable) {
            hooks.onDoorSmash(d.key);
          } else {
            bot.z = row.z + 1.25;
            bot.vz = 7.5;
            bot.vy = 3.8;
            mem.stunTimer = 0.45;
            mem.laneBias = -mem.laneBias + (Math.random() - 0.5) * 4;
          }
          break;
        }
      }
    }
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.5) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = mem.stunTimer > 0 ? 'ragdoll' : hSpeed > 0.8 ? 'run' : 'idle';

  if (bot.z <= DOORS_FINISH_Z) {
    hooks.onQualify(bot);
  }
}

function stepTipToeBot(bot: PlayerState, mem: BotMemory, dt: number, hooks: BotWorldHooks): void {
  const grid = getCachedTipToe(hooks.roundSeed);

  // Target furthest revealed real tile, or test an unrevealed tile one row ahead
  let targetX = mem.laneBias * 0.4;
  let targetZ = TIPTOE_FINISH_Z - 3;

  const currentRow = Math.floor((TIPTOE_START_Z - bot.z) / TIPTOE_TILE_SIZE);
  const nextRow = Math.max(0, currentRow + 1);
  const candidates = grid.filter((t) => t.row === nextRow && (hooks.revealedTiles[t.key] === undefined || t.isReal));

  if (candidates.length > 0) {
    const knownReal = candidates.find((t) => hooks.revealedTiles[t.key] !== undefined && t.isReal);
    if (knownReal) {
      targetX = knownReal.x;
      targetZ = knownReal.z;
    } else {
      // Cautiously pick closest candidate (bots with higher skill slightly favor real path)
      const sorted = [...candidates].sort((a, b) => Math.abs(a.x - bot.x) - Math.abs(b.x - bot.x));
      const pick = Math.random() < mem.skill * 0.55 ? (candidates.find((t) => t.isReal) ?? sorted[0]) : sorted[0];
      targetX = pick.x;
      targetZ = pick.z;
    }
  }

  const speed = MOVE_SPEED * (0.62 + mem.skill * 0.22);
  const dx = targetX - bot.x;
  const dz = targetZ - bot.z;
  const dist = Math.hypot(dx, dz) || 1;
  bot.vx += ((dx / dist) * speed - bot.vx) * Math.min(1, dt * 6);
  bot.vz += ((dz / dist) * speed - bot.vz) * Math.min(1, dt * 6);

  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  if (bot.z >= TIPTOE_START_Z - 0.1 || bot.z <= TIPTOE_FINISH_Z + 1.4) {
    if (bot.y <= 0.1 && bot.y >= -1.2) {
      bot.y = 0;
      bot.vy = 0;
      grounded = true;
    }
  } else {
    for (const t of grid) {
      const rev = hooks.revealedTiles[t.key] !== undefined;
      if (rev && !t.isReal) continue;
      if (Math.abs(bot.x - t.x) <= TIPTOE_TILE_SIZE * 0.55 && Math.abs(bot.z - t.z) <= TIPTOE_TILE_SIZE * 0.55) {
        if (t.isReal && bot.y <= 0.2 && bot.y >= -1.1 && bot.vy <= 0) {
          bot.y = 0;
          bot.vy = 0;
          grounded = true;
          if (!rev) hooks.onTipToeReveal(t.key);
        } else if (!t.isReal && bot.y <= 0.2 && bot.y >= -0.8) {
          hooks.onTipToeReveal(t.key);
        }
        break;
      }
    }
  }

  if (bot.y < TIPTOE_KILL_Y) {
    bot.x = (Math.random() - 0.5) * 6;
    bot.y = 2.2;
    bot.z = TIPTOE_START_Z + 4;
    bot.vx = 0;
    bot.vy = 0;
    bot.vz = 0;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.4) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';

  if (bot.z <= TIPTOE_FINISH_Z && bot.y >= -0.5) {
    hooks.onQualify(bot);
  }
}

function stepClimbBot(bot: PlayerState, mem: BotMemory, dt: number, roundTime: number, hooks: BotWorldHooks): void {
  let targetX = mem.laneBias * 0.5;
  let wantJump = false;
  if (bot.z < -21 && bot.z > -36) {
    const m1 = CLIMB_PLATFORMS.find((p) => p.id === 'c_mov1')!;
    targetX = Math.sin(roundTime * (m1.moveSpeed ?? 1) + (m1.movePhase ?? 0)) * (m1.moveAmp ?? 0);
    if (bot.z < -22 && bot.z > -26) wantJump = true;
  } else if (bot.z < -50 && bot.z > -66) {
    targetX = mem.laneBias >= 0 ? 4.6 : -4.6;
  } else if (bot.z < -81 && bot.z > -94) {
    const m2 = CLIMB_PLATFORMS.find((p) => p.id === 'c_mov2')!;
    targetX = Math.sin(roundTime * (m2.moveSpeed ?? 1) + (m2.movePhase ?? 0)) * (m2.moveAmp ?? 0);
    if (bot.z < -81.5 && bot.z > -85) wantJump = true;
  } else if (bot.z < -94) {
    targetX = 0;
  }

  const speed = MOVE_SPEED * (0.76 + mem.skill * 0.2);
  bot.vx += (Math.max(-1, Math.min(1, (targetX - bot.x) * 0.65)) * speed - bot.vx) * Math.min(1, dt * 7);
  bot.vz += (-speed - bot.vz) * Math.min(1, dt * 7);
  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  for (const p of CLIMB_PLATFORMS) {
    let px = p.x;
    if (p.kind === 'moving' && p.moveAmp && p.moveSpeed) {
      px += Math.sin(roundTime * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
    }
    const topY = p.y + p.h / 2;
    if (Math.abs(bot.x - px) <= p.w / 2 + 0.3 && Math.abs(bot.z - p.z) <= p.d / 2 + 0.3 && bot.y <= topY + 0.3 && bot.y >= topY - 1.4 && bot.vy <= 0) {
      bot.y = topY;
      bot.vy = 0;
      grounded = true;
      if (p.kind === 'conveyor') bot.z += (p.conveyorVz ?? 0) * dt;
      // Jump up steps!
      if (Math.random() < 0.08) wantJump = true;
      break;
    }
  }
  if (grounded && wantJump && mem.jumpCooldown <= 0) {
    bot.vy = JUMP_VELOCITY;
    mem.jumpCooldown = 0.65;
    grounded = false;
  }
  if (bot.y < getClimbSlimeY(roundTime)) {
    hooks.onEliminate(bot);
    return;
  }
  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.4) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';
  if (bot.z <= CLIMB_FINISH_Z && bot.y >= 12.0) hooks.onQualify(bot);
}

function stepCrumbleBot(bot: PlayerState, mem: BotMemory, dt: number, roundTime: number, hooks: BotWorldHooks): void {
  const speed = MOVE_SPEED * (0.8 + mem.skill * 0.18);
  const dx = mem.laneBias * 0.45 - bot.x;
  bot.vx += (Math.max(-1, Math.min(1, dx * 0.5)) * speed - bot.vx) * Math.min(1, dt * 6);
  bot.vz += (-speed - bot.vz) * Math.min(1, dt * 6);
  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  for (const pad of CRUMBLE_SAFE_PADS) {
    const topY = pad.y + pad.h / 2;
    if (Math.abs(bot.x - pad.x) <= pad.w / 2 + 0.3 && Math.abs(bot.z - pad.z) <= pad.d / 2 + 0.3 && bot.y <= topY + 0.3 && bot.y >= topY - 1.2 && bot.vy <= 0) {
      bot.y = topY;
      bot.vy = 0;
      grounded = true;
      break;
    }
  }
  if (!grounded) {
    for (const t of ALL_CRUMBLE_TILES) {
      const brokenAt = hooks.brokenHexes[t.key];
      if (brokenAt !== undefined && roundTime - brokenAt >= CRUMBLE_DISAPPEAR_DELAY) continue;
      if (Math.abs(bot.x - t.x) <= CRUMBLE_TILE_SIZE * 0.55 && Math.abs(bot.z - t.z) <= CRUMBLE_TILE_SIZE * 0.55 && bot.y <= t.y + 0.3 && bot.y >= t.y - 1.1 && bot.vy <= 0) {
        bot.y = t.y;
        bot.vy = 0;
        grounded = true;
        hooks.onHexStep(t.key);
        if (mem.jumpCooldown <= 0 && Math.random() < 0.25) {
          bot.vy = JUMP_VELOCITY * 0.85;
          mem.jumpCooldown = 0.6;
          grounded = false;
        }
        break;
      }
    }
  }

  if (bot.y < CRUMBLE_KILL_Y) {
    let cp = CRUMBLE_SAFE_PADS[0];
    for (const p of CRUMBLE_SAFE_PADS) {
      if (p.kind !== 'finish' && bot.z <= p.z + 2) cp = p;
    }
    bot.x = (Math.random() - 0.5) * 6;
    bot.y = cp.y + cp.h / 2 + 2.2;
    bot.z = cp.z;
    bot.vx = 0;
    bot.vy = 0;
    bot.vz = 0;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.4) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';
  if (bot.z <= CRUMBLE_FINISH_Z && bot.y >= 0.8) hooks.onQualify(bot);
}

function stepThemedBot(
  bot: PlayerState,
  mem: BotMemory,
  def: ThemedCourseDef,
  dt: number,
  roundTime: number,
  onQualify: (bot: PlayerState) => void
): void {
  // Aim toward nearest platform slightly ahead of bot
  let targetX = mem.laneBias * 0.45;
  let wantJump = false;
  const ahead = def.platforms.find((p) => p.z < bot.z - 1 && p.z > bot.z - 28);
  if (ahead) {
    let ax = ahead.x;
    if (ahead.kind === 'moving' && ahead.moveAmp && ahead.moveSpeed) {
      ax += Math.sin(roundTime * ahead.moveSpeed + (ahead.movePhase ?? 0)) * ahead.moveAmp;
    }
    targetX = ax + Math.max(-ahead.w * 0.3, Math.min(ahead.w * 0.3, mem.laneBias * 0.35));
    if (ahead.y > bot.y + 0.3 || Math.abs(bot.z - (ahead.z + ahead.d / 2)) < 2.5) {
      wantJump = true;
    }
  }

  const speed = MOVE_SPEED * (0.76 + mem.skill * 0.2);
  if (mem.stunTimer <= 0) {
    const dx = targetX - bot.x;
    bot.vx += (Math.max(-1, Math.min(1, dx * 0.65)) * speed - bot.vx) * Math.min(1, dt * 6);
    bot.vz += (-speed - bot.vz) * Math.min(1, dt * 6);
  } else {
    bot.vx *= Math.exp(-3 * dt);
    bot.vz *= Math.exp(-3 * dt);
  }

  bot.vy += GRAVITY * def.gravityScale * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  for (const p of def.platforms) {
    let px = p.x;
    if (p.kind === 'moving' && p.moveAmp && p.moveSpeed) {
      px += Math.sin(roundTime * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
    }
    const topY = p.y + p.h / 2;
    if (Math.abs(bot.x - px) <= p.w / 2 + 0.35 && Math.abs(bot.z - p.z) <= p.d / 2 + 0.35 && bot.y <= topY + 0.3 && bot.y >= topY - 1.4 && bot.vy <= 0) {
      bot.y = topY;
      bot.vy = 0;
      grounded = true;
      if (p.kind === 'conveyor') {
        bot.x += (p.conveyorVx ?? 0) * dt;
        bot.z += (p.conveyorVz ?? 0) * dt;
      }
      break;
    }
  }

  // Bounce pads
  for (const bp of def.bouncePads) {
    if (Math.hypot(bot.x - bp.x, bot.z - bp.z) <= bp.radius + 0.4 && Math.abs(bot.y - bp.y) < 0.9) {
      bot.vy = bp.boostY;
      grounded = false;
    }
  }

  if (grounded && wantJump && mem.jumpCooldown <= 0 && mem.stunTimer <= 0) {
    bot.vy = JUMP_VELOCITY * (def.gravityScale < 0.8 ? 1.12 : 1.0);
    mem.jumpCooldown = 0.72;
    grounded = false;
  }

  for (const b of def.bumpers) {
    const dx = bot.x - b.x;
    const dz = bot.z - b.z;
    const dist = Math.hypot(dx, dz);
    if (dist < b.radius + 0.55 && Math.abs(bot.y - b.y) < 1.8) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const nz = dist > 0.01 ? dz / dist : 0;
      bot.vx = nx * b.force * 0.75;
      bot.vz = nz * b.force * 0.75;
      bot.vy = 5.5;
      mem.stunTimer = 0.45;
    }
  }

  if (bot.y < def.killY) {
    let cp = def.checkpoints[0];
    for (const c of def.checkpoints) {
      if (bot.z <= c.z + 2) cp = c;
    }
    bot.x = (Math.random() - 0.5) * 6;
    bot.y = cp.y + 2.5;
    bot.z = cp.z;
    bot.vx = 0;
    bot.vy = 0;
    bot.vz = 0;
    mem.stunTimer = 0.1;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.5) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = mem.stunTimer > 0 ? 'ragdoll' : !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';

  const finishPlat = def.platforms.find((p) => p.kind === 'finish');
  const minFinY = finishPlat ? finishPlat.y - 0.5 : 1.0;
  if (bot.z <= def.finishZ && bot.y >= minFinY) {
    onQualify(bot);
  }
}

function stepRaceBot(
  bot: PlayerState,
  mem: BotMemory,
  dt: number,
  roundTime: number,
  onQualify: (bot: PlayerState) => void
): void {
  let targetX = mem.laneBias;
  let wantJump = false;

  if (bot.z > -22) {
    targetX = mem.skill > 0.8 ? 5.2 + mem.laneBias * 0.25 : -5.2 + mem.laneBias * 0.25;
  } else if (bot.z > -43) {
    targetX = Math.sin(roundTime * 1.4 + mem.laneBias) * 5.5;
  } else if (bot.z > -52) {
    const p1 = RACE_PLATFORMS.find((p) => p.id === 'mov_1')!;
    targetX = Math.sin(roundTime * (p1.moveSpeed ?? 1) + (p1.movePhase ?? 0)) * (p1.moveAmp ?? 0);
    if (bot.z < -42.5 && bot.z > -45.2) wantJump = true;
  } else if (bot.z > -60) {
    const p2 = RACE_PLATFORMS.find((p) => p.id === 'mov_2')!;
    targetX = Math.sin(roundTime * (p2.moveSpeed ?? 1) + (p2.movePhase ?? 0)) * (p2.moveAmp ?? 0);
    if (bot.z < -50.2 && bot.z > -52.8) wantJump = true;
  } else if (bot.z > -90) {
    targetX = Math.max(-5.5, Math.min(5.5, mem.laneBias));
    for (const sw of RACE_SWEEPERS) {
      const dist = Math.hypot(bot.x - sw.x, bot.z - sw.z);
      if (dist < sw.radius + 0.6 && Math.random() < mem.skill * 0.22) {
        wantJump = true;
      }
    }
  } else {
    targetX = mem.laneBias >= 0 ? 4.2 : -4.2;
    if (bot.z < -90.5 && bot.z > -93.2) wantJump = true;
  }

  const speed = MOVE_SPEED * (0.78 + mem.skill * 0.2);
  if (mem.stunTimer <= 0) {
    const dx = targetX - bot.x;
    const desiredVx = Math.max(-1, Math.min(1, dx * 0.65)) * speed;
    bot.vx += (desiredVx - bot.vx) * Math.min(1, dt * 7);
    bot.vz += (-speed - bot.vz) * Math.min(1, dt * 7);
  } else {
    bot.vx *= Math.exp(-3 * dt);
    bot.vz *= Math.exp(-3 * dt);
  }

  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  for (const p of RACE_PLATFORMS) {
    let px = p.x;
    let py = p.y;
    if (p.kind === 'moving' && p.moveAmp && p.moveSpeed) {
      const offset = Math.sin(roundTime * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
      if (p.moveAxis === 'x') px += offset;
      if (p.moveAxis === 'y') py += offset;
    }
    const topY = py + p.h / 2;
    const inX = Math.abs(bot.x - px) <= p.w / 2 + 0.3;
    const inZ = Math.abs(bot.z - p.z) <= p.d / 2 + 0.3;
    if (inX && inZ && bot.y <= topY + 0.25 && bot.y >= topY - 1.3 && bot.vy <= 0) {
      bot.y = topY;
      bot.vy = 0;
      grounded = true;
      if (p.kind === 'conveyor') {
        bot.x += (p.conveyorVx ?? 0) * dt;
        bot.z += (p.conveyorVz ?? 0) * dt;
      }
      break;
    }
  }

  if (grounded && wantJump && mem.jumpCooldown <= 0 && mem.stunTimer <= 0) {
    bot.vy = JUMP_VELOCITY;
    mem.jumpCooldown = 0.7;
    grounded = false;
  }

  for (const b of RACE_BUMPERS) {
    const dx = bot.x - b.x;
    const dz = bot.z - b.z;
    const dist = Math.hypot(dx, dz);
    if (dist < b.radius + 0.55 && Math.abs(bot.y - b.y) < 1.8) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const nz = dist > 0.01 ? dz / dist : 0;
      bot.vx = nx * b.force * 0.75;
      bot.vz = nz * b.force * 0.75;
      bot.vy = 5.5;
      mem.stunTimer = 0.45;
    }
  }

  for (const sw of RACE_SWEEPERS) {
    const ang = roundTime * sw.speed + sw.phase;
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);
    const rx = bot.x - sw.x;
    const rz = bot.z - sw.z;
    const proj = rx * dirX + rz * dirZ;
    if (Math.abs(proj) <= sw.radius) {
      const perp = Math.abs(-rx * dirZ + rz * dirX);
      if (perp < sw.barRadius + 0.52 && Math.abs(bot.y + 0.5 - sw.y) < 0.75) {
        const sign = proj >= 0 ? 1 : -1;
        bot.vx = -dirZ * sign * 12;
        bot.vz = dirX * sign * 12;
        bot.vy = 6.2;
        mem.stunTimer = 0.55;
      }
    }
  }

  if (bot.y < RACE_KILL_Y) {
    let cp = RACE_CHECKPOINTS[0];
    for (const c of RACE_CHECKPOINTS) {
      if (bot.z <= c.z + 2) cp = c;
    }
    bot.x = (Math.random() - 0.5) * 8;
    bot.y = cp.y + 2.5;
    bot.z = cp.z;
    bot.vx = 0;
    bot.vy = 0;
    bot.vz = 0;
    mem.stunTimer = 0.1;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.5) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = mem.stunTimer > 0 ? 'ragdoll' : !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';

  if (bot.z <= RACE_FINISH_Z && bot.y > 1.0) {
    onQualify(bot);
  }
}

function stepHexBot(
  bot: PlayerState,
  mem: BotMemory,
  dt: number,
  roundTime: number,
  brokenHexes: Record<string, number>,
  onHexStep: (key: string) => void,
  onEliminate: (bot: PlayerState) => void
): void {
  let bestTile: HexTileCoord | null = null;
  let bestDist = Infinity;

  for (const t of ALL_HEX_TILES) {
    if (Math.abs(t.y - bot.y) > 3.2) continue;
    const brokenAt = brokenHexes[t.key];
    if (brokenAt !== undefined && roundTime - brokenAt > HEX_DISAPPEAR_DELAY * 0.45) continue;
    const d = Math.hypot(t.x - bot.x, t.z - bot.z);
    if (d > 0.6 && d < bestDist) {
      bestDist = d;
      bestTile = t;
    }
  }

  const speed = MOVE_SPEED * (0.72 + mem.skill * 0.18);
  if (bestTile) {
    const dx = bestTile.x - bot.x;
    const dz = bestTile.z - bot.z;
    const dist = Math.hypot(dx, dz) || 1;
    bot.vx += ((dx / dist) * speed - bot.vx) * Math.min(1, dt * 6);
    bot.vz += ((dz / dist) * speed - bot.vz) * Math.min(1, dt * 6);
  } else {
    bot.vx *= Math.exp(-2 * dt);
    bot.vz *= Math.exp(-2 * dt);
  }

  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  let grounded = false;
  for (const t of ALL_HEX_TILES) {
    const brokenAt = brokenHexes[t.key];
    if (brokenAt !== undefined && roundTime - brokenAt >= HEX_DISAPPEAR_DELAY) continue;
    const dist = Math.hypot(bot.x - t.x, bot.z - t.z);
    if (dist <= HEX_TILE_RADIUS * 0.96 && bot.y <= t.y + 0.35 && bot.y >= t.y - 1.1 && bot.vy <= 0) {
      bot.y = t.y;
      bot.vy = 0;
      grounded = true;
      onHexStep(t.key);
      if (mem.jumpCooldown <= 0 && Math.random() < 0.35) {
        bot.vy = JUMP_VELOCITY * 0.84;
        mem.jumpCooldown = 0.55;
        grounded = false;
      }
      break;
    }
  }

  if (bot.y < HEX_KILL_Y) {
    onEliminate(bot);
    return;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.4) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';
}

function stepSpinBot(
  bot: PlayerState,
  mem: BotMemory,
  dt: number,
  roundTime: number,
  onEliminate: (bot: PlayerState) => void
): void {
  const { lowerAngle } = getSpinAngles(roundTime);
  const currentAng = Math.atan2(bot.z, bot.x);
  const desiredR = 7.0 + Math.sin(roundTime * 0.7 + mem.laneBias) * 1.8;

  if (mem.stunTimer <= 0) {
    const targetAng = currentAng + dt * 0.35 * (mem.laneBias > 0 ? 1 : -1);
    const tx = Math.cos(targetAng) * desiredR;
    const tz = Math.sin(targetAng) * desiredR;
    bot.vx += ((tx - bot.x) * 4.5 - bot.vx) * Math.min(1, dt * 6);
    bot.vz += ((tz - bot.z) * 4.5 - bot.vz) * Math.min(1, dt * 6);
  } else {
    bot.vx *= Math.exp(-2.5 * dt);
    bot.vz *= Math.exp(-2.5 * dt);
  }

  bot.vy += GRAVITY * dt;
  bot.x += bot.vx * dt;
  bot.y += bot.vy * dt;
  bot.z += bot.vz * dt;

  const newR = Math.hypot(bot.x, bot.z);
  let grounded = false;
  if (newR >= SPIN_INNER_RADIUS && newR <= SPIN_OUTER_RADIUS && bot.y <= 0.25 && bot.y >= -1.1 && bot.vy <= 0) {
    bot.y = 0;
    bot.vy = 0;
    grounded = true;
  }

  if (newR < SPIN_INNER_RADIUS + 0.4 && bot.y < 3.5) {
    const nx = bot.x / (newR || 1);
    const nz = bot.z / (newR || 1);
    bot.x = nx * (SPIN_INNER_RADIUS + 0.45);
    bot.z = nz * (SPIN_INNER_RADIUS + 0.45);
  }

  const angDiff = Math.atan2(Math.sin(currentAng - lowerAngle), Math.cos(currentAng - lowerAngle));
  if (grounded && mem.jumpCooldown <= 0 && mem.stunTimer <= 0 && angDiff > 0.05 && angDiff < 0.58) {
    if (Math.random() < mem.skill) {
      bot.vy = JUMP_VELOCITY;
      mem.jumpCooldown = 0.75;
      grounded = false;
    }
  }

  const dirX = Math.cos(lowerAngle);
  const dirZ = Math.sin(lowerAngle);
  const proj = bot.x * dirX + bot.z * dirZ;
  if (proj > SPIN_INNER_RADIUS && proj < SPIN_OUTER_RADIUS + 0.4) {
    const perp = Math.abs(-bot.x * dirZ + bot.z * dirX);
    if (perp < 0.78 && bot.y < 0.95 && bot.y > -0.5) {
      bot.vx = -dirZ * 11 + (bot.x / (newR || 1)) * 6.5;
      bot.vz = dirX * 11 + (bot.z / (newR || 1)) * 6.5;
      bot.vy = 6.2;
      mem.stunTimer = 0.7;
    }
  }

  if (bot.y < SPIN_KILL_Y) {
    onEliminate(bot);
    return;
  }

  const hSpeed = Math.hypot(bot.vx, bot.vz);
  if (hSpeed > 0.4) bot.rotY = Math.atan2(bot.vx, bot.vz);
  bot.anim = mem.stunTimer > 0 ? 'ragdoll' : !grounded ? (bot.vy > 0 ? 'jump' : 'fall') : hSpeed > 0.8 ? 'run' : 'idle';
}
