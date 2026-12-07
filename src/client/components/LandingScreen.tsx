import { useMemo } from 'react';
import {
  formatChallengeNumber,
  formatDisplayDate,
} from '../../shared/dailyChallenge';
import type {
  DailySubmissionResult,
  PlayerStats,
  PublicDailyChallenge,
} from '../../shared/gameTypes';
import { MemoryGrid } from './MemoryGrid';

type LandingScreenProps = {
  challenge: PublicDailyChallenge;
  playerStats: PlayerStats | null;
  todayResult: DailySubmissionResult | null;
  communityCount: number;
  onStartChallenge: () => void;
  onViewTodayResult: () => void;
};

// Decorative preview pattern — intentionally static and unrelated to today's puzzle
const PREVIEW_CELLS = new Set([2, 6, 8, 12, 16, 18, 22]);

export const LandingScreen = ({
  challenge,
  playerStats,
  todayResult,
  communityCount,
  onStartChallenge,
  onViewTodayResult,
}: LandingScreenProps) => {
  const observationSeconds = Math.round(challenge.observationMs / 1000);
  const hasStats =
    playerStats !== null &&
    (playerStats.bestScore !== null || playerStats.currentStreak > 0);

  const getPreviewVariant = useMemo(
    () => (index: number) => (PREVIEW_CELLS.has(index) ? 'active' : 'idle'),
    []
  );

  return (
    <section className="w-full flex flex-col items-center text-center gap-4 py-2 ai-animate-fade">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(139,117,245,0.14)] border border-[rgba(182,166,255,0.24)] text-xs font-medium text-[var(--ai-lavender)]">
          <span className="tabular-nums">
            Challenge {formatChallengeNumber(challenge.challengeNumber)}
          </span>
          <span aria-hidden="true">•</span>
          <span>{formatDisplayDate(challenge.dateKey)}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[0.18em] text-[var(--ai-text-primary)] pt-1">
          AFTERIMAGE
        </h1>
        <p className="text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase text-[var(--ai-lavender)]">
          SEE IT. REMEMBER IT. REBUILD IT.
        </p>
        <p className="text-xs sm:text-sm text-[var(--ai-text-secondary)]">
          Today&apos;s visual challenge.
        </p>
      </div>

      <div className="w-full max-w-[200px] py-1">
        <MemoryGrid
          getCellVariant={getPreviewVariant}
          size="sm"
          ariaLabel="Illustrative 5 by 5 preview grid"
        />
      </div>

      <p className="max-w-sm text-sm text-[var(--ai-text-secondary)] leading-relaxed">
        Observe the pattern, remember its positions, and recreate it.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--ai-text-secondary)]">
        <span className="px-2.5 py-1 rounded-lg bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)]">
          {challenge.difficultyLabel}
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] tabular-nums">
          {challenge.targetCount} cells
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] tabular-nums">
          {observationSeconds}s look
        </span>
      </div>

      {hasStats && playerStats ? (
        <div className="w-full max-w-xs grid grid-cols-2 gap-2.5 pt-0.5">
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] px-3 py-2">
            <div className="text-[11px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Best Score
            </div>
            <div className="text-lg font-bold text-[var(--ai-text-primary)] tabular-nums">
              {playerStats.bestScore !== null
                ? `${playerStats.bestScore}/100`
                : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] px-3 py-2">
            <div className="text-[11px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Streak
            </div>
            <div className="text-lg font-bold text-[var(--ai-lavender)] tabular-nums">
              {playerStats.currentStreak}{' '}
              {playerStats.currentStreak === 1 ? 'day' : 'days'}
            </div>
          </div>
        </div>
      ) : null}

      <div className="w-full max-w-xs pt-1 space-y-2.5">
        {todayResult ? (
          <div className="space-y-2.5">
            <div className="rounded-xl bg-[rgba(67,201,154,0.1)] border border-[rgba(67,201,154,0.3)] px-3.5 py-2 text-xs text-[#93f1cf]">
              Completed today • Official Score:{' '}
              <span className="font-bold tabular-nums">
                {todayResult.score}/100
              </span>
            </div>
            <button
              type="button"
              onClick={onViewTodayResult}
              className="w-full py-3.5 px-6 rounded-xl font-semibold text-sm tracking-wider uppercase text-[var(--ai-text-primary)] bg-[var(--ai-violet)] hover:bg-[#9b87ff] active:scale-[0.99] transition-all cursor-pointer shadow-[0_10px_28px_rgba(139,117,245,0.38)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
            >
              VIEW TODAY&apos;S RESULT
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartChallenge}
            className="w-full py-3.5 px-6 rounded-xl font-semibold text-sm tracking-wider uppercase text-[var(--ai-text-primary)] bg-[var(--ai-violet)] hover:bg-[#9b87ff] active:scale-[0.99] transition-all cursor-pointer shadow-[0_10px_28px_rgba(139,117,245,0.38)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
          >
            START CHALLENGE
          </button>
        )}

        <div className="rounded-xl bg-[rgba(139,117,245,0.08)] border border-[var(--ai-border)] px-3 py-2 text-center space-y-0.5">
          <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--ai-lavender)]">
            THE COMMUNITY IS REMEMBERING TOGETHER.
          </p>
          {communityCount > 0 ? (
            <p className="text-[11px] text-[var(--ai-text-secondary)] tabular-nums">
              {communityCount}{' '}
              {communityCount === 1 ? 'player has' : 'players have'} contributed
              today
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
};
