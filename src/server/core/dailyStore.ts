import { redis } from '@devvit/web/server';
import {
  COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
  buildCollectiveMosaic,
  interpretCollectiveMosaic,
} from '../../shared/collectiveMosaic.ts';
import {
  GRID_SIZE,
  TOTAL_CELLS,
  getPreviousUtcDateKey,
} from '../../shared/dailyChallenge.ts';
import type {
  CollectiveMosaicStatus,
  CommunityStats,
  DailySubmissionResult,
  DifficultTileStat,
  PlayerStats,
} from '../../shared/gameTypes.ts';

export type RedisTxClient = {
  multi: () => Promise<void>;
  hSet: (
    key: string,
    fieldValues: { [field: string]: string }
  ) => Promise<unknown>;
  hIncrBy: (key: string, field: string, value: number) => Promise<unknown>;
  exec: () => Promise<unknown[]>;
  discard: () => Promise<void>;
};

export type RedisStoreClient = {
  get: (key: string) => Promise<string | undefined>;
  set: (
    key: string,
    value: string,
    options?: { nx?: boolean; expiration?: Date }
  ) => Promise<string>;
  del: (...keys: string[]) => Promise<void>;
  hGet: (key: string, field: string) => Promise<string | undefined>;
  hGetAll: (key: string) => Promise<Record<string, string>>;
  hSet: (
    key: string,
    fieldValues: { [field: string]: string }
  ) => Promise<number>;
  hSetNX: (key: string, field: string, value: string) => Promise<number>;
  hIncrBy: (key: string, field: string, value: number) => Promise<number>;
  watch: (...keys: string[]) => Promise<RedisTxClient>;
};

const dailySubmissionKey = (userId: string, dateKey: string): string =>
  `afterimage:user:${userId}:daily:${dateKey}`;

const dailyClaimedHashKey = (userId: string): string =>
  `afterimage:user:${userId}:claimed`;

const playerStatsKey = (userId: string): string =>
  `afterimage:user:${userId}:stats`;

const communityDailyKey = (dateKey: string): string =>
  `afterimage:community:${dateKey}`;

const contribAppliedKey = (dateKey: string, userId: string): string =>
  `afterimage:contrib:${dateKey}:${userId}`;

const reconLeaseKey = (dateKey: string, userId: string): string =>
  `afterimage:recon:lease:${dateKey}:${userId}`;

const RECON_LEASE_TTL_MS = 15_000;

export const createContributionId = (
  userId: string,
  dateKey: string
): string => `contrib:${userId}:${dateKey}`;

export const emptyPlayerStats = (): PlayerStats => ({
  bestScore: null,
  currentStreak: 0,
  longestStreak: 0,
  gamesPlayed: 0,
  lastCompletedDate: null,
});

export const emptyCommunityStats = (
  dateKey: string,
  mosaicStatus: CollectiveMosaicStatus = 'locked_incomplete',
  totalCompletions = 0
): CommunityStats => ({
  dateKey,
  totalCompletions,
  minParticipants: COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
  mosaicStatus,
  averageScore: null,
  averageAccuracy: null,
  perfectRate: null,
  mostDifficultTile: null,
  mostDifficultPositions: [],
  mosaic: null,
  interpretation: null,
});

const parseIntOrZero = (value: string | undefined): number => {
  if (value === undefined) {
    return 0;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
};

const isNumberArray = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'number');

const isDailySubmissionResult = (
  value: unknown
): value is DailySubmissionResult => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value;
  const hasValidContributionId =
    !('contributionId' in record) ||
    record.contributionId === undefined ||
    typeof record.contributionId === 'string';

  return (
    hasValidContributionId &&
    'dateKey' in record &&
    typeof record.dateKey === 'string' &&
    'challengeNumber' in record &&
    typeof record.challengeNumber === 'number' &&
    'score' in record &&
    typeof record.score === 'number' &&
    'accuracy' in record &&
    typeof record.accuracy === 'number' &&
    'selectedCells' in record &&
    isNumberArray(record.selectedCells) &&
    'targetCells' in record &&
    isNumberArray(record.targetCells) &&
    'correctCells' in record &&
    isNumberArray(record.correctCells) &&
    'wrongCells' in record &&
    isNumberArray(record.wrongCells) &&
    'missedCells' in record &&
    isNumberArray(record.missedCells) &&
    'isPerfect' in record &&
    typeof record.isPerfect === 'boolean' &&
    'performanceMessage' in record &&
    typeof record.performanceMessage === 'string' &&
    'timeSeconds' in record &&
    typeof record.timeSeconds === 'number' &&
    'submittedAt' in record &&
    typeof record.submittedAt === 'string'
  );
};

