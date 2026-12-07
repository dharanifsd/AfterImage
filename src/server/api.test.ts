import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  CommunityStats,
  DailyStateResponse,
  SplashSummaryResponse,
  StartDailyResponse,
  SubmitDailyResponse,
} from '../shared/gameTypes.ts';
import { buildDailyChallenge } from '../shared/patternGenerator.ts';
import { createTestableRedis } from './redisTestDouble.ts';
import { createApiRouter } from './routes/api.ts';

void describe('AFTERIMAGE Hono API integration', () => {
  void it('serves daily state, recomputes scores server-side, and enforces one attempt on refresh', async () => {
    const store = createTestableRedis();
    const dateKey = '2026-12-07';
    const challenge = buildDailyChallenge(dateKey);

    const api = createApiRouter({
      store,
      getDateKey: () => dateKey,
      getUserContext: () => ({
        userId: 't2_regular_user',
        username: 'regular_redditor',
      }),
    });

    const initialDailyRes = await api.request('/daily');
    assert.equal(initialDailyRes.status, 200);
    const initialDailyRaw = await initialDailyRes.text();
    const initialDaily: DailyStateResponse = JSON.parse(initialDailyRaw);
    assert.equal(initialDaily.username, 'regular_redditor');
    assert.equal(initialDaily.isAuthenticated, true);
    assert.equal(initialDaily.todayResult, null);
    // Solution must NOT be leaked on /daily before starting
    assert.doesNotMatch(initialDailyRaw, /targetCells/);

    // /daily/start delivers targetCells when starting
    const startRes = await api.request('/daily/start', { method: 'POST' });
    assert.equal(startRes.status, 200);
    const startData: StartDailyResponse = await startRes.json();
    assert.deepEqual(startData.targetCells, challenge.targetCells);

    const wrongCell =
      Array.from({ length: 25 }, (_, i) => i).find(
        (i) => !challenge.targetCells.includes(i)
      ) ?? 0;

    const submitRes = await api.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey,
        selectedCells: [wrongCell],
        timeSeconds: 15,
        score: 100,
        isPerfect: true,
      }),
    });

    assert.equal(submitRes.status, 200);
    const submitData: SubmitDailyResponse = await submitRes.json();
    assert.equal(submitData.persisted, true);
    assert.equal(submitData.alreadySubmitted, false);
    assert.equal(submitData.result.score, 0);
    assert.equal(submitData.result.isPerfect, false);
    assert.equal(
      submitData.result.contributionId,
      'contrib:t2_regular_user:2026-12-07'
    );

    const refreshDailyRes = await api.request('/daily');
    const refreshDaily: DailyStateResponse = await refreshDailyRes.json();
    assert.equal(refreshDaily.todayResult?.score, 0);
    assert.equal(refreshDaily.playerStats.gamesPlayed, 1);

    const splashRes = await api.request('/splash');
    const splashData: SplashSummaryResponse = await splashRes.json();
    assert.equal(splashData.hasPlayedToday, true);
    assert.equal(splashData.todayScore, 0);

    // Completed player cannot restart via /daily/start
    const restartRes = await api.request('/daily/start', { method: 'POST' });
    assert.equal(restartRes.status, 409);
  });

  void it('prevents duplicate concurrent HTTP submissions from overwriting or double-counting', async () => {
    const store = createTestableRedis();
    const dateKey = '2026-12-07';
    const challenge = buildDailyChallenge(dateKey);

    const api = createApiRouter({
      store,
      getDateKey: () => dateKey,
      getUserContext: () => ({
        userId: 't2_concurrent',
        username: 'concurrent_player',
      }),
    });

    const [res1, res2] = await Promise.all([
      api.request('/daily/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          selectedCells: challenge.targetCells,
          timeSeconds: 10,
        }),
      }),
      api.request('/daily/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          selectedCells: [0],
          timeSeconds: 25,
        }),
      }),
    ]);

    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    const body1: SubmitDailyResponse = await res1.json();
    const body2: SubmitDailyResponse = await res2.json();

    assert.equal(body1.alreadySubmitted, false);
    assert.equal(body2.alreadySubmitted, true);
    assert.equal(body1.result.score, 100);
    assert.equal(body2.result.score, 100);
    assert.equal(body1.communityStats.totalCompletions, 1);

    const postConcurrentDailyRes = await api.request('/daily');
    const postConcurrentDaily: DailyStateResponse =
      await postConcurrentDailyRes.json();
    assert.equal(postConcurrentDaily.communityStats.totalCompletions, 1);
  });

  void it('rejects empty selection (400) and stale UTC dates (409)', async () => {
    const store = createTestableRedis();
    const api = createApiRouter({
      store,
      getDateKey: () => '2026-12-08',
      getUserContext: () => ({
        userId: 't2_validation',
        username: 'validator',
      }),
    });

    const emptyRes = await api.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey: '2026-12-08',
        selectedCells: [],
        timeSeconds: 5,
      }),
    });
    assert.equal(emptyRes.status, 400);

    const staleRes = await api.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey: '2026-12-07',
        selectedCells: [1, 2, 3],
        timeSeconds: 5,
      }),
    });
    assert.equal(staleRes.status, 409);
  });

  void it('evaluates signed-out users without persisting stats or community totals', async () => {
    const store = createTestableRedis();
    const dateKey = '2026-12-07';
    const challenge = buildDailyChallenge(dateKey);

    const api = createApiRouter({
      store,
      getDateKey: () => dateKey,
      getUserContext: () => ({
        userId: undefined,
        username: undefined,
      }),
      getRedditUsername: async () => undefined,
    });

    const submitRes = await api.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey,
        selectedCells: challenge.targetCells,
        timeSeconds: 12,
      }),
    });

    assert.equal(submitRes.status, 200);
    const data: SubmitDailyResponse = await submitRes.json();
    assert.equal(data.persisted, false);
    assert.equal(data.result.score, 100);
    assert.equal(data.communityStats.totalCompletions, 0);
  });

  void it('recovers failed secondary updates automatically on retry and GET /daily', async () => {
    const dateKey = '2026-12-07';
    const challenge = buildDailyChallenge(dateKey);

    let failClaim = true;
    const claimFailApi = createApiRouter({
      store: createTestableRedis({ shouldFailHSetNX: () => failClaim }),
      getDateKey: () => dateKey,
      getUserContext: () => ({
        userId: 't2_fail_claim',
        username: 'fail_claim',
      }),
    });

    const claimFailRes = await claimFailApi.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey,
        selectedCells: challenge.targetCells,
        timeSeconds: 12,
      }),
    });
    assert.equal(claimFailRes.status, 500);

    // Primary claim failure did not lock user out; retry succeeds once Redis recovers
    failClaim = false;
    const retryAfterClaimFailRes = await claimFailApi.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey,
        selectedCells: challenge.targetCells,
        timeSeconds: 12,
      }),
    });
    assert.equal(retryAfterClaimFailRes.status, 200);
    const retryBody: SubmitDailyResponse =
      await retryAfterClaimFailRes.json();
    assert.equal(retryBody.alreadySubmitted, false);
    assert.equal(retryBody.communityStats.totalCompletions, 1);

    // Simulate secondary playerStats + community failure on submit, then recovery on GET /daily
    let failPlayer = true;
    let failCommunity = true;
    const partialApi = createApiRouter({
      store: createTestableRedis({
        shouldFailPlayerTx: () => failPlayer,
        shouldFailCommunityField: () => failCommunity,
      }),
      getDateKey: () => dateKey,
      getUserContext: () => ({
        userId: 't2_partial_heal',
        username: 'partial_heal',
      }),
    });

    const partialSubmitRes = await partialApi.request('/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey,
        selectedCells: challenge.targetCells,
        timeSeconds: 11,
      }),
    });
    assert.equal(partialSubmitRes.status, 200);
    const partialSubmitData: SubmitDailyResponse = await partialSubmitRes.json();
    assert.equal(partialSubmitData.persisted, true);
    assert.equal(partialSubmitData.result.score, 100);
    assert.equal(partialSubmitData.communityStats.totalCompletions, 0);

    // Heal Redis and reload /daily -> reconciles missing playerStats & communityStats
    failPlayer = false;
    failCommunity = false;
    const healedDailyRes = await partialApi.request('/daily');
    assert.equal(healedDailyRes.status, 200);
    const healedDaily: DailyStateResponse = await healedDailyRes.json();
    assert.equal(healedDaily.todayResult?.score, 100);
    assert.equal(healedDaily.playerStats.gamesPlayed, 1);
    assert.equal(healedDaily.playerStats.bestScore, 100);
    assert.equal(healedDaily.communityStats.totalCompletions, 1);
    assert.equal(healedDaily.communityStats.averageScore, 100);
  });

  void it('blocks mosaic exposure for incomplete players and leaks no usernames in /community', async () => {
    const store = createTestableRedis();
    const dateKey = '2026-12-07';
    const challenge = buildDailyChallenge(dateKey);

    let activeUser = {
      userId: 't2_p1',
      username: 'secret_reddit_user_1',
    };

    const api = createApiRouter({
      store,
      getDateKey: () => dateKey,
      getUserContext: () => activeUser,
    });

    // Submit 5 unique players
    for (let i = 1; i <= 5; i += 1) {
      activeUser = {
        userId: `t2_p${i}`,
        username: `secret_reddit_user_${i}`,
      };
      const res = await api.request('/daily/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          selectedCells: challenge.targetCells,
          timeSeconds: 10 + i,
        }),
      });
      assert.equal(res.status, 200);
    }

    // Incomplete authenticated player (6th user) must NOT receive mosaic or pattern
    activeUser = {
      userId: 't2_incomplete_player',
      username: 'curious_lurker',
    };
    const incompleteCommunityRes = await api.request(
      '/community?includeDetailed=true&minParticipants=1'
    );
    assert.equal(incompleteCommunityRes.status, 200);
    const incompleteRaw = await incompleteCommunityRes.text();
    const incompleteData: CommunityStats = JSON.parse(incompleteRaw);

    assert.equal(incompleteData.totalCompletions, 5);
    assert.equal(incompleteData.mosaicStatus, 'locked_incomplete');
    assert.equal(incompleteData.mosaic, null);
    assert.equal(incompleteData.averageScore, null);
    assert.equal(incompleteData.averageAccuracy, null);
    assert.equal(incompleteData.perfectRate, null);
    assert.deepEqual(incompleteData.mostDifficultPositions, []);
    assert.doesNotMatch(incompleteRaw, /secret_reddit_user/);
    assert.doesNotMatch(incompleteRaw, /targetCells/);

    // Unauthenticated (signed-out) user must also be locked out of detailed mosaic & stats
    const unauthApi = createApiRouter({
      store,
      getDateKey: () => dateKey,
      getUserContext: () => ({ userId: undefined, username: undefined }),
      getRedditUsername: async () => undefined,
    });
    const unauthCommunityRes = await unauthApi.request('/community');
    assert.equal(unauthCommunityRes.status, 200);
    const unauthData: CommunityStats = await unauthCommunityRes.json();
    assert.equal(unauthData.mosaicStatus, 'locked_incomplete');
    assert.equal(unauthData.mosaic, null);
    assert.equal(unauthData.averageScore, null);

    const incompleteDailyRes = await api.request('/daily');
    const incompleteDailyRaw = await incompleteDailyRes.text();
    const incompleteDaily: DailyStateResponse = JSON.parse(incompleteDailyRaw);
    assert.equal(incompleteDaily.communityStats.mosaicStatus, 'locked_incomplete');
    assert.equal(incompleteDaily.communityStats.mosaic, null);
    assert.doesNotMatch(incompleteDailyRaw, /targetCells/);
    assert.doesNotMatch(incompleteDailyRaw, /secret_reddit_user/);

    // Completed player DOES receive the unlocked 25-tile mosaic without username or individual score leaks
    activeUser = {
      userId: 't2_p1',
      username: 'secret_reddit_user_1',
    };
    const completedCommunityRes = await api.request('/community');
    assert.equal(completedCommunityRes.status, 200);
    const completedRaw = await completedCommunityRes.text();
    const completedData: CommunityStats = JSON.parse(completedRaw);

    assert.equal(completedData.totalCompletions, 5);
    assert.equal(completedData.mosaicStatus, 'ready');
    assert.ok(completedData.mosaic !== null);
    assert.equal(completedData.mosaic.length, 25);
    assert.doesNotMatch(completedRaw, /secret_reddit_user/);
    assert.doesNotMatch(completedRaw, /targetCells/);
    assert.doesNotMatch(completedRaw, /selectedCells/);
  });
});
