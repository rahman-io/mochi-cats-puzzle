import { CellCoord, HintResult, PuzzleLevel, TileState } from './types';

// Mulberry32 deterministic PRNG so every level number always yields the same verified puzzle
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isTouching(a: CellCoord, b: CellCoord): boolean {
  return Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1 && !(a.r === b.r && a.c === b.c);
}

/**
 * Exact solver for Queens / Meowdoku rules:
 * - 1 cat per row
 * - 1 cat per column
 * - 1 cat per color region
 * - No 2 cats touch (even diagonally)
 * Counts up to `maxSolutions` for uniqueness checks.
 */
export function solveRegions(regions: number[][], maxSolutions = 2): CellCoord[][] {
  const n = regions.length;
  const flatReg = new Int8Array(n * n);
  for (let r = 0; r < n; r++) {
    const row = regions[r];
    const base = r * n;
    for (let c = 0; c < n; c++) flatReg[base + c] = row[c];
  }

  const solutions: CellCoord[][] = [];
  const usedCol = new Uint8Array(n);
  const usedRegion = new Uint8Array(n);
  const placedCol = new Int8Array(n).fill(-1);

  const hasValidOptionForRemainingRows = (startRow: number, prevCol: number): boolean => {
    let remRegMask = 0;
    for (let reg = 0; reg < n; reg++) {
      if (!usedRegion[reg]) remRegMask |= 1 << reg;
    }
    let reachableRegMask = 0;
    for (let r = startRow; r < n; r++) {
      const base = r * n;
      let rowHas = false;
      for (let c = 0; c < n; c++) {
        if (usedCol[c]) continue;
        if (r === startRow && prevCol !== -1 && Math.abs(c - prevCol) <= 1) continue;
        const reg = flatReg[base + c];
        if (usedRegion[reg]) continue;
        rowHas = true;
        reachableRegMask |= 1 << reg;
      }
      if (!rowHas) return false;
    }
    return (reachableRegMask & remRegMask) === remRegMask;
  };

  const backtrack = (row: number) => {
    if (solutions.length >= maxSolutions) return;
    if (row === n) {
      const sol: CellCoord[] = new Array(n);
      for (let r = 0; r < n; r++) sol[r] = { r, c: placedCol[r] };
      solutions.push(sol);
      return;
    }

    const base = row * n;
    const prevCol = row > 0 ? placedCol[row - 1] : -1;

    for (let col = 0; col < n; col++) {
      if (usedCol[col]) continue;
      if (prevCol !== -1 && Math.abs(col - prevCol) <= 1) continue;
      const reg = flatReg[base + col];
      if (usedRegion[reg]) continue;

      usedCol[col] = 1;
      usedRegion[reg] = 1;
      placedCol[row] = col;

      if (row + 1 === n || n > 30 || hasValidOptionForRemainingRows(row + 1, col)) {
        backtrack(row + 1);
      }

      usedCol[col] = 0;
      usedRegion[reg] = 0;
      placedCol[row] = -1;
      if (solutions.length >= maxSolutions) return;
    }
  };

  backtrack(0);
  return solutions;
}

function generateValidPlacement(n: number, rng: () => number): CellCoord[] | null {
  const usedCol = new Uint8Array(n);
  const placedCol = new Int8Array(n).fill(-1);
  const colPool = Array.from({ length: n }, (_, i) => i);

  const backtrack = (row: number): boolean => {
    if (row === n) return true;
    const cols = shuffle(colPool, rng);
    const prevCol = row > 0 ? placedCol[row - 1] : -1;
    for (let i = 0; i < n; i++) {
      const col = cols[i];
      if (usedCol[col]) continue;
      if (prevCol !== -1 && Math.abs(col - prevCol) <= 1) continue;
      usedCol[col] = 1;
      placedCol[row] = col;
      if (backtrack(row + 1)) return true;
      usedCol[col] = 0;
      placedCol[row] = -1;
    }
    return false;
  };

  if (!backtrack(0)) return null;
  const out: CellCoord[] = new Array(n);
  for (let r = 0; r < n; r++) out[r] = { r, c: placedCol[r] };
  return out;
}

