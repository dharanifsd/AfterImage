import { TOTAL_CELLS, formatChallengeNumber } from './dailyChallenge.ts';
import type { DailySubmissionResult, EvaluationResult } from './gameTypes.ts';

export const sanitizeSelectedCells = (cells: readonly number[]): number[] => {
  const unique = new Set<number>();
  for (const cell of cells) {
    if (Number.isInteger(cell) && cell >= 0 && cell < TOTAL_CELLS) {
      unique.add(cell);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
};

export const getPerformanceMessage = (score: number): string => {
  if (score >= 100) {
    return 'Perfect Recall!';
  }
  if (score >= 85) {
    return 'Incredible Memory!';
  }
  if (score >= 65) {
    return 'Great Observation!';
  }
  if (score >= 40) {
    return 'Keep Practicing!';
  }
  return 'Tomorrow Is Another Chance!';
};

export const evaluatePattern = (
  targetCells: readonly number[],
  selectedCells: readonly number[]
): EvaluationResult => {
  const cleanTarget = sanitizeSelectedCells(targetCells);
  const cleanSelected = sanitizeSelectedCells(selectedCells);

  const targetSet = new Set(cleanTarget);
  const selectedSet = new Set(cleanSelected);

  const correctCells: number[] = [];
  const wrongCells: number[] = [];
  const missedCells: number[] = [];

  for (const cell of cleanSelected) {
    if (targetSet.has(cell)) {
      correctCells.push(cell);
    } else {
      wrongCells.push(cell);
    }
  }

  for (const cell of cleanTarget) {
    if (!selectedSet.has(cell)) {
      missedCells.push(cell);
    }
  }

  const c = correctCells.length;
  const w = wrongCells.length;
  const m = missedCells.length;
  const denominator = c + w + m;

  const accuracy = denominator === 0 ? 0 : (c / denominator) * 100;
  const isPerfect =
    cleanTarget.length > 0 &&
    c === cleanTarget.length &&
    w === 0 &&
    m === 0;
  const score = isPerfect ? 100 : Math.min(99, Math.round(accuracy));

  return {
    score,
    accuracy: Number(accuracy.toFixed(1)),
    correctCells,
    wrongCells,
    missedCells,
    isPerfect,
    performanceMessage: getPerformanceMessage(score),
  };
};

export const formatShareSummary = (result: DailySubmissionResult): string => {
  const label = formatChallengeNumber(result.challengeNumber);
  const displayAccuracy = Math.round(result.accuracy);
  return [
    `AFTERIMAGE ${label}`,
    '',
    `Score: ${result.score}/100`,
    `Accuracy: ${displayAccuracy}%`,
    `Time: ${result.timeSeconds}s`,
  ].join('\n');
};
