import * as THREE from 'three';
import './style.css';
import { PLAYER_RADIUS } from '@shared/constants';
import { THEMED_COURSES, isThemedCourseMode } from '@shared/themedMaps';
import type { BeanCosmetics, GameMode, PlayerState, RoomPhase, RoomState } from '@shared/types';
import { soundManager } from './audio/SoundManager';
import { BeanCharacter } from './engine/BeanCharacter';
import { createCelScene, type WorldTheme } from './engine/CelRenderer';
import { preloadAllModels } from './engine/ModelLoader';
import { VFXManager } from './engine/VFXManager';
import { CrumbleRunArena } from './modes/CrumbleRun';
import { DoorDashArena } from './modes/DoorDash';
import { HexDropArena } from './modes/HexDrop';
import { LobbyStage } from './modes/LobbyStage';
import { ObstacleRaceArena } from './modes/ObstacleRace';
import { SlimeClimbArena } from './modes/SlimeClimb';
import { SpinSurvivalArena } from './modes/SpinSurvival';
import { ThemedCourseArena } from './modes/ThemedCourse';
import { TipToeArena } from './modes/TipToe';
import { NetworkClient } from './net/NetworkClient';
import { PlayerController } from './physics/PlayerController';
import { MobileControls } from './ui/MobileControls';
import { UIManager } from './ui/UIManager';

const canvasRoot = document.getElementById('canvas-root')!;
const uiRoot = document.getElementById('ui-root')!;
const mobileRoot = document.getElementById('mobile-controls-root')!;

const { renderer, scene, camera, sun, env } = createCelScene();
canvasRoot.appendChild(renderer.domElement);
void preloadAllModels();

const vfx = new VFXManager();
scene.add(vfx.group);

const lobbyStage = new LobbyStage();
scene.add(lobbyStage.group);

let activeArenaGroup: THREE.Group | null = null;
let raceArena: ObstacleRaceArena | null = null;
let themedArena: ThemedCourseArena | null = null;
let doorArena: DoorDashArena | null = null;
let tipToeArena: TipToeArena | null = null;
let climbArena: SlimeClimbArena | null = null;
let crumbleArena: CrumbleRunArena | null = null;
let hexArena: HexDropArena | null = null;
let spinArena: SpinSurvivalArena | null = null;
let loadedArenaKey = '';

// Preview bean on home screen (starts with Vampire costume so it pops immediately!)
const initialName = localStorage.getItem('tt_name') || `Oyuncu${Math.floor(10 + Math.random() * 89)}`;
const initialCosmetics: BeanCosmetics = {
  colorIndex: Math.floor(Math.random() * 10),
  costume: 'vampire',
  pattern: 'star',
};

let localName = initialName;
let localCosmetics: BeanCosmetics = { ...initialCosmetics };
let showcaseRotY = 0.25;
let isShowcaseDragging = false;
let lastShowcaseX = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  isShowcaseDragging = true;
  lastShowcaseX = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (!isShowcaseDragging) return;
  const dx = e.clientX - lastShowcaseX;
  lastShowcaseX = e.clientX;
  showcaseRotY += dx * 0.011;
});
window.addEventListener('pointerup', () => {
  isShowcaseDragging = false;
});

const previewBean = new BeanCharacter(localName, localCosmetics, false, false);
previewBean.root.position.set(0, 0.08, 0);
scene.add(previewBean.root);

const beans = new Map<string, { char: BeanCharacter; targetPos: THREE.Vector3; targetRotY: number; lastAnim: string }>();

const controller = new PlayerController(renderer.domElement);
const mobileControls = new MobileControls(mobileRoot, {
  onMove: (x, y) => controller.setTouchMove(x, y),
  onJump: () => controller.triggerJump(),
  onDive: () => controller.triggerDive(),
  onEmote: () => controller.triggerEmote(),
});

const net = new NetworkClient();

let lastPhase: RoomPhase | null = null;
let lastCountdownNum = -1;
let localSentQualify = false;
let localSentEliminate = false;
let lastSteppedHex = '';
let spectateIndex = 0;
let netSendAccum = 0;
let podiumConfettiTimer = 0;
let lastBumpTime = 0;
let currentLobbyTab: 'play' | 'wardrobe' = 'play';