// Strict O(n^2) zero-allocation BFS using head-pointer ring buffer (replaces O(k^2) shift() + Set<string>)
function isRegionConnected(regions: number[][], reg: number): boolean {
  const n = regions.length;
  let startIdx = -1;
  let total = 0;
  for (let r = 0; r < n; r++) {
    const row = regions[r];
    for (let c = 0; c < n; c++) {
      if (row[c] === reg) {
        total++;
        if (startIdx === -1) startIdx = r * n + c;
      }
    }
  }
  if (startIdx === -1 || total === 0) return false;
  if (total === 1) return true;

  const seen = new Uint8Array(n * n);
  const queue = new Int16Array(n * n);
  let head = 0;
  let tail = 0;
  seen[startIdx] = 1;
  queue[tail++] = startIdx;
  let count = 1;

  while (head < tail) {
    const idx = queue[head++];
    const r = (idx / n) | 0;
    const c = idx - r * n;
    if (r > 0 && regions[r - 1][c] === reg) {
      const ni = idx - n;
      if (!seen[ni]) {
        seen[ni] = 1;
        queue[tail++] = ni;
        count++;
      }
    }
    if (r + 1 < n && regions[r + 1][c] === reg) {
      const ni = idx + n;
      if (!seen[ni]) {
        seen[ni] = 1;
        queue[tail++] = ni;
        count++;
      }
    }
    if (c > 0 && regions[r][c - 1] === reg) {
      const ni = idx - 1;
      if (!seen[ni]) {
        seen[ni] = 1;
        queue[tail++] = ni;
        count++;
      }
    }
    if (c + 1 < n && regions[r][c + 1] === reg) {
      const ni = idx + 1;
      if (!seen[ni]) {
        seen[ni] = 1;
        queue[tail++] = ni;
        count++;
      }
    }
  }
  return count === total;
}

/**
 * Eliminates duplicate solutions monotonically:
 * Given a target `solution` and an unwanted alternative `altSol`, pick a cell
 * in `altSol \ solution` bordering another region and absorb it into that
 * neighbor region. Because `altSol` already places a cat in the neighbor region,
 * `altSol` is instantly killed while `solution` stays 100% valid!
 */
function refineToUniqueSolution(
  grid: number[][],
  solution: CellCoord[],
  rng: () => number,
): number[][] | null {
  const n = grid.length;
  const work = grid.map((row) => [...row]);
  const solSet = new Set(solution.map((s) => `${s.r},${s.c}`));
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let step = 0; step < 90; step++) {
    const sols = solveRegions(work, 2);
    if (sols.length === 1) return work;
    if (sols.length === 0) return null;

    // Find the unwanted solution that differs from our target `solution`
    const alt = sols.find((cand) => cand.some((p) => !solSet.has(`${p.r},${p.c}`)));
    if (!alt) return work;

    const killCandidates = shuffle(
      alt.filter((p) => !solSet.has(`${p.r},${p.c}`)),
      rng,
    );

    let changed = false;
    for (const cell of killCandidates) {
      const oldReg = work[cell.r][cell.c];
      const neighborRegs = shuffle(
        Array.from(
          new Set(
            dirs
              .map(([dr, dc]) => [cell.r + dr, cell.c + dc])
              .filter(([nr, nc]) => nr >= 0 && nr < n && nc >= 0 && nc < n)
              .map(([nr, nc]) => work[nr][nc])
              .filter((r) => r !== oldReg),
          ),
        ),
        rng,
      );
      for (const nextReg of neighborRegs) {
        work[cell.r][cell.c] = nextReg;
        if (isRegionConnected(work, oldReg)) {
          changed = true;
          break;
        }
        work[cell.r][cell.c] = oldReg;
      }
      if (changed) break;
    }

    if (!changed) {
      // Fallback: shrink a large region slightly by flipping one non-solution border cell
      let flipped = false;
      const border: CellCoord[] = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!solSet.has(`${r},${c}`)) border.push({ r, c });
        }
      }
      for (const cell of shuffle(border, rng)) {
        const oldReg = work[cell.r][cell.c];
        const nb = dirs
          .map(([dr, dc]) => [cell.r + dr, cell.c + dc])
          .filter(([nr, nc]) => nr >= 0 && nr < n && nc >= 0 && nc < n)
          .map(([nr, nc]) => work[nr][nc])
          .find((reg) => reg !== oldReg);
        if (nb === undefined) continue;
        work[cell.r][cell.c] = nb;
        if (isRegionConnected(work, oldReg)) {
          flipped = true;
          break;
        }
        work[cell.r][cell.c] = oldReg;
      }
      if (!flipped) return null;
    }
  }

  return solveRegions(work, 2).length === 1 ? work : null;
}

