import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import { getUtcDateKey, isValidDateKey } from '../../shared/dailyChallenge.ts';
import { buildDailyChallenge } from '../../shared/patternGenerator.ts';
import { evaluatePattern, sanitizeSelectedCells } from '../../shared/scoring.ts';
import type {
  CommunityStats,
  DailyStateResponse,
  DailySubmissionResult,
  PublicDailyChallenge,
  SplashSummaryResponse,
  StartDailyResponse,
  SubmitDailyResponse,
} from '../../shared/gameTypes.ts';
import {
  type RedisStoreClient,
  createContributionId,
  emptyCommunityStats,
  emptyPlayerStats,
  getCommunityStats,
  getDailySubmission,
  getPlayerStats,
  reconcileDailyContribution,
  recordDailySubmission,
} from '../core/dailyStore.ts';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export type ApiDependencies = {
  store?: RedisStoreClient;
  getDateKey?: () => string;
  getUserContext?: () => {
    userId: string | undefined;
    username: string | undefined;
  };
  getRedditUsername?: () => Promise<string | undefined>;
};

const defaultResolveUsername = async (
  ctxUsername: string | undefined,
  fetchUsername: () => Promise<string | undefined>
): Promise<string> => {
  if (ctxUsername) {
    return ctxUsername;
  }
  try {
    const username = await fetchUsername();
    return username ?? 'anonymous';
  } catch {
    return 'anonymous';
  }
};

const parseSubmitPayload = (
  body: unknown
): { dateKey: string; selectedCells: number[]; timeSeconds: number } | null => {
  if (typeof body !== 'object' || body === null) {
    return null;
  }
  if (!('dateKey' in body) || typeof body.dateKey !== 'string') {
    return null;
  }
  if (!('selectedCells' in body) || !Array.isArray(body.selectedCells)) {
    return null;
  }
  if (!('timeSeconds' in body) || typeof body.timeSeconds !== 'number') {
    return null;
  }

  const rawCells: number[] = [];
  for (const item of body.selectedCells) {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      return null;
    }
    rawCells.push(item);
  }

  if (!Number.isFinite(body.timeSeconds) || body.timeSeconds < 0) {
    return null;
  }

  return {
    dateKey: body.dateKey,
    selectedCells: sanitizeSelectedCells(rawCells),
    timeSeconds: Math.max(1, Math.min(3600, Math.round(body.timeSeconds))),
  };
};

