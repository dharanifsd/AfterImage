import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DailySubmissionResult } from '../shared/gameTypes.ts';
import {
  createContributionId,
  getCommunityStats,
  getDailySubmission,
  getPlayerStats,
  reconcileDailyContribution,
  recordDailySubmission,
} from './core/dailyStore.ts';
import { createTestableRedis } from './redisTestDouble.ts';

const makeSubmission = (
  dateKey: string,
  score: number,
  options?: {
    missedCells?: number[];
    wrongCells?: number[];
    contributionId?: string;
  }
): DailySubmissionResult => ({
  dateKey,
  challengeNumber: 1,
  selectedCells: [1, 7, 12, 18, 20],
  targetCells: [1, 7, 12, 18, 20],
  correctCells: score === 100 ? [1, 7, 12, 18, 20] : [1, 7, 12],
  wrongCells: options?.wrongCells ?? [],
  missedCells: options?.missedCells ?? [],
  score,
  accuracy: score,
  isPerfect: score === 100,
  performanceMessage: score === 100 ? 'Perfect Recall!' : 'Keep Practicing!',
  timeSeconds: 12,
  submittedAt: `${dateKey}T12:00:00.000Z`,
  ...(options?.contributionId
    ? { contributionId: options.contributionId }
    : {}),
});

