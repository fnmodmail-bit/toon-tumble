import { io, type Socket } from 'socket.io-client';
import type {
  BeanCosmetics,
  PlayerInputUpdate,
  RoomSettings,
  RoomState,
} from '@shared/types';

export interface FeedEvent {
  type: 'qualify' | 'eliminated';
  playerId: string;
  playerName: string;
  rank?: number;
}

export class NetworkClient {
  private socket: Socket;
  public myId = '';
  public connected = false;
  public roomState: RoomState | null = null;

  public onConnectionChange?: (connected: boolean) => void;
  public onRoomState?: (state: RoomState) => void;
  public onRoundReset?: (payload: { mode: string; roundNumber: number; roundSeed: number; players: RoomState['players'] }) => void;
  public onHexBroken?: (payload: { key: string; time: number }) => void;
  public onDoorSmashed?: (payload: { key: string; time: number }) => void;
  public onTileRevealed?: (payload: { key: string; time: number }) => void;
  public onFeedEvent?: (ev: FeedEvent) => void;
  public onBumpImpulse?: (imp: { vx: number; vy: number; vz: number }) => void;
  public onPlayerEmoted?: (payload: { id: string }) => void;

  constructor() {
    // Polling-first upgrade connects reliably on mobile 4G/5G and Render cold starts!
    this.socket = io('/', {
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
      timeout: 25000,
    });

    this.socket.on('connect', () => {
      this.myId = this.socket.id ?? '';
      this.connected = true;
      this.onConnectionChange?.(true);
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      this.onConnectionChange?.(false);
    });

    this.socket.on('room_state', (state: RoomState) => {
      this.roomState = state;
      this.onRoomState?.(state);
    });

    this.socket.on('round_reset', (payload) => {
      this.onRoundReset?.(payload);
    });

    this.socket.on('hex_broken', (payload) => {
      this.onHexBroken?.(payload);
    });

    this.socket.on('door_smashed', (payload) => {
      this.onDoorSmashed?.(payload);
    });

    this.socket.on('tile_revealed', (payload) => {
      this.onTileRevealed?.(payload);
    });

    this.socket.on('feed_event', (ev: FeedEvent) => {
      this.onFeedEvent?.(ev);
    });

    this.socket.on('bump_impulse', (imp) => {
      this.onBumpImpulse?.(imp);
    });

    this.socket.on('player_emoted', (payload) => {
      this.onPlayerEmoted?.(payload);
    });
  }

  private waitForConnection(timeoutMs = 20000): Promise<boolean> {
    if (this.socket.connected) return Promise.resolve(true);
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.socket.off('connect', onConn);
        resolve(false);
      }, timeoutMs);
      const onConn = () => {
        window.clearTimeout(timer);
        resolve(true);
      };
      this.socket.once('connect', onConn);
      if (!this.socket.active) this.socket.connect();
    });
  }

  public async createRoom(name: string, cosmetics: BeanCosmetics): Promise<{ ok: boolean; code?: string; error?: string }> {
    const ok = await this.waitForConnection();
    if (!ok) {
      return { ok: false, error: 'Sunucuya bağlanılamadı. Birkaç saniye bekleyip tekrar dene!' };
    }
    return new Promise((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'Sunucu yanıt vermedi, tekrar dene.' });
        }
      }, 12000);
      this.socket.emit('create_room', { name, cosmetics }, (res: { ok: boolean; code?: string; error?: string }) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(res);
        }
      });
    });
  }

  public async joinRoom(code: string, name: string, cosmetics: BeanCosmetics): Promise<{ ok: boolean; code?: string; error?: string }> {
    const cleanCode = (code || '').trim().toUpperCase();
    if (cleanCode.length < 3) {
      return { ok: false, error: '4 harfli oda kodunu gir.' };
    }
    const ok = await this.waitForConnection();
    if (!ok) {
      return { ok: false, error: 'Sunucuya bağlanılamadı. Birkaç saniye bekleyip tekrar dene!' };
    }
    return new Promise((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'Sunucu yanıt vermedi, tekrar dene.' });
        }
      }, 12000);
      this.socket.emit('join_room', { code: cleanCode, name, cosmetics }, (res: { ok: boolean; code?: string; error?: string }) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(res);
        }
      });
    });
  }

  public updateProfile(name: string, cosmetics: BeanCosmetics): void {
    if (!this.socket.connected) return;
    this.socket.emit('update_profile', { name, cosmetics });
  }

  public updateSettings(settings: Partial<RoomSettings>): void {
    if (!this.socket.connected) return;
    this.socket.emit('update_settings', settings);
  }

  public startGame(): void {
    if (!this.socket.connected) return;
    this.socket.emit('start_game');
  }

  public returnLobby(): void {
    if (!this.socket.connected) return;
    this.socket.emit('return_lobby');
  }

  public sendPlayerState(upd: PlayerInputUpdate): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_state', upd);
  }

  public sendHexStep(key: string): void {
    if (!this.socket.connected) return;
    this.socket.emit('hex_step', key);
  }

  public sendDoorSmash(key: string): void {
    if (!this.socket.connected) return;
    this.socket.emit('door_smash', key);
  }

  public sendTipToeReveal(key: string): void {
    if (!this.socket.connected) return;
    this.socket.emit('tiptoe_reveal', key);
  }

  public sendQualified(): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_qualified');
  }

  public sendEliminated(): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_eliminated');
  }

  public sendEmote(): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_emote');
  }

  public sendBump(targetId: string, vx: number, vy: number, vz: number): void {
    if (!this.socket.connected) return;
    this.socket.emit('player_bump', { targetId, vx, vy, vz });
  }
}
