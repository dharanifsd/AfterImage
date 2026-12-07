import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  formatChallengeNumber,
  formatDisplayDate,
  getChallengeNumber,
  getDifficultyConfigForChallenge,
  getUtcDateKey,
} from '../shared/dailyChallenge';
import type { SplashSummaryResponse } from '../shared/gameTypes';

const PREVIEW_ACTIVE = new Set([1, 2, 6, 12, 16, 18, 22]);
const PREVIEW_INDICES = Array.from({ length: 25 }, (_, i) => i);

const createInitialSummary = (): SplashSummaryResponse => {
  const dateKey = getUtcDateKey();
  const challengeNumber = getChallengeNumber(dateKey);
  const difficulty = getDifficultyConfigForChallenge(challengeNumber);
  return {
    dateKey,
    challengeNumber,
    difficultyLabel: difficulty.label,
    targetCount: difficulty.minCells,
    observationSeconds: Math.round(difficulty.observationMs / 1000),
    hasPlayedToday: false,
    todayScore: null,
    currentStreak: 0,
    totalCompletions: 0,
  };
};

export const Splash = () => {
  const [summary, setSummary] = useState<SplashSummaryResponse>(() =>
    createInitialSummary()
  );

  useEffect(() => {
    const controller = new AbortController();
    const loadSummary = async () => {
      try {
        const res = await fetch('/api/splash', { signal: controller.signal });
        if (!res.ok) {
          return;
        }
        const data: SplashSummaryResponse = await res.json();
        setSummary(data);
      } catch {
        // Keep lightweight fallback summary on inline splash
      }
    };
    void loadSummary();
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <div className="ai-shell min-h-screen w-full flex items-center justify-center p-2.5 sm:p-4">
      <div className="ai-card w-full max-w-[420px] rounded-2xl p-4 sm:p-5 flex flex-col items-center text-center gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(139,117,245,0.14)] border border-[rgba(182,166,255,0.24)] text-[11px] font-semibold text-[var(--ai-lavender)]">
          <span className="tabular-nums">
            {formatChallengeNumber(summary.challengeNumber)}
          </span>
          <span aria-hidden="true">•</span>
          <span>{formatDisplayDate(summary.dateKey)}</span>
          <span aria-hidden="true">•</span>
          <span>{summary.difficultyLabel}</span>
        </div>

        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.18em] text-[var(--ai-text-primary)]">
            AFTERIMAGE
          </h1>
          <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] uppercase text-[var(--ai-lavender)]">
            SEE IT. REMEMBER IT. REBUILD IT.
          </p>
        </div>

        <div
          className="grid grid-cols-5 gap-1.5 p-2 rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] w-[124px] sm:w-[136px]"
          aria-hidden="true"
        >
          {PREVIEW_INDICES.map((index) => (
            <span
              key={index}
              className={`aspect-square rounded-[5px] border ${
                PREVIEW_ACTIVE.has(index)
                  ? 'ai-cell-active'
                  : 'bg-[var(--ai-cell-idle)] border-[rgba(182,166,255,0.08)]'
              }`}
            />
          ))}
        </div>

        <p className="text-xs text-[var(--ai-text-secondary)] max-w-xs leading-relaxed">
          Memorize today&apos;s {summary.targetCount}-tile geometric pattern in{' '}
          <span className="text-[var(--ai-text-primary)] font-medium">
            {summary.observationSeconds}s
          </span>{' '}
          and rebuild it from memory.
        </p>

        {summary.hasPlayedToday && summary.todayScore !== null ? (
          <div className="text-xs font-medium text-[#93f1cf] bg-[rgba(67,201,154,0.1)] border border-[rgba(67,201,154,0.28)] rounded-xl px-3 py-1.5 tabular-nums">
            Played today: {summary.todayScore}/100
            {summary.currentStreak > 0
              ? ` • ${summary.currentStreak}d streak`
              : ''}
          </div>
        ) : null}

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full max-w-[260px] py-3 px-5 rounded-xl font-semibold text-xs tracking-wider uppercase text-[var(--ai-text-primary)] bg-[var(--ai-violet)] hover:bg-[#9b87ff] active:scale-[0.99] transition-all cursor-pointer shadow-[0_10px_28px_rgba(139,117,245,0.38)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
        >
          {summary.hasPlayedToday ? "VIEW TODAY'S RESULT" : 'PLAY DAILY PUZZLE'}
        </button>
      </div>
    </div>
  );
};

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <Splash />
    </StrictMode>
  );
}