const parseDailySubmissionJson = (
  raw: string | undefined
): DailySubmissionResult | null => {
  if (!raw || raw === '1') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isDailySubmissionResult(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const getDailySubmission = async (
  userId: string,
  dateKey: string,
  store: RedisStoreClient = redis
): Promise<DailySubmissionResult | null> => {
  const [claimedRaw, legacyRaw] = await Promise.all([
    store.hGet(dailyClaimedHashKey(userId), dateKey),
    store.get(dailySubmissionKey(userId, dateKey)),
  ]);

  return (
    parseDailySubmissionJson(claimedRaw) ?? parseDailySubmissionJson(legacyRaw)
  );
};

export const getPlayerStats = async (
  userId: string,
  currentDateKey: string,
  store: RedisStoreClient = redis
): Promise<PlayerStats> => {
  const hash = await store.hGetAll(playerStatsKey(userId));
  const gamesPlayed = parseIntOrZero(hash.gamesPlayed);
  if (gamesPlayed === 0) {
    return emptyPlayerStats();
  }

  const lastCompletedDate = hash.lastCompletedDate ?? null;
  const storedStreak = parseIntOrZero(hash.currentStreak);
  const yesterday = getPreviousUtcDateKey(currentDateKey);
  const isStreakActive =
    lastCompletedDate === currentDateKey || lastCompletedDate === yesterday;

  return {
    bestScore:
      hash.bestScore !== undefined ? parseIntOrZero(hash.bestScore) : null,
    currentStreak: isStreakActive ? storedStreak : 0,
    longestStreak: parseIntOrZero(hash.longestStreak),
    gamesPlayed,
    lastCompletedDate,
  };
};

export const getCommunityStats = async (
  dateKey: string,
  store: RedisStoreClient = redis,
  options: { includeDetailed?: boolean } = {}
): Promise<CommunityStats> => {
  const includeDetailed = options.includeDetailed === true;
  const hash = await store.hGetAll(communityDailyKey(dateKey));
  const totalCompletions = parseIntOrZero(hash.totalCompletions);

  // Never expose detailed mosaic, scores, or cell positions to incomplete players
  if (!includeDetailed) {
    return emptyCommunityStats(dateKey, 'locked_incomplete', totalCompletions);
  }

  if (totalCompletions === 0) {
    return emptyCommunityStats(dateKey, 'insufficient_participants', 0);
  }

  const totalScoreSum = parseIntOrZero(hash.totalScoreSum);
  const perfectCount = parseIntOrZero(hash.perfectCount);
  const detailedSubmissions = parseIntOrZero(hash.detailedSubmissions);
  const totalAccuracyTenthsSum = parseIntOrZero(hash.totalAccuracyTenthsSum);

  const averageScore = Math.round(totalScoreSum / totalCompletions);
  const averageAccuracy =
    detailedSubmissions > 0
      ? Math.round(totalAccuracyTenthsSum / (detailedSubmissions * 10))
      : averageScore;
  const perfectRate = Math.round((perfectCount / totalCompletions) * 100);

  const positionErrors: DifficultTileStat[] = [];
  const recallCounts: number[] = [];
  const denominatorForPositions =
    detailedSubmissions > 0 ? detailedSubmissions : totalCompletions;

  for (let i = 0; i < TOTAL_CELLS; i += 1) {
    const correctCount = parseIntOrZero(hash[`cellCorrect_${i}`]);
    const wrongCount = parseIntOrZero(hash[`cellWrong_${i}`]);
    const missedCount = parseIntOrZero(hash[`cellMissed_${i}`]);
    const legacyErrorCount = parseIntOrZero(hash[`cellError_${i}`]);

    recallCounts.push(correctCount + wrongCount);

    const missOrErrorCount =
      detailedSubmissions > 0 ? missedCount : legacyErrorCount;

    if (missOrErrorCount > 0) {
      positionErrors.push({
        cellIndex: i,
        row: Math.floor(i / GRID_SIZE) + 1,
        col: (i % GRID_SIZE) + 1,
        errorCount: missOrErrorCount,
        errorRate: Math.min(
          100,
          Math.round((missOrErrorCount / denominatorForPositions) * 100)
        ),
      });
    }
  }

  positionErrors.sort(
    (a, b) => b.errorCount - a.errorCount || a.cellIndex - b.cellIndex
  );

  const mostDifficultPositions = positionErrors.slice(0, 3);
  const mostDifficultTile = mostDifficultPositions[0] ?? null;

  if (totalCompletions < COLLECTIVE_MOSAIC_MIN_PARTICIPANTS) {
    return {
      dateKey,
      totalCompletions,
      minParticipants: COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
      mosaicStatus: 'insufficient_participants',
      averageScore,
      averageAccuracy,
      perfectRate,
      mostDifficultTile,
      mostDifficultPositions,
      mosaic: null,
      interpretation: null,
    };
  }

  const mosaic = buildCollectiveMosaic({
    recallCounts,
    eligibleSubmissions: denominatorForPositions,
  });
  const interpretation = interpretCollectiveMosaic({
    mosaic,
    averageScore,
    perfectRate,
  });

  return {
    dateKey,
    totalCompletions,
    minParticipants: COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
    mosaicStatus: 'ready',
    averageScore,
    averageAccuracy,
    perfectRate,
    mostDifficultTile,
    mostDifficultPositions,
    mosaic,
    interpretation,
  };
};

const applyPlayerStatsIdempotently = async (params: {
  userId: string;
  dateKey: string;
  contributionId: string;
  submission: DailySubmissionResult;
  appliedFlags: Record<string, string>;
  store: RedisStoreClient;
}): Promise<void> => {
  const {
    userId,
    dateKey,
    contributionId,
    submission,
    appliedFlags,
    store,
  } = params;

  if (appliedFlags.player === contributionId) {
    return;
  }

  const appliedKey = contribAppliedKey(dateKey, userId);
  const pStatsKey = playerStatsKey(userId);
  const existingStats = await store.hGetAll(pStatsKey);

  // Backwards compatibility: if already applied in legacy state, just mark applied
  if (existingStats.lastCompletedDate === dateKey) {
    await store.hSet(appliedKey, { player: contributionId });
    return;
  }

  const prevGames = parseIntOrZero(existingStats.gamesPlayed);
  const prevBest =
    existingStats.bestScore !== undefined
      ? parseIntOrZero(existingStats.bestScore)
      : 0;
  const prevStreak = parseIntOrZero(existingStats.currentStreak);
  const prevLongest = parseIntOrZero(existingStats.longestStreak);
  const prevDate = existingStats.lastCompletedDate;

  const yesterday = getPreviousUtcDateKey(dateKey);
  const nextStreak = prevDate === yesterday ? prevStreak + 1 : 1;
  const nextLongest = Math.max(prevLongest, nextStreak);
  const nextBest =
    prevGames === 0 ? submission.score : Math.max(prevBest, submission.score);

  const txn = await store.watch(appliedKey, pStatsKey);
  try {
    await txn.multi();
    await txn.hSet(pStatsKey, {
      bestScore: String(nextBest),
      currentStreak: String(nextStreak),
      longestStreak: String(nextLongest),
      gamesPlayed: String(prevGames + 1),
      lastCompletedDate: dateKey,
    });
    await txn.hSet(appliedKey, { player: contributionId });
    await txn.exec();
  } catch (error) {
    await txn.discard().catch(() => undefined);
    throw error;
  }
};

const applyCommunityFieldIdempotently = async (params: {
  appliedKey: string;
  communityKey: string;
  field: string;
  delta: number;
  contributionId: string;
  appliedFlags: Record<string, string>;
  store: RedisStoreClient;
}): Promise<void> => {
  const {
    appliedKey,
    communityKey,
    field,
    delta,
    contributionId,
    appliedFlags,
    store,
  } = params;

  if (appliedFlags[field] === contributionId) {
    return;
  }

  const txn = await store.watch(appliedKey);
  try {
    await txn.multi();
    if (delta !== 0) {
      await txn.hIncrBy(communityKey, field, delta);
    }
    await txn.hSet(appliedKey, { [field]: contributionId });
    await txn.exec();
  } catch (error) {
    await txn.discard().catch(() => undefined);
    throw error;
  }
};

export const reconcileDailyContribution = async (params: {
  userId: string;
  dateKey: string;
  submission: DailySubmissionResult;
  store?: RedisStoreClient;
}): Promise<{ reconciled: boolean; complete: boolean }> => {
  const { userId, dateKey, submission, store = redis } = params;
  const contributionId = submission.contributionId;

  // Legacy submissions created before contributionId was introduced are already
  // accounted for; skip reconciliation to protect existing playtest data.
  if (!contributionId) {
    return { reconciled: false, complete: true };
  }

  const appliedKey = contribAppliedKey(dateKey, userId);
  const initialFlags = await store.hGetAll(appliedKey);
  if (initialFlags.complete === contributionId) {
    return { reconciled: false, complete: true };
  }

  const leaseKey = reconLeaseKey(dateKey, userId);
  const leaseResult = await store.set(leaseKey, contributionId, {
    nx: true,
    expiration: new Date(Date.now() + RECON_LEASE_TTL_MS),
  });

  if (leaseResult !== 'OK') {
    return { reconciled: false, complete: false };
  }

  try {
    const appliedFlags = await store.hGetAll(appliedKey);
    if (appliedFlags.complete === contributionId) {
      return { reconciled: false, complete: true };
    }

    let allSucceeded = true;

    try {
      await applyPlayerStatsIdempotently({
        userId,
        dateKey,
        contributionId,
        submission,
        appliedFlags,
        store,
      });
    } catch (error) {
      allSucceeded = false;
      console.error('Player stats reconciliation step failed:', error);
    }

    const cKey = communityDailyKey(dateKey);
    const errorCells = new Set([
      ...submission.missedCells,
      ...submission.wrongCells,
    ]);

    const communitySteps: { field: string; delta: number }[] = [
      { field: 'totalCompletions', delta: 1 },
      { field: 'detailedSubmissions', delta: 1 },
      { field: 'totalScoreSum', delta: submission.score },
      {
        field: 'totalAccuracyTenthsSum',
        delta: Math.round(submission.accuracy * 10),
      },
      { field: 'perfectCount', delta: submission.isPerfect ? 1 : 0 },
    ];

    for (const cellIndex of submission.correctCells) {
      communitySteps.push({ field: `cellCorrect_${cellIndex}`, delta: 1 });
    }

    for (const cellIndex of submission.missedCells) {
      communitySteps.push({ field: `cellMissed_${cellIndex}`, delta: 1 });
    }

    for (const cellIndex of submission.wrongCells) {
      communitySteps.push({ field: `cellWrong_${cellIndex}`, delta: 1 });
    }

    for (const cellIndex of errorCells) {
      communitySteps.push({ field: `cellError_${cellIndex}`, delta: 1 });
    }

    for (const step of communitySteps) {
      try {
        await applyCommunityFieldIdempotently({
          appliedKey,
          communityKey: cKey,
          field: step.field,
          delta: step.delta,
          contributionId,
          appliedFlags,
          store,
        });
      } catch (error) {
        allSucceeded = false;
        console.error(
          `Community stats reconciliation step (${step.field}) failed:`,
          error
        );
      }
    }

    if (allSucceeded) {
      try {
        await store.hSet(appliedKey, { complete: contributionId });
      } catch (error) {
        allSucceeded = false;
        console.error('Failed to mark contribution complete:', error);
      }
    }

    return { reconciled: true, complete: allSucceeded };
  } finally {
    try {
      await store.del(leaseKey);
    } catch (error) {
      console.error('Failed to release reconciliation lease:', error);
    }
  }
};

export const recordDailySubmission = async (params: {
  userId: string;
  dateKey: string;
  submission: DailySubmissionResult;
  store?: RedisStoreClient;
}): Promise<{
  result: DailySubmissionResult;
  playerStats: PlayerStats;
  communityStats: CommunityStats;
  alreadySubmitted: boolean;
}> => {
  const { userId, dateKey, submission, store = redis } = params;
  const contributionId =
    submission.contributionId ?? createContributionId(userId, dateKey);
  const officialSubmission: DailySubmissionResult = {
    ...submission,
    contributionId,
  };
  const serialized = JSON.stringify(officialSubmission);

  // Atomically claim the daily slot AND store the official submission payload.
  const claimed = await store.hSetNX(
    dailyClaimedHashKey(userId),
    dateKey,
    serialized
  );

  if (claimed === 0) {
    const existing = await getDailySubmission(userId, dateKey, store);
    const authoritative = existing ?? officialSubmission;

    try {
      await reconcileDailyContribution({
        userId,
        dateKey,
        submission: authoritative,
        store,
      });
    } catch (error) {
      console.error('Reconciliation on duplicate submission failed:', error);
    }

    const [playerStats, communityStats] = await Promise.all([
      getPlayerStats(userId, dateKey, store).catch(() => emptyPlayerStats()),
      getCommunityStats(dateKey, store, { includeDetailed: true }).catch(() =>
        emptyCommunityStats(dateKey, 'insufficient_participants', 0)
      ),
    ]);

    return {
      result: authoritative,
      playerStats,
      communityStats,
      alreadySubmitted: true,
    };
  }

  // Secondary mirror for legacy key compatibility; non-fatal if mirror write fails
  try {
    await store.set(dailySubmissionKey(userId, dateKey), serialized);
  } catch (error) {
    console.error('Secondary daily key write failed:', error);
  }

  try {
    await reconcileDailyContribution({
      userId,
      dateKey,
      submission: officialSubmission,
      store,
    });
  } catch (error) {
    console.error('Initial contribution reconciliation failed:', error);
  }

  const [playerStats, communityStats] = await Promise.all([
    getPlayerStats(userId, dateKey, store).catch(() => ({
      bestScore: officialSubmission.score,
      currentStreak: 1,
      longestStreak: 1,
      gamesPlayed: 1,
      lastCompletedDate: dateKey,
    })),
    getCommunityStats(dateKey, store, { includeDetailed: true }).catch(() =>
      emptyCommunityStats(dateKey, 'insufficient_participants', 0)
    ),
  ]);

  return {
    result: officialSubmission,
    playerStats,
    communityStats,
    alreadySubmitted: false,
  };
};
