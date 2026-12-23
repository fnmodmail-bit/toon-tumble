import type { Server, Socket } from 'socket.io';
import {
  HEX_LAYERS,
  HEX_LAYER_HEIGHT,
  TIPTOE_START_Z,
} from '../../shared/constants.js';
import type {
  BeanCosmetics,
  GameMode,
  PlayerInputUpdate,
  PlayerState,
  RoomSettings,
  RoomState,
} from '../../shared/types.js';
import { createBotPlayer, stepBotAI, type BotMemory } from './BotAI.js';

interface RoomInternal {
  state: RoomState;
  botMems: Map<string, BotMemory>;
  showQueue: GameMode[];
  lastTickMs: number;
  broadcastAccum: number;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateRoomCode(existing: Set<string>): string {
  for (let i = 0; i < 100; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `R${Math.floor(100 + Math.random() * 899)}`;
}

function buildShowQueue(): GameMode[] {
  const openers: GameMode[] = ['race', 'doors', 'crumble'];
  const mids: GameMode[] = ['climb', 'tiptoe', 'spin'];
  const r1 = openers[Math.floor(Math.random() * openers.length)];
  const r2 = mids[Math.floor(Math.random() * mids.length)];
  return [r1, r2, 'hex'];
}

export class RoomManager {
  private rooms = new Map<string, RoomInternal>();
  private socketToRoom = new Map<string, string>();
  private io: Server;

  constructor(io: Server) {
    this.io = io;
    setInterval(() => this.tickAll(), 40);
  }

  public handleConnection(socket: Socket): void {
    socket.on('create_room', (payload: { name: string; cosmetics: BeanCosmetics }, cb?: (res: { ok: boolean; code?: string; error?: string }) => void) => {
      this.leaveCurrentRoom(socket);
      const code = generateRoomCode(new Set(this.rooms.keys()));
      const settings: RoomSettings = {
        playlist: 'show',
        fillBots: true,
        targetPlayers: 8,
      };
      const state: RoomState = {
        code,
        phase: 'lobby',
        currentMode: 'race',
        roundNumber: 0,
        totalRounds: 3,
        roundSeed: Math.floor(Math.random() * 999999),
        phaseTimer: 0,
        roundTime: 0,
        settings,
        players: {},
        qualifyLimit: 4,
        qualifiedCount: 0,
        eliminatedCount: 0,
        lobbyVotes: [],
        winnerId: null,
        brokenHexes: {},
        smashedDoors: {},
        revealedTiles: {},
      };
      const room: RoomInternal = {
        state,
        botMems: new Map(),
        showQueue: buildShowQueue(),
        lastTickMs: Date.now(),
        broadcastAccum: 0,
      };
      this.rooms.set(code, room);
      this.addHumanPlayer(room, socket, payload.name, payload.cosmetics, true);
      cb?.({ ok: true, code });
    });

    socket.on('join_room', (payload: { code: string; name: string; cosmetics: BeanCosmetics }, cb?: (res: { ok: boolean; code?: string; error?: string }) => void) => {
      const code = (payload.code || '').trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        cb?.({ ok: false, error: 'Oda bulunamadı! Kodu kontrol et.' });
        return;
      }
      const humanCount = Object.values(room.state.players).filter((p) => !p.isBot).length;
      if (humanCount >= 12) {
        cb?.({ ok: false, error: 'Oda dolu (maks. 12 oyuncu).' });
        return;
      }
      this.leaveCurrentRoom(socket);
      this.addHumanPlayer(room, socket, payload.name, payload.cosmetics, false);
      cb?.({ ok: true, code });
    });

    socket.on('update_profile', (payload: { name?: string; cosmetics?: BeanCosmetics }) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p) return;
      if (payload.name !== undefined) {
        const clean = payload.name.trim().slice(0, 14);
        if (clean) p.name = clean;
      }
      if (payload.cosmetics) p.cosmetics = payload.cosmetics;
      this.broadcastState(room);
    });

