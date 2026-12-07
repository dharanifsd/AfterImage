import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EPOCH_DATE_KEY,
  GRID_SIZE,
  TOTAL_CELLS,
  formatChallengeNumber,
  getChallengeNumber,
  getDifficultyConfigForChallenge,
  getPreviousUtcDateKey,
  isValidDateKey,
} from '../shared/dailyChallenge.ts';
import { buildDailyChallenge } from '../shared/patternGenerator.ts';
import {
  evaluatePattern,
  formatShareSummary,
  getPerformanceMessage,
  sanitizeSelectedCells,
} from '../shared/scoring.ts';

const hasAnySymmetry = (cells: readonly number[]): boolean => {
  const set = new Set(cells);
  const check = (transform: (r: number, c: number) => number) =>
    cells.every((idx) => {
      const r = Math.floor(idx / GRID_SIZE);
      const c = idx % GRID_SIZE;
      return set.has(transform(r, c));
    });

  return (
    check((r, c) => r * GRID_SIZE + (GRID_SIZE - 1 - c)) ||
    check((r, c) => (GRID_SIZE - 1 - r) * GRID_SIZE + c) ||
    check((r, c) => (GRID_SIZE - 1 - r) * GRID_SIZE + (GRID_SIZE - 1 - c)) ||
    check((r, c) => c * GRID_SIZE + r) ||
    check((r, c) => (GRID_SIZE - 1 - colOrRow(c)) * GRID_SIZE + (GRID_SIZE - 1 - r))
  );
};

const colOrRow = (val: number): number => val;

void describe('AFTERIMAGE daily challenge engine', () => {
  void it('generates deterministic challenges for the same UTC date', () => {
    const first = buildDailyChallenge('2026-12-07');
    const second = buildDailyChallenge('2026-12-07');

    assert.deepEqual(first, second);
    assert.equal(first.challengeNumber, 1);
    assert.equal(formatChallengeNumber(first.challengeNumber), '#001');
  });

  void it('handles UTC date transitions across month, year, and leap-year boundaries', () => {
    const day1 = buildDailyChallenge(EPOCH_DATE_KEY);
    const day2 = buildDailyChallenge('2026-12-08');
    const yearEnd = buildDailyChallenge('2026-12-31');
    const newYear = buildDailyChallenge('2027-01-01');

    assert.equal(day1.challengeNumber, 1);
    assert.equal(day2.challengeNumber, 2);
    assert.equal(newYear.challengeNumber - yearEnd.challengeNumber, 1);
    assert.notDeepEqual(day1.targetCells, day2.targetCells);
    assert.equal(getPreviousUtcDateKey('2027-01-01'), '2026-12-31');
    assert.equal(getPreviousUtcDateKey('2028-03-01'), '2028-02-29');
    assert.equal(isValidDateKey('2028-02-29'), true);
    assert.equal(isValidDateKey('2027-02-29'), false);
  });

  void it('applies controlled difficulty progression with valid cell counts and durations', () => {
    for (let challengeNumber = 1; challengeNumber <= 14; challengeNumber += 1) {
      const config = getDifficultyConfigForChallenge(challengeNumber);
      if (config.level === 'easy') {
        assert.equal(config.observationMs, 5000);
        assert.ok(config.minCells >= 5 && config.maxCells <= 6);
      } else if (config.level === 'medium') {
        assert.equal(config.observationMs, 4000);
        assert.ok(config.minCells >= 7 && config.maxCells <= 8);
      } else {
        assert.equal(config.observationMs, 3000);
        assert.ok(config.minCells >= 9 && config.maxCells <= 11);
      }
    }
  });

  void it('produces unique, non-symmetric, well-distributed patterns over 365 consecutive days', () => {
    const base = new Date(Date.UTC(2026, 11, 7));

    for (let offset = 0; offset < 365; offset += 1) {
      const current = new Date(base.getTime() + offset * 86_400_000);
      const dateKey = current.toISOString().slice(0, 10);
      const challenge = buildDailyChallenge(dateKey);

      assert.equal(challenge.challengeNumber, getChallengeNumber(dateKey));
      assert.equal(challenge.targetCells.length, challenge.targetCount);

      const unique = new Set(challenge.targetCells);
      assert.equal(unique.size, challenge.targetCells.length);

      for (const cell of challenge.targetCells) {
        assert.ok(cell >= 0 && cell < TOTAL_CELLS);
      }

      const rows = new Set(challenge.targetCells.map((c) => Math.floor(c / 5)));
      const cols = new Set(challenge.targetCells.map((c) => c % 5));
      assert.ok(rows.size >= 3, `Expected >= 3 rows on ${dateKey}`);
      assert.ok(cols.size >= 3, `Expected >= 3 cols on ${dateKey}`);
      assert.equal(
        hasAnySymmetry(challenge.targetCells),
        false,
        `Unexpected symmetry on ${dateKey}`
      );
    }
  });
});

