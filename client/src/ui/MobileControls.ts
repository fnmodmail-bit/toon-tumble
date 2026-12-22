import { icon } from './Icons';

export interface MobileControlCallbacks {
  onMove: (x: number, y: number) => void;
  onJump: () => void;
  onDive: () => void;
  onEmote: () => void;
}

export class MobileControls {
  private root: HTMLElement;
  private cb: MobileControlCallbacks;
  private visible = false;
  private isTouchDevice = false;

  private joyZone: HTMLElement | null = null;
  private joyKnob: HTMLElement | null = null;
  private activeTouchId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private readonly maxRadius = 46;

  constructor(root: HTMLElement, cb: MobileControlCallbacks) {
    this.root = root;
    this.cb = cb;

    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    window.addEventListener(
      'touchstart',
      () => {
        if (!this.isTouchDevice) {
          this.isTouchDevice = true;
          if (this.visible) this.render();
        }
      },
      { passive: true }
    );
  }

  public setActive(playing: boolean): void {
    if (this.visible === playing) return;
    this.visible = playing;
    if (!playing) {
      this.activeTouchId = null;
      this.cb.onMove(0, 0);
      this.root.innerHTML = '';
      return;
    }
    if (this.isTouchDevice) {
      this.render();
    }
  }

  private render(): void {
    this.root.innerHTML = `
      <div class="mobile-hud">
        <div id="joy-zone" class="joy-base pointer-auto">
          <div id="joy-knob" class="joy-knob"></div>
        </div>
        <div class="mobile-actions pointer-auto">
          <button id="m-emote" class="m-btn m-btn-emote" aria-label="Selam">${icon('wave', 22)}</button>
          <button id="m-dive" class="m-btn m-btn-dive" aria-label="Dal">
            ${icon('dive', 24)}
            <span>DAL</span>
          </button>
          <button id="m-jump" class="m-btn m-btn-jump" aria-label="Zıpla">
            ${icon('jump', 28)}
            <span>ZIPLA</span>
          </button>
        </div>
      </div>
    `;

    this.joyZone = this.root.querySelector('#joy-zone');
    this.joyKnob = this.root.querySelector('#joy-knob');

    this.joyZone?.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        if (!t || !this.joyZone) return;
        this.activeTouchId = t.identifier;
        const rect = this.joyZone.getBoundingClientRect();
        this.joyCenterX = rect.left + rect.width / 2;
        this.joyCenterY = rect.top + rect.height / 2;
        this.updateJoystick(t.clientX, t.clientY);
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.activeTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.activeTouchId) {
            this.updateJoystick(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: true }
    );

    const endTouch = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          if (this.joyKnob) this.joyKnob.style.transform = 'translate(0px, 0px)';
          this.cb.onMove(0, 0);
          break;
        }
      }
    };
    window.addEventListener('touchend', endTouch, { passive: true });
    window.addEventListener('touchcancel', endTouch, { passive: true });

    const bindBtn = (id: string, fn: () => void) => {
      const el = this.root.querySelector(id);
      el?.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          fn();
        },
        { passive: false }
      );
    };

    bindBtn('#m-jump', () => this.cb.onJump());
    bindBtn('#m-dive', () => this.cb.onDive());
    bindBtn('#m-emote', () => this.cb.onEmote());
  }

  private updateJoystick(clientX: number, clientY: number): void {
    let dx = clientX - this.joyCenterX;
    let dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > this.maxRadius) {
      dx = (dx / dist) * this.maxRadius;
      dy = (dy / dist) * this.maxRadius;
    }
    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    this.cb.onMove(dx / this.maxRadius, dy / this.maxRadius);
  }
}
