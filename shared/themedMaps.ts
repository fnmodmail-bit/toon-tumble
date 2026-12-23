import type { BoxPlatformDef, BumperDef, PendulumDef, SweeperDef } from './constants.js';
import type { ThemedCourseMode } from './types.js';

export type MapThemeName = 'sunny' | 'ice' | 'volcano' | 'space' | 'candy' | 'cyber' | 'jungle';

export interface BouncePadDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  color: string;
}

export interface SceneryPropPlacement {
  x: number;
  y: number;
  z: number;
  scale?: number;
  rotY?: number;
}

export interface ThemedCourseDef {
  mode: ThemedCourseMode;
  theme: MapThemeName;
  propUrl: string;
  props: SceneryPropPlacement[];
  platforms: BoxPlatformDef[];
  bumpers: BumperDef[];
  sweepers: SweeperDef[];
  pendulums: PendulumDef[];
  bouncePads: BouncePadDef[];
  checkpoints: { z: number; y: number }[];
  finishZ: number;
  killY: number;
  gravityScale: number; // < 1 for Space low gravity!
  frictionScale: number; // < 1 for slippery Ice!
  seaColor?: string;
  archColor: string;
}

export const THEMED_COURSES: Record<ThemedCourseMode, ThemedCourseDef> = {
  // ==================== 8. BUZUL KAYDIRAĞI (ARCTIC ICE SLIDE — 210m) ====================
  ice_race: {
    mode: 'ice_race',
    theme: 'ice',
    propUrl: '/models/prop_crystal.glb',
    props: [
      { x: -12, y: 0, z: -12, scale: 1.5 },
      { x: 12, y: 0, z: -28, scale: 1.8, rotY: 1.2 },
      { x: -13, y: 0.5, z: -58, scale: 2.0, rotY: 0.6 },
      { x: 13, y: 0.5, z: -90, scale: 1.9, rotY: 2.1 },
      { x: -12, y: 1.5, z: -125, scale: 2.2 },
      { x: 12, y: 2.0, z: -162, scale: 2.0, rotY: 1.7 },
      { x: -11, y: 2.5, z: -190, scale: 1.8 },
    ],
    platforms: [
      { id: 'i_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#E0F2FE', kind: 'start' },
      { id: 'i_chute1', x: 0, y: -0.2, z: -20, w: 14, h: 1.4, d: 34, color: '#7DD3FC', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.8 },
      { id: 'i_deck1', x: 0, y: 0, z: -50, w: 18, h: 1.5, d: 24, color: '#BAE6FD', kind: 'checkpoint' },
      { id: 'i_glac1', x: -4.5, y: 0.4, z: -72, w: 6.5, h: 1.2, d: 16, color: '#38BDF8', kind: 'normal' },
      { id: 'i_glac2', x: 4.5, y: 0.4, z: -72, w: 6.5, h: 1.2, d: 16, color: '#38BDF8', kind: 'normal' },
      { id: 'i_mov1', x: 0, y: 0.8, z: -88, w: 7.5, h: 1.2, d: 8, color: '#818CF8', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.5, movePhase: 0 },
      { id: 'i_deck2', x: 0, y: 1.2, z: -112, w: 18, h: 1.5, d: 32, color: '#E0F2FE', kind: 'checkpoint' },
      { id: 'i_mov2', x: 0, y: 1.6, z: -136, w: 7.0, h: 1.2, d: 8, color: '#A78BFA', kind: 'moving', moveAxis: 'x', moveAmp: 5.8, moveSpeed: 1.75, movePhase: 1.6 },
      { id: 'i_chute2', x: 0, y: 2.0, z: -162, w: 12, h: 1.4, d: 38, color: '#67E8F9', kind: 'conveyor', conveyorVx: 0, conveyorVz: -6.2 },
      { id: 'i_finish', x: 0, y: 2.2, z: -194, w: 20, h: 1.6, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: -4.5, y: 0.75, z: -45, radius: 1.45, height: 1.9, force: 17, color: '#38BDF8' },
      { x: 4.5, y: 0.75, z: -45, radius: 1.45, height: 1.9, force: 17, color: '#38BDF8' },
      { x: 0, y: 0.75, z: -53, radius: 1.7, height: 2.0, force: 18, color: '#A78BFA' },
      { x: -4.0, y: 1.95, z: -158, radius: 1.35, height: 1.8, force: 16, color: '#818CF8' },
      { x: 4.0, y: 1.95, z: -168, radius: 1.35, height: 1.8, force: 16, color: '#818CF8' },
    ],
    sweepers: [
      { x: 0, y: 2.45, z: -105, radius: 7.2, barRadius: 0.42, speed: 1.9, phase: 0, color: '#38BDF8' },
      { x: 0, y: 2.45, z: -120, radius: 7.2, barRadius: 0.42, speed: -2.1, phase: 1.4, color: '#A78BFA' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 11.5, pivotZ: -72, length: 8.2, bobRadius: 1.45, maxAngle: 0.92, speed: 2.0, phase: 0, color: '#67E8F9' },
      { pivotX: 0, pivotY: 12.2, pivotZ: -162, length: 7.8, bobRadius: 1.45, maxAngle: 0.94, speed: 2.3, phase: 1.2, color: '#818CF8' },
    ],
    bouncePads: [
      { x: 0, y: 0.78, z: -60, radius: 2.2, boostY: 16.5, color: '#00F5D4' },
      { x: 0, y: 1.98, z: -126, radius: 2.2, boostY: 16.5, color: '#00F5D4' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -42, y: 1.6 },
      { z: -99, y: 2.5 },
      { z: -146, y: 3.4 },
    ],
    finishZ: -187,
    killY: -12,
    gravityScale: 1.0,
    frictionScale: 0.24, // Slippery ice!
    seaColor: '#0284C7',
    archColor: '#38BDF8',
  },

  // ==================== 9. VOLKAN KAÇIŞI (VOLCANIC LAVA CAVERN — 200m) ====================
  volcano: {
    mode: 'volcano',
    theme: 'volcano',
    propUrl: '/models/prop_volcano.glb',
    props: [
      { x: -13, y: -3, z: -16, scale: 1.5 },
      { x: 13, y: -3, z: -38, scale: 1.7 },
      { x: -14, y: -2, z: -72, scale: 1.9 },
      { x: 14, y: -2, z: -108, scale: 1.8 },
      { x: -13, y: -1, z: -144, scale: 2.0 },
      { x: 13, y: -1, z: -176, scale: 1.9 },
    ],
    platforms: [
      { id: 'v_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#3F2E3E', kind: 'start' },
      { id: 'v_step1', x: -4.8, y: 0.4, z: -14, w: 6.2, h: 1.4, d: 16, color: '#523A4A', kind: 'normal' },
      { id: 'v_step2', x: 4.8, y: 0.4, z: -14, w: 6.2, h: 1.4, d: 16, color: '#523A4A', kind: 'normal' },
      { id: 'v_deck1', x: 0, y: 0.8, z: -38, w: 18, h: 1.5, d: 24, color: '#4A2C35', kind: 'checkpoint' },
      { id: 'v_mov1', x: 0, y: 1.2, z: -57, w: 7.0, h: 1.2, d: 7.5, color: '#FF5400', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.65, movePhase: 0 },
      { id: 'v_mov2', x: 0, y: 1.6, z: -67, w: 7.0, h: 1.2, d: 7.5, color: '#FF9E00', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.75, movePhase: Math.PI },
      { id: 'v_deck2', x: 0, y: 2.0, z: -92, w: 16, h: 1.5, d: 34, color: '#3F2E3E', kind: 'checkpoint' },
      { id: 'v_conv_l', x: -4.8, y: 2.4, z: -122, w: 5.0, h: 1.2, d: 20, color: '#FF4800', kind: 'conveyor', conveyorVx: 0, conveyorVz: 3.6 },
      { id: 'v_conv_r', x: 4.8, y: 2.4, z: -122, w: 5.0, h: 1.2, d: 20, color: '#FF9E00', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.0 },
      { id: 'v_deck3', x: 0, y: 2.8, z: -152, w: 18, h: 1.5, d: 28, color: '#4A2C35', kind: 'checkpoint' },
      { id: 'v_finish', x: 0, y: 3.2, z: -182, w: 20, h: 1.8, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: 0, y: 1.55, z: -34, radius: 1.75, height: 2.1, force: 19, color: '#FF5400' },
      { x: -5, y: 1.55, z: -42, radius: 1.4, height: 1.9, force: 17, color: '#FF9E00' },
      { x: 5, y: 1.55, z: -42, radius: 1.4, height: 1.9, force: 17, color: '#FF9E00' },
      { x: -4.5, y: 3.55, z: -148, radius: 1.5, height: 2.0, force: 18, color: '#FF4800' },
      { x: 4.5, y: 3.55, z: -148, radius: 1.5, height: 2.0, force: 18, color: '#FF4800' },
    ],
    sweepers: [
      { x: 0, y: 3.25, z: -84, radius: 7.0, barRadius: 0.44, speed: 2.0, phase: 0, color: '#FF5400' },
      { x: 0, y: 3.25, z: -100, radius: 7.0, barRadius: 0.44, speed: -2.2, phase: 1.1, color: '#FFBD00' },
      { x: 0, y: 4.05, z: -156, radius: 7.4, barRadius: 0.44, speed: 2.25, phase: 0.5, color: '#FF4800' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 11.8, pivotZ: -14, length: 8.2, bobRadius: 1.5, maxAngle: 0.94, speed: 2.15, phase: 0, color: '#FF5400' },
      { pivotX: 0, pivotY: 12.6, pivotZ: -92, length: 8.2, bobRadius: 1.5, maxAngle: 0.96, speed: 2.35, phase: 1.3, color: '#FF9E00' },
      { pivotX: 0, pivotY: 13.0, pivotZ: -122, length: 8.0, bobRadius: 1.45, maxAngle: 0.94, speed: -2.2, phase: 0.7, color: '#FF4800' },
    ],
    bouncePads: [
      { x: 0, y: 3.58, z: -164, radius: 2.4, boostY: 17.5, color: '#FF9E00' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -30, y: 2.0 },
      { z: -78, y: 3.2 },
      { z: -141, y: 4.0 },
    ],
    finishZ: -175,
    killY: -9,
    gravityScale: 1.0,
    frictionScale: 1.0,
    seaColor: '#FF3B00',
    archColor: '#FF5400',
  },

  // ==================== 10. UZAY İSTASYONU (LOW-GRAVITY COSMIC PARKOUR — 215m) ====================
  space: {
    mode: 'space',
    theme: 'space',
    propUrl: '/models/prop_asteroid.glb',
    props: [
      { x: -14, y: 4, z: -20, scale: 1.5 },
      { x: 15, y: 6, z: -50, scale: 1.9, rotY: 1.1 },
      { x: -16, y: 5, z: -86, scale: 2.2, rotY: 2.4 },
      { x: 14, y: 7, z: -124, scale: 1.8, rotY: 0.8 },
      { x: -15, y: 6, z: -162, scale: 2.1, rotY: 1.9 },
      { x: 13, y: 8, z: -195, scale: 1.7 },
    ],
    platforms: [
      { id: 's_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#312E81', kind: 'start' },
      // Huge low-gravity lunar leap islands!
      { id: 's_isl1', x: -4.5, y: 1.4, z: -18, w: 7.5, h: 1.2, d: 10, color: '#6D28D9', kind: 'normal' },
      { id: 's_isl2', x: 4.5, y: 2.8, z: -36, w: 7.5, h: 1.2, d: 10, color: '#4F46E5', kind: 'normal' },
      { id: 's_deck1', x: 0, y: 3.2, z: -58, w: 18, h: 1.5, d: 20, color: '#1E1B4B', kind: 'checkpoint' },
      { id: 's_mov1', x: 0, y: 4.6, z: -80, w: 7.5, h: 1.2, d: 8, color: '#00D2C6', kind: 'moving', moveAxis: 'x', moveAmp: 6.2, moveSpeed: 1.4, movePhase: 0 },
      { id: 's_mov2', x: 0, y: 6.0, z: -98, w: 7.5, h: 1.2, d: 8, color: '#FF006E', kind: 'moving', moveAxis: 'x', moveAmp: 6.2, moveSpeed: 1.55, movePhase: Math.PI },
      { id: 's_deck2', x: 0, y: 6.2, z: -124, w: 18, h: 1.5, d: 28, color: '#312E81', kind: 'checkpoint' },
      { id: 's_conv', x: 0, y: 7.0, z: -156, w: 10, h: 1.4, d: 24, color: '#7C3AED', kind: 'conveyor', conveyorVx: 0, conveyorVz: -5.2 },
      { id: 's_isl3', x: 0, y: 8.5, z: -180, w: 9, h: 1.2, d: 10, color: '#00F5D4', kind: 'normal' },
      { id: 's_finish', x: 0, y: 9.2, z: -202, w: 20, h: 1.8, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: -4.2, y: 3.95, z: -55, radius: 1.5, height: 2.0, force: 16, color: '#00F5D4' },
      { x: 4.2, y: 3.95, z: -55, radius: 1.5, height: 2.0, force: 16, color: '#FF006E' },
      { x: 0, y: 6.95, z: -124, radius: 1.8, height: 2.2, force: 18, color: '#00F5D4' },
    ],
    sweepers: [
      { x: 0, y: 7.45, z: -118, radius: 7.4, barRadius: 0.42, speed: 1.85, phase: 0, color: '#00F5D4' },
      { x: 0, y: 7.45, z: -132, radius: 7.4, barRadius: 0.42, speed: -2.0, phase: 1.5, color: '#FF006E' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 17.5, pivotZ: -156, length: 8.2, bobRadius: 1.5, maxAngle: 0.92, speed: 2.0, phase: 0, color: '#00F5D4' },
    ],
    bouncePads: [
      { x: 0, y: 0.78, z: -1, radius: 2.2, boostY: 14.5, color: '#00F5D4' },
      { x: 0, y: 3.98, z: -66, radius: 2.4, boostY: 15.0, color: '#FF006E' },
      { x: 0, y: 7.72, z: -166, radius: 2.4, boostY: 15.5, color: '#00F5D4' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -52, y: 4.5 },
      { z: -114, y: 7.5 },
      { z: -178, y: 9.8 },
    ],
    finishZ: -195,
    killY: -12,
    gravityScale: 0.56, // Low-gravity moon jumps!
    frictionScale: 0.85,
    archColor: '#00F5D4',
  },

  // ==================== 11. ŞEKER DİYARI (PASTEL CANDY KINGDOM — 205m) ====================
  candy: {
    mode: 'candy',
    theme: 'candy',
    propUrl: '/models/prop_donut.glb',
    props: [
      { x: -13, y: 0, z: -18, scale: 1.3, rotY: 0.4 },
      { x: 13, y: 0, z: -42, scale: 1.5, rotY: -0.5 },
      { x: -13, y: 1, z: -78, scale: 1.6, rotY: 0.8 },
      { x: 13, y: 1, z: -116, scale: 1.5, rotY: -0.6 },
      { x: -13, y: 2, z: -152, scale: 1.7, rotY: 0.3 },
      { x: 13, y: 2, z: -182, scale: 1.6, rotY: -0.4 },
    ],
    platforms: [
      { id: 'ca_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#F9A8D4', kind: 'start' },
      { id: 'ca_conv1', x: -4.8, y: 0, z: -16, w: 6.4, h: 1.4, d: 22, color: '#FF66C4', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.4 },
      { id: 'ca_conv2', x: 4.8, y: 0, z: -16, w: 6.4, h: 1.4, d: 22, color: '#A7F3D0', kind: 'conveyor', conveyorVx: 0, conveyorVz: -4.4 },
      { id: 'ca_deck1', x: 0, y: 0.4, z: -44, w: 20, h: 1.5, d: 28, color: '#FDE68A', kind: 'checkpoint' },
      { id: 'ca_mov1', x: 0, y: 0.8, z: -66, w: 7.2, h: 1.2, d: 8, color: '#C084FC', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.55, movePhase: 0 },
      { id: 'ca_mov2', x: 0, y: 1.2, z: -76, w: 7.2, h: 1.2, d: 8, color: '#F472B6', kind: 'moving', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.65, movePhase: Math.PI },
      { id: 'ca_deck2', x: 0, y: 1.4, z: -102, w: 18, h: 1.5, d: 34, color: '#A7F3D0', kind: 'checkpoint' },
      { id: 'ca_beam1', x: -5.0, y: 1.8, z: -134, w: 3.8, h: 1.2, d: 22, color: '#F9A8D4', kind: 'normal' },
      { id: 'ca_beam2', x: 0, y: 2.0, z: -134, w: 3.4, h: 1.2, d: 22, color: '#FDE68A', kind: 'normal' },
      { id: 'ca_beam3', x: 5.0, y: 1.8, z: -134, w: 3.8, h: 1.2, d: 22, color: '#F9A8D4', kind: 'normal' },
      { id: 'ca_deck3', x: 0, y: 2.2, z: -162, w: 18, h: 1.5, d: 26, color: '#C4B5FD', kind: 'checkpoint' },
      { id: 'ca_finish', x: 0, y: 2.6, z: -190, w: 20, h: 1.8, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: -5.5, y: 1.15, z: -36, radius: 1.6, height: 2.0, force: 20, color: '#FF66C4' },
      { x: 5.5, y: 1.15, z: -36, radius: 1.6, height: 2.0, force: 20, color: '#FF66C4' },
      { x: 0, y: 1.15, z: -44, radius: 1.9, height: 2.2, force: 21, color: '#C084FC' },
      { x: -5.2, y: 1.15, z: -52, radius: 1.6, height: 2.0, force: 20, color: '#34D399' },
      { x: 5.2, y: 1.15, z: -52, radius: 1.6, height: 2.0, force: 20, color: '#34D399' },
      { x: -4.2, y: 2.95, z: -158, radius: 1.6, height: 2.0, force: 19, color: '#FF66C4' },
      { x: 4.2, y: 2.95, z: -166, radius: 1.6, height: 2.0, force: 19, color: '#FFE156' },
    ],
    sweepers: [
      { x: 0, y: 2.65, z: -94, radius: 7.4, barRadius: 0.44, speed: 1.85, phase: 0, color: '#FF66C4' },
      { x: 0, y: 2.65, z: -110, radius: 7.4, barRadius: 0.44, speed: -2.05, phase: 1.3, color: '#C084FC' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 12.2, pivotZ: -134, length: 8.2, bobRadius: 1.55, maxAngle: 0.95, speed: 2.2, phase: 0, color: '#FF66C4' },
      { pivotX: 0, pivotY: 12.6, pivotZ: -175, length: 8.0, bobRadius: 1.5, maxAngle: 0.92, speed: -2.3, phase: 1.0, color: '#34D399' },
    ],
    bouncePads: [
      { x: 0, y: 2.98, z: -172, radius: 2.5, boostY: 17.0, color: '#FF66C4' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -34, y: 1.8 },
      { z: -90, y: 2.8 },
      { z: -152, y: 3.5 },
    ],
    finishZ: -183,
    killY: -12,
    gravityScale: 1.0,
    frictionScale: 1.0,
    archColor: '#FF66C4',
  },

  // ==================== 12. SİBER NEON PİST (MIDNIGHT SYNTHWAVE TURBO — 220m) ====================
  cyber_run: {
    mode: 'cyber_run',
    theme: 'cyber',
    propUrl: '/models/prop_neon_arch.glb',
    props: [
      { x: 0, y: 0, z: -22, scale: 1.0 },
      { x: 0, y: 0.5, z: -64, scale: 1.0 },
      { x: 0, y: 1.2, z: -110, scale: 1.0 },
      { x: 0, y: 2.0, z: -158, scale: 1.0 },
      { x: 0, y: 2.5, z: -195, scale: 1.0 },
    ],
    platforms: [
      { id: 'cy_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#1E1B4B', kind: 'start' },
      { id: 'cy_turbo1', x: 0, y: 0, z: -24, w: 12, h: 1.4, d: 38, color: '#00D2C6', kind: 'conveyor', conveyorVx: 0, conveyorVz: -6.5 },
      { id: 'cy_deck1', x: 0, y: 0.5, z: -60, w: 18, h: 1.5, d: 28, color: '#2E1065', kind: 'checkpoint' },
      { id: 'cy_mov1', x: 0, y: 0.9, z: -82, w: 6.8, h: 1.2, d: 7.5, color: '#FF006E', kind: 'moving', moveAxis: 'x', moveAmp: 5.8, moveSpeed: 1.85, movePhase: 0 },
      { id: 'cy_mov2', x: 0, y: 1.2, z: -92, w: 6.8, h: 1.2, d: 7.5, color: '#00F5D4', kind: 'moving', moveAxis: 'x', moveAmp: 5.8, moveSpeed: 1.95, movePhase: Math.PI },
      { id: 'cy_deck2', x: 0, y: 1.5, z: -116, w: 16, h: 1.5, d: 34, color: '#1E1B4B', kind: 'checkpoint' },
      { id: 'cy_turbo_l', x: -4.8, y: 2.0, z: -152, w: 5.0, h: 1.2, d: 32, color: '#FF006E', kind: 'conveyor', conveyorVx: 0, conveyorVz: -6.8 },
      { id: 'cy_turbo_r', x: 4.8, y: 2.0, z: -152, w: 5.0, h: 1.2, d: 32, color: '#00F5D4', kind: 'conveyor', conveyorVx: 0, conveyorVz: -6.8 },
      { id: 'cy_deck3', x: 0, y: 2.5, z: -182, w: 18, h: 1.5, d: 22, color: '#2E1065', kind: 'checkpoint' },
      { id: 'cy_finish', x: 0, y: 2.8, z: -206, w: 20, h: 1.8, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: -3.5, y: 0.75, z: -20, radius: 1.35, height: 1.9, force: 17, color: '#FF006E' },
      { x: 3.5, y: 0.75, z: -30, radius: 1.35, height: 1.9, force: 17, color: '#00F5D4' },
      { x: 0, y: 1.25, z: -60, radius: 1.8, height: 2.1, force: 19, color: '#FF006E' },
    ],
    sweepers: [
      { x: 0, y: 1.75, z: -54, radius: 7.4, barRadius: 0.42, speed: 2.1, phase: 0, color: '#00F5D4' },
      { x: 0, y: 2.75, z: -108, radius: 7.2, barRadius: 0.42, speed: -2.25, phase: 1.0, color: '#FF006E' },
      { x: 0, y: 2.75, z: -124, radius: 7.2, barRadius: 0.42, speed: 2.35, phase: 2.0, color: '#00F5D4' },
      { x: 0, y: 3.75, z: -182, radius: 7.4, barRadius: 0.42, speed: -2.4, phase: 0.5, color: '#FF006E' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 12.6, pivotZ: -146, length: 8.2, bobRadius: 1.45, maxAngle: 0.94, speed: 2.35, phase: 0, color: '#00F5D4' },
      { pivotX: 0, pivotY: 12.6, pivotZ: -158, length: 8.2, bobRadius: 1.45, maxAngle: 0.94, speed: -2.35, phase: 1.5, color: '#FF006E' },
    ],
    bouncePads: [
      { x: 0, y: 3.28, z: -191, radius: 2.4, boostY: 16.5, color: '#00F5D4' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -50, y: 1.8 },
      { z: -104, y: 2.8 },
      { z: -174, y: 3.8 },
    ],
    finishZ: -199,
    killY: -12,
    gravityScale: 1.0,
    frictionScale: 1.0,
    archColor: '#00F5D4',
  },

  // ==================== 13. ANTİK TAPINAK (GOLDEN JUNGLE TEMPLE — 210m) ====================
  jungle: {
    mode: 'jungle',
    theme: 'jungle',
    propUrl: '/models/prop_palm.glb',
    props: [
      { x: -12, y: -1, z: -12, scale: 1.5, rotY: 0.5 },
      { x: 12, y: -1, z: -36, scale: 1.6, rotY: 2.4 },
      { x: -13, y: 0, z: -70, scale: 1.7, rotY: 1.1 },
      { x: 13, y: 0, z: -106, scale: 1.6, rotY: 3.0 },
      { x: -12, y: 1, z: -144, scale: 1.8, rotY: 0.8 },
      { x: 12, y: 1.5, z: -178, scale: 1.7, rotY: 2.1 },
    ],
    platforms: [
      { id: 'j_start', x: 0, y: 0, z: 4, w: 18, h: 1.5, d: 14, color: '#10B981', kind: 'start' },
      { id: 'j_bridge1', x: 0, y: 0.2, z: -18, w: 10, h: 1.4, d: 26, color: '#D97706', kind: 'normal' },
      { id: 'j_deck1', x: 0, y: 0.6, z: -46, w: 18, h: 1.5, d: 26, color: '#059669', kind: 'checkpoint' },
      { id: 'j_mov1', x: 0, y: 1.0, z: -67, w: 7.0, h: 1.2, d: 8, color: '#F59E0B', kind: 'moving', moveAxis: 'x', moveAmp: 5.4, moveSpeed: 1.6, movePhase: 0 },
      { id: 'j_mov2', x: 0, y: 1.4, z: -77, w: 7.0, h: 1.2, d: 8, color: '#10B981', kind: 'moving', moveAxis: 'x', moveAmp: 5.4, moveSpeed: 1.7, movePhase: Math.PI },
      { id: 'j_deck2', x: 0, y: 1.8, z: -104, w: 16, h: 1.5, d: 36, color: '#D97706', kind: 'checkpoint' },
      { id: 'j_beam_l', x: -4.8, y: 2.2, z: -136, w: 3.6, h: 1.2, d: 22, color: '#34D399', kind: 'normal' },
      { id: 'j_beam_r', x: 4.8, y: 2.2, z: -136, w: 3.6, h: 1.2, d: 22, color: '#34D399', kind: 'normal' },
      { id: 'j_deck3', x: 0, y: 2.6, z: -164, w: 18, h: 1.5, d: 28, color: '#059669', kind: 'checkpoint' },
      { id: 'j_finish', x: 0, y: 3.0, z: -192, w: 20, h: 1.8, d: 18, color: '#FFE156', kind: 'finish' },
    ],
    bumpers: [
      { x: -4.5, y: 1.35, z: -42, radius: 1.5, height: 2.0, force: 17, color: '#F59E0B' },
      { x: 4.5, y: 1.35, z: -42, radius: 1.5, height: 2.0, force: 17, color: '#F59E0B' },
      { x: 0, y: 1.35, z: -50, radius: 1.7, height: 2.1, force: 18, color: '#FBBF24' },
      { x: -4.5, y: 3.35, z: -160, radius: 1.5, height: 2.0, force: 18, color: '#F59E0B' },
      { x: 4.5, y: 3.35, z: -168, radius: 1.5, height: 2.0, force: 18, color: '#F59E0B' },
    ],
    sweepers: [
      { x: 0, y: 3.05, z: -96, radius: 7.0, barRadius: 0.44, speed: 1.9, phase: 0, color: '#F59E0B' },
      { x: 0, y: 3.05, z: -112, radius: 7.0, barRadius: 0.44, speed: -2.1, phase: 1.2, color: '#10B981' },
    ],
    pendulums: [
      { pivotX: 0, pivotY: 11.4, pivotZ: -14, length: 8.2, bobRadius: 1.5, maxAngle: 0.92, speed: 2.05, phase: 0, color: '#F59E0B' },
      { pivotX: 0, pivotY: 11.4, pivotZ: -24, length: 8.2, bobRadius: 1.5, maxAngle: 0.92, speed: -2.15, phase: 1.5, color: '#FBBF24' },
      { pivotX: 0, pivotY: 12.8, pivotZ: -136, length: 8.2, bobRadius: 1.5, maxAngle: 0.95, speed: 2.3, phase: 0.6, color: '#F59E0B' },
    ],
    bouncePads: [
      { x: 0, y: 3.38, z: -176, radius: 2.5, boostY: 17.0, color: '#FBBF24' },
    ],
    checkpoints: [
      { z: 4, y: 1.2 },
      { z: -36, y: 1.9 },
      { z: -90, y: 3.0 },
      { z: -154, y: 3.9 },
    ],
    finishZ: -185,
    killY: -12,
    gravityScale: 1.0,
    frictionScale: 1.0,
    archColor: '#F59E0B',
  },
};

export function isThemedCourseMode(mode: string): mode is ThemedCourseMode {
  return mode in THEMED_COURSES;
}
