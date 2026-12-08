import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ArenaStage, RobotFighter } from '../data/rosterAndStages';
import type { PlayerUpgrades } from '../firebase';
import { audioEngine } from './audioEngine';
import { buildWrestlingStadium, type RingArena } from './ringBuilder';
import { buildHeavyweightRobot, ROBOT_BASE_HIPS_Y, type RobotRig } from './robotBuilder';

export type MoveAction =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'kick'
  | 'grapple'
  | 'block'
  | 'ultra'
  | 'hit'
  | 'ko'
  | 'victory';

export interface FighterInput {
  left: boolean;
  right: boolean;
  block: boolean;
}

export interface FighterHudState {
  name: string;
  photoUrl: string;
  robotName: string;
  hp: number;
  maxHp: number;
  ultra: number; // 0..100
  roundsWon: number;
  combo: number;
  level: number;
  isBoss?: boolean;
}

export interface CombatHudSnapshot {
  p1: FighterHudState;
  p2: FighterHudState;
  round: number;
  timer: number;
  banner: string | null;
  bannerSub: string | null;
  phase: 'intro' | 'fighting' | 'round_over' | 'match_over';
  stageNumber: number;
  stageName: string;
  mode: 'offline' | 'online';
}

export interface MatchResultSummary {
  won: boolean;
  roundsWon: number;
  roundsLost: number;
  kos: number;
  maxCombo: number;
  coinsEarned: number;
  gemsEarned: number;
  scoreEarned: number;
}

export interface OnlineSyncPacket {
  type: 'state' | 'attack' | 'hit' | 'round_over';
  x?: number;
  y?: number;
  vy?: number;
  facing?: number;
  action?: MoveAction;
  actionTime?: number;
  hp?: number;
  ultra?: number;
  damage?: number;
  knockback?: number;
  isUltra?: boolean;
  winnerSlot?: 1 | 2;
}

interface FighterRuntime {
  slot: 1 | 2;
  fighter: RobotFighter;
  rig: RobotRig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ultra: number;
  roundsWon: number;
  combo: number;
  maxCombo: number;
  comboTimer: number;
  action: MoveAction;
  actionTime: number;
  actionDuration: number;
  hitRegistered: boolean;
  attackPower: number;
  moveSpeed: number;
  armorFactor: number;
  punchStep: number;
  blocking: boolean;
  aiThinkTimer: number;
  aiDesiredMove: -1 | 0 | 1;
  aiBlockTimer: number;
}

interface SparkParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

export interface CombatEngineConfig {
  container: HTMLElement;
  mode: 'offline' | 'online';
  localSlot: 1 | 2;
  stage: ArenaStage;
  p1Fighter: RobotFighter;
  p2Fighter: RobotFighter;
  p1Name: string;
  p2Name: string;
  p1Photo?: string;
  p2Photo?: string;
  p1Upgrades?: PlayerUpgrades;
  p2Upgrades?: PlayerUpgrades;
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onMatchEnd: (summary: MatchResultSummary) => void;
  onSendOnlinePacket?: (packet: OnlineSyncPacket) => void;
}

const RING_LIMIT = 3.55;
const GRAVITY = -22.5;
const JUMP_VEL = 9.4;