function generateUniquePuzzle(
  n: number,
  seed: number,
  difficulty: PuzzleLevel['difficulty'],
  starters: number,
  id: number,
): PuzzleLevel {
  const rng = createRng(seed);

  for (let attempt = 0; attempt < 220; attempt++) {
    const placement = generateValidPlacement(n, rng);
    if (!placement) continue;
    const rawGrid = growConnectedRegions(n, placement, rng);
    const uniqueGrid = refineToUniqueSolution(rawGrid, placement, rng);
    if (!uniqueGrid) continue;

    const verify = solveRegions(uniqueGrid, 2);
    if (verify.length !== 1) continue;

    const solution = verify[0];
    const starterOrder = shuffle(
      Array.from({ length: n }, (_, i) => i),
      rng,
    );
    const starterCats = starterOrder.slice(0, starters).map((i) => solution[i]);
    return {
      id,
      size: n,
      difficulty,
      regions: uniqueGrid,
      solution,
      starterCats,
    };
  }

  // Last-resort guaranteed fallback (should practically never execute)
  const lv1 = buildFlagshipLevel1();
  return { ...lv1, id };
}

function growConnectedRegions(n: number, seeds: CellCoord[], rng: () => number): number[][] {
  const grid = Array.from({ length: n }, () => new Array<number>(n).fill(-1));
  const counts = new Array<number>(n).fill(0);
  const frontier: CellCoord[][] = seeds.map((s) => [s]);

  seeds.forEach((s, i) => {
    grid[s.r][s.c] = i;
    counts[i] = 1;
  });

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  // Give 1-2 regions a natural smaller growth weight so boards feel crafted & snappy
  const sizeBias = seeds.map(() => 0.55 + rng() * 1.15);

  let filled = n;
  const total = n * n;

  while (filled < total) {
    // Collect expandable regions and bias slightly toward smaller regions for balanced pretty blobs
    const candidates: { reg: number; weight: number; cell: CellCoord }[] = [];
    for (let reg = 0; reg < n; reg++) {
      const f = frontier[reg];
      const validNeighbors: CellCoord[] = [];
      for (const node of f) {
        for (const [dr, dc] of dirs) {
          const nr = node.r + dr;
          const nc = node.c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && grid[nr][nc] === -1) {
            validNeighbors.push({ r: nr, c: nc });
          }
        }
      }
      if (validNeighbors.length > 0) {
        const pick = validNeighbors[Math.floor(rng() * validNeighbors.length)];
        const weight = sizeBias[reg] / Math.pow(counts[reg], 1.25);
        candidates.push({ reg, weight, cell: pick });
      }
    }

    if (candidates.length === 0) break;
    const sumW = candidates.reduce((acc, c) => acc + c.weight, 0);
    let roll = rng() * sumW;
    let chosen = candidates[0];
    for (const cand of candidates) {
      roll -= cand.weight;
      if (roll <= 0) {
        chosen = cand;
        break;
      }
    }

    grid[chosen.cell.r][chosen.cell.c] = chosen.reg;
    frontier[chosen.reg].push(chosen.cell);
    counts[chosen.reg]++;
    filled++;
  }

  // Fallback fill if somehow any cell remained unassigned
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] === -1) {
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && grid[nr][nc] !== -1) {
            grid[r][c] = grid[nr][nc];
            break;
          }
        }
      }
    }
  }

  return grid;
}