controller.onJump = (pos) => {
  vfx.spawnDust(pos, 5);
  beans.get(net.myId)?.char.triggerSquash(1.32);
};
controller.onLand = (pos) => {
  vfx.spawnDust(pos, 6);
  beans.get(net.myId)?.char.triggerSquash(0.72);
};
controller.onDive = (pos) => {
  vfx.spawnDust(pos, 7, '#FFE156');
  beans.get(net.myId)?.char.triggerSquash(0.78);
};
controller.onEmote = () => {
  net.sendEmote();
};

const ui = new UIManager(uiRoot, localName, localCosmetics, {
  onProfileChange: (name, cosmetics) => {
    localName = name;
    localCosmetics = { ...cosmetics };
    localStorage.setItem('tt_name', name);
    previewBean.updateCosmetics(cosmetics);
    if (net.roomState) {
      net.updateProfile(name, cosmetics);
    }
  },
  onCreateRoom: async (name, cosmetics) => {
    const res = await net.createRoom(name, cosmetics);
    if (res.ok) {
      soundManager.setBgm('lobby');
      return null;
    }
    return res.error ?? 'Oda kurulamadı.';
  },
  onJoinRoom: async (code, name, cosmetics) => {
    const res = await net.joinRoom(code, name, cosmetics);
    if (res.ok) {
      soundManager.setBgm('lobby');
      return null;
    }
    return res.error ?? 'Odaya katılınamadı.';
  },
  onUpdateSettings: (patch) => {
    net.updateSettings(patch);
  },
  onStartGame: () => {
    net.startGame();
  },
  onReturnLobby: () => {
    net.returnLobby();
  },
  onCycleSpectate: () => {
    spectateIndex += 1;
  },
  onTabChange: (tab) => {
    currentLobbyTab = tab;
  },
});

net.onConnectionChange = (connected) => {
  ui.setConnected(connected);
};

net.onRoundReset = (payload) => {
  localSentQualify = false;
  localSentEliminate = false;
  lastSteppedHex = '';
  vfx.clear();
  if (net.roomState) {
    net.roomState.brokenHexes = {};
    net.roomState.smashedDoors = {};
    net.roomState.revealedTiles = {};
  }
  const me = payload.players[net.myId];
  if (me) {
    const linear = payload.mode !== 'hex' && payload.mode !== 'spin';
    const camYaw = linear ? 0 : Math.atan2(me.x, me.z);
    controller.reset(me.x, me.y, me.z, me.rotY, camYaw);
  }
};

net.onHexBroken = ({ key, time }) => {
  if (net.roomState) net.roomState.brokenHexes[key] = time;
};

net.onDoorSmashed = ({ key, time }) => {
  if (net.roomState) net.roomState.smashedDoors[key] = time;
  soundManager.play('door_smash', { volume: 0.75 });
};

net.onTileRevealed = ({ key, time }) => {
  if (net.roomState) net.roomState.revealedTiles[key] = time;
};

net.onFeedEvent = (ev) => {
  ui.pushFeed(ev);
  if (ev.playerId === net.myId) {
    if (ev.type === 'qualify') {
      soundManager.play('qualify', { volume: 0.95 });
      vfx.spawnConfetti(controller.pos, 55);
    } else {
      soundManager.play('eliminated', { volume: 0.9 });
    }
  }
};

net.onBumpImpulse = (imp) => {
  controller.applyKnockback(
    controller.vel.x + imp.vx,
    Math.max(controller.vel.y, imp.vy),
    controller.vel.z + imp.vz,
    0.22
  );
  soundManager.play('bump', { volume: 0.7 });
  vfx.spawnImpactBurst(controller.pos, '#00F5D4');
};

net.onPlayerEmoted = ({ id }) => {
  if (id !== net.myId) {
    beans.get(id)?.char.triggerSquash(1.3);
  }
};