// Pre-allocated math helpers for zero GC in render loop
const _sparkDummy = new THREE.Object3D();
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RobotCombatEngine {
  private config: CombatEngineConfig;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: RingArena;
  private p1: FighterRuntime;
  private p2: FighterRuntime;
  private localInput: FighterInput = { left: false, right: false, block: false };

  private sparksMesh: THREE.InstancedMesh;
  private sparks: SparkParticle[] = [];
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;

  private round = 1;
  private roundTimer = 60;
  private phase: 'intro' | 'fighting' | 'round_over' | 'match_over' = 'intro';
  private phaseTimer = 1.9;
  private banner: string | null = 'ROUND 1';
  private bannerSub: string | null = 'GET READY!';
  private paused = false;
  private disposed = false;
  private cameraMode: 'broadcast' | 'dynamic' | 'close' = 'broadcast';

  private screenShake = 0;
  private ropeShake = 0;
  private slowMoTimer = 0;
  private ultraZoomTimer = 0;
  private hudEmitAccum = 0;
  private netSendAccum = 0;
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private kosCount = 0;

  private handleResizeBound: () => void;
  private handleContextLostBound: (e: Event) => void;

  constructor(config: CombatEngineConfig) {
    this.config = config;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(config.stage.fogColor);
    this.scene.fog = new THREE.FogExp2(config.stage.fogColor, 0.024);

    const w = Math.max(320, config.container.clientWidth || window.innerWidth);
    const h = Math.max(240, config.container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(w < h ? 52 : 42, w / h, 0.2, 95);
    this.camera.position.set(0, 2.95, w < h ? 9.6 : 8.0);
    this.camera.lookAt(0, 1.54, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    config.container.innerHTML = '';
    config.container.appendChild(this.renderer.domElement);

    // Mandatory Studio Environment Reflection for metallic PBR robots on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    pmrem.dispose();

    // 3-Point WWE Stadium Lighting Rig (warm key + cool hemisphere + stage neon rims)
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(4.5, 11.5, 6.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLeft = new THREE.PointLight(new THREE.Color(config.stage.neonPrimary), 14, 24, 1.5);
    rimLeft.position.set(-5.8, 4.8, -3.6);
    this.scene.add(rimLeft);

    const rimRight = new THREE.PointLight(new THREE.Color(config.stage.neonSecondary), 14, 24, 1.5);
    rimRight.position.set(5.8, 4.8, -3.6);
    this.scene.add(rimRight);

    // Build WWE Stadium & Ring
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.arena = buildWrestlingStadium(config.stage, maxAniso, this.isSoftwareGl);
    this.scene.add(this.arena.group);

    // Build Giant 8-Foot Robots (P1 Left, P2 Right)
    this.p1 = this.createFighterRuntime(
      1,
      config.p1Fighter,
      config.p1Name,
      config.p1Photo,
      config.p1Upgrades
    );
    this.p2 = this.createFighterRuntime(
      2,
      config.p2Fighter,
      config.p2Name,
      config.p2Photo,
      config.p2Upgrades
    );
    this.scene.add(this.p1.rig.root);
    this.scene.add(this.p2.rig.root);

    // Pooled Metallic Impact Sparks (InstancedMesh)
    const sparkCount = 96;
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.24);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sparksMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    this.sparksMesh.frustumCulled = false;
    for (let i = 0; i < sparkCount; i++) {
      this.sparks.push({
        active: false,
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        color: new THREE.Color(0xfacc15),
      });
      _sparkDummy.position.set(0, -10, 0);
      _sparkDummy.scale.setScalar(0.001);
      _sparkDummy.updateMatrix();
      this.sparksMesh.setMatrixAt(i, _sparkDummy.matrix);
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sparksMesh);

    // Ultra / Slam Shockwave Ring on the mat
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.65, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.04;
    this.scene.add(this.shockwaveRing);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);

    this.resetRoundPositions();
    this.emitHud();
    audioEngine.playRingBell(2);
    audioEngine.playCrowdRoar(1.3);
    audioEngine.startArenaMusic();

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private createFighterRuntime(
    slot: 1 | 2,
    fighter: RobotFighter,
    playerName: string,
    photoUrl?: string,
    upgrades?: PlayerUpgrades
  ): FighterRuntime {
    const rig = buildHeavyweightRobot(fighter, playerName, photoUrl, this.isSoftwareGl);
    const strBonus = (upgrades?.strength ?? 0) * 4;
    const spdBonus = (upgrades?.speed ?? 0) * 4;
    const armBonus = (upgrades?.armor ?? 0) * 5;

    const maxHp = Math.round(115 + (fighter.stats.armor + armBonus) * 0.95);
    const attackPower = (fighter.stats.strength + strBonus) / 85;
    const moveSpeed = 3.1 + ((fighter.stats.speed + spdBonus) / 100) * 1.45;
    const armorFactor = 1 - Math.min(0.32, (fighter.stats.armor + armBonus) / 360);

    return {
      slot,
      fighter,
      rig,
      x: slot === 1 ? -1.85 : 1.85,
      y: 0,
      vx: 0,
      vy: 0,
      facing: slot === 1 ? 1 : -1,
      hp: maxHp,
      maxHp,
      ultra: 20,
      roundsWon: 0,
      combo: 0,
      maxCombo: 0,
      comboTimer: 0,
      action: 'idle',
      actionTime: 0,
      actionDuration: 0,
      hitRegistered: false,
      attackPower,
      moveSpeed,
      armorFactor,
      punchStep: 0,
      blocking: false,
      aiThinkTimer: 0.4,
      aiDesiredMove: 0,
      aiBlockTimer: 0,
    };
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public cycleCamera(): 'broadcast' | 'dynamic' | 'close' {
    if (this.cameraMode === 'broadcast') this.cameraMode = 'dynamic';
    else if (this.cameraMode === 'dynamic') this.cameraMode = 'close';
    else this.cameraMode = 'broadcast';
    return this.cameraMode;
  }

  public setInputState(partial: Partial<FighterInput>): void {
    this.localInput = { ...this.localInput, ...partial };
  }

  public triggerAction(actionType: 'jump' | 'punch' | 'kick' | 'grapple' | 'ultra'): void {
    if (this.paused || this.phase !== 'fighting') return;
    const me = this.config.localSlot === 1 ? this.p1 : this.p2;
    this.performFighterAction(me, actionType);

    if (this.config.mode === 'online' && this.config.onSendOnlinePacket) {
      this.config.onSendOnlinePacket({
        type: 'attack',
        action: me.action,
        x: me.x,
        y: me.y,
        vy: me.vy,
        facing: me.facing,
        ultra: me.ultra,
      });
    }
  }

  public applyRemotePacket(packet: OnlineSyncPacket): void {
    const remote = this.config.localSlot === 1 ? this.p2 : this.p1;
    const local = this.config.localSlot === 1 ? this.p1 : this.p2;

    if (packet.type === 'state') {
      if (typeof packet.x === 'number') remote.x = THREE.MathUtils.lerp(remote.x, packet.x, 0.65);
      if (typeof packet.y === 'number') remote.y = packet.y;
      if (typeof packet.facing === 'number') remote.facing = packet.facing >= 0 ? 1 : -1;
      if (typeof packet.hp === 'number' && remote.action !== 'ko') {
        remote.hp = Math.max(0, Math.min(remote.maxHp, packet.hp));
      }
      if (typeof packet.ultra === 'number') remote.ultra = packet.ultra;
      if (packet.action && remote.action !== 'ko' && remote.action !== 'victory') {
        if (remote.action !== packet.action && ['idle', 'walk', 'block', 'jump'].includes(packet.action)) {
          remote.action = packet.action;
          remote.blocking = packet.action === 'block';
        }
      }
    } else if (packet.type === 'attack' && packet.action) {
      if (typeof packet.x === 'number') remote.x = packet.x;
      if (typeof packet.y === 'number') remote.y = packet.y;
      if (typeof packet.vy === 'number') remote.vy = packet.vy;
      if (typeof packet.ultra === 'number') remote.ultra = packet.ultra;
      this.startAction(remote, packet.action);
    } else if (packet.type === 'hit' && typeof packet.damage === 'number') {
      this.applyDamage(remote, local, packet.damage, packet.knockback ?? 4.5, Boolean(packet.isUltra), false);
    }
  }

  private performFighterAction(f: FighterRuntime, kind: 'jump' | 'punch' | 'kick' | 'grapple' | 'ultra'): void {
    if (f.action === 'ko' || f.action === 'victory' || f.action === 'hit') return;
    const busy =
      f.action === 'punch1' ||
      f.action === 'punch2' ||
      f.action === 'punch3' ||
      f.action === 'kick' ||
      f.action === 'grapple' ||
      f.action === 'ultra';

    if (kind === 'jump') {
      if (f.y <= 0.02 && !busy) {
        f.vy = JUMP_VEL;
        f.action = 'jump';
        f.actionTime = 0;
        f.actionDuration = 0.72;
        audioEngine.playWhoosh();
      }
      return;
    }

    if (kind === 'ultra') {
      if (f.ultra >= 100 && !busy) {
        f.ultra = 0;
        this.startAction(f, 'ultra');
        audioEngine.playUltraCharge();
        audioEngine.playCrowdRoar(2.0);
        this.ultraZoomTimer = 0.85;
        this.slowMoTimer = 0.3;
        this.banner = f.fighter.specialMove;
        this.bannerSub = 'ULTRA FINISHER!';
        window.setTimeout(() => {
          if (this.phase === 'fighting') {
            this.banner = null;
            this.bannerSub = null;
          }
        }, 950);
      }
      return;
    }

    if (busy) return;

    if (kind === 'punch') {
      const steps: MoveAction[] = ['punch1', 'punch2', 'punch3'];
      const chosen = steps[f.punchStep % 3];
      f.punchStep = (f.punchStep + 1) % 3;
      this.startAction(f, chosen);
      audioEngine.playWhoosh();
    } else if (kind === 'kick') {
      this.startAction(f, 'kick');
      audioEngine.playWhoosh();
    } else if (kind === 'grapple') {
      this.startAction(f, 'grapple');
      audioEngine.playWhoosh();
    }
  }

  private startAction(f: FighterRuntime, action: MoveAction): void {
    f.action = action;
    f.actionTime = 0;
    f.hitRegistered = false;
    f.blocking = action === 'block';
    switch (action) {
      case 'punch1':
        f.actionDuration = 0.3;
        break;
      case 'punch2':
        f.actionDuration = 0.34;
        break;
      case 'punch3':
        f.actionDuration = 0.44;
        break;
      case 'kick':
        f.actionDuration = 0.46;
        break;
      case 'grapple':
        f.actionDuration = 0.62;
        break;
      case 'ultra':
        f.actionDuration = 0.88;
        break;
      case 'hit':
        f.actionDuration = 0.28;
        break;
      case 'ko':
        f.actionDuration = 2.2;
        break;
      default:
        f.actionDuration = 0.35;
    }
  }

  private resetRoundPositions(): void {
    this.p1.x = -1.85;
    this.p1.y = 0;
    this.p1.vx = 0;
    this.p1.vy = 0;
    this.p1.facing = 1;
    this.p1.hp = this.p1.maxHp;
    this.p1.action = 'idle';
    this.p1.actionTime = 0;
    this.p1.combo = 0;
    this.p1.blocking = false;
    this.p1.ultra = Math.min(100, this.p1.ultra + 25);

    this.p2.x = 1.85;
    this.p2.y = 0;
    this.p2.vx = 0;
    this.p2.vy = 0;
    this.p2.facing = -1;
    this.p2.hp = this.p2.maxHp;
    this.p2.action = 'idle';
    this.p2.actionTime = 0;
    this.p2.combo = 0;
    this.p2.blocking = false;
    this.p2.ultra = Math.min(100, this.p2.ultra + 25);

    this.roundTimer = 60;
    this.phase = 'intro';
    this.phaseTimer = 1.65;
    this.banner = this.round === 3 ? 'FINAL ROUND' : `ROUND ${this.round}`;
    this.bannerSub = 'FIGHTERS READY';
    this.emitHud();
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: string, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const sp = this.sparks[i];
      if (!sp.active) {
        sp.active = true;
        sp.pos.set(x, y, z);
        sp.vel.set(
          (Math.random() - 0.5) * 9.5,
          2.2 + Math.random() * 6.5,
          (Math.random() - 0.5) * 6.0
        );
        sp.life = 0;
        sp.maxLife = 0.25 + Math.random() * 0.28;
        sp.color.set(colorHex);
        this.sparksMesh.setColorAt(i, sp.color);
        spawned++;
      }
    }
    if (this.sparksMesh.instanceColor) {
      this.sparksMesh.instanceColor.needsUpdate = true;
    }
  }

  private triggerShockwave(x: number, colorHex: string): void {
    this.shockwaveRing.position.set(x, 0.05, 0);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.set(colorHex);
    this.shockwaveTimer = 0.55;
  }

  private applyDamage(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    rawDamage: number,
    knockback: number,
    isUltra: boolean,
    notifyNetwork: boolean
  ): void {
    if (this.phase !== 'fighting' || defender.action === 'ko') return;

    const blocked = defender.blocking && !isUltra && attacker.action !== 'grapple';
    const finalDmg = Math.max(
      2,
      Math.round(rawDamage * defender.armorFactor * (blocked ? 0.22 : 1.0))
    );

    defender.hp = Math.max(0, defender.hp - finalDmg);
    attacker.ultra = Math.min(100, attacker.ultra + (isUltra ? 0 : blocked ? 6 : 15));
    defender.ultra = Math.min(100, defender.ultra + (blocked ? 5 : 11));

    const hitX = (attacker.x + defender.x) * 0.5;
    const hitY = Math.max(1.1, defender.y + 1.45);

    if (blocked) {
      audioEngine.playBlock();
      defender.vx = attacker.facing * (knockback * 0.45);
      this.spawnSparks(hitX, hitY, 0.2, '#38bdf8', 10);
      this.screenShake = Math.max(this.screenShake, 0.14);
    } else {
      attacker.combo += 1;
      attacker.maxCombo = Math.max(attacker.maxCombo, attacker.combo);
      attacker.comboTimer = 2.1;

      defender.vx = attacker.facing * knockback;
      if (isUltra || attacker.action === 'grapple' || attacker.action === 'punch3') {
        defender.vy = isUltra ? 6.8 : 4.2;
        audioEngine.playMatSlam();
        this.triggerShockwave(defender.x, attacker.fighter.glowColor);
        this.ropeShake = 1.0;
      }
      audioEngine.playMetalHit(isUltra ? 'ultra' : rawDamage >= 16 ? 'heavy' : 'light');
      this.spawnSparks(hitX, hitY, 0.2, isUltra ? '#facc15' : attacker.fighter.glowColor, isUltra ? 28 : 16);
      this.screenShake = Math.max(this.screenShake, isUltra ? 0.62 : rawDamage >= 16 ? 0.34 : 0.18);

      if (defender.hp <= 0) {
        this.handleKnockout(attacker, defender);
      } else {
        this.startAction(defender, 'hit');
      }
    }

    if (notifyNetwork && this.config.mode === 'online' && this.config.onSendOnlinePacket) {
      this.config.onSendOnlinePacket({
        type: 'hit',
        damage: rawDamage,
        knockback,
        isUltra,
        hp: defender.hp,
      });
    }

    this.emitHud();
  }

  private handleKnockout(winner: FighterRuntime, loser: FighterRuntime): void {
    this.startAction(loser, 'ko');
    this.startAction(winner, 'victory');
    winner.roundsWon += 1;
    if (winner.slot === this.config.localSlot) {
      this.kosCount += 1;
    }

    this.phase = 'round_over';
    this.phaseTimer = 2.6;
    this.slowMoTimer = 0.55;
    this.banner = 'K.O.!';
    this.bannerSub = `${winner.slot === 1 ? this.config.p1Name : this.config.p2Name} WINS ROUND ${this.round}`;
    audioEngine.playMatSlam();
    audioEngine.playRingBell(3);
    audioEngine.playCrowdRoar(2.4);
    this.emitHud();
  }

  private finishMatch(winner: FighterRuntime): void {
    this.phase = 'match_over';
    const localFighter = this.config.localSlot === 1 ? this.p1 : this.p2;
    const remoteFighter = this.config.localSlot === 1 ? this.p2 : this.p1;
    const won = winner.slot === this.config.localSlot;

    this.banner = won ? 'CHAMPION VICTORY!' : 'DEFEATED';
    this.bannerSub = won
      ? `${this.config.p2Fighter.name} ELIMINATED!`
      : 'TRAIN & UPGRADE YOUR ROBOT!';

    const baseCoins = this.config.stage.rewardCoins;
    const coinsEarned = won
      ? baseCoins + localFighter.maxCombo * 25 + this.kosCount * 75
      : Math.round(baseCoins * 0.28) + localFighter.roundsWon * 60;
    const gemsEarned = won ? this.config.stage.rewardGems : 3;
    const scoreEarned = won
      ? 450 + this.config.stage.stageNumber * 120 + localFighter.maxCombo * 30
      : 75 + localFighter.roundsWon * 40;

    if (won) {
      audioEngine.playCoin();
      audioEngine.playCrowdRoar(2.8);
    }

    this.emitHud();
    this.config.onMatchEnd({
      won,
      roundsWon: localFighter.roundsWon,
      roundsLost: remoteFighter.roundsWon,
      kos: this.kosCount,
      maxCombo: localFighter.maxCombo,
      coinsEarned,
      gemsEarned,
      scoreEarned,
    });
  }

  private updateAI(ai: FighterRuntime, target: FighterRuntime, dt: number): void {
    const skill = this.config.stage.aiSkill;
    const dist = Math.abs(target.x - ai.x);

    ai.aiThinkTimer -= dt;
    if (ai.aiBlockTimer > 0) {
      ai.aiBlockTimer -= dt;
      ai.blocking = true;
      ai.action = ai.action === 'idle' || ai.action === 'walk' ? 'block' : ai.action;
      return;
    } else if (ai.action === 'block') {
      ai.blocking = false;
      ai.action = 'idle';
    }

    if (ai.aiThinkTimer <= 0) {
      ai.aiThinkTimer = THREE.MathUtils.lerp(0.55, 0.16, skill) + Math.random() * 0.16;

      // Defensive reaction if player is swinging close
      const playerSwinging =
        target.action === 'punch1' ||
        target.action === 'punch2' ||
        target.action === 'punch3' ||
        target.action === 'kick';
      if (playerSwinging && dist < 2.25 && Math.random() < skill * 0.52) {
        ai.aiBlockTimer = 0.42;
        ai.aiDesiredMove = 0;
        return;
      }

      if (ai.ultra >= 100 && dist < 2.8 && Math.random() < 0.72) {
        this.performFighterAction(ai, 'ultra');
        ai.aiDesiredMove = 0;
        return;
      }

      if (dist > 2.05) {
        ai.aiDesiredMove = target.x > ai.x ? 1 : -1;
        if (Math.random() < 0.14 * skill && ai.y <= 0.02) {
          this.performFighterAction(ai, 'jump');
        }
      } else if (dist < 1.35 && Math.random() < 0.25) {
        this.performFighterAction(ai, 'grapple');
        ai.aiDesiredMove = 0;
      } else {
        // Attack decision
        const roll = Math.random();
        if (roll < 0.42 + skill * 0.24) {
          this.performFighterAction(ai, 'punch');
        } else if (roll < 0.68 + skill * 0.18) {
          this.performFighterAction(ai, 'kick');
        } else if (roll < 0.82) {
          this.performFighterAction(ai, 'grapple');
        } else {
          ai.aiDesiredMove = target.x > ai.x ? -1 : 1;
        }
      }
    }

    // Apply movement if idle/walk/jump
    const canMove = ai.action === 'idle' || ai.action === 'walk' || ai.action === 'jump';
    if (canMove && ai.aiDesiredMove !== 0) {
      ai.vx = ai.aiDesiredMove * ai.moveSpeed * (0.78 + skill * 0.24);
      if (ai.y <= 0.02) ai.action = 'walk';
    } else if (canMove && ai.y <= 0.02) {
      ai.vx = THREE.MathUtils.damp(ai.vx, 0, 14, dt);
      ai.action = 'idle';
    }
  }

  private updateFighterPhysics(f: FighterRuntime, opponent: FighterRuntime, dt: number, isLocal: boolean): void {
    // Auto-face opponent unless knocked out
    if (f.action !== 'ko' && f.action !== 'hit') {
      f.facing = opponent.x >= f.x ? 1 : -1;
    }

    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) f.combo = 0;
    }

    // Local Player movement
    if (isLocal && this.phase === 'fighting') {
      const canMove = f.action === 'idle' || f.action === 'walk' || f.action === 'jump' || f.action === 'block';
      if (canMove) {
        if (this.localInput.block && f.y <= 0.02) {
          f.blocking = true;
          f.action = 'block';
          f.vx = THREE.MathUtils.damp(f.vx, 0, 16, dt);
        } else {
          f.blocking = false;
          const dir = (this.localInput.right ? 1 : 0) - (this.localInput.left ? 1 : 0);
          if (dir !== 0) {
            f.vx = dir * f.moveSpeed;
            if (f.y <= 0.02) f.action = 'walk';
          } else {
            f.vx = THREE.MathUtils.damp(f.vx, 0, 16, dt);
            if (f.y <= 0.02 && f.action !== 'jump') f.action = 'idle';
          }
        }
      }
    }

    // Advance action timers & check attack hitboxes
    const isAttacking =
      f.action === 'punch1' ||
      f.action === 'punch2' ||
      f.action === 'punch3' ||
      f.action === 'kick' ||
      f.action === 'grapple' ||
      f.action === 'ultra';

    if (f.action !== 'idle' && f.action !== 'walk' && f.action !== 'block') {
      f.actionTime += dt;

      // Forward lunge on attacks
      if (isAttacking && f.actionTime < f.actionDuration * 0.45) {
        const lunge = f.action === 'ultra' ? 4.4 : f.action === 'grapple' ? 3.2 : 1.7;
        f.vx = f.facing * lunge;
      } else if (isAttacking) {
        f.vx = THREE.MathUtils.damp(f.vx, 0, 12, dt);
      }

      // Hit registration window (authoritative on local or offline AI)
      const hitWindow = f.action === 'ultra' ? 0.46 : f.action === 'grapple' ? 0.32 : 0.42;
      const shouldCheckHit =
        this.config.mode === 'offline' || isLocal;

      if (isAttacking && !f.hitRegistered && f.actionTime >= f.actionDuration * hitWindow && shouldCheckHit) {
        f.hitRegistered = true;
        const dist = Math.abs(opponent.x - f.x);
        const reach =
          f.action === 'ultra' ? 3.1 : f.action === 'kick' ? 2.25 : f.action === 'grapple' ? 1.85 : 2.05;
        const yDiff = Math.abs(opponent.y - f.y);
        if (dist <= reach && yDiff < 1.55) {
          let baseDmg = 11;
          let kb = 3.8;
          if (f.action === 'punch2') {
            baseDmg = 13;
            kb = 4.4;
          } else if (f.action === 'punch3') {
            baseDmg = 18;
            kb = 6.2;
          } else if (f.action === 'kick') {
            baseDmg = 16;
            kb = 6.6;
          } else if (f.action === 'grapple') {
            baseDmg = 21;
            kb = 7.4;
          } else if (f.action === 'ultra') {
            baseDmg = 36;
            kb = 10.5;
          }
          this.applyDamage(f, opponent, baseDmg * f.attackPower, kb, f.action === 'ultra', isLocal);
        }
      }

      if (f.actionTime >= f.actionDuration && f.action !== 'ko' && f.action !== 'victory') {
        f.action = f.y > 0.02 ? 'jump' : 'idle';
        f.actionTime = 0;
      }
    }

    // Integrate Horizontal & Vertical Physics
    f.x += f.vx * dt;
    if (f.y > 0 || f.vy !== 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.vy < -5) {
          audioEngine.playMatSlam();
          this.screenShake = Math.max(this.screenShake, 0.14);
        }
        f.vy = 0;
        if (f.action === 'jump') f.action = 'idle';
      }
    }

    // Ring Rope Bounce & Bounds
    if (f.x < -RING_LIMIT) {
      f.x = -RING_LIMIT;
      if (f.vx < -3) {
        f.vx = -f.vx * 0.45;
        this.ropeShake = 0.7;
      }
    } else if (f.x > RING_LIMIT) {
      f.x = RING_LIMIT;
      if (f.vx > 3) {
        f.vx = -f.vx * 0.45;
        this.ropeShake = 0.7;
      }
    }
  }

  private preventOverlap(): void {
    const dx = this.p2.x - this.p1.x;
    const minSep = 1.28;
    const absDx = Math.abs(dx);
    if (absDx < minSep && Math.abs(this.p1.y - this.p2.y) < 1.2) {
      const push = (minSep - absDx) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      this.p1.x = THREE.MathUtils.clamp(this.p1.x - sign * push, -RING_LIMIT, RING_LIMIT);
      this.p2.x = THREE.MathUtils.clamp(this.p2.x + sign * push, -RING_LIMIT, RING_LIMIT);
    }
  }

  private animateRobotRig(f: FighterRuntime, dt: number): void {
    const r = f.rig;
    const t = this.elapsed;
    const p = f.actionDuration > 0 ? Math.min(1, f.actionTime / f.actionDuration) : 0;

    // Grounded root position & facing
    r.root.position.set(f.x, f.y, 0);
    const targetRotY = f.facing === 1 ? Math.PI * 0.46 : -Math.PI * 0.46;
    r.root.rotation.y = THREE.MathUtils.damp(r.root.rotation.y, targetRotY, 14, dt);

    // Keep contact shadow anchored on the ring mat even when jumping!
    r.contactShadow.position.y = 0.018 - f.y;
    const shadowScale = Math.max(0.45, 1 - f.y * 0.22);
    r.contactShadow.scale.setScalar(shadowScale);

    // Default tall athletic fighting guard targets (hips grounded at ROBOT_BASE_HIPS_Y = 1.38)
    const baseY = ROBOT_BASE_HIPS_Y;
    let hipsY = baseY - 0.03 + Math.sin(t * 4.5 + f.slot) * 0.03;
    let hipsRotX = 0;
    let torsoRotX = 0.07;
    let torsoRotY = 0;
    let lShX = -0.68;
    let lShZ = 0.22;
    let lElX = -1.12;
    let rShX = -0.88;
    let rShZ = -0.22;
    let rElX = -1.25;
    let lHipX = -0.16;
    let lKneeX = 0.24;
    let rHipX = 0.18;
    let rKneeX = 0.22;

    if (f.action === 'walk') {
      const cycle = Math.sin(t * 10.5);
      hipsY = baseY - 0.04 + Math.abs(cycle) * 0.045;
      lHipX = cycle * 0.54;
      rHipX = -cycle * 0.54;
      lKneeX = Math.max(0.1, -cycle * 0.52);
      rKneeX = Math.max(0.1, cycle * 0.52);
      lShX = -0.65 - cycle * 0.32;
      rShX = -0.78 + cycle * 0.32;
    } else if (f.action === 'jump') {
      hipsY = baseY + 0.06;
      lHipX = -0.62;
      lKneeX = 1.05;
      rHipX = -0.38;
      rKneeX = 0.82;
      lShX = -1.35;
      lShZ = 0.34;
      rShX = -1.35;
      rShZ = -0.34;
    } else if (f.action === 'block') {
      hipsY = baseY - 0.12;
      torsoRotX = 0.15;
      lShX = -1.42;
      lShZ = 0.08;
      lElX = -1.62;
      rShX = -1.42;
      rShZ = -0.08;
      rElX = -1.62;
      lHipX = -0.32;
      lKneeX = 0.52;
    } else if (f.action === 'punch1') {
      const swing = Math.sin(p * Math.PI);
      torsoRotY = swing * 0.48;
      lShX = -0.7 - swing * 0.96;
      lShZ = 0.12;
      lElX = -1.08 + swing * 0.98;
    } else if (f.action === 'punch2') {
      const swing = Math.sin(p * Math.PI);
      torsoRotY = -swing * 0.55;
      rShX = -0.88 - swing * 1.04;
      rShZ = -0.12;
      rElX = -1.18 + swing * 1.1;
    } else if (f.action === 'punch3') {
      const swing = Math.sin(p * Math.PI);
      torsoRotX = -swing * 0.26;
      torsoRotY = -swing * 0.65;
      rShX = -2.35 * swing - 0.48;
      rShZ = -0.24;
      rElX = -0.45;
      hipsY = baseY + swing * 0.14;
    } else if (f.action === 'kick') {
      const swing = Math.sin(p * Math.PI);
      torsoRotX = -swing * 0.3;
      rHipX = -1.62 * swing;
      rKneeX = 0.15;
      lShX = -0.4;
      lShZ = 0.36;
      rShX = 0.62 * swing;
      rShZ = -0.32;
    } else if (f.action === 'grapple') {
      const swing = Math.sin(p * Math.PI);
      torsoRotX = 0.34 * swing;
      lShX = -1.88 * swing;
      lShZ = 0.28;
      rShX = -1.88 * swing;
      rShZ = -0.28;
      lElX = -0.58;
      rElX = -0.58;
      hipsY = baseY - 0.14 + swing * 0.2;
    } else if (f.action === 'ultra') {
      const swing = Math.sin(p * Math.PI);
      hipsY = baseY + 0.04 + swing * 0.46;
      torsoRotX = 0.4 * swing;
      lShX = -2.55 * swing;
      lShZ = 0.35;
      rShX = -2.55 * swing;
      rShZ = -0.35;
      lElX = -0.2;
      rElX = -0.2;
      r.glowMaterial.emissiveIntensity = 4.8;
    } else if (f.action === 'hit') {
      const recoil = Math.sin(p * Math.PI);
      torsoRotX = -0.42 * recoil;
      lShX = -0.2;
      lShZ = 0.34;
      rShX = -0.2;
      rShZ = -0.34;
    } else if (f.action === 'ko') {
      const fall = Math.min(1, p * 2.2);
      hipsY = THREE.MathUtils.lerp(baseY, 0.28, fall);
      hipsRotX = THREE.MathUtils.lerp(0, -Math.PI * 0.48, fall);
      lShX = -0.2;
      lShZ = 0.38;
      rShX = -0.35;
      rShZ = -0.38;
      lElX = -0.2;
      rElX = -0.2;
      lHipX = 0.1;
      rHipX = -0.1;
    } else if (f.action === 'victory') {
      hipsY = baseY + 0.02 + Math.abs(Math.sin(t * 5)) * 0.07;
      lShX = -2.8;
      lShZ = 0.26;
      rShX = -2.8;
      rShZ = -0.26;
      lElX = -0.25;
      rElX = -0.25;
    }

    if (f.action !== 'ultra') {
      r.glowMaterial.emissiveIntensity = 2.6 + Math.sin(t * 5 + f.slot) * 0.45;
    }

    const sp = 22;
    r.hips.position.y = THREE.MathUtils.damp(r.hips.position.y, hipsY, sp, dt);
    r.hips.rotation.x = THREE.MathUtils.damp(r.hips.rotation.x, hipsRotX, 12, dt);
    r.torso.rotation.x = THREE.MathUtils.damp(r.torso.rotation.x, torsoRotX, sp, dt);
    r.torso.rotation.y = THREE.MathUtils.damp(r.torso.rotation.y, torsoRotY, sp, dt);
    r.head.rotation.y = THREE.MathUtils.damp(r.head.rotation.y, -torsoRotY * 0.45, sp, dt);
    r.leftShoulder.rotation.x = THREE.MathUtils.damp(r.leftShoulder.rotation.x, lShX, sp, dt);
    r.leftShoulder.rotation.z = THREE.MathUtils.damp(r.leftShoulder.rotation.z, lShZ, sp, dt);
    r.leftElbow.rotation.x = THREE.MathUtils.damp(r.leftElbow.rotation.x, lElX, sp, dt);
    r.rightShoulder.rotation.x = THREE.MathUtils.damp(r.rightShoulder.rotation.x, rShX, sp, dt);
    r.rightShoulder.rotation.z = THREE.MathUtils.damp(r.rightShoulder.rotation.z, rShZ, sp, dt);
    r.rightElbow.rotation.x = THREE.MathUtils.damp(r.rightElbow.rotation.x, rElX, sp, dt);
    r.leftHip.rotation.x = THREE.MathUtils.damp(r.leftHip.rotation.x, lHipX, sp, dt);
    r.leftKnee.rotation.x = THREE.MathUtils.damp(r.leftKnee.rotation.x, lKneeX, sp, dt);
    r.rightHip.rotation.x = THREE.MathUtils.damp(r.rightHip.rotation.x, rHipX, sp, dt);
    r.rightKnee.rotation.x = THREE.MathUtils.damp(r.rightKnee.rotation.x, rKneeX, sp, dt);
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      anyChanged = true;
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
        _sparkDummy.position.set(0, -10, 0);
        _sparkDummy.scale.setScalar(0.001);
        _sparkDummy.updateMatrix();
        this.sparksMesh.setMatrixAt(i, _sparkDummy.matrix);
        continue;
      }
      sp.vel.y -= 16 * dt;
      sp.pos.addScaledVector(sp.vel, dt);
      const lifeRatio = 1 - sp.life / sp.maxLife;
      _sparkDummy.position.copy(sp.pos);
      _sparkDummy.scale.setScalar(0.4 + lifeRatio * 1.1);
      _sparkDummy.rotation.set(sp.life * 10, sp.life * 12, 0);
      _sparkDummy.updateMatrix();
      this.sparksMesh.setMatrixAt(i, _sparkDummy.matrix);
    }
    if (anyChanged) {
      this.sparksMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
      const t = 1 - this.shockwaveTimer / 0.55;
      this.shockwaveRing.scale.setScalar(1 + t * 5.2);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
    }
  }

  private updateCamera(dt: number): void {
    const midX = (this.p1.x + this.p2.x) * 0.5;
    const dist = Math.abs(this.p1.x - this.p2.x);
    const isPortrait = this.camera.aspect < 0.85;

    let baseZ = isPortrait ? 9.3 : 7.5;
    let baseY = isPortrait ? 2.75 : 2.55;

    if (this.cameraMode === 'close') {
      baseZ -= 1.2;
      baseY -= 0.25;
    } else if (this.cameraMode === 'dynamic') {
      baseZ += Math.sin(this.elapsed * 0.5) * 0.35;
    }

    const zoomOut = Math.max(0, dist - 2.6) * 0.65;
    const ultraZoom = this.ultraZoomTimer > 0 ? -1.45 : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.screenShake > 0.005) {
      shakeX = (Math.random() - 0.5) * this.screenShake * 0.55;
      shakeY = (Math.random() - 0.5) * this.screenShake * 0.45;
      this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 10, dt);
    }

    _camTargetPos.set(midX * 0.72 + shakeX, baseY + shakeY, baseZ + zoomOut + ultraZoom);
    this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-7 * dt));

    _camLookTarget.set(midX * 0.85, 1.54 + (this.p1.y + this.p2.y) * 0.18, 0);
    this.camera.lookAt(_camLookTarget);
  }

  private stepSimulation(rawDt: number): void {
    if (this.paused) return;

    let dt = Math.min(rawDt, 0.05);
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      dt *= 0.36;
    }
    if (this.ultraZoomTimer > 0) {
      this.ultraZoomTimer = Math.max(0, this.ultraZoomTimer - rawDt);
    }

    this.elapsed += dt;
    this.ropeShake = THREE.MathUtils.damp(this.ropeShake, 0, 6, dt);

    // Phase state machine
    if (this.phase === 'intro') {
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0.65 && this.banner !== 'FIGHT!') {
        this.banner = 'FIGHT!';
        this.bannerSub = this.config.stage.name;
        audioEngine.playRingBell(1);
        this.emitHud();
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'fighting';
        this.banner = null;
        this.bannerSub = null;
        this.emitHud();
      }
    } else if (this.phase === 'fighting') {
      this.roundTimer = Math.max(0, this.roundTimer - rawDt);
      if (this.roundTimer <= 0) {
        // Time over: higher HP% wins round
        const p1Pct = this.p1.hp / this.p1.maxHp;
        const p2Pct = this.p2.hp / this.p2.maxHp;
        const winner = p1Pct >= p2Pct ? this.p1 : this.p2;
        const loser = winner === this.p1 ? this.p2 : this.p1;
        this.handleKnockout(winner, loser);
        this.banner = 'TIME OVER!';
        this.emitHud();
      } else {
        if (this.config.mode === 'offline') {
          this.updateAI(this.p2, this.p1, dt);
        }
        this.updateFighterPhysics(this.p1, this.p2, dt, this.config.localSlot === 1);
        this.updateFighterPhysics(this.p2, this.p1, dt, this.config.localSlot === 2);
        this.preventOverlap();

        // Sync local fighter state to WebSocket opponent at ~15Hz
        if (this.config.mode === 'online' && this.config.onSendOnlinePacket) {
          this.netSendAccum += rawDt;
          if (this.netSendAccum >= 0.065) {
            this.netSendAccum = 0;
            const me = this.config.localSlot === 1 ? this.p1 : this.p2;
            this.config.onSendOnlinePacket({
              type: 'state',
              x: me.x,
              y: me.y,
              facing: me.facing,
              action: me.action,
              hp: me.hp,
              ultra: me.ultra,
            });
          }
        }
      }
    } else if (this.phase === 'round_over') {
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        if (this.p1.roundsWon >= 2) {
          this.finishMatch(this.p1);
        } else if (this.p2.roundsWon >= 2) {
          this.finishMatch(this.p2);
        } else {
          this.round += 1;
          this.resetRoundPositions();
          audioEngine.playRingBell(2);
        }
      }
    }

    this.animateRobotRig(this.p1, dt);
    this.animateRobotRig(this.p2, dt);
    this.updateParticles(dt);
    this.arena.updateEffects(this.elapsed, this.ropeShake);
    this.updateCamera(dt);

    // Emit HUD at ~15Hz so React never thrashes
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.07) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const p1Level = 1 + (this.config.p1Upgrades ? this.config.p1Upgrades.strength + this.config.p1Upgrades.speed + this.config.p1Upgrades.armor : 0);
    const p2Level = this.config.stage.stageNumber + 2;

    this.config.onHudUpdate({
      p1: {
        name: this.config.p1Name,
        photoUrl: this.config.p1Photo || '',
        robotName: this.p1.fighter.name,
        hp: Math.ceil(this.p1.hp),
        maxHp: this.p1.maxHp,
        ultra: Math.floor(this.p1.ultra),
        roundsWon: this.p1.roundsWon,
        combo: this.p1.combo,
        level: p1Level,
        isBoss: this.p1.fighter.isBoss,
      },
      p2: {
        name: this.config.p2Name,
        photoUrl: this.config.p2Photo || '',
        robotName: this.p2.fighter.name,
        hp: Math.ceil(this.p2.hp),
        maxHp: this.p2.maxHp,
        ultra: Math.floor(this.p2.ultra),
        roundsWon: this.p2.roundsWon,
        combo: this.p2.combo,
        level: p2Level,
        isBoss: this.p2.fighter.isBoss,
      },
      round: this.round,
      timer: Math.ceil(this.roundTimer),
      banner: this.banner,
      bannerSub: this.bannerSub,
      phase: this.phase,
      stageNumber: this.config.stage.stageNumber,
      stageName: this.config.stage.name,
      mode: this.config.mode,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;

    this.stepSimulation(rawDt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.config.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.config.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 52 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    audioEngine.stopArenaMusic();
    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.p1.rig.dispose();
    this.p2.rig.dispose();
    this.arena.dispose();
    this.sparksMesh.geometry.dispose();
    (this.sparksMesh.material as THREE.Material).dispose();
    this.shockwaveRing.geometry.dispose();
    (this.shockwaveRing.material as THREE.Material).dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
