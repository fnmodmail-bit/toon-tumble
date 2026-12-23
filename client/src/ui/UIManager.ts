import {
  ALL_MODES,
  BEAN_PALETTES,
  COSTUME_OPTIONS,
  MODE_INFO,
  PATTERN_OPTIONS,
} from '@shared/constants';
import type { BeanCosmetics, GameMode, PlaylistMode, RoomState } from '@shared/types';
import { soundManager } from '../audio/SoundManager';
import type { FeedEvent } from '../net/NetworkClient';
import { icon, type IconName } from './Icons';

export interface UICallbacks {
  onProfileChange: (name: string, cosmetics: BeanCosmetics) => void;
  onCreateRoom: (name: string, cosmetics: BeanCosmetics) => Promise<string | null>;
  onJoinRoom: (code: string, name: string, cosmetics: BeanCosmetics) => Promise<string | null>;
  onUpdateSettings: (patch: { playlist?: PlaylistMode; fillBots?: boolean }) => void;
  onStartGame: () => void;
  onReturnLobby: () => void;
  onCycleSpectate: () => void;
  onTabChange: (tab: 'play' | 'wardrobe') => void;
}

const MODE_ICON: Record<PlaylistMode, IconName> = {
  show: 'trophy',
  race: 'flag',
  doors: 'door',
  tiptoe: 'grid',
  climb: 'jump',
  crumble: 'sparkles',
  spin: 'spin',
  hex: 'hex',
};

export class UIManager {
  private root: HTMLElement;
  private cb: UICallbacks;
  private playerName: string;
  private cosmetics: BeanCosmetics;
  private joinCode = '';
  private errorMsg = '';
  private copiedToast = false;
  private activeTab: 'play' | 'wardrobe' = 'play';
  private wardrobeTab: 'costume' | 'color' | 'pattern' = 'costume';
  private modePickerOpen = false;
  private isTouchDevice = false;
  private serverConnected = false;
  private isConnectingAction = false;

  private feedItems: { id: number; text: string; kind: 'qualify' | 'eliminated' }[] = [];
  private nextFeedId = 1;
  private lastRenderKey = '';

  // Live HUD refs (updated without full DOM re-render)
  private timerEl: HTMLElement | null = null;
  private counterEl: HTMLElement | null = null;
  private countdownEl: HTMLElement | null = null;
  private feedContainer: HTMLElement | null = null;
  private spectateNameEl: HTMLElement | null = null;

  constructor(root: HTMLElement, initialName: string, initialCosmetics: BeanCosmetics, cb: UICallbacks) {
    this.root = root;
    this.playerName = initialName;
    this.cosmetics = { ...initialCosmetics };
    this.cb = cb;

    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    if (urlRoom) {
      this.joinCode = urlRoom.toUpperCase().slice(0, 4);
    }

    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    window.addEventListener(
      'touchstart',
      () => {
        if (!this.isTouchDevice) {
          this.isTouchDevice = true;
          this.lastRenderKey = '';
        }
      },
      { passive: true }
    );

    document.addEventListener('fullscreenchange', () => {
      this.syncFullscreenButton();
    });

    this.render(null, '', null);
  }

  public getActiveTab(): 'play' | 'wardrobe' {
    return this.activeTab;
  }

  public setConnected(connected: boolean): void {
    if (this.serverConnected === connected) return;
    this.serverConnected = connected;
    if (!this.root.querySelector('#btn-start') && !this.root.querySelector('#hud-timer')) {
      this.render(null, '', null);
    }
  }

  public pushFeed(ev: FeedEvent): void {
    const id = this.nextFeedId++;
    const text =
      ev.type === 'qualify'
        ? `${ev.playerName} bitirdi (#${ev.rank ?? ''})`
        : `${ev.playerName} elendi`;
    this.feedItems.push({ id, text, kind: ev.type });
    if (this.feedItems.length > 4) this.feedItems.shift();
    this.renderFeedOnly();
    window.setTimeout(() => {
      this.feedItems = this.feedItems.filter((f) => f.id !== id);
      this.renderFeedOnly();
    }, 3600);
  }