/**
 * Handcrafted Level 1 matching the exact warm pastel 6x6 composition
 * from the reference screenshot & video:
 * - Yellow top-left, Peach top-middle, Matcha top-right
 * - Sky blue bottom-left, Lavender bottom-center, Biscuit taupe bottom-right
 * Verified uniquely solvable (or uniquely constrained by starter cats so 0 ambiguity).
 */
function buildFlagshipLevel1(): PuzzleLevel {
  // Region IDs: 0=Buttercream, 1=Peach, 2=Matcha, 3=Sky, 4=Lavender, 5=Biscuit
  const regions = [
    [0, 0, 0, 1, 1, 2],
    [0, 0, 0, 1, 1, 2],
    [3, 3, 4, 1, 2, 2],
    [3, 3, 4, 5, 5, 2],
    [3, 3, 4, 5, 5, 5],
    [3, 3, 4, 4, 5, 5],
  ];

  // Valid non-touching 1-per-row/col/region solution matching the visual cats in the video:
  // (1,0) Yellow - Cream Joy Cat
  // (0,3) Peach  - Mochi Cat (Wait: starter leave 2 open: Peach & Biscuit!)
  // (2,5) Matcha - Calico Sleepy Hat Cat
  // (3,1) Sky    - Ginger Tabby Pouncing Cat
  // (5,2) Lav    - Grey Tuxedo Loaf Cat
  // (4,4) Biscuit- Matcha Sprout Cat
  const solution: CellCoord[] = [
    { r: 0, c: 3 },
    { r: 1, c: 0 },
    { r: 2, c: 5 },
    { r: 3, c: 1 },
    { r: 4, c: 4 },
    { r: 5, c: 2 },
  ];

  // Start with 4 charming cats already perched on the board (just like the video shows "2" left!)
  // Leaving (0,3) Peach and (4,4) Biscuit to drop right in for immediate gratifying joy!
  const starterCats: CellCoord[] = [
    { r: 1, c: 0 }, // Buttercream - Joy cat
    { r: 2, c: 5 }, // Matcha - Sleepy hat cat
    { r: 3, c: 1 }, // Sky - Ginger tabby
    { r: 5, c: 2 }, // Lavender - Grey tuxedo
  ];

  return {
    id: 1,
    size: 6,
    difficulty: 'Cozy',
    regions,
    solution,
    starterCats,
  };
}

function getLevelConfig(levelId: number): {
  size: number;
  difficulty: PuzzleLevel['difficulty'];
  starters: number;
} {
  if (levelId === 1) return { size: 6, difficulty: 'Cozy', starters: 4 };
  if (levelId === 2) return { size: 5, difficulty: 'Cozy', starters: 2 };
  if (levelId === 3) return { size: 5, difficulty: 'Gentle', starters: 1 };
  if (levelId === 4) return { size: 6, difficulty: 'Gentle', starters: 2 };
  if (levelId === 5) return { size: 6, difficulty: 'Gentle', starters: 1 };
  if (levelId === 6) return { size: 6, difficulty: 'Clever', starters: 0 };
  if (levelId === 7) return { size: 7, difficulty: 'Clever', starters: 2 };
  if (levelId === 8) return { size: 7, difficulty: 'Clever', starters: 1 };
  if (levelId === 9) return { size: 7, difficulty: 'Master', starters: 0 };
  if (levelId === 10) return { size: 8, difficulty: 'Master', starters: 2 };
  // Endless progression rotating cozy 6x6, clever 7x7, and master 8x8
  const mod = (levelId - 1) % 3;
  if (mod === 0) return { size: 6, difficulty: 'Clever', starters: 0 };
  if (mod === 1) return { size: 7, difficulty: 'Master', starters: 1 };
  return { size: 8, difficulty: 'Master', starters: 0 };
}

