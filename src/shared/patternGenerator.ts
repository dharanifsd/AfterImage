import {
  GRID_SIZE,
  TOTAL_CELLS,
  createSeedFromDateKey,
  createSeededRng,
  getChallengeNumber,
  getDifficultyConfigForChallenge,
} from './dailyChallenge.ts';
import type { DailyChallenge, DifficultyConfig } from './gameTypes.ts';

const hasFullLine = (cells: readonly number[]): boolean => {
  const rowCounts = new Array<number>(GRID_SIZE).fill(0);
  const colCounts = new Array<number>(GRID_SIZE).fill(0);
  let mainDiag = 0;
  let antiDiag = 0;

  for (const index of cells) {
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;
    rowCounts[row] = (rowCounts[row] ?? 0) + 1;
    colCounts[col] = (colCounts[col] ?? 0) + 1;
    if (row === col) {
      mainDiag += 1;
    }
    if (row + col === GRID_SIZE - 1) {
      antiDiag += 1;
    }
  }

  return (
    rowCounts.some((count) => count === GRID_SIZE) ||
    colCounts.some((count) => count === GRID_SIZE) ||
    mainDiag === GRID_SIZE ||
    antiDiag === GRID_SIZE
  );
};

const hasSufficientSpread = (cells: readonly number[]): boolean => {
  const rows = new Set<number>();
  const cols = new Set<number>();
  for (const index of cells) {
    rows.add(Math.floor(index / GRID_SIZE));
    cols.add(index % GRID_SIZE);
  }
  return rows.size >= 3 && cols.size >= 3;
};

const isSymmetricPattern = (cells: readonly number[]): boolean => {
  const cellSet = new Set(cells);

  let horizontalSym = true;
  let verticalSym = true;
  let rotationalSym = true;
  let diagonalSym = true;
  let antiDiagonalSym = true;

  for (const index of cells) {
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;

    const hMirror = row * GRID_SIZE + (GRID_SIZE - 1 - col);
    if (!cellSet.has(hMirror)) {
      horizontalSym = false;
    }

    const vMirror = (GRID_SIZE - 1 - row) * GRID_SIZE + col;
    if (!cellSet.has(vMirror)) {
      verticalSym = false;
    }

    const rotMirror = (GRID_SIZE - 1 - row) * GRID_SIZE + (GRID_SIZE - 1 - col);
    if (!cellSet.has(rotMirror)) {
      rotationalSym = false;
    }

    const diagMirror = col * GRID_SIZE + row;
    if (!cellSet.has(diagMirror)) {
      diagonalSym = false;
    }

    const antiDiagMirror =
      (GRID_SIZE - 1 - col) * GRID_SIZE + (GRID_SIZE - 1 - row);
    if (!cellSet.has(antiDiagMirror)) {
      antiDiagonalSym = false;
    }
  }

  return (
    horizontalSym ||
    verticalSym ||
    rotationalSym ||
    diagonalSym ||
    antiDiagonalSym
  );
};

const isInterestingPattern = (cells: readonly number[]): boolean => {
  if (cells.length === 0) {
    return false;
  }
  if (!hasSufficientSpread(cells)) {
    return false;
  }
  if (hasFullLine(cells)) {
    return false;
  }
  if (isSymmetricPattern(cells)) {
    return false;
  }
  return true;
};

const sampleUniqueCells = (rng: () => number, count: number): number[] => {
  const pool: number[] = [];
  for (let i = 0; i < TOTAL_CELLS; i += 1) {
    pool.push(i);
  }

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = pool[i];
    const target = pool[j];
    if (current !== undefined && target !== undefined) {
      pool[i] = target;
      pool[j] = current;
    }
  }

  return pool.slice(0, count).sort((a, b) => a - b);
};

export const generatePatternForDate = (
  dateKey: string
): {
  targetCells: number[];
  difficulty: DifficultyConfig;
  challengeNumber: number;
} => {
  const challengeNumber = getChallengeNumber(dateKey);
  const difficulty = getDifficultyConfigForChallenge(challengeNumber);
  const seed = createSeedFromDateKey(dateKey);
  const rng = createSeededRng(seed);

  const range = difficulty.maxCells - difficulty.minCells + 1;
  const targetCount = difficulty.minCells + Math.floor(rng() * range);

  let fallbackPattern = sampleUniqueCells(rng, targetCount);
  if (isInterestingPattern(fallbackPattern)) {
    return { targetCells: fallbackPattern, difficulty, challengeNumber };
  }

  for (let attempt = 0; attempt < 64; attempt += 1) {
    const candidate = sampleUniqueCells(rng, targetCount);
    if (isInterestingPattern(candidate)) {
      return { targetCells: candidate, difficulty, challengeNumber };
    }
    fallbackPattern = candidate;
  }

  return { targetCells: fallbackPattern, difficulty, challengeNumber };
};

export const buildDailyChallenge = (dateKey: string): DailyChallenge => {
  const { targetCells, difficulty, challengeNumber } =
    generatePatternForDate(dateKey);

  return {
    dateKey,
    challengeNumber,
    difficulty: difficulty.level,
    difficultyLabel: difficulty.label,
    gridSize: GRID_SIZE,
    targetCells,
    targetCount: targetCells.length,
    observationMs: difficulty.observationMs,
  };
};