  private renderFeedOnly(): void {
    if (!this.feedContainer) return;
    this.feedContainer.innerHTML = this.feedItems
      .map(
        (f) =>
          `<div class="feed-item ${f.kind}">${icon(f.kind === 'qualify' ? 'trophy' : 'sparkles', 15)}<span>${escapeHtml(f.text)}</span></div>`
      )
      .join('');
  }

  public updateLiveHud(state: RoomState | null, myId: string, spectatingName: string | null): void {
    if (!state) return;

    const playerSig = Object.values(state.players)
      .map((p) => `${p.id}:${p.name}:${p.isHost}:${p.cosmetics.colorIndex}:${p.cosmetics.costume}:${p.score}:${p.qualified}:${p.eliminated}`)
      .join('|');
    const key = `${state.code}|${state.phase}|${state.currentMode}|${state.roundNumber}|${state.settings.playlist}|${state.settings.fillBots}|${state.lobbyVotes.length}|${this.activeTab}|${this.wardrobeTab}|${this.modePickerOpen}|${this.copiedToast}|${playerSig}`;

    if (key !== this.lastRenderKey) {
      // Avoid stealing focus while user is actively editing their nickname input!
      const isEditingName = document.activeElement?.id === 'inp-name';
      if (!isEditingName) {
        this.lastRenderKey = key;
        this.render(state, myId, spectatingName);
      }
    }

    if (this.timerEl) {
      this.timerEl.textContent = `${Math.max(0, Math.ceil(state.phaseTimer))}s`;
    }
    if (this.counterEl) {
      const all = Object.values(state.players);
      const isRace =
        state.currentMode === 'race' ||
        state.currentMode === 'doors' ||
        state.currentMode === 'tiptoe' ||
        state.currentMode === 'climb' ||
        state.currentMode === 'crumble';
      if (isRace) {
        this.counterEl.textContent = `BİTİREN: ${state.qualifiedCount} / ${state.qualifyLimit}`;
      } else {
        const alive = all.filter((p) => !p.eliminated).length;
        this.counterEl.textContent = `KALAN: ${alive} / ${all.length}`;
      }
    }
    if (this.countdownEl && state.phase === 'countdown') {
      const n = Math.ceil(state.phaseTimer);
      this.countdownEl.textContent = n > 0 ? String(n) : 'BAŞLA!';
    }
    if (this.spectateNameEl && spectatingName) {
      this.spectateNameEl.textContent = `İzleniyor: ${spectatingName}`;
    }
  }

  private renderTopBar(): string {
    return `
      <div class="fg-topbar">
        <div class="fg-brand pointer-auto">
          ${icon('crown', 20)}
          <span class="fg-brand-text">TOON TUMBLE</span>
        </div>

        <div class="fg-nav-tabs pointer-auto">
          <button id="tab-play" class="fg-tab ${this.activeTab === 'play' ? 'active' : ''}">
            ${icon('play', 16)}
            <span>OYNA</span>
          </button>
          <button id="tab-wardrobe" class="fg-tab ${this.activeTab === 'wardrobe' ? 'active' : ''}">
            ${icon('wardrobe', 17)}
            <span>KOSTÜM</span>
          </button>
        </div>

        <div class="fg-top-right pointer-auto">
          <div class="fg-name-pill" title="İsmini değiştirmek için tıkla">
            ${icon('edit', 15)}
            <input id="inp-name" class="fg-name-input" maxlength="14" value="${escapeHtml(this.playerName)}" placeholder="İsmin..." aria-label="Oyuncu İsmi" />
          </div>
          <button id="btn-fullscreen" class="fg-icon-btn" title="Tam Ekran" aria-label="Tam Ekran">
            ${icon(document.fullscreenElement ? 'exitFullscreen' : 'fullscreen', 19)}
          </button>
          <button id="btn-mute" class="fg-icon-btn" title="Sesi Aç / Kapat" aria-label="Ses">
            ${icon(soundManager.isMuted() ? 'volumeOff' : 'volumeOn', 20)}
          </button>
        </div>
      </div>
    `;
  }

