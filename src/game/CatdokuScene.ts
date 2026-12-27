import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildCat, CatRig, updateCatRig } from './catBuilder';
import { haptics } from './haptics';
import {
  canCompleteBoard,
  computeEarnedStars,
  computeHint,
  findConflicts,
  findDeadEndReason,
  getConflictReason,
  getDailyDateLabel,
  getDailyLevel,
  getEliminatedCells,
  getPuzzleLevel,
  getTimedLimitSeconds,
  getTodayDateKey,
  HINT_LABELS,
  isBoardSolved,
} from './puzzleGenerator';
import { createStudioTextures, StudioTextureBundle } from './textures';
import {
  applyTileVisualState,
  buildBoardTiles,
  buildCeramicTray,
  TileMeshEntry,
} from './tileBuilder';
import {
  CellCoord,
  GameSnapshot,
  HintResult,
  HistoryMove,
  LostReason,
  PlacementMode,
  PuzzleLevel,
  REGION_PALETTE,
  TileState,
  TimerMode,
} from './types';
import { VfxSystem } from './vfxSystem';

const STORAGE_KEY = 'mochi-cats-3d-progress-v1';

interface SavedProgress {
  levelId: number;
  streak: number;
  completedLevels: number[];
  autoX: boolean;
  soundEnabled: boolean;
  timerMode: TimerMode;
  cameraView: 'cozy3d' | 'topdown';
  bestTimes: Record<number, number>;
  bestStars: Record<number, number>;
  dailyCompletedDates: string[];
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        levelId: Math.max(1, Number(parsed.levelId) || 1),
        streak: Math.max(0, Number(parsed.streak) || 0),
        completedLevels: Array.isArray(parsed.completedLevels)
          ? parsed.completedLevels.filter((x) => typeof x === 'number')
          : [],
        autoX: parsed.autoX !== false,
        soundEnabled: parsed.soundEnabled !== false,
        timerMode: parsed.timerMode === 'timed' ? 'timed' : 'relaxed',
        cameraView: parsed.cameraView === 'topdown' ? 'topdown' : 'cozy3d',
        bestTimes:
          parsed.bestTimes && typeof parsed.bestTimes === 'object'
            ? (parsed.bestTimes as Record<number, number>)
            : {},
        bestStars:
          parsed.bestStars && typeof parsed.bestStars === 'object'
            ? (parsed.bestStars as Record<number, number>)
            : {},
        dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
          ? parsed.dailyCompletedDates.filter((x) => typeof x === 'string')
          : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    levelId: 1,
    streak: 0,
    completedLevels: [],
    autoX: true,
    soundEnabled: true,
    timerMode: 'relaxed',
    cameraView: 'cozy3d',
    bestTimes: {},
    bestStars: {},
    dailyCompletedDates: [],
  };
}

