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
  public roomState: RoomState | null = null;

  public onRoomState?: (state: RoomState) => void;
  public onRoundReset?: (payload: { mode: string; roundNumber: number; roundSeed: number; players: RoomState['players'] }) => void;
  public onHexBroken?: (payload: { key: string; time: number }) => void;
  public onDoorSmashed?: (payload: { key: string; time: number }) => void;
  public onTileRevealed?: (payload: { key: string; time: number }) => void;
  public onFeedEvent?: (ev: FeedEvent) => void;
  public onBumpImpulse?: (imp: { vx: number; vy: number; vz: number }) => void;
  public onPlayerEmoted?: (payload: { id: string }) => void;

  constructor() {
    this.socket = io('/', { transports: ['websocket', 'polling'] });

    this.socket.on('connect', () => {
      this.myId = this.socket.id ?? '';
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

  public createRoom(name: string, cosmetics: BeanCosmetics): Promise<{ ok: boolean; code?: string; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('create_room', { name, cosmetics }, (res: { ok: boolean; code?: string; error?: string }) => {
        resolve(res);
      });
    });
  }

  public joinRoom(code: string, name: string, cosmetics: BeanCosmetics): Promise<{ ok: boolean; code?: string; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('join_room', { code, name, cosmetics }, (res: { ok: boolean; code?: string; error?: string }) => {
        resolve(res);
      });
    });
  }

  public updateProfile(name: string, cosmetics: BeanCosmetics): void {
    this.socket.emit('update_profile', { name, cosmetics });
  }

  public updateSettings(settings: Partial<RoomSettings>): void {
    this.socket.emit('update_settings', settings);
  }

  public startGame(): void {
    this.socket.emit('start_game');
  }

  public returnLobby(): void {
    this.socket.emit('return_lobby');
  }

  public sendPlayerState(upd: PlayerInputUpdate): void {
    this.socket.emit('player_state', upd);
  }

  public sendHexStep(key: string): void {
    this.socket.emit('hex_step', key);
  }

  public sendDoorSmash(key: string): void {
    this.socket.emit('door_smash', key);
  }

  public sendTipToeReveal(key: string): void {
    this.socket.emit('tiptoe_reveal', key);
  }

  public sendQualified(): void {
    this.socket.emit('player_qualified');
  }

  public sendEliminated(): void {
    this.socket.emit('player_eliminated');
  }

  public sendEmote(): void {
    this.socket.emit('player_emote');
  }

  public sendBump(targetId: string, vx: number, vy: number, vz: number): void {
    this.socket.emit('player_bump', { targetId, vx, vy, vz });
  }
}
