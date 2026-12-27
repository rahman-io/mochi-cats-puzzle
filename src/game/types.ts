export type TileState = 'empty' | 'x' | 'paw' | 'cat';

export type PlacementMode = 'cat' | 'x';

export type TimerMode = 'relaxed' | 'timed';

export type LostReason = 'lives' | 'time' | null;

export type CatArchetype = 'joy' | 'sleepy' | 'ginger' | 'tuxedo' | 'mochi' | 'sprout';

export interface RegionPaletteItem {
  id: number;
  name: string;
  labelId: string;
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
    labelId: 'Kuning',
    tileHex: '#EBC860',
    tileGrooveHex: '#9C7D29',
    accentHex: '#DFB334',
    catArchetype: 'joy',
  },
  {
    id: 1,
    name: 'Peach',
    labelId: 'Peach',
    tileHex: '#E69880',
    tileGrooveHex: '#9E5641',
    accentHex: '#DC775A',
    catArchetype: 'mochi',
  },
  {
    id: 2,
    name: 'Matcha',
    labelId: 'Hijau',
    tileHex: '#A2C278',
    tileGrooveHex: '#5F7A3C',
    accentHex: '#84AC56',
    catArchetype: 'sleepy',
  },
  {
    id: 3,
    name: 'Sky',
    labelId: 'Biru',
    tileHex: '#86B4D4',
    tileGrooveHex: '#486F8A',
    accentHex: '#6198BE',
    catArchetype: 'ginger',
  },
  {
    id: 4,
    name: 'Lavender',
    labelId: 'Ungu',
    tileHex: '#AE96CC',
    tileGrooveHex: '#6D578A',
    accentHex: '#9174B5',
    catArchetype: 'tuxedo',
  },
  {
    id: 5,
    name: 'Biscuit',
    labelId: 'Cokelat',
    tileHex: '#BFA48A',
    tileGrooveHex: '#7A614A',
    accentHex: '#A38568',
    catArchetype: 'sprout',
  },
  {
    id: 6,
    name: 'Rose Mist',
    labelId: 'Pink',
    tileHex: '#D896A6',
    tileGrooveHex: '#915564',
    accentHex: '#C67488',
    catArchetype: 'mochi',
  },
  {
    id: 7,
    name: 'Mint Tea',
    labelId: 'Mint',
    tileHex: '#8ABDAE',
    tileGrooveHex: '#4C7A6C',
    accentHex: '#68A593',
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
