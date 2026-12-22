export type SfxName =
  | 'step'
  | 'jump'
  | 'land'
  | 'dive'
  | 'bump'
  | 'hit_heavy'
  | 'bumper_boing'
  | 'door_smash'
  | 'door_bonk'
  | 'glass_shatter'
  | 'hex_step'
  | 'hex_crack'
  | 'countdown'
  | 'go_horn'
  | 'qualify'
  | 'victory'
  | 'eliminated'
  | 'emote'
  | 'fall_whoosh'
  | 'ui_click';

const SFX_FILES: Record<SfxName, string[]> = {
  step: ['/audio/step_0.ogg', '/audio/step_1.ogg', '/audio/step_2.ogg', '/audio/step_3.ogg'],
  jump: ['/audio/jump_0.ogg', '/audio/jump_1.ogg'],
  land: ['/audio/land_0.ogg', '/audio/land_1.ogg'],
  dive: ['/audio/dive.ogg'],
  bump: ['/audio/bump_0.ogg', '/audio/bump_1.ogg'],
  hit_heavy: ['/audio/hit_heavy_0.ogg', '/audio/hit_heavy_1.ogg'],
  bumper_boing: ['/audio/boing.ogg', '/audio/bumper_boing_0.ogg', '/audio/bumper_boing_1.ogg'],
  door_smash: ['/audio/door_smash_0.ogg', '/audio/door_smash_1.ogg'],
  door_bonk: ['/audio/door_bonk_0.ogg', '/audio/door_bonk_1.ogg'],
  glass_shatter: ['/audio/glass_shatter_0.ogg', '/audio/glass_shatter_1.ogg'],
  hex_step: ['/audio/hex_step_0.ogg', '/audio/hex_step_1.ogg'],
  hex_crack: ['/audio/hex_crack_0.ogg', '/audio/hex_crack_1.ogg'],
  countdown: ['/audio/countdown.ogg'],
  go_horn: ['/audio/go_horn.ogg'],
  qualify: ['/audio/qualify.ogg'],
  victory: ['/audio/fanfare.mp3', '/audio/victory.ogg'],
  eliminated: ['/audio/eliminated.ogg'],
  emote: ['/audio/emote.ogg'],
  fall_whoosh: ['/audio/fall_whoosh.ogg'],
  ui_click: ['/audio/ui_click.ogg'],
};

export class SoundManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private sfxGain: GainNode | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private currentBgm: 'none' | 'lobby' | 'game' = 'none';
  private muted = false;
  private bgmVolume = 0.25;
  private sfxVolume = 0.76;
  private lastPlayed = new Map<SfxName, number>();

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);
      void this.preloadAll();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.bgmAudio && this.bgmAudio.paused && !this.muted && this.currentBgm !== 'none') {
      void this.bgmAudio.play().catch(() => {});
    }
  }

  private async preloadAll(): Promise<void> {
    if (this.loadingPromise || !this.ctx) return;
    const allUrls = Array.from(new Set(Object.values(SFX_FILES).flat()));
    this.loadingPromise = Promise.all(
      allUrls.map(async (url) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (this.ctx) {
            const decoded = await this.ctx.decodeAudioData(arr);
            this.buffers.set(url, decoded);
          }
        } catch {
          // Ignore single audio load error
        }
      })
    ).then(() => {});
    return this.loadingPromise;
  }

  public play(name: SfxName, opts?: { volume?: number; pitchMin?: number; pitchMax?: number; cooldownMs?: number }): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const nowMs = performance.now();
    const cooldown = opts?.cooldownMs ?? (name === 'step' ? 160 : 35);
    const prev = this.lastPlayed.get(name) ?? 0;
    if (nowMs - prev < cooldown) return;
    this.lastPlayed.set(name, nowMs);

    const variants = SFX_FILES[name];
    const url = name === 'victory' ? variants[0] : variants[Math.floor(Math.random() * variants.length)];
    const buf = this.buffers.get(url) ?? this.buffers.get(variants[variants.length - 1]);
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const pMin = opts?.pitchMin ?? (name === 'victory' ? 1.0 : 0.93);
    const pMax = opts?.pitchMax ?? (name === 'victory' ? 1.0 : 1.07);
    src.playbackRate.value = pMin + Math.random() * (pMax - pMin);

    const gain = this.ctx.createGain();
    gain.gain.value = opts?.volume ?? 1.0;

    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(0);
  }

  public setBgm(track: 'none' | 'lobby' | 'game'): void {
    if (this.currentBgm === track) return;
    this.currentBgm = track;

    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
      this.bgmAudio = null;
    }
    if (track === 'none') return;

    const url = track === 'lobby' ? '/audio/bgm_lobby.ogg' : '/audio/bgm_game.mp3';
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.bgmVolume;
    this.bgmAudio = audio;
    if (!this.muted) {
      void audio.play().catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
      if (!this.muted && this.bgmAudio.paused) {
        void this.bgmAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }
}

export const soundManager = new SoundManager();
