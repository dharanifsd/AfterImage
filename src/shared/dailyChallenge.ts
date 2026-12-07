import type { DifficultyConfig, DifficultyLevel } from './gameTypes.ts';

export const GRID_SIZE = 5;
export const TOTAL_CELLS = GRID_SIZE * GRID_SIZE;
export const EPOCH_DATE_KEY = '2026-12-07';

const MS_PER_DAY = 86_400_000;

const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  easy: {
    level: 'easy',
    label: 'Easy',
    minCells: 5,
    maxCells: 6,
    observationMs: 5000,
  },
  medium: {
    level: 'medium',
    label: 'Medium',
    minCells: 7,
    maxCells: 8,
    observationMs: 4000,
  },
  hard: {
    level: 'hard',
    label: 'Hard',
    minCells: 9,
    maxCells: 11,
    observationMs: 3000,
  },
};

const DIFFICULTY_SCHEDULE: readonly DifficultyLevel[] = [
  'easy',
  'medium',
  'easy',
  'medium',
  'hard',
  'medium',
  'hard',
];

const parseUtcDateKey = (dateKey: string): number => {
  const parts = dateKey.split('-');
  const year = Number(parts[0] ?? '2026');
  const month = Number(parts[1] ?? '12');
  const day = Number(parts[2] ?? '7');
  return Date.UTC(year, month - 1, day);
};

export const getUtcDateKey = (date: Date = new Date()): string => {
  return date.toISOString().slice(0, 10);
};

export const getPreviousUtcDateKey = (dateKey: string): string => {
  const timestamp = parseUtcDateKey(dateKey) - MS_PER_DAY;
  return new Date(timestamp).toISOString().slice(0, 10);
};

export const isValidDateKey = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const timestamp = parseUtcDateKey(value);
  if (Number.isNaN(timestamp)) {
    return false;
  }
  return new Date(timestamp).toISOString().slice(0, 10) === value;
};

export const formatDisplayDate = (dateKey: string): string => {
  const timestamp = parseUtcDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
};

export const getChallengeNumber = (dateKey: string): number => {
  const diffDays = Math.floor(
    (parseUtcDateKey(dateKey) - parseUtcDateKey(EPOCH_DATE_KEY)) / MS_PER_DAY
  );
  return Math.max(1, diffDays + 1);
};

export const formatChallengeNumber = (challengeNumber: number): string => {
  return `#${String(challengeNumber).padStart(3, '0')}`;
};

export const createSeedFromDateKey = (dateKey: string): number => {
  const input = `afterimage:v1:${dateKey}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

export const createSeededRng = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const getDifficultyConfigForChallenge = (
  challengeNumber: number
): DifficultyConfig => {
  const index = Math.max(0, challengeNumber - 1) % DIFFICULTY_SCHEDULE.length;
  const level = DIFFICULTY_SCHEDULE[index] ?? 'easy';
  return DIFFICULTY_CONFIGS[level];
};