void describe('AFTERIMAGE Redis persistence, concurrency & reconciliation', () => {
  void it('enforces atomic one-attempt-per-day under simultaneous submissions', async () => {
    const store = createTestableRedis();
    const firstAttempt = makeSubmission('2026-12-07', 100);
    const secondAttempt = makeSubmission('2026-12-07', 40, {
      missedCells: [18, 20],
      wrongCells: [2],
    });

    const [resA, resB] = await Promise.all([
      recordDailySubmission({
        userId: 't2_user1',
        dateKey: '2026-12-07',
        submission: firstAttempt,
        store,
      }),
      recordDailySubmission({
        userId: 't2_user1',
        dateKey: '2026-12-07',
        submission: secondAttempt,
        store,
      }),
    ]);

    assert.equal(resA.alreadySubmitted, false);
    assert.equal(resB.alreadySubmitted, true);
    assert.equal(resA.result.score, 100);
    assert.equal(resB.result.score, 100);

    const community = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(community.totalCompletions, 1);
    assert.equal(community.averageScore, 100);
  });

  void it('recovers cleanly across multi-stage failures without double-counting any aggregate', async () => {
    let failSet = true;
    let failPlayer = true;
    let failScoreSum = true;
    let failCell14 = true;
    let failComplete = true;

    const store = createTestableRedis({
      shouldFailSet: () => failSet,
      shouldFailPlayerTx: () => failPlayer,
      shouldFailCommunityField: (field) => {
        if (field === 'totalScoreSum') {
          return failScoreSum;
        }
        if (field === 'cellError_14') {
          return failCell14;
        }
        return false;
      },
      shouldFailMarkComplete: () => failComplete,
    });

    const submission = makeSubmission('2026-12-07', 60, {
      missedCells: [14],
      wrongCells: [3],
      contributionId: createContributionId('t2_recover', '2026-12-07'),
    });

    // Attempt 1: mirror set, playerStats, totalScoreSum, cellError_14, and markComplete all fail;
    // totalCompletions, perfectCount, and cellError_3 succeed.
    const initial = await recordDailySubmission({
      userId: 't2_recover',
      dateKey: '2026-12-07',
      submission,
      store,
    });
    assert.equal(initial.alreadySubmitted, false);
    assert.equal(initial.result.score, 60);

    let community = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(community.totalCompletions, 1);
    assert.equal(community.averageScore, 0);

    // Attempt 2: heal playerStats and totalScoreSum, while cellError_14 still fails
    failSet = false;
    failPlayer = false;
    failScoreSum = false;
    const pass2 = await reconcileDailyContribution({
      userId: 't2_recover',
      dateKey: '2026-12-07',
      submission,
      store,
    });
    assert.equal(pass2.complete, false);

    const statsAfterPass2 = await getPlayerStats(
      't2_recover',
      '2026-12-07',
      store
    );
    assert.equal(statsAfterPass2.gamesPlayed, 1);
    assert.equal(statsAfterPass2.bestScore, 60);

    community = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    // totalCompletions MUST still be 1 (not incremented again!), averageScore now 60
    assert.equal(community.totalCompletions, 1);
    assert.equal(community.averageScore, 60);

    // Attempt 3: heal cellError_14, while markComplete fails
    failCell14 = false;
    const pass3 = await reconcileDailyContribution({
      userId: 't2_recover',
      dateKey: '2026-12-07',
      submission,
      store,
    });
    assert.equal(pass3.complete, false);

    // Attempt 4: heal markComplete and verify no extra increments on repeated reconciliation
    failComplete = false;
    const pass4 = await reconcileDailyContribution({
      userId: 't2_recover',
      dateKey: '2026-12-07',
      submission,
      store,
    });
    assert.equal(pass4.complete, true);

    const pass5 = await reconcileDailyContribution({
      userId: 't2_recover',
      dateKey: '2026-12-07',
      submission,
      store,
    });
    assert.equal(pass5.reconciled, false);
    assert.equal(pass5.complete, true);

    const finalPlayer = await getPlayerStats(
      't2_recover',
      '2026-12-07',
      store
    );
    const finalCommunity = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(finalPlayer.gamesPlayed, 1);
    assert.equal(finalCommunity.totalCompletions, 1);
    assert.equal(finalCommunity.averageScore, 60);
    assert.equal(finalCommunity.mostDifficultTile?.errorCount, 1);
  });

  void it('tracks streaks across consecutive UTC dates and resets after skipped days', async () => {
    const store = createTestableRedis();

    await recordDailySubmission({
      userId: 't2_streak',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 80),
      store,
    });
    await recordDailySubmission({
      userId: 't2_streak',
      dateKey: '2026-12-08',
      submission: makeSubmission('2026-12-08', 90),
      store,
    });

    const day2Stats = await getPlayerStats('t2_streak', '2026-12-08', store);
    assert.equal(day2Stats.currentStreak, 2);
    assert.equal(day2Stats.longestStreak, 2);
    assert.equal(day2Stats.bestScore, 90);

    const day3PrePlay = await getPlayerStats('t2_streak', '2026-12-09', store);
    assert.equal(day3PrePlay.currentStreak, 2);

    const day4PrePlay = await getPlayerStats('t2_streak', '2026-12-10', store);
    assert.equal(day4PrePlay.currentStreak, 0);
    assert.equal(day4PrePlay.longestStreak, 2);

    await recordDailySubmission({
      userId: 't2_streak',
      dateKey: '2026-12-10',
      submission: makeSubmission('2026-12-10', 100),
      store,
    });

    const day4PostPlay = await getPlayerStats('t2_streak', '2026-12-10', store);
    assert.equal(day4PostPlay.currentStreak, 1);
    assert.equal(day4PostPlay.longestStreak, 2);
    assert.equal(day4PostPlay.bestScore, 100);
  });

  void it('preserves legacy playtest records without double-counting on reconciliation', async () => {
    const store = createTestableRedis();
    const legacyResult = makeSubmission('2026-12-07', 100);

    await store.hSet('afterimage:user:t2_legacy:claimed', {
      '2026-12-07': '1',
    });
    await store.set(
      'afterimage:user:t2_legacy:daily:2026-12-07',
      JSON.stringify(legacyResult)
    );
    await store.hSet('afterimage:user:t2_legacy:stats', {
      bestScore: '100',
      currentStreak: '1',
      longestStreak: '1',
      gamesPlayed: '1',
      lastCompletedDate: '2026-12-07',
    });
    await store.hIncrBy('afterimage:community:2026-12-07', 'totalCompletions', 1);
    await store.hIncrBy('afterimage:community:2026-12-07', 'totalScoreSum', 100);
    await store.hIncrBy('afterimage:community:2026-12-07', 'perfectCount', 1);

    const loaded = await getDailySubmission('t2_legacy', '2026-12-07', store);
    assert.deepEqual(loaded, legacyResult);

    const recon = await reconcileDailyContribution({
      userId: 't2_legacy',
      dateKey: '2026-12-07',
      submission: legacyResult,
      store,
    });
    assert.equal(recon.reconciled, false);
    assert.equal(recon.complete, true);

    const community = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(community.totalCompletions, 1);
    assert.equal(community.averageScore, 100);
  });

  void it('gates mosaic until 5 participants and aggregates correct, missed & wrong positions', async () => {
    const store = createTestableRedis();
    const users = ['u1', 'u2', 'u3', 'u4', 'u5'];

    // First 4 submissions -> insufficient_participants, mosaic must remain null
    for (let i = 0; i < 4; i += 1) {
      const uid = users[i] ?? `u${i}`;
      await recordDailySubmission({
        userId: uid,
        dateKey: '2026-12-07',
        submission: makeSubmission('2026-12-07', i === 0 ? 100 : 60, {
          missedCells: i === 0 ? [] : [18, 20],
          wrongCells: i === 0 ? [] : [4],
        }),
        store,
      });
    }

    const beforeThreshold = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(beforeThreshold.totalCompletions, 4);
    assert.equal(beforeThreshold.mosaicStatus, 'insufficient_participants');
    assert.equal(beforeThreshold.mosaic, null);

    // 5th submission unlocks the 25-tile collective mosaic
    await recordDailySubmission({
      userId: 'u5',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 100),
      store,
    });

    const lockedForIncomplete = await getCommunityStats('2026-12-07', store, {
      includeDetailed: false,
    });
    assert.equal(lockedForIncomplete.mosaicStatus, 'locked_incomplete');
    assert.equal(lockedForIncomplete.mosaic, null);
    assert.equal(lockedForIncomplete.averageScore, null);
    assert.equal(lockedForIncomplete.totalCompletions, 5);

    const unlocked = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(unlocked.mosaicStatus, 'ready');
    assert.ok(unlocked.mosaic !== null);
    assert.equal(unlocked.mosaic.length, 25);
    // Position 1, 7, 12 were selected in all 5 submissions -> recallRate 1.0 (lavender_glow)
    assert.equal(unlocked.mosaic[1]?.recallRate, 1);
    assert.equal(unlocked.mosaic[1]?.intensity, 'lavender_glow');
    // Position 4 was wrongly selected in 3 of 5 submissions -> recallRate 0.6 (bright_violet)
    assert.equal(unlocked.mosaic[4]?.recallRate, 0.6);
    assert.equal(unlocked.mosaic[4]?.intensity, 'bright_violet');
    // Position 18 was missed in 3 of 5 submissions -> recallRate 0.4 (medium_violet)
    assert.equal(unlocked.mosaic[18]?.recallRate, 0.4);
    assert.equal(unlocked.mosaic[18]?.intensity, 'medium_violet');
    // Unselected position 0 -> recallRate 0 (dark_violet)
    assert.equal(unlocked.mosaic[0]?.recallRate, 0);
    assert.equal(unlocked.mosaic[0]?.intensity, 'dark_violet');
    // 6th player (more than 5) keeps aggregation accurate
    await recordDailySubmission({
      userId: 'u6',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 100),
      store,
    });

    const sixPlayers = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(sixPlayers.totalCompletions, 6);
    assert.equal(sixPlayers.mosaicStatus, 'ready');
    // Scores: 100, 60, 60, 60, 100, 100 -> 480 / 6 = 80; perfect: 3 / 6 = 50%
    assert.equal(sixPlayers.averageScore, 80);
    assert.equal(sixPlayers.averageAccuracy, 80);
    assert.equal(sixPlayers.perfectRate, 50);
    assert.ok(sixPlayers.mosaic !== null);
    assert.equal(sixPlayers.mosaic[1]?.recallRate, 1);
    // Position 4 selected wrongly in 3 of 6 -> 0.5 (bright_violet)
    assert.equal(sixPlayers.mosaic[4]?.recallRate, 0.5);
    assert.equal(sixPlayers.mosaic[4]?.intensity, 'bright_violet');
  });

  void it('aggregates community stats and most difficult tile accurately', async () => {
    const store = createTestableRedis();

    await recordDailySubmission({
      userId: 't2_a',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 100),
      store,
    });
    await recordDailySubmission({
      userId: 't2_b',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 60, {
        missedCells: [14],
        wrongCells: [3],
      }),
      store,
    });
    await recordDailySubmission({
      userId: 't2_c',
      dateKey: '2026-12-07',
      submission: makeSubmission('2026-12-07', 80, {
        missedCells: [14],
      }),
      store,
    });

    const stats = await getCommunityStats('2026-12-07', store, {
      includeDetailed: true,
    });
    assert.equal(stats.totalCompletions, 3);
    assert.equal(stats.averageScore, 80);
    assert.equal(stats.perfectRate, 33);
    assert.ok(stats.mostDifficultTile !== null);
    assert.equal(stats.mostDifficultTile.cellIndex, 14);
    assert.equal(stats.mostDifficultTile.row, 3);
    assert.equal(stats.mostDifficultTile.col, 5);
    assert.equal(stats.mostDifficultTile.errorCount, 2);
    assert.equal(stats.mostDifficultTile.errorRate, 67);
  });
});