    socket.on('update_settings', (settings: Partial<RoomSettings>) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p?.isHost || room.state.phase !== 'lobby') return;
      room.state.settings = { ...room.state.settings, ...settings };
      room.state.totalRounds = room.state.settings.playlist === 'show' ? 3 : 1;
      this.broadcastState(room);
    });

    socket.on('start_game', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p?.isHost) return;
      if (room.state.phase !== 'lobby' && room.state.phase !== 'podium') return;
      this.startShow(room);
    });

    socket.on('return_lobby', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p) return;

      // Host can immediately bring everyone back to lobby at any time!
      if (p.isHost) {
        this.resetToLobby(room);
        return;
      }

      // Non-host players cast a "return to lobby" vote (and stop playing if active).
      // As soon as ALL human players have requested lobby, immediately return everyone to lobby!
      if (!room.state.lobbyVotes.includes(socket.id)) {
        room.state.lobbyVotes.push(socket.id);
      }
      if (!p.qualified && !p.eliminated && room.state.phase === 'playing') {
        p.eliminated = true;
      }

      const humans = Object.values(room.state.players).filter((pl) => !pl.isBot);
      const allWantLobby = humans.length > 0 && humans.every((pl) => room.state.lobbyVotes.includes(pl.id));
      if (allWantLobby) {
        this.resetToLobby(room);
      } else {
        this.broadcastState(room);
      }
    });

    socket.on('leave_room', () => {
      this.leaveCurrentRoom(socket);
    });

    socket.on('player_state', (upd: PlayerInputUpdate) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p) return;
      if (room.state.phase === 'playing' || room.state.phase === 'countdown') {
        p.x = upd.x;
        p.y = upd.y;
        p.z = upd.z;
        p.vx = upd.vx;
        p.vy = upd.vy;
        p.vz = upd.vz;
        p.rotY = upd.rotY;
        p.anim = upd.anim;
      }
    });

    socket.on('player_emote', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.state.players[socket.id];
      if (!p) return;
      p.emoteTime = Date.now();
      this.io.to(room.state.code).emit('player_emoted', { id: p.id });
    });

    socket.on('player_qualified', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing') return;
      const p = room.state.players[socket.id];
      if (!p || p.qualified || p.eliminated) return;
      this.markQualified(room, p);
    });

    socket.on('player_eliminated', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing') return;
      const p = room.state.players[socket.id];
      if (!p || p.qualified || p.eliminated) return;
      this.markEliminated(room, p);
    });

    socket.on('hex_step', (key: string) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing') return;
      if (room.state.currentMode !== 'hex' && room.state.currentMode !== 'crumble') return;
      this.triggerHexBreak(room, key);
    });

    socket.on('door_smash', (key: string) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing' || room.state.currentMode !== 'doors') return;
      this.triggerDoorSmash(room, key);
    });

    socket.on('tiptoe_reveal', (key: string) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing' || room.state.currentMode !== 'tiptoe') return;
      this.triggerTipToeReveal(room, key);
    });

    socket.on('player_bump', (payload: { targetId: string; vx: number; vy: number; vz: number }) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.state.phase !== 'playing') return;
      const target = room.state.players[payload.targetId];
      if (!target) return;
      if (target.isBot) {
        target.vx += payload.vx;
        target.vy += payload.vy;
        target.vz += payload.vz;
      } else {
        this.io.to(payload.targetId).emit('bump_impulse', {
          vx: payload.vx,
          vy: payload.vy,
          vz: payload.vz,
        });
      }
    });

    socket.on('disconnect', () => {
      this.leaveCurrentRoom(socket);
    });
  }

  private addHumanPlayer(room: RoomInternal, socket: Socket, rawName: string, cosmetics: BeanCosmetics, isHost: boolean): void {
    const name = (rawName || 'Oyuncu').trim().slice(0, 14) || 'Oyuncu';
    const player: PlayerState = {
      id: socket.id,
      name,
      isBot: false,
      isHost,
      cosmetics: cosmetics ?? { colorIndex: 0, costume: 'none', pattern: 'solid' },
      x: 0,
      y: 1,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: 0,
      anim: 'idle',
      qualified: false,
      eliminated: room.state.phase !== 'lobby',
      finishTime: null,
      score: 0,
      roundsWon: 0,
      emoteTime: 0,
    };
    room.state.players[socket.id] = player;
    this.socketToRoom.set(socket.id, room.state.code);
    socket.join(room.state.code);
    this.broadcastState(room);
  }

  private leaveCurrentRoom(socket: Socket): void {
    const code = this.socketToRoom.get(socket.id);
    if (!code) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(code);

    const room = this.rooms.get(code);
    if (!room) return;
    const wasHost = room.state.players[socket.id]?.isHost;
    delete room.state.players[socket.id];
    room.state.lobbyVotes = room.state.lobbyVotes.filter((id) => id !== socket.id);

    const remainingHumans = Object.values(room.state.players).filter((p) => !p.isBot);
    if (remainingHumans.length === 0) {
      this.rooms.delete(code);
      return;
    }
    if (wasHost) {
      remainingHumans[0].isHost = true;
    }
    this.broadcastState(room);
  }

  private getRoomForSocket(socketId: string): RoomInternal | undefined {
    const code = this.socketToRoom.get(socketId);
    return code ? this.rooms.get(code) : undefined;
  }

  private resetToLobby(room: RoomInternal): void {
    for (const id of Object.keys(room.state.players)) {
      if (room.state.players[id].isBot) {
        delete room.state.players[id];
      } else {
        const p = room.state.players[id];
        p.qualified = false;
        p.eliminated = false;
        p.finishTime = null;
        p.score = 0;
        p.roundsWon = 0;
      }
    }
    room.botMems.clear();
    room.state.phase = 'lobby';
    room.state.roundNumber = 0;
    room.state.lobbyVotes = [];
    room.state.winnerId = null;
    room.state.brokenHexes = {};
    room.state.smashedDoors = {};
    room.state.revealedTiles = {};
    this.broadcastState(room);
  }

  private startShow(room: RoomInternal): void {
    for (const id of Object.keys(room.state.players)) {
      if (room.state.players[id].isBot) {
        delete room.state.players[id];
      } else {
        const p = room.state.players[id];
        p.score = 0;
        p.roundsWon = 0;
        p.eliminated = false;
        p.qualified = false;
      }
    }
    room.botMems.clear();

    const humanCount = Object.keys(room.state.players).length;
    if (room.state.settings.fillBots) {
      const target = Math.max(humanCount, Math.min(12, room.state.settings.targetPlayers));
      const needed = target - humanCount;
      for (let i = 0; i < needed; i++) {
        const { player, mem } = createBotPlayer(i);
        room.state.players[player.id] = player;
        room.botMems.set(player.id, mem);
      }
    }

    room.showQueue = room.state.settings.playlist === 'show' ? buildShowQueue() : [room.state.settings.playlist];
    room.state.totalRounds = room.showQueue.length;
    room.state.roundNumber = 0;
    room.state.winnerId = null;

    this.startNextRound(room);
  }

  private startNextRound(room: RoomInternal): void {
    const mode = room.showQueue[room.state.roundNumber];
    if (!mode) {
      this.finishShow(room);
      return;
    }

    room.state.roundNumber += 1;
    room.state.currentMode = mode;
    room.state.roundSeed = Math.floor(Math.random() * 999999) + 1;
    room.state.phase = 'intro';
    room.state.phaseTimer = 3.2;
    room.state.roundTime = 0;
    room.state.brokenHexes = {};
    room.state.smashedDoors = {};
    room.state.revealedTiles = {};
    room.state.qualifiedCount = 0;
    room.state.eliminatedCount = 0;
    room.state.lobbyVotes = [];

    const allPlayers = Object.values(room.state.players);
    room.state.qualifyLimit = Math.max(1, Math.ceil(allPlayers.length * 0.7));

    allPlayers.forEach((p, idx) => {
      p.qualified = false;
      p.eliminated = false;
      p.finishTime = null;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.anim = 'idle';

      if (mode === 'race' || mode === 'doors' || mode === 'climb' || mode === 'crumble') {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        p.x = (col - 1.5) * 2.8;
        p.y = 1.0;
        p.z = 6.5 - row * 2.4;
        p.rotY = Math.PI;
      } else if (mode === 'tiptoe') {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        p.x = (col - 1.5) * 2.6;
        p.y = 0.6;
        p.z = TIPTOE_START_Z + 5.5 - row * 2.2;
        p.rotY = Math.PI;
      } else if (mode === 'hex') {
        const ang = (idx / Math.max(1, allPlayers.length)) * Math.PI * 2;
        const rad = Math.min(5.5, 2.2 + allPlayers.length * 0.25);
        p.x = Math.cos(ang) * rad;
        p.y = (HEX_LAYERS - 1) * HEX_LAYER_HEIGHT + 0.5;
        p.z = Math.sin(ang) * rad;
        p.rotY = -ang + Math.PI;
      } else if (mode === 'spin') {
        // Offset starting angle away from 0 rad so nobody spawns inside the spinning bars!
        const ang = 0.55 + (idx / Math.max(1, allPlayers.length)) * (Math.PI * 2 - 0.85);
        const rad = 7.4;
        p.x = Math.cos(ang) * rad;
        p.y = 0.05;
        p.z = Math.sin(ang) * rad;
        p.rotY = Math.atan2(-p.x, -p.z);
      }
    });

    this.io.to(room.state.code).emit('round_reset', {
      mode,
      roundNumber: room.state.roundNumber,
      roundSeed: room.state.roundSeed,
      players: room.state.players,
    });
    this.broadcastState(room);
  }

  private markQualified(room: RoomInternal, p: PlayerState): void {
    p.qualified = true;
    p.finishTime = room.state.roundTime;
    room.state.qualifiedCount += 1;
    const rank = room.state.qualifiedCount;
    const pts = Math.max(20, 110 - (rank - 1) * 15);
    p.score += pts;
    if (rank === 1) p.roundsWon += 1;

    this.io.to(room.state.code).emit('feed_event', {
      type: 'qualify',
      playerId: p.id,
      playerName: p.name,
      rank,
    });
  }

  private markEliminated(room: RoomInternal, p: PlayerState): void {
    p.eliminated = true;
    room.state.eliminatedCount += 1;
    p.score += Math.round(room.state.roundTime * 2);

    this.io.to(room.state.code).emit('feed_event', {
      type: 'eliminated',
      playerId: p.id,
      playerName: p.name,
    });
  }

  private triggerHexBreak(room: RoomInternal, key: string): void {
    if (room.state.brokenHexes[key] !== undefined) return;
    room.state.brokenHexes[key] = room.state.roundTime;
    this.io.to(room.state.code).emit('hex_broken', { key, time: room.state.roundTime });
  }

  private triggerDoorSmash(room: RoomInternal, key: string): void {
    if (room.state.smashedDoors[key] !== undefined) return;
    room.state.smashedDoors[key] = room.state.roundTime;
    this.io.to(room.state.code).emit('door_smashed', { key, time: room.state.roundTime });
  }

  private triggerTipToeReveal(room: RoomInternal, key: string): void {
    if (room.state.revealedTiles[key] !== undefined) return;
    room.state.revealedTiles[key] = room.state.roundTime;
    this.io.to(room.state.code).emit('tile_revealed', { key, time: room.state.roundTime });
  }

  private endRound(room: RoomInternal): void {
    const mode = room.state.currentMode;
    const players = Object.values(room.state.players);

    if (mode === 'hex' || mode === 'spin') {
      const survivors = players.filter((p) => !p.eliminated);
      for (const s of survivors) {
        s.qualified = true;
        s.score += 120;
        s.roundsWon += 1;
      }
    }

    room.state.phase = 'round_end';
    room.state.phaseTimer = 4.6;
    this.broadcastState(room);
  }

  private finishShow(room: RoomInternal): void {
    const sorted = Object.values(room.state.players).sort((a, b) => b.score - a.score);
    room.state.winnerId = sorted[0]?.id ?? null;
    room.state.phase = 'podium';
    room.state.phaseTimer = 0;
    this.broadcastState(room);
  }

  private tickAll(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      const dt = Math.min(0.08, (now - room.lastTickMs) / 1000);
      room.lastTickMs = now;
      this.tickRoom(room, dt);
    }
  }

  private tickRoom(room: RoomInternal, dt: number): void {
    const st = room.state;

    if (st.phase === 'intro') {
      st.phaseTimer -= dt;
      if (st.phaseTimer <= 0) {
        st.phase = 'countdown';
        st.phaseTimer = 3.2;
      }
    } else if (st.phase === 'countdown') {
      st.phaseTimer -= dt;
      if (st.phaseTimer <= 0) {
        st.phase = 'playing';
        st.roundTime = 0;
        // Generous timers for our new long 220m / 175m / 18-row courses!
        st.phaseTimer = st.currentMode === 'hex' || st.currentMode === 'spin' ? 80 : 120;
      }
    } else if (st.phase === 'playing') {
      st.roundTime += dt;
      st.phaseTimer -= dt;

      for (const p of Object.values(st.players)) {
        if (!p.isBot) continue;
        const mem = room.botMems.get(p.id);
        if (!mem) continue;
        stepBotAI(p, mem, st.currentMode, dt, st.roundTime, {
          roundSeed: st.roundSeed,
          brokenHexes: st.brokenHexes,
          smashedDoors: st.smashedDoors,
          revealedTiles: st.revealedTiles,
          onHexStep: (key) => this.triggerHexBreak(room, key),
          onDoorSmash: (key) => this.triggerDoorSmash(room, key),
          onTipToeReveal: (key) => this.triggerTipToeReveal(room, key),
          onQualify: (bot) => this.markQualified(room, bot),
          onEliminate: (bot) => this.markEliminated(room, bot),
        });
      }

      const all = Object.values(st.players);
      const humans = all.filter((p) => !p.isBot);
      const alive = all.filter((p) => !p.eliminated && !p.qualified);
      const isRaceType =
        st.currentMode === 'race' ||
        st.currentMode === 'doors' ||
        st.currentMode === 'tiptoe' ||
        st.currentMode === 'climb' ||
        st.currentMode === 'crumble';

      if (isRaceType) {
        const allHumansDone = humans.length > 0 && humans.every((p) => p.qualified || p.eliminated);
        if (st.qualifiedCount >= st.qualifyLimit || alive.length === 0 || st.phaseTimer <= 0 || allHumansDone) {
          this.endRound(room);
        }
      } else {
        const allHumansEliminated = humans.length > 0 && humans.every((p) => p.eliminated);
        const minAlive = all.length > 1 ? 1 : 0;
        if (alive.length <= minAlive || st.phaseTimer <= 0 || (allHumansEliminated && st.roundTime > 1.5)) {
          this.endRound(room);
        }
      }
    } else if (st.phase === 'round_end') {
      st.phaseTimer -= dt;
      if (st.phaseTimer <= 0) {
        if (st.roundNumber < st.totalRounds) {
          this.startNextRound(room);
        } else {
          this.finishShow(room);
        }
      }
    }

    // Smart bandwidth throttling:
    // - In lobby/podium: only send 1Hz heartbeat (changes already broadcast immediately!)
    // - During active play: broadcast at ~15Hz (smooth interpolation, zero mobile socket flood!)
    room.broadcastAccum += dt;
    const interval = st.phase === 'playing' || st.phase === 'countdown' ? 0.066 : st.phase === 'lobby' || st.phase === 'podium' ? 1.0 : 0.2;
    if (room.broadcastAccum >= interval) {
      room.broadcastAccum = 0;
      this.broadcastState(room);
    }
  }

  private broadcastState(room: RoomInternal): void {
    this.io.to(room.state.code).emit('room_state', room.state);
  }
}
