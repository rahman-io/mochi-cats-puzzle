export type TileState = 'empty' | 'x' | 'paw' | 'cat';

export type PlacementMode = 'cat' | 'x';

export type TimerMode = 'relaxed' | 'timed';

export type LostReason = 'lives' | 'time' | null;

export type CatArchetype = 'joy' | 'sleepy' | 'ginger' | 'tuxedo' | 'mochi' | 'sprout';

export interface RegionPaletteItem {
  id: number;
  name: string;
  tileHex: string;
  tileGrooveHex: string;
  accentHex: string;
  catArchetype: CatArchetype;
}

export interface CellCoord {
  r: number;
  c: number;
}

export interface PuzzleLevel {
  id: number;
  size: number;
  difficulty: 'Cozy' | 'Gentle' | 'Clever' | 'Master';
  regions: number[][]; // size x size, values 0..size-1
  solution: CellCoord[]; // length = size, one cat per row/col/region, non-touching
  starterCats: CellCoord[]; // pre-placed locked cats for welcoming start
}

export interface HistoryMove {
  cells: {
    r: number;
    c: number;
    prev: TileState;
    next: TileState;
    prevAutoX: boolean;
    nextAutoX: boolean;
  }[];
}

export interface HintResult {
  r: number;
  c: number;
  action: 'cat' | 'x';
  reason: 'forced_region' | 'forced_row' | 'forced_col' | 'eliminate_conflict' | 'solution_reveal';
}

export type ConflictReason = 'row' | 'col' | 'region' | 'touch' | 'blocked_x';

export interface GameSnapshot {
  levelId: number;
  size: number;
  difficulty: PuzzleLevel['difficulty'];
  remainingCats: number;
  totalCats: number;
  lives: number;
  maxLives: number;
  streak: number;
  conflicts: number;
  canUndo: boolean;
  solved: boolean;
  lost: boolean;
  lostReason: LostReason;
  mode: PlacementMode;
  timerMode: TimerMode;
  isDaily: boolean;
  dailyCompletedToday: boolean;
  dailyDateLabel: string;
  elapsedSeconds: number;
  timeLimitSeconds: number;
  remainingSeconds: number;
  bestTimeSeconds: number | null;
  bestStars: Record<number, number>;
  earnedStars: number;
  isNewBestTime: boolean;
  autoX: boolean;
  soundEnabled: boolean;
  completedLevels: number[];
  hintMessage: string | null;
  statusMessage: string | null;
  statusTone: 'info' | 'warn' | 'good';
  tutorialStep: 0 | 1 | 2;
  tutorialText: string | null;
  cameraView: 'cozy3d' | 'topdown';
  lastErrorKey: number;
}

// Richer tactile candy-matte ceramic pastel palette (tuned for ACESFilmic studio lighting
// so every region pops crisply against the ivory tray without washing out)
export const REGION_PALETTE: RegionPaletteItem[] = [
  {
    id: 0,
    name: 'Buttercream',
    tileHex: '#EED278',
    tileGrooveHex: '#A68836',
    accentHex: '#E2BA42',
    catArchetype: 'joy',
  },
  {
    id: 1,
    name: 'Peach',
    tileHex: '#EBA58E',
    tileGrooveHex: '#A8624D',
    accentHex: '#E08368',
    catArchetype: 'mochi',
  },
  {
    id: 2,
    name: 'Matcha',
    tileHex: '#B2CB8C',
    tileGrooveHex: '#6F894B',
    accentHex: '#92B466',
    catArchetype: 'sleepy',
  },
  {
    id: 3,
    name: 'Sky',
    tileHex: '#9BBFD9',
    tileGrooveHex: '#5A7F9A',
    accentHex: '#73A2C4',
    catArchetype: 'ginger',
  },
  {
    id: 4,
    name: 'Lavender',
    tileHex: '#BCA8D4',
    tileGrooveHex: '#7B6796',
    accentHex: '#9E85BE',
    catArchetype: 'tuxedo',
  },
  {
    id: 5,
    name: 'Biscuit',
    tileHex: '#C9B39C',
    tileGrooveHex: '#846E57',
    accentHex: '#AD9277',
    catArchetype: 'sprout',
  },
  {
    id: 6,
    name: 'Rose Mist',
    tileHex: '#E0A8B4',
    tileGrooveHex: '#9B6572',
    accentHex: '#CF8494',
    catArchetype: 'mochi',
  },
  {
    id: 7,
    name: 'Mint Tea',
    tileHex: '#9EC7B9',
    tileGrooveHex: '#5E887A',
    accentHex: '#79B09E',
    catArchetype: 'sprout',
  },
];

// Soft pastel heart & sparkle colors inspired directly by the reference video
export const VFX_PASTEL_COLORS = [
  '#F5A8BC', // blush pink
  '#F7DC88', // butter yellow
  '#A5CDE8', // powder sky
  '#C8B5E2', // soft lavender
  '#F4B89B', // apricot peach
  '#B8D89E', // sage mint
];
