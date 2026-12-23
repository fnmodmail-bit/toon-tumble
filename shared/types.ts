export type GameMode = 'race' | 'doors' | 'tiptoe' | 'spin' | 'hex';
export type PlaylistMode = 'show' | GameMode;
export type RoomPhase = 'lobby' | 'intro' | 'countdown' | 'playing' | 'round_end' | 'podium';

export type CostumeType =
  | 'none'
  | 'vampire'
  | 'knight'
  | 'pirate'
  | 'astronaut'
  | 'wizard'
  | 'cat'
  | 'king'
  | 'cyber';

export type PatternType = 'solid' | 'stripes' | 'spots' | 'star';
export type AnimState = 'idle' | 'run' | 'jump' | 'fall' | 'dive' | 'ragdoll' | 'celebrate' | 'emote';

export interface BeanCosmetics {
  colorIndex: number;
  costume: CostumeType;
  pattern: PatternType;
}

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  cosmetics: BeanCosmetics;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  anim: AnimState;
  qualified: boolean;
  eliminated: boolean;
  finishTime: number | null;
  score: number;
  roundsWon: number;
  emoteTime: number;
}

export interface RoomSettings {
  playlist: PlaylistMode;
  fillBots: boolean;
  targetPlayers: number;
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  currentMode: GameMode;
  roundNumber: number;
  totalRounds: number;
  roundSeed: number;
  phaseTimer: number;
  roundTime: number;
  settings: RoomSettings;
  players: Record<string, PlayerState>;
  qualifyLimit: number;
  qualifiedCount: number;
  eliminatedCount: number;
  lobbyVotes: string[]; // human player IDs who clicked "Lobiye Dön" during a match
  winnerId: string | null;
  brokenHexes: Record<string, number>; // "layer:q:r" -> server roundTime
  smashedDoors: Record<string, number>; // "row:col" -> server roundTime
  revealedTiles: Record<string, number>; // "row:col" -> server roundTime (Tip Toe)
}

export interface PlayerInputUpdate {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  anim: AnimState;
}