function saveProgress(p: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

export class CatdokuScene {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;
  private onTutorialAnchor?: (x: number, y: number, visible: boolean) => void;
  private _tutLocal = new THREE.Vector3();
  private lastTutorialRingKey = '';
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: StudioTextureBundle;
  private vfx: VfxSystem;
  private sound = new SoundEngine();
  private isSoftwareGl = false;

  private boardRoot = new THREE.Group();
  private trayGroup: THREE.Group | null = null;
  private tilesGroup: THREE.Group | null = null;
  private catsGroup = new THREE.Group();
  private tileEntries: TileMeshEntry[][] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private catRigs = new Map<string, CatRig>();
  private dyingCats: CatRig[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private lastHoverKey = '';
  private pointerDownPos = { x: 0, y: 0 };
  private pointerDownTime = 0;
  private longPressTimer: number | null = null;
  private longPressFired = false;
  private isHidden = false;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private elapsed = 0;
  private victoryTimer = 0;
  private pendingDominoX: { r: number; c: number; delay: number }[] = [];

  // Game state
  private progress: SavedProgress;
  private level!: PuzzleLevel;
  private board: TileState[][] = [];
  private autoXOwned: boolean[][] = [];
  private starterSet = new Set<string>();
  private history: HistoryMove[] = [];
  private mode: PlacementMode = 'cat';
  private solved = false;
  private lost = false;
  private lostReason: LostReason = null;
  private isDaily = false;
  private levelElapsed = 0;
  private timeLimitSeconds = 60;
  private lastTimerDisplaySec = -1;
  private paused = false;
  private earnedStars = 0;
  private isNewBestTime = false;
  private readonly maxLives = 3;
  private lives = 3;
  private pendingBadCat: { r: number; c: number; timer: number } | null = null;
  private hintResult: HintResult | null = null;
  private hintTimer = 0;
  private hintMessage: string | null = null;
  private statusMessage: string | null = null;
  private statusTone: 'info' | 'warn' | 'good' = 'info';
  private statusTimer = 0;
  private lastErrorKey = 0;
  private tilePitch = 1.06;
  private tileSize = 0.94;
  private topSurfaceY = 0.35;
  private boardSpan = 6.4;
  private reduceMotion = false;

  // Camera framing target
  private targetCamPos = new THREE.Vector3(0.4, 8.2, 6.2);
  private targetLookAt = new THREE.Vector3(0, 0.25, 0.1);
  private transitionCam = false;

  constructor(container: HTMLElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.progress = loadProgress();
    this.sound.enabled = this.progress.soundEnabled;
    this.reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Detect software WebGL via GPU renderer string (never UA)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeadfce);
    // Keep fog well beyond portrait mobile camera distances so the board stays vivid & crisp!
    this.scene.fog = new THREE.Fog(0xeadfce, 32, 78);

    // Mandatory RoomEnvironment IBL reflections for crisp ceramic clearcoat & glossy bead eyes
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 95);
    this.camera.position.copy(this.targetCamPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.8;
    this.controls.maxDistance = 36;
    this.controls.minPolarAngle = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minAzimuthAngle = -Math.PI * 0.52;
    this.controls.maxAzimuthAngle = Math.PI * 0.52;
    this.controls.target.copy(this.targetLookAt);
    this.controls.addEventListener('start', () => {
      this.transitionCam = false;
    });

    this.textures = createStudioTextures(this.renderer);
    this.vfx = new VfxSystem(this.textures);

    this.setupLighting();
    this.setupStudioDesk();

    this.boardRoot.rotation.set(0.06, -0.06, 0);
    this.boardRoot.add(this.catsGroup);
    this.boardRoot.add(this.vfx.group);
    this.scene.add(this.boardRoot);

    this.loadLevel(this.progress.levelId, true);
    this.fitCameraToBoard(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private setupLighting(): void {
    // 1. Balanced cool-cream sky vs warm honey-oak bounce (prevents pastel washout!)
    const hemi = new THREE.HemisphereLight(0xfff8ec, 0xb89064, 0.5);
    this.scene.add(hemi);

    // 2. Diagonal warm morning key sunlight casting sculpted soft shadows
    const keyLight = new THREE.DirectionalLight(0xffe8bf, 1.08);
    keyLight.position.set(7.5, 12.2, 6.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 6.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 4;
    this.scene.add(keyLight);

    // 3. Soft cool fill from left to keep lavender/sky hues crisp
    const fillLight = new THREE.DirectionalLight(0xe4edf8, 0.28);
    fillLight.position.set(-7, 5.5, 4);
    this.scene.add(fillLight);

    // 4. Delicate warm rim light outlining every kitten's ears and glossy eyes
    const rimLight = new THREE.DirectionalLight(0xfff4d6, 0.38);
    rimLight.position.set(-3.5, 6.5, -7.5);
    this.scene.add(rimLight);
  }

  private setupStudioDesk(): void {
    // Warm sunlit oak tabletop extending into soft horizon fog
    const deskGeo = new THREE.PlaneGeometry(46, 46);
    deskGeo.rotateX(-Math.PI / 2);
    const deskMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodAlbedo,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.012,
      roughness: 0.68,
      metalness: 0.0,
    });
    const desk = new THREE.Mesh(deskGeo, deskMat);
    desk.position.y = -0.44;
    desk.receiveShadow = true;
    this.scene.add(desk);

    // Subtle sunlit diagonal window light bands projected on the desk for cozy morning atmosphere
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 22), rayMat);
      band.rotation.x = -Math.PI / 2;
      band.rotation.z = -0.48;
      band.position.set(-5.5 + i * 5.2, -0.432, -1);
      this.scene.add(band);
    }
  }

  private cellToLocal(r: number, c: number): { x: number; z: number } {
    const start = -(this.level.size - 1) * this.tilePitch * 0.5;
    return {
      x: start + c * this.tilePitch,
      z: start + r * this.tilePitch,
    };
  }

  private clearBoardMeshes(): void {
    if (this.trayGroup) {
      this.boardRoot.remove(this.trayGroup);
      this.trayGroup = null;
    }
    if (this.tilesGroup) {
      this.boardRoot.remove(this.tilesGroup);
      this.tilesGroup = null;
    }
    this.catRigs.forEach((rig) => this.catsGroup.remove(rig.root));
    this.catRigs.clear();
    this.dyingCats.forEach((rig) => this.catsGroup.remove(rig.root));
    this.dyingCats = [];
    this.hitMeshes = [];
    this.tileEntries = [];
    this.pendingDominoX = [];
    this.lastTutorialRingKey = '';
    this.onTutorialAnchor?.(0, 0, false);
    this.vfx.hidePawAura();
  }

  public loadLevel(levelId: number, animateEntrance = true, asDaily = false): void {
    this.clearBoardMeshes();
    this.isDaily = asDaily;
    this.level = asDaily ? getDailyLevel() : getPuzzleLevel(levelId);
    if (!asDaily) {
      this.progress.levelId = this.level.id;
      saveProgress(this.progress);
    }

    const n = this.level.size;
    // Scale tile pitch gracefully so 5x5..8x8 all feel luxurious and balanced
    this.tilePitch = n <= 5 ? 1.15 : n === 6 ? 1.04 : n === 7 ? 0.92 : 0.82;
    this.tileSize = this.tilePitch * 0.9;
    this.boardSpan = n * this.tilePitch;

    this.board = Array.from({ length: n }, () => new Array<TileState>(n).fill('empty'));
    this.autoXOwned = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
    this.starterSet = new Set(this.level.starterCats.map((s) => `${s.r},${s.c}`));
    this.history = [];
    this.solved = false;
    this.lost = false;
    this.lostReason = null;
    this.levelElapsed = 0;
    this.timeLimitSeconds = getTimedLimitSeconds(this.level);
    this.lastTimerDisplaySec = this.progress.timerMode === 'timed' ? this.timeLimitSeconds : 0;
    this.earnedStars = 0;
    this.isNewBestTime = false;
    this.lives = this.maxLives;
    this.pendingBadCat = null;
    this.hintResult = null;
    this.hintMessage = null;
    this.hintTimer = 0;
    this.statusMessage = null;
    this.statusTimer = 0;
    this.victoryTimer = 0;

    // Build ceramic tray & beveled pastel tiles
    this.trayGroup = buildCeramicTray(n, this.tilePitch, this.tileSize, this.textures);
    this.boardRoot.add(this.trayGroup);

    const built = buildBoardTiles(this.level.regions, this.tilePitch, this.tileSize, this.textures);
    this.tilesGroup = built.group;
    this.tileEntries = built.tiles;
    this.hitMeshes = built.hitMeshes;
    this.topSurfaceY = built.topSurfaceY;
    this.boardRoot.add(this.tilesGroup);

    // Place welcoming starter cats immediately so the board feels alive on frame 1!
    let pawAuraPlaced = false;
    this.level.starterCats.forEach((sc, idx) => {
      this.board[sc.r][sc.c] = 'cat';
      const rig = this.spawnCatAt(sc.r, sc.c, true, animateEntrance);
      if (animateEntrance) {
        rig.dropT = -idx * 0.14;
      }
      if (!pawAuraPlaced) {
        const pos = this.cellToLocal(sc.r, sc.c);
        this.vfx.showPawAura(pos.x, this.topSurfaceY + 0.012, pos.z);
        pawAuraPlaced = true;
      }
      // Also pre-carve soft X grooves cleanly if Auto-X is enabled on Level 1
      if (this.progress.autoX) {
        const elims = getEliminatedCells(sc.r, sc.c, this.level.regions);
        for (const e of elims) {
          if (this.board[e.r][e.c] === 'empty') {
            this.board[e.r][e.c] = 'x';
            this.autoXOwned[e.r][e.c] = true;
            applyTileVisualState(this.tileEntries[e.r][e.c], 'x', this.textures);
          }
        }
      }
    });

    // Subtle inviting carved paw-print preview on Level 1's Peach open cell (just like the video!)
    if (this.level.id === 1 && this.board[0][3] === 'empty') {
      this.board[0][3] = 'paw';
      applyTileVisualState(this.tileEntries[0][3], 'paw', this.textures);
    }

    this.refreshConflicts();
    this.fitCameraToBoard(false);
    this.emitSnapshot();
  }

  private fitCameraToBoard(instant: boolean): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    const isPortrait = aspect < 0.88;
    const isTopDown = this.progress.cameraView === 'topdown';

    // Straighten board cleanly on portrait phones / top-down view so every tile is BIG & square
    if (isTopDown) {
      this.boardRoot.rotation.set(0, 0, 0);
    } else if (isPortrait) {
      this.boardRoot.rotation.set(0.02, -0.015, 0);
    } else {
      this.boardRoot.rotation.set(0.05, -0.05, 0);
    }

    // Exact outer tray half-width matching buildCeramicTray() (innerSpan + rimPad * 2)
    const halfW = (this.boardSpan + this.tilePitch * 0.72) * 0.5;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Steeper mobile angle keeps back rows huge & readable while showing cozy 3D depth
    const tiltRad = isTopDown
      ? 0.12
      : isPortrait
        ? 0.28 // ~16° off vertical on phones: big, crisp, centered, zero hidden rows!
        : 0.52; // ~30° cozy hero isometric angle on tablets/desktop
    const sinTilt = Math.sin(tiltRad);
    const cosTilt = Math.cos(tiltRad);

    // Account for front edge being closer to the camera so left/right edges fill ~93% width with zero clip
    const fillW = isPortrait ? (isTopDown ? 0.94 : 0.92) : 0.86;
    const fillH = isPortrait ? (isTopDown ? 0.78 : 0.76) : 0.76;

    const distForWidth = halfW / (Math.max(0.08, tanHalfH) * fillW) + halfW * sinTilt;
    const distForHeight = (halfW * cosTilt + (isTopDown ? 0.18 : 0.3)) / (tanHalfV * fillH);
    const clampedDist = THREE.MathUtils.clamp(Math.max(distForWidth, distForHeight), 6.2, 34);

    this.controls.minDistance = Math.max(4.5, clampedDist * 0.42);
    this.controls.maxDistance = Math.max(26, clampedDist * 1.35);

    const sideBias = isTopDown ? 0 : isPortrait ? 0.01 : 0.045;
    this.targetCamPos.set(clampedDist * sideBias, clampedDist * cosTilt, clampedDist * sinTilt);
    // Center board visually inside the open canvas space between top pill & single-row dock
    this.targetLookAt.set(0, 0.06, isPortrait ? 0.05 : 0.06);

    if (instant) {
      this.camera.position.copy(this.targetCamPos);
      this.controls.target.copy(this.targetLookAt);
      this.controls.update();
      this.transitionCam = false;
    } else {
      this.transitionCam = true;
    }
  }

  public toggleCameraView(): void {
    this.progress.cameraView = this.progress.cameraView === 'topdown' ? 'cozy3d' : 'topdown';
    saveProgress(this.progress);
    this.fitCameraToBoard(false);
    this.sound.playMarkX(true);
    haptics.light();
    this.emitSnapshot();
  }

  private spawnCatAt(r: number, c: number, isStarter: boolean, dropAnim: boolean): CatRig {
    const regId = this.level.regions[r][c];
    const pal = REGION_PALETTE[regId % REGION_PALETTE.length];
    const pos = this.cellToLocal(r, c);
    // Subtle organic yaw so the cats look playfully alive instead of stiffly robotic
    const yawOffset = ((r * 7 + c * 13) % 5 - 2) * 0.085;
    const rig = buildCat(pal.catArchetype, Math.random() * 10, yawOffset);
    rig.isStarter = isStarter;

    // Scale gently for different board sizes
    const scaleFactor = this.tileSize / 0.94;
    rig.root.scale.setScalar(scaleFactor * 1.06);
    rig.root.position.set(pos.x, this.topSurfaceY, pos.z);

    if (dropAnim && !this.reduceMotion) {
      rig.dropActive = true;
      rig.dropT = 0;
    } else {
      rig.dropActive = false;
      rig.dropT = 1;
    }

    const key = `${r},${c}`;
    this.catsGroup.add(rig.root);
    this.catRigs.set(key, rig);
    return rig;
  }

  private removeCatAt(r: number, c: number): void {
    const key = `${r},${c}`;
    const rig = this.catRigs.get(key);
    if (!rig) return;
    this.catRigs.delete(key);
    rig.removed = true;
    rig.removeT = 0;
    this.dyingCats.push(rig);
  }

  private recomputeAutoX(recordChanges?: HistoryMove['cells'], fillMissing = false): void {
    if (!this.progress.autoX) return;
    const n = this.level.size;
    const covered = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (this.board[r][c] === 'cat') {
          const elims = getEliminatedCells(r, c, this.level.regions);
          for (const e of elims) covered[e.r][e.c] = true;
        }
      }
    }

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        // Clear auto-X marks that are no longer eliminated by any cat
        if (this.board[r][c] === 'x' && this.autoXOwned[r][c] && !covered[r][c]) {
          if (recordChanges) {
            recordChanges.push({
              r,
              c,
              prev: 'x',
              next: 'empty',
              prevAutoX: true,
              nextAutoX: false,
            });
          }
          this.board[r][c] = 'empty';
          this.autoXOwned[r][c] = false;
          applyTileVisualState(this.tileEntries[r][c], 'empty', this.textures);
          this.tileEntries[r][c].popEnergy = 0.6;
        } else if (
          fillMissing &&
          covered[r][c] &&
          (this.board[r][c] === 'empty' || this.board[r][c] === 'paw')
        ) {
          this.board[r][c] = 'x';
          this.autoXOwned[r][c] = true;
          applyTileVisualState(this.tileEntries[r][c], 'x', this.textures);
          this.tileEntries[r][c].popEnergy = 0.55;
        }
      }
    }
  }

  private checkManualDeadEnd(): void {
    const dead = findDeadEndReason(this.board, this.level.regions);
    if (!dead) return;
    if (dead.type === 'region') {
      const regName = REGION_PALETTE[dead.index % REGION_PALETTE.length].labelId;
      this.setStatus(`Buntu! Warna ${regName} habis — hapus tanda X`, 'warn', 4.0);
    } else if (dead.type === 'row') {
      this.setStatus(`Buntu! Baris ${dead.index + 1} habis — hapus tanda X`, 'warn', 4.0);
    } else {
      this.setStatus(`Buntu! Kolom ${dead.index + 1} habis — hapus tanda X`, 'warn', 4.0);
    }
  }

  private refreshConflicts(): number {
    const bad = findConflicts(this.board, this.level.regions);
    const n = this.level.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const key = `${r},${c}`;
        const hasConflict = bad.has(key);
        const entry = this.tileEntries[r][c];
        entry.conflictRing.visible = hasConflict;
        if (hasConflict) {
          (entry.conflictRing.material as THREE.MeshBasicMaterial).opacity = 0.78;
        }
        const rig = this.catRigs.get(key);
        if (rig) {
          if (hasConflict && !rig.isConflict) {
            rig.shakeEnergy = 1;
          }
          rig.isConflict = hasConflict;
        }
      }
    }
    return bad.size;
  }

  private setStatus(msg: string, tone: 'info' | 'warn' | 'good', duration = 2.8): void {
    this.statusMessage = msg;
    this.statusTone = tone;
    this.statusTimer = duration;
  }

  private handleTileTap(r: number, c: number, forceX: boolean): void {
    this.sound.unlock();
    if (this.pendingBadCat) return;

    if (this.solved) {
      // Petting any cat during victory triggers an extra burst of hearts!
      const rig = this.catRigs.get(`${r},${c}`);
      if (rig) {
        rig.hopEnergy = 1;
        const p = this.cellToLocal(r, c);
        this.vfx.spawnCelebrationBurst(p.x, this.topSurfaceY, p.z, 5, 8);
        this.sound.playPet();
      }
      return;
    }

    if (this.lost) return;

    const key = `${r},${c}`;
    const entry = this.tileEntries[r][c];
    const current = this.board[r][c];
    entry.targetPress = -0.075;
    setTimeout(() => {
      entry.targetPress = 0;
    }, 110);

    // Clear hint highlight when player acts on the cell
    if (this.hintResult && this.hintResult.r === r && this.hintResult.c === c) {
      this.clearHint();
    }

    // Clicking a starter cat pets it playfully with hearts & purr!
    if (this.starterSet.has(key)) {
      const rig = this.catRigs.get(key);
      if (rig) {
        rig.hopEnergy = 1;
        const pos = this.cellToLocal(r, c);
        this.vfx.spawnRipple(pos.x, this.topSurfaceY, pos.z, 0.35, 1.5, 0.65);
        this.vfx.spawnCelebrationBurst(pos.x, this.topSurfaceY, pos.z, 3, 5);
        this.sound.playPet();
        this.setStatus('Kucing awal (terkunci)', 'info', 1.8);
        this.emitSnapshot();
      }
      return;
    }

    const changes: HistoryMove['cells'] = [];

    if (forceX || this.mode === 'x') {
      // X-marking cycle: empty -> x -> paw -> empty (and removes player cat if right-clicking a cat)
      if (current === 'cat') {
        changes.push({ r, c, prev: 'cat', next: 'empty', prevAutoX: false, nextAutoX: false });
        this.board[r][c] = 'empty';
        this.autoXOwned[r][c] = false;
        this.removeCatAt(r, c);
        applyTileVisualState(entry, 'empty', this.textures);
        this.recomputeAutoX(changes);
        this.sound.playRemove();
      } else {
        const next: TileState = current === 'empty' ? 'x' : current === 'x' ? 'paw' : 'empty';
        changes.push({
          r,
          c,
          prev: current,
          next,
          prevAutoX: this.autoXOwned[r][c],
          nextAutoX: false,
        });
        this.board[r][c] = next;
        this.autoXOwned[r][c] = false;
        applyTileVisualState(entry, next, this.textures);
        entry.popEnergy = 1;
        if (next === 'empty') {
          this.sound.playRemove();
        } else {
          this.sound.playMarkX(false);
          haptics.light();
          const pos = this.cellToLocal(r, c);
          this.vfx.spawnRipple(pos.x, this.topSurfaceY, pos.z, 0.3, 1.25, 0.5);
          if (next === 'x') this.checkManualDeadEnd();
        }
      }
    } else {
      // Cat placement mode!
      if (current === 'cat') {
        // Lift the cat back up cleanly
        changes.push({ r, c, prev: 'cat', next: 'empty', prevAutoX: false, nextAutoX: false });
        this.board[r][c] = 'empty';
        this.autoXOwned[r][c] = false;
        this.removeCatAt(r, c);
        applyTileVisualState(entry, 'empty', this.textures);
        this.recomputeAutoX(changes);
        this.sound.playRemove();
        haptics.light();
      } else if (current === 'x') {
        // Prevent spamming cats onto blocked X tiles — clearly teach the rule!
        entry.popEnergy = 0.85;
        this.sound.playConflict();
        haptics.warning();
        this.setStatus(
          this.autoXOwned[r][c]
            ? 'Kotak tertutup X (terblokir kucing lain)'
            : 'Hapus tanda X dulu di mode X',
          'warn',
          2.6,
        );
        this.emitSnapshot();
        return;
      } else {
        // Check rule conflict BEFORE finalizing!
        const reason = getConflictReason(r, c, this.board, this.level.regions);

        if (reason) {
          // Drop briefly with wobble shake so player visually sees WHY it's invalid,
          // then deduct 1 heart and pop it back off cleanly!
          this.board[r][c] = 'cat';
          const badRig = this.spawnCatAt(r, c, false, false);
          badRig.shakeEnergy = 1;
          badRig.isConflict = true;
          this.sound.playConflict();
          haptics.warning();
          this.lastErrorKey++;
          this.lives = Math.max(0, this.lives - 1);

          const reasonText: Record<'row' | 'col' | 'region' | 'touch', string> = {
            row: 'Sebaris dengan kucing lain! (-1 ❤️)',
            col: 'Sekolom dengan kucing lain! (-1 ❤️)',
            region: 'Sudah ada kucing di warna ini! (-1 ❤️)',
            touch: 'Kucing tidak boleh bersentuhan! (-1 ❤️)',
          };
          this.setStatus(reasonText[reason], 'warn', 3.0);
          this.refreshConflicts();
          this.pendingBadCat = { r, c, timer: 0.85 };

          if (this.lives <= 0) {
            this.lost = true;
            this.lostReason = 'lives';
          }
          this.emitSnapshot();
          return;
        }

        // Prevent unsolvable dead ends BEFORE locking the cat in!
        // (Guarantees the player can never get trapped with 0 open cells later.)
        this.board[r][c] = 'cat';
        const stillSolvable = canCompleteBoard(this.board, this.level.regions);
        if (!stillSolvable) {
          const badRig = this.spawnCatAt(r, c, false, false);
          badRig.shakeEnergy = 1;
          badRig.isConflict = true;
          this.sound.playConflict();
          haptics.warning();
          this.lastErrorKey++;
          this.lives = Math.max(0, this.lives - 1);

          // Pinpoint which color/row/col would be starved if possible
          const simBoard = this.board.map((row) => [...row]);
          const elims = getEliminatedCells(r, c, this.level.regions);
          for (const e of elims) {
            if (simBoard[e.r][e.c] === 'empty' || simBoard[e.r][e.c] === 'paw') {
              simBoard[e.r][e.c] = 'x';
            }
          }
          const dead = findDeadEndReason(simBoard, this.level.regions);
          if (dead?.type === 'region') {
            const regName = REGION_PALETTE[dead.index % REGION_PALETTE.length].labelId;
            // Bounce the starved region softly so the player sees which color ran out!
            for (let rr = 0; rr < this.level.size; rr++) {
              for (let cc = 0; cc < this.level.size; cc++) {
                if (this.level.regions[rr][cc] === dead.index) {
                  this.tileEntries[rr][cc].popEnergy = 0.85;
                }
              }
            }
            this.setStatus(`Warna ${regName} jadi buntu! (-1 ❤️)`, 'warn', 4.0);
          } else {
            // Find an easier forced 1-open-cell region to point the player toward!
            const n = this.level.size;
            const regOpen: CellCoord[][] = Array.from({ length: n }, () => []);
            const regHasCat = new Array<boolean>(n).fill(false);
            for (let rr = 0; rr < n; rr++) {
              for (let cc = 0; cc < n; cc++) {
                if (rr === r && cc === c) continue;
                const rg = this.level.regions[rr][cc];
                if (this.board[rr][cc] === 'cat') regHasCat[rg] = true;
                else if (this.board[rr][cc] === 'empty' || this.board[rr][cc] === 'paw') {
                  regOpen[rg].push({ r: rr, c: cc });
                }
              }
            }
            let forcedReg = -1;
            let forcedCell: CellCoord | null = null;
            for (let rg = 0; rg < n; rg++) {
              if (!regHasCat[rg] && regOpen[rg].length === 1) {
                forcedReg = rg;
                forcedCell = regOpen[rg][0];
                break;
              }
            }
            if (forcedReg !== -1 && forcedCell) {
              const label = REGION_PALETTE[forcedReg % REGION_PALETTE.length].labelId;
              const p = this.cellToLocal(forcedCell.r, forcedCell.c);
              this.tileEntries[forcedCell.r][forcedCell.c].popEnergy = 1;
              this.vfx.spawnRipple(p.x, this.topSurfaceY, p.z, 0.35, 1.8, 0.8);
              this.setStatus(`Kurang tepat (-1 ❤️) · Cek warna ${label} dulu!`, 'warn', 4.2);
            } else {
              this.setStatus('Bukan posisi solusi (-1 ❤️) · Coba tombol 💡', 'warn', 4.0);
            }
          }

          this.pendingBadCat = { r, c, timer: 0.85 };
          if (this.lives <= 0) {
            this.lost = true;
            this.lostReason = 'lives';
          }
          this.emitSnapshot();
          return;
        }
        this.board[r][c] = current;

        // Valid placement! Full video celebration choreography!
        changes.push({
          r,
          c,
          prev: current,
          next: 'cat',
          prevAutoX: this.autoXOwned[r][c],
          nextAutoX: false,
        });
        this.board[r][c] = 'cat';
        this.autoXOwned[r][c] = false;
        applyTileVisualState(entry, 'empty', this.textures);
        this.spawnCatAt(r, c, false, true);
        haptics.drop();

        const pos = this.cellToLocal(r, c);
        this.vfx.showPawAura(pos.x, this.topSurfaceY + 0.012, pos.z);
        this.vfx.spawnRipple(pos.x, this.topSurfaceY, pos.z, 0.45, 2.85, 0.92);
        this.vfx.spawnRowColRibbons(pos.x, this.topSurfaceY, pos.z, this.boardSpan);
        this.vfx.spawnCelebrationBurst(pos.x, this.topSurfaceY, pos.z, 8, 14);

        // Neighboring cats react with a joyful little hop!
        this.catRigs.forEach((other, otherKey) => {
          if (otherKey !== key && !other.removed) {
            other.hopEnergy = 0.72;
          }
        });

        // Smart domino Auto-X ripple carving!
        if (this.progress.autoX) {
          const elims = getEliminatedCells(r, c, this.level.regions);
          for (const e of elims) {
            if (this.board[e.r][e.c] === 'empty' || this.board[e.r][e.c] === 'paw') {
              const prev = this.board[e.r][e.c];
              const prevAuto = this.autoXOwned[e.r][e.c];
              changes.push({
                r: e.r,
                c: e.c,
                prev,
                next: 'x',
                prevAutoX: prevAuto,
                nextAutoX: true,
              });
              this.board[e.r][e.c] = 'x';
              this.autoXOwned[e.r][e.c] = true;
              const dist = Math.hypot(e.r - r, e.c - c);
              this.pendingDominoX.push({ r: e.r, c: e.c, delay: 0.14 + dist * 0.055 });
            }
          }
        }

        let catCount = 0;
        for (let rr = 0; rr < this.level.size; rr++) {
          for (let cc = 0; cc < this.level.size; cc++) {
            if (this.board[rr][cc] === 'cat') catCount++;
          }
        }
        this.sound.playCatPlace(catCount);
        this.setStatus('Mantap! Posisi tepat', 'good', 1.6);
      }
    }

    if (changes.length > 0) {
      this.history.push({ cells: changes });
    }

    this.refreshConflicts();

    // Check victory!
    if (isBoardSolved(this.board, this.level.regions)) {
      this.triggerVictory();
    }

    this.emitSnapshot();
  }

  private triggerVictory(): void {
    this.solved = true;
    this.clearHint();
    this.progress.streak += 1;

    const elapsedInt = Math.max(1, Math.round(this.levelElapsed));
    const stars = computeEarnedStars(
      elapsedInt,
      this.level.size,
      this.lives,
      this.maxLives,
      this.progress.timerMode,
      this.timeLimitSeconds,
    );
    this.earnedStars = stars;

    const prevBestTime = this.progress.bestTimes[this.level.id];
    if (prevBestTime === undefined || elapsedInt < prevBestTime) {
      this.progress.bestTimes[this.level.id] = elapsedInt;
      this.isNewBestTime = true;
    } else {
      this.isNewBestTime = false;
    }

    const prevBestStars = this.progress.bestStars[this.level.id] ?? 0;
    if (stars > prevBestStars) {
      this.progress.bestStars[this.level.id] = stars;
    }

    if (this.isDaily) {
      const todayKey = getTodayDateKey();
      if (!this.progress.dailyCompletedDates.includes(todayKey)) {
        this.progress.dailyCompletedDates.push(todayKey);
      }
    } else if (!this.progress.completedLevels.includes(this.level.id)) {
      this.progress.completedLevels.push(this.level.id);
    }

    saveProgress(this.progress);

    this.sound.playVictory();
    haptics.victory();
    this.vfx.spawnVictoryCascade(this.boardSpan, this.topSurfaceY);
    this.victoryTimer = 0.01;
    this.catRigs.forEach((rig) => {
      rig.hopEnergy = 1;
    });
  }

  private clearHint(): void {
    if (this.hintResult) {
      const e = this.tileEntries[this.hintResult.r]?.[this.hintResult.c];
      if (e) e.hintRing.visible = false;
    }
    this.hintResult = null;
    this.hintMessage = null;
    this.hintTimer = 0;
  }

  // --- Public UI Controls ---

  public setTutorialAnchorHandler(cb: (x: number, y: number, visible: boolean) => void): void {
    this.onTutorialAnchor = cb;
  }

  private getTutorialTarget(): { step: 0 | 1 | 2; cell: CellCoord | null; text: string | null } {
    if (!this.level || this.level.id !== 1 || this.solved || this.lost || this.pendingBadCat) {
      return { step: 0, cell: null, text: null };
    }
    const need44 = this.board[4]?.[4] !== 'cat';
    const need03 = this.board[0]?.[3] !== 'cat';
    const modePrompt = this.mode === 'x';

    if (need44 && need03) {
      return {
        step: 1,
        cell: { r: 4, c: 4 },
        text: modePrompt
          ? 'Pindah ke mode Kaki lalu ketuk kotak ini!'
          : 'Langkah 1/2 · Ketuk kotak ini (kosong terakhir di barisnya)',
      };
    }
    if (need03) {
      return {
        step: 2,
        cell: { r: 0, c: 3 },
        text: modePrompt
          ? 'Pindah ke mode Kaki lalu ketuk kotak ini!'
          : 'Langkah 2/2 · Ketuk sini untuk kucing terakhir!',
      };
    }
    if (need44) {
      return {
        step: 2,
        cell: { r: 4, c: 4 },
        text: modePrompt
          ? 'Pindah ke mode Kaki lalu ketuk kotak ini!'
          : 'Langkah 2/2 · Satu kucing lagi di kotak ini!',
      };
    }
    return { step: 0, cell: null, text: null };
  }

  public setMode(mode: PlacementMode): void {
    this.mode = mode;
    this.emitSnapshot();
  }

  public setTimerMode(timerMode: TimerMode): void {
    if (this.progress.timerMode === timerMode) return;
    this.progress.timerMode = timerMode;
    saveProgress(this.progress);
    this.loadLevel(this.level.id, true, this.isDaily);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public startDailyChallenge(): void {
    this.sound.unlock();
    this.loadLevel(getDailyLevel().id, true, true);
  }

  public toggleAutoX(): void {
    this.progress.autoX = !this.progress.autoX;
    saveProgress(this.progress);
    if (this.progress.autoX) {
      this.recomputeAutoX(undefined, true);
    }
    this.emitSnapshot();
  }

  public toggleSound(): void {
    this.progress.soundEnabled = !this.progress.soundEnabled;
    this.sound.enabled = this.progress.soundEnabled;
    saveProgress(this.progress);
    if (this.sound.enabled) this.sound.playMarkX(true);
    this.emitSnapshot();
  }

  public undo(): void {
    if (this.history.length === 0 || this.solved) return;
    this.sound.unlock();
    const move = this.history.pop()!;
    this.pendingDominoX = [];

    for (const item of move.cells) {
      const { r, c, prev, prevAutoX } = item;
      const cur = this.board[r][c];
      this.board[r][c] = prev;
      this.autoXOwned[r][c] = prevAutoX;
      if (cur === 'cat' && prev !== 'cat') {
        this.removeCatAt(r, c);
      } else if (cur !== 'cat' && prev === 'cat') {
        this.spawnCatAt(r, c, this.starterSet.has(`${r},${c}`), false);
      }
      applyTileVisualState(this.tileEntries[r][c], prev === 'cat' ? 'empty' : prev, this.textures);
    }

    this.sound.playRemove();
    this.clearHint();
    this.refreshConflicts();
    this.emitSnapshot();
  }

  public requestHint(): void {
    this.sound.unlock();
    if (this.solved || this.lost) return;

    // If user clicks hint again on the already highlighted cell, gently auto-apply it!
    if (this.hintResult) {
      const { r, c, action } = this.hintResult;
      this.clearHint();
      if (action === 'cat') {
        // Clear any blocking X mark so hint auto-placement never gets rejected!
        if (this.board[r][c] === 'x') {
          this.board[r][c] = 'empty';
          this.autoXOwned[r][c] = false;
          applyTileVisualState(this.tileEntries[r][c], 'empty', this.textures);
        }
        this.mode = 'cat';
        this.handleTileTap(r, c, false);
      } else {
        this.handleTileTap(r, c, true);
      }
      return;
    }

    const hint = computeHint(this.board, this.level);
    if (!hint) return;
    // If a manual X accidentally hid the true solution cell, uncover it immediately!
    if (hint.action === 'cat' && this.board[hint.r][hint.c] === 'x') {
      this.board[hint.r][hint.c] = 'empty';
      this.autoXOwned[hint.r][hint.c] = false;
      applyTileVisualState(this.tileEntries[hint.r][hint.c], 'empty', this.textures);
    }
    this.hintResult = hint;
    this.hintMessage = HINT_LABELS[hint.reason];
    this.hintTimer = 6.0;

    const entry = this.tileEntries[hint.r][hint.c];
    entry.hintRing.visible = true;
    const pos = this.cellToLocal(hint.r, hint.c);
    this.vfx.spawnRipple(pos.x, this.topSurfaceY, pos.z, 0.35, 1.85, 0.8);
    this.vfx.spawnCelebrationBurst(pos.x, this.topSurfaceY, pos.z, 0, 7);
    this.sound.playHint();
    this.emitSnapshot();
  }

  public resetLevel(): void {
    this.sound.unlock();
    this.loadLevel(this.level.id, true, this.isDaily);
    this.sound.playRemove();
  }

  public nextLevel(): void {
    this.sound.unlock();
    if (this.isDaily) {
      this.loadLevel(this.progress.levelId, true, false);
    } else {
      this.loadLevel(this.level.id + 1, true, false);
    }
  }

  public goToLevel(levelId: number): void {
    this.sound.unlock();
    this.loadLevel(levelId, true, false);
  }

  private emitSnapshot(): void {
    let catCount = 0;
    for (let r = 0; r < this.level.size; r++) {
      for (let c = 0; c < this.level.size; c++) {
        if (this.board[r][c] === 'cat') catCount++;
      }
    }
    const conflicts = findConflicts(this.board, this.level.regions).size;
    const tut = this.getTutorialTarget();
    const todayKey = getTodayDateKey();
    const elapsedSeconds = Math.floor(this.levelElapsed);
    const remainingSeconds = Math.max(0, Math.ceil(this.timeLimitSeconds - this.levelElapsed));
    this.onSnapshot({
      levelId: this.level.id,
      size: this.level.size,
      difficulty: this.level.difficulty,
      remainingCats: Math.max(0, this.level.size - catCount),
      totalCats: this.level.size,
      lives: this.lives,
      maxLives: this.maxLives,
      streak: this.progress.streak,
      conflicts,
      canUndo: this.history.length > 0 && !this.solved && !this.lost,
      solved: this.solved,
      lost: this.lost,
      lostReason: this.lostReason,
      mode: this.mode,
      timerMode: this.progress.timerMode,
      isDaily: this.isDaily,
      dailyCompletedToday: this.progress.dailyCompletedDates.includes(todayKey),
      dailyDateLabel: getDailyDateLabel(),
      elapsedSeconds,
      timeLimitSeconds: this.timeLimitSeconds,
      remainingSeconds,
      bestTimeSeconds: this.progress.bestTimes[this.level.id] ?? null,
      bestStars: { ...this.progress.bestStars },
      earnedStars: this.earnedStars,
      isNewBestTime: this.isNewBestTime,
      autoX: this.progress.autoX,
      soundEnabled: this.progress.soundEnabled,
      completedLevels: [...this.progress.completedLevels],
      hintMessage: this.hintMessage,
      statusMessage: this.statusMessage,
      statusTone: this.statusTone,
      tutorialStep: tut.step,
      tutorialText: tut.text,
      cameraView: this.progress.cameraView,
      lastErrorKey: this.lastErrorKey,
    });
  }

  // --- Events ---

  private updatePointerNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickTile(clientX: number, clientY: number): CellCoord | null {
    this.updatePointerNDC(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return null;
    const { r, c } = hits[0].object.userData as CellCoord;
    return { r, c };
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.pointerDownTime = performance.now();
    this.longPressFired = false;
    this.clearLongPress();

    // One-thumb mobile convenience: long-press (320ms) marks carved X / paw directly!
    if (e.button === 0 || e.pointerType === 'touch') {
      const cx = e.clientX;
      const cy = e.clientY;
      this.longPressTimer = window.setTimeout(() => {
        this.longPressTimer = null;
        const picked = this.pickTile(cx, cy);
        if (picked) {
          this.longPressFired = true;
          this.handleTileTap(picked.r, picked.c, true);
        }
      }, 320);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.clearLongPress();
    if (this.longPressFired) {
      this.longPressFired = false;
      return;
    }
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    const dt = performance.now() - this.pointerDownTime;
    // Generous mobile thumb tap zone (<= 11px drag, <= 520ms)
    if (dist > 11 || dt > 520) return;

    const picked = this.pickTile(e.clientX, e.clientY);
    if (!picked) return;
    const isRightClick = e.button === 2;
    this.handleTileTap(picked.r, picked.c, isRightClick);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.longPressTimer !== null) {
      const dragDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dragDist > 10) this.clearLongPress();
    }
    if (this.isSoftwareGl) return;
    const picked = this.pickTile(e.clientX, e.clientY);
    const newKey = picked ? `${picked.r},${picked.c}` : '';
    if (newKey === this.lastHoverKey) return;

    if (this.lastHoverKey) {
      const [pr, pc] = this.lastHoverKey.split(',').map(Number);
      const prev = this.tileEntries[pr]?.[pc];
      if (prev) prev.hoverGlow = 0;
    }
    this.lastHoverKey = newKey;
    if (picked) {
      this.tileEntries[picked.r][picked.c].hoverGlow = 1;
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.isHidden = true;
      cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
    } else if (this.isHidden && !this.disposed) {
      this.isHidden = false;
      this.clock.getDelta(); // reset delta spike cleanly
      this.tick();
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.fitCameraToBoard(false);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private onContextRestored = (): void => {
    this.clock.start();
    this.tick();
  };

  private onPointerCancel = (): void => {
    this.clearLongPress();
    this.longPressFired = false;
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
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

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    this.elapsed += dt;

    // 1. Smooth camera framing transition
    if (this.transitionCam) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, 4.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, 4.5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.targetLookAt.x, 4.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.targetLookAt.y, 4.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.targetLookAt.z, 4.5, dt);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.03) {
        this.transitionCam = false;
      }
    }
    this.controls.update();

    // 2. Gentle living board float (subtle dreamy toy-box levitation breathing)
    if (!this.reduceMotion) {
      this.boardRoot.position.y = Math.sin(this.elapsed * 0.9) * 0.03;
    }

    // 3. Process domino auto-X carving animations
    for (let i = this.pendingDominoX.length - 1; i >= 0; i--) {
      const item = this.pendingDominoX[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        this.pendingDominoX.splice(i, 1);
        const entry = this.tileEntries[item.r]?.[item.c];
        if (entry && this.board[item.r][item.c] === 'x') {
          applyTileVisualState(entry, 'x', this.textures);
          entry.popEnergy = 1;
          this.sound.playMarkX(true);
        }
      }
    }

    // 4. Animate tactile keycap tiles (press, hover bounce, conflict ring, hint aura)
    const n = this.level.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const e = this.tileEntries[r][c];
        e.pressOffset = THREE.MathUtils.damp(e.pressOffset, e.targetPress, 18, dt);
        let bounceY = 0;
        if (e.popEnergy > 0.001) {
          e.popEnergy = Math.max(0, e.popEnergy - dt * 5.0);
          bounceY = Math.sin(e.popEnergy * Math.PI) * 0.06;
        }
        const hoverLift = e.hoverGlow > 0.01 ? 0.025 : 0;
        e.group.position.y = e.baseY + e.pressOffset + bounceY + hoverLift;
        e.sideMat.emissive.setHex(e.hoverGlow > 0.01 ? 0x261e16 : 0x000000);

        if (e.conflictRing.visible) {
          const mat = e.conflictRing.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.45 + Math.sin(this.elapsed * 6.5) * 0.25;
        }
        if (e.hintRing.visible) {
          e.hintRing.rotation.z = this.elapsed * 0.7;
          const pulse = 0.94 + Math.sin(this.elapsed * 5.0) * 0.1;
          e.hintRing.scale.setScalar(pulse);
          (e.hintRing.material as THREE.MeshBasicMaterial).opacity =
            0.72 + Math.sin(this.elapsed * 5.0) * 0.22;
        }
      }
    }

    // Hint & status auto-fade timers
    if (this.hintResult) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) {
        this.clearHint();
        this.emitSnapshot();
      }
    }
    if (this.statusMessage && this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) {
        this.statusMessage = null;
        this.emitSnapshot();
      }
    }

    // Active level timer (stopwatch in relaxed mode, countdown in timed mode)
    if (!this.solved && !this.lost && !this.paused && !this.isHidden) {
      this.levelElapsed += dt;
      if (this.progress.timerMode === 'timed') {
        const rem = Math.max(0, Math.ceil(this.timeLimitSeconds - this.levelElapsed));
        if (rem !== this.lastTimerDisplaySec) {
          this.lastTimerDisplaySec = rem;
          if (rem > 0 && rem <= 10) {
            this.sound.playMarkX(false);
            if (rem <= 3) haptics.light();
          }
          if (rem <= 0) {
            this.lost = true;
            this.lostReason = 'time';
            this.sound.playConflict();
            haptics.warning();
          }
          this.emitSnapshot();
        }
      } else {
        const sec = Math.floor(this.levelElapsed);
        if (sec !== this.lastTimerDisplaySec) {
          this.lastTimerDisplaySec = sec;
          this.emitSnapshot();
        }
      }
    }
    if (this.pendingBadCat) {
      this.pendingBadCat.timer -= dt;
      if (this.pendingBadCat.timer <= 0) {
        const { r, c } = this.pendingBadCat;
        this.pendingBadCat = null;
        if (!this.lost) {
          this.board[r][c] = 'empty';
          this.removeCatAt(r, c);
          this.refreshConflicts();
          this.emitSnapshot();
        }
      }
    }

    // 5. Animate all cute 3D cats (breathing, blinking, ear twitch, wagging tail, drops!)
    this.catRigs.forEach((rig) => {
      updateCatRig(rig, dt, this.elapsed, this.solved);
    });
    for (let i = this.dyingCats.length - 1; i >= 0; i--) {
      const rig = this.dyingCats[i];
      updateCatRig(rig, dt, this.elapsed, false);
      if (rig.removeT >= 1) {
        this.catsGroup.remove(rig.root);
        this.dyingCats.splice(i, 1);
      }
    }

    // 6. Periodic celebratory sparkle wave during victory state
    if (this.solved) {
      this.victoryTimer += dt;
      if (this.victoryTimer > 2.2) {
        this.victoryTimer = 0;
        const rx = (Math.random() - 0.5) * this.boardSpan * 0.75;
        const rz = (Math.random() - 0.5) * this.boardSpan * 0.75;
        this.vfx.spawnCelebrationBurst(rx, this.topSurfaceY, rz, 4, 6);
      }
    }

    // 7. Update all VFX (ripples, ribbons, hearts, sparkles, dust motes, paw aura)
    this.vfx.update(dt, this.elapsed);

    // 8. Track Level 1 interactive pointing-finger tutorial target in screen space
    const tut = this.getTutorialTarget();
    const newTutKey = tut.cell ? `${tut.cell.r},${tut.cell.c}` : '';
    if (newTutKey !== this.lastTutorialRingKey) {
      if (this.lastTutorialRingKey) {
        const [pr, pc] = this.lastTutorialRingKey.split(',').map(Number);
        const prevEntry = this.tileEntries[pr]?.[pc];
        const isUserHint =
          this.hintResult && this.hintResult.r === pr && this.hintResult.c === pc;
        if (prevEntry && !isUserHint) prevEntry.hintRing.visible = false;
      }
      this.lastTutorialRingKey = newTutKey;
      if (tut.cell) {
        const nextEntry = this.tileEntries[tut.cell.r]?.[tut.cell.c];
        if (nextEntry) nextEntry.hintRing.visible = true;
      }
    }

    if (tut.cell && this.onTutorialAnchor) {
      const pos = this.cellToLocal(tut.cell.r, tut.cell.c);
      this._tutLocal.set(pos.x, this.topSurfaceY + 0.06, pos.z);
      this.boardRoot.updateWorldMatrix(true, false);
      this.boardRoot.localToWorld(this._tutLocal);
      this._tutLocal.project(this.camera);
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const px = (this._tutLocal.x * 0.5 + 0.5) * w;
      const py = (-this._tutLocal.y * 0.5 + 0.5) * h;
      const inView =
        this._tutLocal.z >= -1 &&
        this._tutLocal.z <= 1 &&
        px >= -32 &&
        px <= w + 32 &&
        py >= -32 &&
        py <= h + 32;
      this.onTutorialAnchor(px, py, inView);
    } else if (this.onTutorialAnchor) {
      this.onTutorialAnchor(0, 0, false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    this.clearLongPress();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerCancel);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.controls.dispose();
    this.vfx.dispose();
    this.textures.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