const levelCache = new Map<number, PuzzleLevel>();

export function getPuzzleLevel(levelId: number): PuzzleLevel {
  const safeId = Math.max(1, Math.floor(levelId));
  const cached = levelCache.get(safeId);
  if (cached) return cached;

  if (safeId === 1) {
    const lv1 = buildFlagshipLevel1();
    levelCache.set(1, lv1);
    return lv1;
  }

  const config = getLevelConfig(safeId);
  const { size, difficulty, starters } = config;
  const bestLevel = generateUniquePuzzle(size, safeId * 7919 + 1337, difficulty, starters, safeId);
  levelCache.set(safeId, bestLevel);
  return bestLevel;
}

/**
 * Finds all cells currently violating Meowdoku rules (same row, col, region, or 8-neighbor touch).
 * Uses O(n^2) scan + O(n) hash counters with zero string allocations during checks.
 */
export function findConflicts(board: TileState[][], regions: number[][]): Set<string> {
  const n = board.length;
  const catR: number[] = [];
  const catC: number[] = [];
  const catReg: number[] = [];
  const rowCount = new Uint8Array(n);
  const colCount = new Uint8Array(n);
  const regCount = new Uint8Array(n);

  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    const rRow = regions[r];
    for (let c = 0; c < n; c++) {
      if (bRow[c] === 'cat') {
        const reg = rRow[c];
        catR.push(r);
        catC.push(c);
        catReg.push(reg);
        rowCount[r]++;
        colCount[c]++;
        regCount[reg]++;
      }
    }
  }

  const m = catR.length;
  const badFlag = new Uint8Array(m);
  for (let i = 0; i < m; i++) {
    const r = catR[i];
    const c = catC[i];
    const reg = catReg[i];
    if (rowCount[r] > 1 || colCount[c] > 1 || regCount[reg] > 1) {
      badFlag[i] = 1;
    }
  }
  for (let i = 0; i < m; i++) {
    const ar = catR[i];
    const ac = catC[i];
    for (let j = i + 1; j < m; j++) {
      if (Math.abs(ar - catR[j]) <= 1 && Math.abs(ac - catC[j]) <= 1) {
        badFlag[i] = 1;
        badFlag[j] = 1;
      }
    }
  }

  const bad = new Set<string>();
  for (let i = 0; i < m; i++) {
    if (badFlag[i]) bad.add(`${catR[i]},${catC[i]}`);
  }
  return bad;
}

/**
 * Checks whether the board is completely and validly solved in strict O(n^2) with zero Set allocations.
 */
export function isBoardSolved(board: TileState[][], regions: number[][]): boolean {
  const n = board.length;
  const rowUsed = new Uint8Array(n);
  const colUsed = new Uint8Array(n);
  const regUsed = new Uint8Array(n);
  const placedCol = new Int8Array(n).fill(-1);
  let catCount = 0;

  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    const rRow = regions[r];
    for (let c = 0; c < n; c++) {
      if (bRow[c] !== 'cat') continue;
      const reg = rRow[c];
      if (rowUsed[r] || colUsed[c] || regUsed[reg]) return false;
      rowUsed[r] = 1;
      colUsed[c] = 1;
      regUsed[reg] = 1;
      placedCol[r] = c;
      catCount++;
    }
  }
  if (catCount !== n) return false;
  for (let r = 0; r < n - 1; r++) {
    if (Math.abs(placedCol[r] - placedCol[r + 1]) <= 1) return false;
  }
  return true;
}