  private renderWardrobeDrawer(): string {
    let body = '';
    if (this.wardrobeTab === 'costume') {
      body = `
        <div class="costume-grid">
          ${COSTUME_OPTIONS.map(
            (c) => `
            <button class="costume-card ${this.cosmetics.costume === c.id ? 'active' : ''}" data-costume="${c.id}">
              <span class="costume-title">${c.label}</span>
              <span class="costume-tag">${c.tag}</span>
            </button>
          `
          ).join('')}
        </div>
      `;
    } else if (this.wardrobeTab === 'color') {
      body = `
        <div class="swatch-grid">
          ${BEAN_PALETTES.map(
            (pal, idx) =>
              `<button class="swatch ${this.cosmetics.colorIndex === idx ? 'selected' : ''}" data-color="${idx}" title="${pal.name}" style="background:linear-gradient(135deg, ${pal.primary} 55%, ${pal.secondary} 55%);"></button>`
          ).join('')}
        </div>
      `;
    } else {
      body = `
        <div class="costume-grid">
          ${PATTERN_OPTIONS.map(
            (pt) => `
            <button class="costume-card ${this.cosmetics.pattern === pt.id ? 'active' : ''}" data-pattern="${pt.id}">
              <span class="costume-title">${pt.label}</span>
              <span class="costume-tag">Gövde Deseni</span>
            </button>
          `
          ).join('')}
        </div>
      `;
    }

    return `
      <div class="fg-wardrobe pointer-auto">
        <div class="fg-subtabs">
          <button class="fg-subtab ${this.wardrobeTab === 'costume' ? 'active' : ''}" data-wtab="costume">Kostüm</button>
          <button class="fg-subtab ${this.wardrobeTab === 'color' ? 'active' : ''}" data-wtab="color">Renk</button>
          <button class="fg-subtab ${this.wardrobeTab === 'pattern' ? 'active' : ''}" data-wtab="pattern">Desen</button>
        </div>
        ${body}
      </div>
      <div class="fg-spin-hint">Karakteri döndürmek için sürükle</div>
    `;
  }