function switchArena(mode: GameMode | 'lobby', seed = 0): void {
  if (mode === 'lobby') {
    if (activeArenaGroup) {
      scene.remove(activeArenaGroup);
      activeArenaGroup = null;
    }
    loadedArenaKey = '';
    lobbyStage.group.visible = true;
    env.setTheme('sunny', scene, sun);
    return;
  }

  lobbyStage.group.visible = false;
  const key = `${mode}:${seed}`;
  if (loadedArenaKey === key && activeArenaGroup) return;

  if (activeArenaGroup) {
    scene.remove(activeArenaGroup);
    activeArenaGroup = null;
  }
  raceArena = null;
  themedArena = null;
  doorArena = null;
  tipToeArena = null;
  climbArena = null;
  crumbleArena = null;
  hexArena = null;
  spinArena = null;

  let theme: WorldTheme = 'sunny';
  if (mode === 'race') {
    raceArena = new ObstacleRaceArena();
    activeArenaGroup = raceArena.group;
  } else if (isThemedCourseMode(mode)) {
    const def = THEMED_COURSES[mode];
    themedArena = new ThemedCourseArena(def);
    activeArenaGroup = themedArena.group;
    theme = def.theme;
  } else if (mode === 'doors') {
    doorArena = new DoorDashArena(seed);
    activeArenaGroup = doorArena.group;
  } else if (mode === 'tiptoe') {
    tipToeArena = new TipToeArena(seed, (pos) => {
      soundManager.play('glass_shatter', { volume: 0.7 });
      vfx.spawnImpactBurst(pos, '#FFE156');
    });
    activeArenaGroup = tipToeArena.group;
    theme = 'candy';
  } else if (mode === 'climb') {
    climbArena = new SlimeClimbArena();
    activeArenaGroup = climbArena.group;
    theme = 'volcano';
  } else if (mode === 'crumble') {
    crumbleArena = new CrumbleRunArena((pos, color) => {
      soundManager.play('hex_crack', { volume: 0.55 });
      vfx.spawnImpactBurst(pos, color);
    });
    activeArenaGroup = crumbleArena.group;
    theme = 'cyber';
  } else if (mode === 'hex') {
    hexArena = new HexDropArena((pos, color) => {
      soundManager.play('hex_crack', { volume: 0.55 });
      vfx.spawnImpactBurst(pos, color);
    });
    activeArenaGroup = hexArena.group;
    theme = 'space';
  } else if (mode === 'spin') {
    spinArena = new SpinSurvivalArena();
    activeArenaGroup = spinArena.group;
  }

  env.setTheme(theme, scene, sun);
  loadedArenaKey = key;
  if (activeArenaGroup) scene.add(activeArenaGroup);
}