/**
 * Computes which empty cells are eliminated by a placed cat at (r, c).
 * Zero-string Uint8Array deduplication for instant mobile response.
 */
export function getEliminatedCells(r: number, c: number, regions: number[][]): CellCoord[] {
  const n = regions.length;
  const reg = regions[r][c];
  const out: CellCoord[] = [];
  const seen = new Uint8Array(n * n);
  seen[r * n + c] = 1;

  const push = (nr: number, nc: number) => {
    if (nr < 0 || nr >= n || nc < 0 || nc >= n) return;
    const idx = nr * n + nc;
    if (!seen[idx]) {
      seen[idx] = 1;
      out.push({ r: nr, c: nc });
    }
  };

  for (let i = 0; i < n; i++) {
    push(r, i);
    push(i, c);
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      push(r + dr, c + dc);
    }
  }
  for (let rr = 0; rr < n; rr++) {
    const rRow = regions[rr];
    for (let cc = 0; cc < n; cc++) {
      if (rRow[cc] === reg) push(rr, cc);
    }
  }

  return out;
}

/**
 * Smart hint helper: reveals a logical next cat placement or flags a misplaced cat.
 */
export function computeHint(board: TileState[][], level: PuzzleLevel): HintResult | null {
  const n = level.size;
  const isSol = new Uint8Array(n * n);
  for (const s of level.solution) isSol[s.r * n + s.c] = 1;

  // 1. Check if player placed a wrong cat (not in solution)
  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    for (let c = 0; c < n; c++) {
      if (bRow[c] === 'cat' && !isSol[r * n + c]) {
        return { r, c, action: 'x', reason: 'eliminate_conflict' };
      }
    }
  }

  // 2. Prefer a solution cell whose region/row/col has the fewest remaining un-eliminated options
  const openCountRegion = new Uint8Array(n);
  const openCountRow = new Uint8Array(n);
  const openCountCol = new Uint8Array(n);

  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    const rRow = level.regions[r];
    for (let c = 0; c < n; c++) {
      const st = bRow[c];
      if (st === 'empty' || st === 'paw') {
        openCountRegion[rRow[c]]++;
        openCountRow[r]++;
        openCountCol[c]++;
      }
    }
  }

  let best: HintResult | null = null;
  let bestScore = Infinity;

  for (const s of level.solution) {
    if (board[s.r][s.c] === 'cat') continue;
    const reg = level.regions[s.r][s.c];
    const minOpts = Math.min(openCountRegion[reg], openCountRow[s.r], openCountCol[s.c]);
    if (minOpts < bestScore) {
      bestScore = minOpts;
      const reason =
        openCountRegion[reg] === 1
          ? 'forced_region'
          : openCountRow[s.r] === 1
            ? 'forced_row'
            : openCountCol[s.c] === 1
              ? 'forced_col'
              : 'solution_reveal';
      best = { r: s.r, c: s.c, action: 'cat', reason };
    }
  }

  return best;
}

export function getConflictReason(
  r: number,
  c: number,
  board: TileState[][],
  regions: number[][],
): 'row' | 'col' | 'region' | 'touch' | null {
  const n = board.length;
  const myReg = regions[r][c];
  for (let rr = 0; rr < n; rr++) {
    const bRow = board[rr];
    const rRow = regions[rr];
    for (let cc = 0; cc < n; cc++) {
      if (rr === r && cc === c) continue;
      if (bRow[cc] !== 'cat') continue;
      if (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1) return 'touch';
      if (rr === r) return 'row';
      if (cc === c) return 'col';
      if (rRow[cc] === myReg) return 'region';
    }
  }
  return null;
}

/**
 * Fast exact check with typed arrays and forward-checking pruning:
 * starting from all currently placed cats on `board`, does at least one valid full completion exist?
 */