void describe('AFTERIMAGE scoring and evaluation', () => {
  void it('awards 100 only for exact reconstruction without extra cells', () => {
    const target = [1, 7, 12, 18, 20];
    const perfect = evaluatePattern(target, [20, 1, 12, 7, 18]);

    assert.equal(perfect.score, 100);
    assert.equal(perfect.accuracy, 100);
    assert.equal(perfect.isPerfect, true);
    assert.equal(perfect.wrongCells.length, 0);
    assert.equal(perfect.missedCells.length, 0);
    assert.equal(perfect.performanceMessage, 'Perfect Recall!');
  });

  void it('penalizes extra wrong selections even when all targets are chosen', () => {
    const target = [0, 6, 12, 18, 24];
    const overSelected = evaluatePattern(target, [0, 6, 12, 18, 24, 1]);

    assert.equal(overSelected.correctCells.length, 5);
    assert.equal(overSelected.wrongCells.length, 1);
    assert.equal(overSelected.missedCells.length, 0);
    assert.equal(overSelected.score, 83);
    assert.equal(overSelected.isPerfect, false);
  });

  void it('penalizes selecting all 25 grid cells heavily', () => {
    const target = [0, 6, 12, 18, 24];
    const all25 = Array.from({ length: TOTAL_CELLS }, (_, idx) => idx);
    const result = evaluatePattern(target, all25);

    assert.equal(result.correctCells.length, 5);
    assert.equal(result.wrongCells.length, 20);
    assert.equal(result.missedCells.length, 0);
    assert.equal(result.score, 20);
    assert.equal(result.isPerfect, false);
    assert.equal(result.performanceMessage, 'Tomorrow Is Another Chance!');
  });

  void it('scores completely incorrect guesses as 0', () => {
    const target = [0, 1, 2, 3, 4];
    const allWrong = evaluatePattern(target, [20, 21, 22, 23, 24]);

    assert.equal(allWrong.correctCells.length, 0);
    assert.equal(allWrong.wrongCells.length, 5);
    assert.equal(allWrong.missedCells.length, 5);
    assert.equal(allWrong.score, 0);
    assert.equal(allWrong.performanceMessage, 'Tomorrow Is Another Chance!');
  });

  void it('penalizes both wrong selections and missed cells fairly', () => {
    const target = [0, 6, 12, 18, 24];
    const partial = evaluatePattern(target, [0, 6, 12, 18, 5]);

    assert.equal(partial.correctCells.length, 4);
    assert.equal(partial.wrongCells.length, 1);
    assert.equal(partial.missedCells.length, 1);
    assert.equal(partial.score, 67);
    assert.equal(partial.isPerfect, false);
    assert.equal(partial.performanceMessage, 'Great Observation!');
  });

  void it('sanitizes duplicate and out-of-range cell indices and handles empty safely', () => {
    assert.deepEqual(sanitizeSelectedCells([-1, 25, 3, 3, 1.5, 0]), [0, 3]);

    const result = evaluatePattern([1, 2, 3, 4, 5], []);
    assert.equal(result.score, 0);
    assert.equal(result.accuracy, 0);
    assert.equal(result.missedCells.length, 5);

    const emptyBoth = evaluatePattern([], []);
    assert.equal(emptyBoth.score, 0);
    assert.equal(emptyBoth.accuracy, 0);
  });

  void it('maps score bands to the expected performance messages', () => {
    assert.equal(getPerformanceMessage(100), 'Perfect Recall!');
    assert.equal(getPerformanceMessage(85), 'Incredible Memory!');
    assert.equal(getPerformanceMessage(65), 'Great Observation!');
    assert.equal(getPerformanceMessage(40), 'Keep Practicing!');
    assert.equal(getPerformanceMessage(39), 'Tomorrow Is Another Chance!');
  });

  void it('formats a spoiler-free shareable summary', () => {
    const summary = formatShareSummary({
      dateKey: '2026-12-07',
      challengeNumber: 1,
      selectedCells: [1, 7, 12, 18, 20],
      targetCells: [1, 7, 12, 18, 20],
      correctCells: [1, 7, 12, 18, 20],
      wrongCells: [],
      missedCells: [],
      score: 100,
      accuracy: 100,
      isPerfect: true,
      performanceMessage: 'Perfect Recall!',
      timeSeconds: 14,
      submittedAt: '2026-12-07T12:00:00.000Z',
    });

    assert.match(summary, /AFTERIMAGE #001/);
    assert.match(summary, /Score: 100\/100/);
    assert.match(summary, /Accuracy: 100%/);
    assert.match(summary, /Time: 14s/);
    assert.doesNotMatch(summary, /selectedCells|targetCells|\[/);
  });
});