function syncBeanMeshes(state: RoomState): void {
  const activeIds = new Set(Object.keys(state.players));
  for (const [id, entry] of beans) {
    if (!activeIds.has(id)) {
      scene.remove(entry.char.root);
      beans.delete(id);
    }
  }

  for (const p of Object.values(state.players)) {
    let entry = beans.get(p.id);
    if (!entry) {
      const char = new BeanCharacter(p.name, p.cosmetics, p.isHost, true);
      char.root.position.set(p.x, p.y, p.z);
      scene.add(char.root);
      entry = {
        char,
        targetPos: new THREE.Vector3(p.x, p.y, p.z),
        targetRotY: p.rotY,
        lastAnim: p.anim,
      };
      beans.set(p.id, entry);
    } else {
      entry.char.updateCosmetics(p.cosmetics);
      entry.char.setNameTag(p.name, p.isHost);
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetRotY = p.rotY;
      entry.lastAnim = p.anim;
    }
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('pointerdown', () => soundManager.unlock(), { once: true });

const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  env.update(elapsed);
  vfx.update(dt);

  const state = net.roomState;

  if (!state) {
    mobileControls.setActive(false);
    switchArena('lobby');
    lobbyStage.setPodiumMode(false);
    lobbyStage.update(dt, elapsed);
    previewBean.root.visible = true;
    previewBean.root.rotation.y = showcaseRotY;
    previewBean.update(dt, 'idle', 0);

    // Zoom in nicely when Wardrobe tab is open, shifting character slightly right on desktop
    const isWardrobe = currentLobbyTab === 'wardrobe';
    const isDesktop = window.innerWidth > 760;
    const camPos = isWardrobe
      ? new THREE.Vector3(isDesktop ? -1.1 : 0, 2.15, isDesktop ? 4.5 : 5.4)
      : new THREE.Vector3(0, 2.35, 7.2);
    const lookTarget = isWardrobe
      ? new THREE.Vector3(isDesktop ? -0.8 : 0, 1.15, 0)
      : new THREE.Vector3(0, 1.55, 0);
    camera.position.lerp(camPos, Math.min(1, dt * 6));
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
    return;
  }

  previewBean.root.visible = false;
  syncBeanMeshes(state);

  // Phase transition SFX & BGM
  if (state.phase !== lastPhase) {
    if (state.phase === 'lobby') {
      soundManager.setBgm('lobby');
    } else if (state.phase === 'intro' || state.phase === 'playing') {
      soundManager.setBgm('game');
    } else if (state.phase === 'podium') {
      soundManager.setBgm('lobby');
      soundManager.play('victory', { volume: 0.92 });
      vfx.spawnConfetti(new THREE.Vector3(0, 2.5, 0), 75);
    }
    lastCountdownNum = -1;
    lastPhase = state.phase;
  }

  if (state.phase === 'countdown') {
    const n = Math.ceil(state.phaseTimer);
    if (n !== lastCountdownNum && n >= 1 && n <= 3) {
      lastCountdownNum = n;
      soundManager.play('countdown', { volume: 0.85, pitchMin: 0.9 + (3 - n) * 0.1, pitchMax: 0.92 + (3 - n) * 0.1 });
    }
  } else if (state.phase === 'playing' && lastCountdownNum !== 0) {
    lastCountdownNum = 0;
    soundManager.play('go_horn', { volume: 0.85 });
  }

  const me = state.players[net.myId];
  const canPlay = Boolean(me && !me.qualified && !me.eliminated);
  mobileControls.setActive(state.phase === 'playing' && canPlay);

  let spectatingName: string | null = null;

  if (state.phase === 'lobby' || state.phase === 'podium') {
    switchArena('lobby');
    const isPodium = state.phase === 'podium';
    lobbyStage.setPodiumMode(isPodium);
    lobbyStage.update(dt, elapsed);

    const allPlayers = Object.values(state.players);
    // In lobby, place local player front-and-center (just like Fall Guys!), friends in a cheerful arc behind!
    if (!isPodium) {
      const others = allPlayers.filter((p) => p.id !== net.myId);
      const myEntry = beans.get(net.myId);
      if (myEntry) {
        myEntry.char.root.visible = true;
        myEntry.char.root.position.set(0, 0.08, 0.6);
        myEntry.char.root.rotation.y = showcaseRotY;
        myEntry.char.setShadowHeight(0.08);
        myEntry.char.update(dt, 'idle', 0);
      }
      others.forEach((p, idx) => {
        const entry = beans.get(p.id);
        if (!entry) return;
        entry.char.root.visible = true;
        const spread = (idx - (others.length - 1) / 2) * 2.15;
        entry.char.root.position.set(spread, 0.08, -1.6 - Math.abs(spread) * 0.22);
        entry.char.root.rotation.y = Math.sin(elapsed * 0.7 + idx) * 0.25;
        entry.char.setShadowHeight(0.08);
        entry.char.update(dt, 'idle', 0);
      });

      const isWardrobe = currentLobbyTab === 'wardrobe';
      const isDesktop = window.innerWidth > 760;
      const camPos = isWardrobe
        ? new THREE.Vector3(isDesktop ? -1.1 : 0, 2.15, isDesktop ? 4.9 : 5.8)
        : new THREE.Vector3(0, 2.65, 8.8);
      const lookAt = isWardrobe
        ? new THREE.Vector3(isDesktop ? -0.8 : 0, 1.15, 0.6)
        : new THREE.Vector3(0, 1.55, 0);
      camera.position.lerp(camPos, Math.min(1, dt * 6));
      camera.lookAt(lookAt);
    } else {
      const sorted = [...allPlayers].sort((a, b) => b.score - a.score);
      sorted.forEach((p, idx) => {
        const entry = beans.get(p.id);
        if (!entry) return;
        entry.char.root.visible = true;
        if (idx < 3) {
          const spots = [
            { x: 0, y: 2.25, z: -0.8 },
            { x: -2.9, y: 1.45, z: -0.8 },
            { x: 2.9, y: 0.95, z: -0.8 },
          ];
          entry.char.root.position.set(spots[idx].x, spots[idx].y, spots[idx].z);
          entry.char.root.rotation.y = 0;
          entry.char.setShadowHeight(spots[idx].y);
          entry.char.update(dt, idx === 0 ? 'celebrate' : 'emote', 0);
        } else {
          const ang = (idx / Math.max(1, sorted.length)) * Math.PI * 2 + elapsed * 0.15;
          entry.char.root.position.set(Math.cos(ang) * 6.2, 0.08, Math.sin(ang) * 6.2);
          entry.char.root.rotation.y = -ang + Math.PI / 2;
          entry.char.setShadowHeight(0.08);
          entry.char.update(dt, 'idle', 0);
        }
      });

      podiumConfettiTimer -= dt;
      if (podiumConfettiTimer <= 0) {
        podiumConfettiTimer = 1.6;
        vfx.spawnConfetti(new THREE.Vector3((Math.random() - 0.5) * 4, 2.5, -0.8), 28);
      }
      camera.position.lerp(new THREE.Vector3(Math.sin(elapsed * 0.35) * 2.5, 4.4, 8.8), Math.min(1, dt * 4));
      camera.lookAt(0, 1.9, -0.8);
    }
  } else {
    // Active game arena!
    switchArena(state.currentMode, state.roundSeed);

    const activeTime = state.phase === 'playing' ? state.roundTime : 0;
    if (raceArena) raceArena.update(state.phase === 'playing' ? dt : 0, activeTime);
    if (themedArena) themedArena.update(state.phase === 'playing' ? dt : 0, activeTime);
    if (doorArena) doorArena.update(state.smashedDoors);
    if (tipToeArena) tipToeArena.update(state.revealedTiles);
    if (climbArena) climbArena.update(state.phase === 'playing' ? dt : 0, activeTime);
    if (crumbleArena) crumbleArena.update(activeTime, state.brokenHexes);
    if (hexArena) hexArena.update(activeTime, state.brokenHexes);
    if (spinArena) spinArena.update(activeTime);

    if (me && state.phase === 'intro') {
      const linear = state.currentMode !== 'hex' && state.currentMode !== 'spin';
      const camYaw = linear ? 0 : Math.atan2(me.x, me.z);
      controller.reset(me.x, me.y, me.z, me.rotY, camYaw);
    }

    if (me && canPlay && (state.phase === 'playing' || state.phase === 'countdown')) {
      const isPlaying = state.phase === 'playing';
      const gravScale = themedArena ? themedArena.def.gravityScale : 1.0;
      const fricScale = themedArena ? themedArena.def.frictionScale : 1.0;
      controller.stepInput(dt, isPlaying, gravScale, fricScale);

      let grounded = false;
      let groundY = -50;
      let convVx = 0;
      let convVz = 0;
      let carryDx = 0;

      if (raceArena) {
        const res = raceArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime);
        grounded = res.grounded;
        groundY = res.groundY;
        convVx = isPlaying ? res.conveyorVx : 0;
        convVz = isPlaying ? res.conveyorVz : 0;
        carryDx = isPlaying ? res.carryDx : 0;
        if (isPlaying && res.knockback) {
          controller.applyKnockback(res.knockback.vx, res.knockback.vy, res.knockback.vz, 0.55);
          soundManager.play(res.knockback.sound, { volume: 0.9 });
          vfx.spawnImpactBurst(res.knockback.pos);
        }
        if (isPlaying && res.respawn) {
          soundManager.play('fall_whoosh', { volume: 0.8 });
          controller.reset(res.respawn.x, res.respawn.y, res.respawn.z, Math.PI, controller.camYaw);
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (themedArena) {
        const res = themedArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime, isPlaying);
        grounded = res.grounded;
        groundY = res.groundY;
        convVx = isPlaying ? res.conveyorVx : 0;
        convVz = isPlaying ? res.conveyorVz : 0;
        carryDx = isPlaying ? res.carryDx : 0;
        if (isPlaying && res.bounceY) {
          controller.vel.y = res.bounceY;
          soundManager.play('bumper_boing', { volume: 0.9 });
          vfx.spawnImpactBurst(controller.pos, '#00F5D4');
        }
        if (isPlaying && res.knockback) {
          controller.applyKnockback(res.knockback.vx, res.knockback.vy, res.knockback.vz, 0.55);
          soundManager.play(res.knockback.sound, { volume: 0.9 });
          vfx.spawnImpactBurst(res.knockback.pos);
        }
        if (isPlaying && res.respawn) {
          soundManager.play('fall_whoosh', { volume: 0.8 });
          controller.reset(res.respawn.x, res.respawn.y, res.respawn.z, Math.PI, controller.camYaw);
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (doorArena) {
        const res = doorArena.resolvePlayerPhysics(controller.pos, controller.vel, state.smashedDoors);
        grounded = res.grounded;
        groundY = res.groundY;
        if (isPlaying && res.smashedKey) {
          net.sendDoorSmash(res.smashedKey);
          soundManager.play('door_smash', { volume: 0.9 });
          if (res.smashedPos) vfx.spawnImpactBurst(res.smashedPos, '#FFE156');
        }
        if (isPlaying && res.bonk) {
          controller.applyKnockback(res.bonk.vx, res.bonk.vy, res.bonk.vz, 0.42);
          soundManager.play('door_bonk', { volume: 0.9 });
          vfx.spawnImpactBurst(res.bonk.pos, '#FF2E7E');
        }
        if (isPlaying && res.respawn) {
          soundManager.play('fall_whoosh', { volume: 0.8 });
          controller.reset(res.respawn.x, res.respawn.y, res.respawn.z, Math.PI, controller.camYaw);
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (tipToeArena) {
        const res = tipToeArena.resolvePlayerPhysics(controller.pos, controller.vel, state.revealedTiles);
        grounded = res.grounded;
        groundY = res.groundY;
        if (isPlaying && res.revealedKey) {
          net.sendTipToeReveal(res.revealedKey);
          if (res.revealedIsReal) {
            soundManager.play('hex_step', { volume: 0.65 });
          } else {
            soundManager.play('glass_shatter', { volume: 0.85 });
            if (res.revealedPos) vfx.spawnImpactBurst(res.revealedPos, '#FF2E7E');
          }
        }
        if (isPlaying && res.respawn) {
          soundManager.play('fall_whoosh', { volume: 0.8 });
          controller.reset(res.respawn.x, res.respawn.y, res.respawn.z, Math.PI, controller.camYaw);
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (climbArena) {
        const res = climbArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime, isPlaying);
        grounded = res.grounded;
        groundY = res.groundY;
        convVx = isPlaying ? res.conveyorVx : 0;
        convVz = isPlaying ? res.conveyorVz : 0;
        carryDx = isPlaying ? res.carryDx : 0;
        if (isPlaying && res.knockback) {
          controller.applyKnockback(res.knockback.vx, res.knockback.vy, res.knockback.vz, 0.55);
          soundManager.play(res.knockback.sound, { volume: 0.9 });
          vfx.spawnImpactBurst(res.knockback.pos);
        }
        if (isPlaying && res.eliminated && !localSentEliminate) {
          localSentEliminate = true;
          soundManager.play('fall_whoosh', { volume: 0.85 });
          net.sendEliminated();
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (crumbleArena) {
        const res = crumbleArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime, state.brokenHexes, isPlaying);
        grounded = res.grounded;
        groundY = res.groundY;
        if (isPlaying && res.steppedKey) {
          if (res.steppedKey !== lastSteppedHex) {
            lastSteppedHex = res.steppedKey;
            if (state.brokenHexes[res.steppedKey] === undefined) {
              soundManager.play('hex_step', { volume: 0.5 });
            }
          }
          net.sendHexStep(res.steppedKey);
        }
        if (isPlaying && res.respawn) {
          soundManager.play('fall_whoosh', { volume: 0.8 });
          controller.reset(res.respawn.x, res.respawn.y, res.respawn.z, Math.PI, controller.camYaw);
        }
        if (isPlaying && res.qualified && !localSentQualify) {
          localSentQualify = true;
          net.sendQualified();
        }
      } else if (hexArena) {
        const res = hexArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime, state.brokenHexes);
        grounded = res.grounded;
        groundY = res.groundY;
        if (isPlaying && res.steppedKey) {
          if (res.steppedKey !== lastSteppedHex) {
            lastSteppedHex = res.steppedKey;
            if (state.brokenHexes[res.steppedKey] === undefined) {
              soundManager.play('hex_step', { volume: 0.5 });
            }
          }
          net.sendHexStep(res.steppedKey);
        }
        if (isPlaying && res.eliminated && !localSentEliminate) {
          localSentEliminate = true;
          soundManager.play('fall_whoosh', { volume: 0.85 });
          net.sendEliminated();
        }
      } else if (spinArena) {
        const res = spinArena.resolvePlayerPhysics(controller.pos, controller.vel, activeTime, isPlaying);
        grounded = res.grounded;
        groundY = res.groundY;
        if (isPlaying && res.knockback) {
          controller.applyKnockback(res.knockback.vx, res.knockback.vy, res.knockback.vz, 0.65);
          soundManager.play(res.knockback.sound, { volume: 0.9 });
          vfx.spawnImpactBurst(res.knockback.pos, '#FF4B6E');
        }
        if (isPlaying && res.eliminated && !localSentEliminate) {
          localSentEliminate = true;
          soundManager.play('fall_whoosh', { volume: 0.85 });
          net.sendEliminated();
        }
      }

      if (isPlaying) {
        const nowMs = performance.now();
        for (const other of Object.values(state.players)) {
          if (other.id === net.myId || other.eliminated || other.qualified) continue;
          const dx = controller.pos.x - other.x;
          const dy = controller.pos.y - other.y;
          const dz = controller.pos.z - other.z;
          const dist = Math.hypot(dx, dz);
          const minDist = PLAYER_RADIUS * 1.9;
          if (dist < minDist && dist > 0.01 && Math.abs(dy) < 1.2) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = minDist - dist;
            controller.pos.x += nx * overlap * 0.55;
            controller.pos.z += nz * overlap * 0.55;
            if (nowMs - lastBumpTime > 380) {
              lastBumpTime = nowMs;
              const isDiving = controller.anim === 'dive';
              const push = isDiving ? 8.5 : 3.2;
              net.sendBump(other.id, -nx * push, isDiving ? 4.2 : 1.5, -nz * push);
              soundManager.play('bump', { volume: isDiving ? 0.75 : 0.35 });
            }
          }
        }
      }

      controller.finalizeFrame(dt, grounded, groundY, convVx, convVz, carryDx);

      const myBean = beans.get(net.myId);
      if (myBean) {
        myBean.char.root.visible = true;
        myBean.char.root.position.copy(controller.pos);
        myBean.char.root.rotation.y = controller.rotY;
        myBean.char.setShadowHeight(groundY > -40 ? groundY : controller.pos.y - 10);
        myBean.char.update(dt, controller.anim, Math.hypot(controller.vel.x, controller.vel.z));
      }

      netSendAccum += dt;
      if (netSendAccum >= 0.04) {
        netSendAccum = 0;
        net.sendPlayerState({
          x: controller.pos.x,
          y: controller.pos.y,
          z: controller.pos.z,
          vx: controller.vel.x,
          vy: controller.vel.y,
          vz: controller.vel.z,
          rotY: controller.rotY,
          anim: controller.anim,
        });
      }
    }

    for (const p of Object.values(state.players)) {
      if (p.id === net.myId && canPlay && (state.phase === 'playing' || state.phase === 'countdown')) continue;
      const entry = beans.get(p.id);
      if (!entry) continue;
      entry.char.root.visible = !p.eliminated;
      entry.char.root.position.lerp(entry.targetPos, Math.min(1, dt * 16));
      let diff = entry.targetRotY - entry.char.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.char.root.rotation.y += diff * Math.min(1, dt * 15);
      entry.char.setShadowHeight(entry.char.root.position.y);
      entry.char.update(dt, p.anim, Math.hypot(p.vx, p.vz));
    }

    if (state.phase === 'intro') {
      if (state.currentMode === 'hex' || state.currentMode === 'spin') {
        camera.position.set(Math.cos(elapsed * 0.55) * 24, 18, Math.sin(elapsed * 0.55) * 24);
        camera.lookAt(0, state.currentMode === 'hex' ? 10 : 1, 0);
      } else if (state.currentMode === 'climb') {
        camera.position.set(Math.sin(elapsed * 0.7) * 22, 24, -55 + Math.cos(elapsed * 0.7) * 35);
        camera.lookAt(0, 7, -65);
      } else if (state.currentMode === 'tiptoe') {
        camera.position.set(Math.sin(elapsed * 0.7) * 16, 18, -32 + Math.cos(elapsed * 0.7) * 18);
        camera.lookAt(0, 0, -32);
      } else {
        camera.position.set(Math.sin(elapsed * 0.7) * 20, 24, -75 + Math.cos(elapsed * 0.7) * 45);
        camera.lookAt(0, 2, -90);
      }
    } else {
      let focusPos = controller.pos;
      if (!canPlay) {
        const aliveList: PlayerState[] = Object.values(state.players).filter((p) => !p.eliminated);
        if (aliveList.length > 0) {
          const target = aliveList[spectateIndex % aliveList.length];
          spectatingName = target.name;
          const b = beans.get(target.id);
          if (b) focusPos = b.char.root.position;
        }
      }
      controller.updateCamera(camera, focusPos, dt);
      sun.position.set(focusPos.x + 28, focusPos.y + 46, focusPos.z + 24);
      sun.target.position.copy(focusPos);
    }
  }

  ui.updateLiveHud(state, net.myId, spectatingName);
  renderer.render(scene, camera);
}

animate();