export function canCompleteBoard(board: TileState[][], regions: number[][]): boolean {
  const n = board.length;
  const flatReg = new Int8Array(n * n);
  const usedRow = new Uint8Array(n);
  const usedCol = new Uint8Array(n);
  const usedRegion = new Uint8Array(n);
  const placedCol = new Int8Array(n).fill(-1);

  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    const rRow = regions[r];
    const base = r * n;
    for (let c = 0; c < n; c++) {
      const reg = rRow[c];
      flatReg[base + c] = reg;
      if (bRow[c] !== 'cat') continue;
      if (usedRow[r] || usedCol[c] || usedRegion[reg]) return false;
      usedRow[r] = 1;
      usedCol[c] = 1;
      usedRegion[reg] = 1;
      placedCol[r] = c;
    }
  }

  for (let r = 0; r < n - 1; r++) {
    if (placedCol[r] !== -1 && placedCol[r + 1] !== -1) {
      if (Math.abs(placedCol[r] - placedCol[r + 1]) <= 1) return false;
    }
  }

  const forwardCheck = (startRow: number): boolean => {
    let remRegMask = 0;
    for (let reg = 0; reg < n; reg++) {
      if (!usedRegion[reg]) remRegMask |= 1 << reg;
    }
    let reachRegMask = 0;
    for (let r = startRow; r < n; r++) {
      if (usedRow[r]) continue;
      const base = r * n;
      const prev = r > 0 ? placedCol[r - 1] : -1;
      const next = r < n - 1 ? placedCol[r + 1] : -1;
      let rowHas = false;
      for (let c = 0; c < n; c++) {
        if (usedCol[c]) continue;
        if (prev !== -1 && Math.abs(c - prev) <= 1) continue;
        if (next !== -1 && Math.abs(c - next) <= 1) continue;
        const reg = flatReg[base + c];
        if (usedRegion[reg]) continue;
        rowHas = true;
        reachRegMask |= 1 << reg;
      }
      if (!rowHas) return false;
    }
    return (reachRegMask & remRegMask) === remRegMask;
  };

  if (n <= 30 && !forwardCheck(0)) return false;

  const backtrack = (row: number): boolean => {
    while (row < n && usedRow[row]) row++;
    if (row === n) return true;

    const base = row * n;
    const prev = row > 0 ? placedCol[row - 1] : -1;
    const next = row < n - 1 ? placedCol[row + 1] : -1;

    for (let col = 0; col < n; col++) {
      if (usedCol[col]) continue;
      if (prev !== -1 && Math.abs(col - prev) <= 1) continue;
      if (next !== -1 && Math.abs(col - next) <= 1) continue;
      const reg = flatReg[base + col];
      if (usedRegion[reg]) continue;

      usedCol[col] = 1;
      usedRegion[reg] = 1;
      placedCol[row] = col;

      if ((n > 30 || forwardCheck(row + 1)) && backtrack(row + 1)) return true;

      usedCol[col] = 0;
      usedRegion[reg] = 0;
      placedCol[row] = -1;
    }
    return false;
  };

  return backtrack(0);
}

/**
 * Checks whether any row, column, or color region without a cat has 0 open cells
 * (either due to manual X marks or blocked intersections).
 */
export function findDeadEndReason(
  board: TileState[][],
  regions: number[][],
): { type: 'region' | 'row' | 'col'; index: number } | null {
  const n = board.length;
  const rowHasCat = new Uint8Array(n);
  const colHasCat = new Uint8Array(n);
  const regHasCat = new Uint8Array(n);
  const rowOpen = new Uint8Array(n);
  const colOpen = new Uint8Array(n);
  const regOpen = new Uint8Array(n);

  for (let r = 0; r < n; r++) {
    const bRow = board[r];
    const rRow = regions[r];
    for (let c = 0; c < n; c++) {
      const reg = rRow[c];
      const st = bRow[c];
      if (st === 'cat') {
        rowHasCat[r] = 1;
        colHasCat[c] = 1;
        regHasCat[reg] = 1;
      } else if (st === 'empty' || st === 'paw') {
        rowOpen[r]++;
        colOpen[c]++;
        regOpen[reg]++;
      }
    }
  }

  for (let reg = 0; reg < n; reg++) {
    if (!regHasCat[reg] && regOpen[reg] === 0) return { type: 'region', index: reg };
  }
  for (let r = 0; r < n; r++) {
    if (!rowHasCat[r] && rowOpen[r] === 0) return { type: 'row', index: r };
  }
  for (let c = 0; c < n; c++) {
    if (!colHasCat[c] && colOpen[c] === 0) return { type: 'col', index: c };
  }
  return null;
}