  public render(state: RoomState | null, myId: string, spectatingName: string | null): void {
    this.timerEl = null;
    this.counterEl = null;
    this.countdownEl = null;
    this.feedContainer = null;
    this.spectateNameEl = null;

    // ==================== HOME SCREEN (NOT IN ROOM) ====================
    if (!state) {
      this.root.innerHTML = `
        ${this.renderTopBar()}

        ${this.activeTab === 'wardrobe' ? this.renderWardrobeDrawer() : ''}

        ${
          this.activeTab === 'play'
            ? `
            <div class="fg-bottom-left pointer-auto">
              ${!this.serverConnected ? `<div class="error-toast" style="background:#fff7d6;border-color:var(--yellow-dark);color:var(--ink);">Sunucu uyandırılıyor, lütfen bekle...</div>` : ''}
              ${this.errorMsg ? `<div class="error-toast">${escapeHtml(this.errorMsg)}</div>` : ''}
              <div class="fg-join-strip">
                <input id="inp-code" class="fg-code-input" maxlength="4" value="${escapeHtml(this.joinCode)}" placeholder="KOD" aria-label="Oda Kodu" />
                <button id="btn-join" class="fg-btn yellow" ${this.isConnectingAction ? 'disabled' : ''}>
                  ${icon('users', 17)}
                  <span>${this.isConnectingAction ? '...' : 'KATIL'}</span>
                </button>
              </div>
            </div>

            <div class="fg-bottom-right pointer-auto">
              <button id="btn-create" class="fg-play-cta" ${this.isConnectingAction ? 'disabled' : ''}>
                ${icon('play', 26)}
                <span>${this.isConnectingAction ? 'BAĞLANIYOR...' : 'ODA KUR'}</span>
              </button>
            </div>
            <div class="fg-spin-hint">Karakteri döndürmek için sürükle</div>
          `
            : ''
        }
      `;
      this.bindSharedTopEvents(null);
      this.bindHomeEvents();
      this.bindWardrobeEvents(null);
      return;
    }

    const me = state.players[myId];
    const isHost = Boolean(me?.isHost);

    // ==================== FALL GUYS LOBBY SCREEN ====================
    if (state.phase === 'lobby') {
      const players = Object.values(state.players);
      const playlist = state.settings.playlist;
      const modeTitle = playlist === 'show' ? 'TAM ŞOV (3 TUR)' : MODE_INFO[playlist].title;
      const modeBadge = playlist === 'show' ? 'KARIŞIK ŞOV' : MODE_INFO[playlist].badge;
      const playlistOptions: { id: PlaylistMode; label: string; sub: string }[] = [
        { id: 'show', label: 'Tam Şov (3 Tur)', sub: 'Rastgele 3 bölüm + Final' },
        ...ALL_MODES.map((m: GameMode) => ({ id: m as PlaylistMode, label: MODE_INFO[m].title, sub: MODE_INFO[m].badge })),
      ];

      this.root.innerHTML = `
        ${this.renderTopBar()}

        ${
          this.activeTab === 'wardrobe'
            ? this.renderWardrobeDrawer()
            : `
            <div class="fg-squad-box pointer-auto">
              <div class="fg-room-pill">
                <div>
                  <div class="fg-room-label">ODA KODU</div>
                  <div class="fg-room-code">${escapeHtml(state.code)}</div>
                </div>
                <button id="btn-copy-link" class="fg-btn small ${this.copiedToast ? 'yellow' : ''}" title="Davet linkini kopyala">
                  ${icon(this.copiedToast ? 'check' : 'link', 15)}
                  <span>${this.copiedToast ? 'Kopyalandı' : 'Davet'}</span>
                </button>
              </div>
              <div class="fg-squad-list">
                ${players
                  .map((p) => {
                    const pal = BEAN_PALETTES[p.cosmetics.colorIndex % BEAN_PALETTES.length];
                    return `
                    <div class="fg-squad-chip">
                      <span class="fg-dot" style="background:${pal.primary};"></span>
                      <span>${escapeHtml(p.name)}</span>
                      ${p.isHost ? `<span style="color:#ff2e7e;display:inline-flex;">${icon('crown', 14)}</span>` : ''}
                    </div>`;
                  })
                  .join('')}
              </div>
            </div>

            <div class="fg-bottom-right pointer-auto">
              <button id="btn-toggle-bots" class="fg-bot-toggle ${state.settings.fillBots ? 'on' : ''}" ${isHost ? '' : 'disabled'}>
                ${icon('bot', 16)}
                <span>Botlarla Doldur: ${state.settings.fillBots ? 'AÇIK' : 'KAPALI'}</span>
              </button>

              <div style="position:relative;">
                ${
                  this.modePickerOpen && isHost
                    ? `
                    <div class="fg-mode-popover">
                      ${playlistOptions
                        .map(
                          (opt) => `
                          <button class="fg-mode-option ${playlist === opt.id ? 'active' : ''}" data-playlist="${opt.id}">
                            <span style="display:inline-flex;align-items:center;gap:8px;">
                              ${icon(MODE_ICON[opt.id], 17)}
                              <span>${opt.label}</span>
                            </span>
                            <small style="opacity:0.65;font-family:'Nunito',sans-serif;font-weight:900;">${opt.sub}</small>
                          </button>
                        `
                        )
                        .join('')}
                    </div>
                  `
                    : ''
                }
                <button id="btn-mode-ticket" class="fg-mode-ticket" ${isHost ? '' : 'disabled'}>
                  <div style="text-align:left;">
                    <span class="fg-mode-badge">${icon(MODE_ICON[playlist], 12)} ${modeBadge}</span>
                    <div class="fg-mode-name">${modeTitle}</div>
                  </div>
                  ${isHost ? icon(this.modePickerOpen ? 'close' : 'chevronDown', 20) : ''}
                </button>
              </div>

              ${
                isHost
                  ? `<button id="btn-start" class="fg-play-cta">
                      ${icon('play', 26)}
                      <span>BAŞLAT</span>
                    </button>`
                  : `<div class="fg-mode-ticket" style="background:var(--yellow);cursor:default;">
                      <span>Kurucunun başlatması bekleniyor...</span>
                    </div>`
              }
            </div>
          `
        }
      `;

      this.bindSharedTopEvents(state);
      this.bindLobbyEvents(state.code, isHost);
      this.bindWardrobeEvents(state);
      return;
    }

    // ==================== VICTORY PODIUM ====================
    if (state.phase === 'podium') {
      const sorted = Object.values(state.players).sort((a, b) => b.score - a.score);
      const winner = sorted[0];
      this.root.innerHTML = `
        <div class="fg-topbar">
          <div class="fg-brand" style="background:var(--yellow);color:var(--ink);">
            ${icon('crown', 20)}
            <span>ŞAMPİYON: ${escapeHtml(winner?.name ?? '')}</span>
          </div>
          <button id="btn-mute" class="fg-icon-btn pointer-auto" aria-label="Ses">
            ${icon(soundManager.isMuted() ? 'volumeOff' : 'volumeOn', 20)}
          </button>
        </div>

        <div class="podium-overlay pointer-auto">
          <div class="podium-card">
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;font-family:'Fredoka',sans-serif;font-size:1.1rem;">
              ${icon('trophy', 20)}
              <span>SKOR TABLOSU</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;">
              ${sorted
                .slice(0, 6)
                .map((p, idx) => {
                  const rCls = idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : '';
                  return `<div class="score-row">
                    <span><span class="rank-badge ${rCls}">#${idx + 1}</span>${escapeHtml(p.name)} ${p.isBot ? '<small style="opacity:0.55;">(BOT)</small>' : ''}</span>
                    <span class="font-display" style="color:var(--purple);">${p.score} PUAN</span>
                  </div>`;
                })
                .join('')}
            </div>
            ${
              isHost
                ? `<div style="display:flex;gap:10px;justify-content:center;margin-top:4px;">
                    <button id="btn-play-again" class="fg-btn pink">${icon('refresh', 17)}<span>TEKRAR OYNA</span></button>
                    <button id="btn-back-lobby" class="fg-btn">${icon('home', 17)}<span>LOBİYE DÖN</span></button>
                  </div>`
                : `<div style="text-align:center;font-weight:900;">Kurucunun yeni oyun başlatması bekleniyor...</div>`
            }
          </div>
        </div>
      `;
      this.root.querySelector('#btn-play-again')?.addEventListener('click', () => {
        soundManager.play('ui_click');
        this.cb.onStartGame();
      });
      this.root.querySelector('#btn-back-lobby')?.addEventListener('click', () => {
        soundManager.play('ui_click');
        this.cb.onReturnLobby();
      });
      this.bindMuteEvent();
      return;
    }

    // ==================== IN-GAME HUD ====================
    const info = MODE_INFO[state.currentMode];
    const isSpectating = Boolean(me && (me.qualified || me.eliminated) && state.phase === 'playing');
    const humanCount = Object.values(state.players).filter((p) => !p.isBot).length;
    const votedLobby = state.lobbyVotes.includes(myId);
    const lobbyVoteText = isHost
      ? 'Lobiye Dön'
      : votedLobby
        ? `Bekleniyor (${state.lobbyVotes.length}/${humanCount})`
        : `Lobiye Dön${state.lobbyVotes.length > 0 ? ` (${state.lobbyVotes.length}/${humanCount})` : ''}`;

    let centerOverlay = '';
    if (state.phase === 'intro') {
      centerOverlay = `
        <div class="center-banner">
          <div class="intro-card">
            <span class="hud-badge" style="background:${info.color};font-size:0.9rem;">TUR ${state.roundNumber} / ${state.totalRounds} · ${info.badge}</span>
            <h2 class="intro-title">${info.title}</h2>
            <p style="font-weight:800;font-size:1.05rem;margin:6px 0 0;">${info.subtitle}</p>
          </div>
        </div>
      `;
    } else if (state.phase === 'countdown') {
      centerOverlay = `
        <div class="center-banner">
          <div id="hud-countdown" class="countdown-num">${Math.max(1, Math.ceil(state.phaseTimer))}</div>
        </div>
      `;
    } else if (state.phase === 'round_end') {
      const sorted = Object.values(state.players).sort((a, b) => b.score - a.score);
      centerOverlay = `
        <div class="center-banner">
          <div class="intro-card">
            <span class="hud-badge" style="background:var(--purple);">TUR TAMAMLANDI</span>
            <h2 class="intro-title" style="font-size:2.2rem;">SIRALAMA</h2>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px;text-align:left;">
              ${sorted
                .slice(0, 5)
                .map(
                  (p, i) => `<div class="score-row">
                  <span><span class="rank-badge ${i === 0 ? 'r1' : i === 1 ? 'r2' : i === 2 ? 'r3' : ''}">#${i + 1}</span>${escapeHtml(p.name)}</span>
                  <span style="color:var(--pink);">${p.score} P</span>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-pill">
          <span class="hud-badge" style="background:${info.color};">TUR ${state.roundNumber}/${state.totalRounds}</span>
          <span>${info.title}</span>
        </div>
        <div id="hud-timer" class="hud-pill hud-timer">${Math.max(0, Math.ceil(state.phaseTimer))}s</div>
        <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
          <div id="hud-counter" class="hud-pill">...</div>
          <button id="btn-hud-lobby" class="fg-icon-btn" title="${lobbyVoteText}" aria-label="Lobiye Dön">
            ${icon('home', 18)}
          </button>
          <button id="btn-fullscreen" class="fg-icon-btn" title="Tam Ekran" aria-label="Tam Ekran">
            ${icon(document.fullscreenElement ? 'exitFullscreen' : 'fullscreen', 18)}
          </button>
          <button id="btn-mute" class="fg-icon-btn" aria-label="Ses">
            ${icon(soundManager.isMuted() ? 'volumeOff' : 'volumeOn', 19)}
          </button>
        </div>
      </div>

      <div id="hud-feed" class="feed-box"></div>

      ${centerOverlay}

      ${
        isSpectating
          ? `<div class="spectate-pill pointer-auto">
              ${icon('eye', 18)}
              <span id="spectate-name">${me.qualified ? 'BİTİRDİN!' : 'ELENDİN!'} ${spectatingName ? `· İzleniyor: ${escapeHtml(spectatingName)}` : ''}</span>
              <button id="btn-next-spec" class="fg-btn small yellow">Değiştir</button>
              <button id="btn-spec-lobby" class="fg-btn small pink">${icon('home', 14)}<span>${lobbyVoteText}</span></button>
            </div>`
          : ''
      }

      ${
        this.isTouchDevice
          ? ''
          : `<div class="controls-bar">
              <span><span class="kbd">WASD</span>Hareket</span>
              <span><span class="kbd">SPACE</span>Zıpla</span>
              <span><span class="kbd">SHIFT / SAĞ TIK</span>Dal</span>
              <span><span class="kbd">F</span>Selam</span>
              <span><span class="kbd">SÜRÜKLE</span>Kamera</span>
            </div>`
      }
    `;

    this.timerEl = this.root.querySelector('#hud-timer');
    this.counterEl = this.root.querySelector('#hud-counter');
    this.countdownEl = this.root.querySelector('#hud-countdown');
    this.feedContainer = this.root.querySelector('#hud-feed');
    this.spectateNameEl = this.root.querySelector('#spectate-name');
    this.renderFeedOnly();

    this.root.querySelector('#btn-next-spec')?.addEventListener('click', () => {
      soundManager.play('ui_click');
      this.cb.onCycleSpectate();
    });
    const onLobbyClick = () => {
      soundManager.play('ui_click');
      this.cb.onReturnLobby();
    };
    this.root.querySelector('#btn-hud-lobby')?.addEventListener('click', onLobbyClick);
    this.root.querySelector('#btn-spec-lobby')?.addEventListener('click', onLobbyClick);
    this.bindMuteEvent();
  }

  private bindSharedTopEvents(state: RoomState | null): void {
    this.root.querySelector('#tab-play')?.addEventListener('click', () => {
      soundManager.unlock();
      soundManager.play('ui_click');
      this.activeTab = 'play';
      this.cb.onTabChange('play');
      this.lastRenderKey = '';
      this.render(state, state ? Object.keys(state.players).find((id) => state.players[id].name === this.playerName) ?? '' : '', null);
    });

    this.root.querySelector('#tab-wardrobe')?.addEventListener('click', () => {
      soundManager.unlock();
      soundManager.play('ui_click');
      this.activeTab = 'wardrobe';
      this.modePickerOpen = false;
      this.cb.onTabChange('wardrobe');
      this.lastRenderKey = '';
      this.render(state, state ? Object.keys(state.players).find((id) => state.players[id].name === this.playerName) ?? '' : '', null);
    });

    const nameInput = this.root.querySelector<HTMLInputElement>('#inp-name');
    nameInput?.addEventListener('input', () => {
      this.playerName = nameInput.value;
      this.cb.onProfileChange(this.playerName, this.cosmetics);
    });
    nameInput?.addEventListener('blur', () => {
      const clean = this.playerName.trim() || 'Oyuncu';
      this.playerName = clean;
      nameInput.value = clean;
      this.cb.onProfileChange(clean, this.cosmetics);
    });

    this.bindMuteEvent();
  }

  private bindHomeEvents(): void {
    const codeInput = this.root.querySelector<HTMLInputElement>('#inp-code');
    codeInput?.addEventListener('input', () => {
      this.joinCode = codeInput.value.toUpperCase();
    });

    this.root.querySelector('#btn-create')?.addEventListener('click', async () => {
      if (this.isConnectingAction) return;
      soundManager.unlock();
      soundManager.play('ui_click');
      this.errorMsg = '';
      this.isConnectingAction = true;
      this.render(null, '', null);
      const err = await this.cb.onCreateRoom(this.playerName || 'Oyuncu', this.cosmetics);
      this.isConnectingAction = false;
      if (err) {
        this.errorMsg = err;
        this.render(null, '', null);
      }
    });

    this.root.querySelector('#btn-join')?.addEventListener('click', async () => {
      if (this.isConnectingAction) return;
      soundManager.unlock();
      soundManager.play('ui_click');
      this.errorMsg = '';
      this.isConnectingAction = true;
      this.render(null, '', null);
      const err = await this.cb.onJoinRoom(this.joinCode, this.playerName || 'Oyuncu', this.cosmetics);
      this.isConnectingAction = false;
      if (err) {
        this.errorMsg = err;
        this.render(null, '', null);
      }
    });
  }

  private bindLobbyEvents(roomCode: string, isHost: boolean): void {
    this.root.querySelector('#btn-copy-link')?.addEventListener('click', () => {
      soundManager.play('ui_click');
      const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
      void navigator.clipboard?.writeText(url);
      this.copiedToast = true;
      this.lastRenderKey = '';
      window.setTimeout(() => {
        this.copiedToast = false;
        this.lastRenderKey = '';
      }, 2200);
    });

    if (isHost) {
      this.root.querySelector('#btn-mode-ticket')?.addEventListener('click', () => {
        soundManager.play('ui_click');
        this.modePickerOpen = !this.modePickerOpen;
        this.lastRenderKey = '';
      });

      this.root.querySelectorAll<HTMLButtonElement>('[data-playlist]').forEach((btn) => {
        btn.addEventListener('click', () => {
          soundManager.play('ui_click');
          this.modePickerOpen = false;
          this.cb.onUpdateSettings({ playlist: btn.dataset.playlist as PlaylistMode });
        });
      });

      this.root.querySelector('#btn-toggle-bots')?.addEventListener('click', () => {
        soundManager.play('ui_click');
        const isOn = this.root.querySelector('#btn-toggle-bots')?.classList.contains('on');
        this.cb.onUpdateSettings({ fillBots: !isOn });
      });

      this.root.querySelector('#btn-start')?.addEventListener('click', () => {
        soundManager.unlock();
        soundManager.play('go_horn', { volume: 0.7 });
        this.modePickerOpen = false;
        this.activeTab = 'play';
        this.cb.onStartGame();
      });
    }
  }

  private bindWardrobeEvents(state: RoomState | null): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-wtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.play('ui_click');
        this.wardrobeTab = btn.dataset.wtab as 'costume' | 'color' | 'pattern';
        this.lastRenderKey = '';
        if (!state) this.render(null, '', null);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-costume]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.unlock();
        soundManager.play('ui_click');
        this.cosmetics = { ...this.cosmetics, costume: btn.dataset.costume as BeanCosmetics['costume'] };
        this.cb.onProfileChange(this.playerName, this.cosmetics);
        this.lastRenderKey = '';
        if (!state) this.render(null, '', null);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.unlock();
        soundManager.play('ui_click');
        this.cosmetics = { ...this.cosmetics, colorIndex: Number(btn.dataset.color) };
        this.cb.onProfileChange(this.playerName, this.cosmetics);
        this.lastRenderKey = '';
        if (!state) this.render(null, '', null);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-pattern]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.unlock();
        soundManager.play('ui_click');
        this.cosmetics = { ...this.cosmetics, pattern: btn.dataset.pattern as BeanCosmetics['pattern'] };
        this.cb.onProfileChange(this.playerName, this.cosmetics);
        this.lastRenderKey = '';
        if (!state) this.render(null, '', null);
      });
    });
  }

  private bindMuteEvent(): void {
    this.root.querySelector('#btn-mute')?.addEventListener('click', () => {
      soundManager.unlock();
      soundManager.toggleMute();
      const btn = this.root.querySelector('#btn-mute');
      if (btn) btn.innerHTML = icon(soundManager.isMuted() ? 'volumeOff' : 'volumeOn', 20);
    });

    this.root.querySelector('#btn-fullscreen')?.addEventListener('click', () => {
      soundManager.unlock();
      soundManager.play('ui_click');
      void this.toggleFullscreen();
    });
  }

  private async toggleFullscreen(): Promise<void> {
    const doc = document as Document & { webkitExitFullscreen?: () => Promise<void>; webkitFullscreenElement?: Element };
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      }
    } catch {
      // Some iOS browsers restrict programmatic fullscreen; fail silently
    }
    this.syncFullscreenButton();
  }

  private syncFullscreenButton(): void {
    const btn = this.root.querySelector('#btn-fullscreen');
    if (btn) {
      btn.innerHTML = icon(document.fullscreenElement ? 'exitFullscreen' : 'fullscreen', 19);
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}
