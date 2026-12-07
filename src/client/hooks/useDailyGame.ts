import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CommunityStats,
  DailyStateResponse,
  DailySubmissionResult,
  PlayerStats,
  PublicDailyChallenge,
  StartDailyResponse,
  SubmitDailyResponse,
} from '../../shared/gameTypes';

export type GameScreenPhase =
  | 'loading'
  | 'error'
  | 'landing'
  | 'countdown'
  | 'observation'
  | 'recall'
  | 'results';

const COUNTDOWN_STEP_MS = 850;
const COUNTDOWN_START = 3;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const extractErrorMessage = (payload: unknown, fallback: string): string => {
  if (isRecord(payload) && typeof payload.message === 'string') {
    return payload.message;
  }
  return fallback;
};

export const useDailyGame = () => {
  const [phase, setPhase] = useState<GameScreenPhase>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<PublicDailyChallenge | null>(null);
  const [activeTargetCells, setActiveTargetCells] = useState<number[] | null>(
    null
  );
  const [username, setUsername] = useState<string>('anonymous');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [todayResult, setTodayResult] = useState<DailySubmissionResult | null>(
    null
  );
  const [playerStats, setPlayerStats] = useState<PlayerStats | null>(null);
  const [communityStats, setCommunityStats] = useState<CommunityStats | null>(
    null
  );

  const [countdownValue, setCountdownValue] = useState<number>(COUNTDOWN_START);
  const [observationRemainingMs, setObservationRemainingMs] =
    useState<number>(0);

  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [recallStartTimeMs, setRecallStartTimeMs] = useState<number | null>(
    null
  );
  const [recallElapsedSeconds, setRecallElapsedSeconds] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean>(true);
  const [fetchTrigger, setFetchTrigger] = useState<number>(0);
  const submittingRef = useRef<boolean>(false);
  const startAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchDailyState = async () => {
      try {
        const response = await fetch('/api/daily', {
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload: unknown = await response.json().catch(() => null);
          throw new Error(
            extractErrorMessage(
              payload,
              `Failed to load daily puzzle (HTTP ${response.status})`
            )
          );
        }

        const data: DailyStateResponse = await response.json();
        setChallenge(data.challenge);
        setActiveTargetCells(null);
        setUsername(data.username);
        setIsAuthenticated(data.isAuthenticated);
        setTodayResult(data.todayResult);
        setPlayerStats(data.playerStats);
        setCommunityStats(data.communityStats);
        setPersisted(data.isAuthenticated);
        setPhase('landing');
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load today’s challenge.';
        setErrorMessage(message);
        setPhase('error');
      }
    };

    void fetchDailyState();

    return () => {
      controller.abort();
      startAbortRef.current?.abort();
    };
  }, [fetchTrigger]);

  useEffect(() => {
    if (phase !== 'countdown' || !challenge) {
      return;
    }

    if (countdownValue <= 0) {
      if (activeTargetCells === null) {
        return;
      }
      const readyTimerId = window.setTimeout(() => {
        setObservationRemainingMs(challenge.observationMs);
        setPhase('observation');
      }, 0);
      return () => {
        window.clearTimeout(readyTimerId);
      };
    }

    const timerId = window.setTimeout(() => {
      setCountdownValue((prev) => prev - 1);
    }, COUNTDOWN_STEP_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [phase, countdownValue, challenge, activeTargetCells]);

  useEffect(() => {
    if (phase !== 'observation' || !challenge) {
      return;
    }

    const startedAt = performance.now();
    const duration = challenge.observationMs;

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, duration - elapsed);
      setObservationRemainingMs(remaining);
    }, 50);

    const completeTimerId = window.setTimeout(() => {
      setObservationRemainingMs(0);
      setSelectedCells([]);
      setSubmitError(null);
      setRecallStartTimeMs(Date.now());
      setRecallElapsedSeconds(0);
      setPhase('recall');
    }, duration);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(completeTimerId);
    };
  }, [phase, challenge]);

  useEffect(() => {
    if (phase !== 'recall' || recallStartTimeMs === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setRecallElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - recallStartTimeMs) / 1000))
      );
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase, recallStartTimeMs]);

  const reload = useCallback(() => {
    startAbortRef.current?.abort();
    setErrorMessage(null);
    setActiveTargetCells(null);
    setPhase('loading');
    setFetchTrigger((prev) => prev + 1);
  }, []);

  const startChallenge = useCallback(() => {
    if (phase !== 'landing' || !challenge) {
      return;
    }
    if (todayResult !== null) {
      setPhase('results');
      return;
    }

    startAbortRef.current?.abort();
    const controller = new AbortController();
    startAbortRef.current = controller;

    setSelectedCells([]);
    setSubmitError(null);
    setActiveTargetCells(null);
    setCountdownValue(COUNTDOWN_START);
    setPhase('countdown');

    const loadPattern = async () => {
      try {
        const response = await fetch('/api/daily/start', {
          method: 'POST',
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload: unknown = await response.json().catch(() => null);
          throw new Error(
            extractErrorMessage(
              payload,
              `Failed to start challenge (HTTP ${response.status})`
            )
          );
        }
        const data: StartDailyResponse = await response.json();
        setActiveTargetCells(data.targetCells);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load today’s pattern.';
        setErrorMessage(message);
        setPhase('error');
      }
    };

    void loadPattern();
  }, [phase, challenge, todayResult]);

  const viewTodayResult = useCallback(() => {
    if (todayResult !== null) {
      setPhase('results');
    }
  }, [todayResult]);

  const toggleCell = useCallback(
    (cellIndex: number) => {
      if (phase !== 'recall' || isSubmitting) {
        return;
      }
      setSelectedCells((prev) => {
        if (prev.includes(cellIndex)) {
          return prev.filter((item) => item !== cellIndex);
        }
        return [...prev, cellIndex].sort((a, b) => a - b);
      });
    },
    [phase, isSubmitting]
  );

  const clearSelection = useCallback(() => {
    if (phase !== 'recall' || isSubmitting) {
      return;
    }
    setSelectedCells([]);
  }, [phase, isSubmitting]);

  const submitAnswer = useCallback(async () => {
    if (
      !challenge ||
      selectedCells.length === 0 ||
      isSubmitting ||
      submittingRef.current
    ) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    const elapsedSeconds =
      recallStartTimeMs !== null
        ? Math.max(1, Math.round((Date.now() - recallStartTimeMs) / 1000))
        : 1;

    try {
      const response = await fetch('/api/daily/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: challenge.dateKey,
          selectedCells,
          timeSeconds: elapsedSeconds,
        }),
      });

      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        throw new Error(
          extractErrorMessage(
            payload,
            `Failed to submit answer (HTTP ${response.status})`
          )
        );
      }

      const data: SubmitDailyResponse = await response.json();
      setTodayResult(data.result);
      setPlayerStats(data.playerStats);
      setCommunityStats(data.communityStats);
      setPersisted(data.persisted);
      setPhase('results');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to submit your answer. Please try again.';
      setSubmitError(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [challenge, selectedCells, isSubmitting, recallStartTimeMs]);

  return {
    phase,
    errorMessage,
    challenge,
    activeTargetCells,
    username,
    isAuthenticated,
    todayResult,
    playerStats,
    communityStats,
    countdownValue,
    observationRemainingMs,
    selectedCells,
    recallElapsedSeconds,
    isSubmitting,
    submitError,
    persisted,
    reload,
    startChallenge,
    viewTodayResult,
    toggleCell,
    clearSelection,
    submitAnswer,
  } as const;
};