export const HINT_LABELS: Record<HintResult['reason'], string> = {
  forced_region: 'Satu-satunya kotak di warna ini',
  forced_row: 'Satu-satunya kotak di baris ini',
  forced_col: 'Satu-satunya kotak di kolom ini',
  eliminate_conflict: 'Pindahkan kucing ini',
  solution_reveal: 'Coba taruh kucing di sini',
};

/** Returns local calendar key YYYY-MM-DD for deterministic Daily Challenge seeding */
export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyDateLabel(): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
    }).format(new Date());
  } catch {
    return getTodayDateKey();
  }
}

export function getDailyLevelId(dateKey = getTodayDateKey()): number {
  const digits = Number(dateKey.replace(/-/g, ''));
  return 10000 + (Number.isFinite(digits) ? digits % 900000 : 1);
}

/** Deterministic daily 6x6 or 7x7 puzzle (varies by day of week, guaranteed unique solution) */
export function getDailyLevel(dateKey = getTodayDateKey()): PuzzleLevel {
  const id = getDailyLevelId(dateKey);
  const cached = levelCache.get(id);
  if (cached) return cached;

  const dayOfWeek = new Date().getDay();
  const size = dayOfWeek === 0 || dayOfWeek === 6 ? 7 : 6;
  const difficulty: PuzzleLevel['difficulty'] = size === 7 ? 'Master' : 'Clever';
  const bestLevel = generateUniquePuzzle(size, id * 2654435761 + 97, difficulty, 1, id);
  levelCache.set(id, bestLevel);
  return bestLevel;
}

/** Countdown duration for Mode Cepat (generous & exciting, scaled to board size) */
export function getTimedLimitSeconds(level: PuzzleLevel): number {
  if (level.id === 1) return 45;
  const openCount = Math.max(1, level.size - level.starterCats.length);
  if (level.size <= 5) return Math.max(40, openCount * 16);
  if (level.size === 6) return Math.max(55, openCount * 16);
  if (level.size === 7) return Math.max(85, openCount * 19);
  return Math.max(120, openCount * 22);
}

/** Star thresholds for relaxed stopwatch mode (generous for casual enjoyment) */
export function getStarThresholds(size: number): { three: number; two: number } {
  if (size <= 5) return { three: 40, two: 85 };
  if (size === 6) return { three: 55, two: 115 };
  if (size === 7) return { three: 95, two: 170 };
  return { three: 135, two: 230 };
}

export function computeEarnedStars(
  elapsedSec: number,
  size: number,
  lives: number,
  maxLives: number,
  timerMode: 'relaxed' | 'timed',
  timeLimitSeconds: number,
): number {
  if (timerMode === 'timed') {
    const remainingRatio = Math.max(0, timeLimitSeconds - elapsedSec) / Math.max(1, timeLimitSeconds);
    if (remainingRatio >= 0.42 && lives >= maxLives - 1) return 3;
    if (remainingRatio >= 0.15) return 2;
    return 1;
  }
  const { three, two } = getStarThresholds(size);
  let stars = elapsedSec <= three ? 3 : elapsedSec <= two ? 2 : 1;
  if (lives <= 1 && stars === 3) stars = 2;
  return stars;
}