export const createApiRouter = (deps: ApiDependencies = {}): Hono => {
  const store = deps.store ?? redis;
  const getDateKey = deps.getDateKey ?? getUtcDateKey;
  const getUserContext =
    deps.getUserContext ??
    (() => ({
      userId: context.userId,
      username: context.username,
    }));
  const getRedditUsername =
    deps.getRedditUsername ?? (() => reddit.getCurrentUsername());

  const router = new Hono();

  router.get('/splash', async (c) => {
    const dateKey = getDateKey();
    const challenge = buildDailyChallenge(dateKey);
    const { userId } = getUserContext();

    try {
      const todayResult = userId
        ? await getDailySubmission(userId, dateKey, store)
        : null;

      if (userId && todayResult?.contributionId) {
        await reconcileDailyContribution({
          userId,
          dateKey,
          submission: todayResult,
          store,
        }).catch((error) => {
          console.error('Splash reconciliation failed:', error);
        });
      }

      const [playerStats, communityStats] = await Promise.all([
        userId
          ? getPlayerStats(userId, dateKey, store)
          : Promise.resolve(emptyPlayerStats()),
        getCommunityStats(dateKey, store, { includeDetailed: false }),
      ]);

      return c.json<SplashSummaryResponse>({
        dateKey,
        challengeNumber: challenge.challengeNumber,
        difficultyLabel: challenge.difficultyLabel,
        targetCount: challenge.targetCount,
        observationSeconds: Math.round(challenge.observationMs / 1000),
        hasPlayedToday: todayResult !== null,
        todayScore: todayResult?.score ?? null,
        currentStreak: playerStats.currentStreak,
        totalCompletions: communityStats.totalCompletions,
      });
    } catch (error) {
      console.error('API Splash Error:', error);
      return c.json<SplashSummaryResponse>({
        dateKey,
        challengeNumber: challenge.challengeNumber,
        difficultyLabel: challenge.difficultyLabel,
        targetCount: challenge.targetCount,
        observationSeconds: Math.round(challenge.observationMs / 1000),
        hasPlayedToday: false,
        todayScore: null,
        currentStreak: 0,
        totalCompletions: 0,
      });
    }
  });

  router.get('/daily', async (c) => {
    const dateKey = getDateKey();
    const challenge = buildDailyChallenge(dateKey);
    const { userId, username: ctxUsername } = getUserContext();

    try {
      const [username, todayResult] = await Promise.all([
        defaultResolveUsername(ctxUsername, getRedditUsername),
        userId
          ? getDailySubmission(userId, dateKey, store)
          : Promise.resolve(null),
      ]);

      if (userId && todayResult?.contributionId) {
        await reconcileDailyContribution({
          userId,
          dateKey,
          submission: todayResult,
          store,
        }).catch((error) => {
          console.error('Daily state reconciliation failed:', error);
        });
      }

      const [playerStats, communityStats] = await Promise.all([
        userId
          ? getPlayerStats(userId, dateKey, store)
          : Promise.resolve(emptyPlayerStats()),
        getCommunityStats(dateKey, store, {
          includeDetailed: todayResult !== null,
        }),
      ]);

      const publicChallenge: PublicDailyChallenge = {
        dateKey: challenge.dateKey,
        challengeNumber: challenge.challengeNumber,
        difficulty: challenge.difficulty,
        difficultyLabel: challenge.difficultyLabel,
        gridSize: challenge.gridSize,
        targetCount: challenge.targetCount,
        observationMs: challenge.observationMs,
      };

      return c.json<DailyStateResponse>({
        challenge: publicChallenge,
        username,
        isAuthenticated: Boolean(userId),
        todayResult,
        playerStats,
        communityStats,
      });
    } catch (error) {
      console.error('API Daily Error:', error);
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Failed to load daily challenge state',
        },
        500
      );
    }
  });

  router.post('/daily/start', async (c) => {
    const dateKey = getDateKey();
    const { userId } = getUserContext();

    try {
      if (userId) {
        const existing = await getDailySubmission(userId, dateKey, store);
        if (existing !== null) {
          return c.json<ErrorResponse>(
            {
              status: 'error',
              message: 'Official daily challenge has already been completed.',
            },
            409
          );
        }
      }

      const challenge = buildDailyChallenge(dateKey);
      return c.json<StartDailyResponse>({
        dateKey: challenge.dateKey,
        targetCells: challenge.targetCells,
      });
    } catch (error) {
      console.error('API Daily Start Error:', error);
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Failed to initialize today’s pattern',
        },
        500
      );
    }
  });

  router.get('/community', async (c) => {
    const dateKey = getDateKey();
    const { userId } = getUserContext();

    try {
      const todayResult = userId
        ? await getDailySubmission(userId, dateKey, store)
        : null;

      if (userId && todayResult?.contributionId) {
        await reconcileDailyContribution({
          userId,
          dateKey,
          submission: todayResult,
          store,
        }).catch((error) => {
          console.error('Community endpoint reconciliation failed:', error);
        });
      }

      const communityStats = await getCommunityStats(dateKey, store, {
        includeDetailed: todayResult !== null,
      });

      return c.json<CommunityStats>(communityStats);
    } catch (error) {
      console.error('API Community Error:', error);
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Failed to load community aggregate' },
        500
      );
    }
  });

  router.post('/daily/submit', async (c) => {
    const currentUtcDate = getDateKey();

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid JSON request body' },
        400
      );
    }

    const payload = parseSubmitPayload(rawBody);
    if (!payload || !isValidDateKey(payload.dateKey)) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid submission payload' },
        400
      );
    }

    if (payload.dateKey !== currentUtcDate) {
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message:
            'Daily challenge date has rolled over. Reload to play today’s challenge.',
        },
        409
      );
    }

    if (payload.selectedCells.length === 0) {
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Select at least one cell before submitting.',
        },
        400
      );
    }

    const challenge = buildDailyChallenge(currentUtcDate);
    const evaluation = evaluatePattern(
      challenge.targetCells,
      payload.selectedCells
    );

    const { userId } = getUserContext();

    const submission: DailySubmissionResult = {
      ...evaluation,
      dateKey: currentUtcDate,
      challengeNumber: challenge.challengeNumber,
      selectedCells: payload.selectedCells,
      targetCells: challenge.targetCells,
      timeSeconds: payload.timeSeconds,
      submittedAt: new Date().toISOString(),
      ...(userId
        ? { contributionId: createContributionId(userId, currentUtcDate) }
        : {}),
    };

    if (!userId) {
      try {
        const communityStats = await getCommunityStats(currentUtcDate, store, {
          includeDetailed: false,
        });
        return c.json<SubmitDailyResponse>({
          result: submission,
          playerStats: emptyPlayerStats(),
          communityStats,
          persisted: false,
          alreadySubmitted: false,
        });
      } catch (error) {
        console.error('API Submit Anonymous Error:', error);
        return c.json<SubmitDailyResponse>({
          result: submission,
          playerStats: emptyPlayerStats(),
          communityStats: emptyCommunityStats(
            currentUtcDate,
            'locked_incomplete',
            0
          ),
          persisted: false,
          alreadySubmitted: false,
        });
      }
    }

    try {
      const saved = await recordDailySubmission({
        userId,
        dateKey: currentUtcDate,
        submission,
        store,
      });

      return c.json<SubmitDailyResponse>({
        result: saved.result,
        playerStats: saved.playerStats,
        communityStats: saved.communityStats,
        persisted: true,
        alreadySubmitted: saved.alreadySubmitted,
      });
    } catch (error) {
      console.error('API Submit Persistence Error:', error);
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Failed to save daily challenge submission',
        },
        500
      );
    }
  });

  return router;
};

export const api = createApiRouter();
