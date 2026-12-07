import { useEffect, useMemo, useState } from 'react';
import type {
  CommunityStats as CommunityStatsData,
  DailySubmissionResult,
  PlayerStats,
} from '../../shared/gameTypes';
import { CommunityStats } from './CommunityStats';
import type { GridCellVariant } from './GridCell';
import { MemoryGrid } from './MemoryGrid';
import { ScoreSummary } from './ScoreSummary';

type ResultsScreenProps = {
  result: DailySubmissionResult;
  playerStats: PlayerStats | null;
  communityStats: CommunityStatsData | null;
  persisted: boolean;
};

const getUtcResetCountdown = (): string => {
  const now = new Date();
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSeconds = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
};

export const ResultsScreen = ({
  result,
  playerStats,
  communityStats,
  persisted,
}: ResultsScreenProps) => {
  const [nextResetIn, setNextResetIn] = useState<string>(() =>
    getUtcResetCountdown()
  );

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNextResetIn(getUtcResetCountdown());
    }, 30_000);
    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const targetSet = useMemo(
    () => new Set(result.targetCells),
    [result.targetCells]
  );
  const correctSet = useMemo(
    () => new Set(result.correctCells),
    [result.correctCells]
  );
  const wrongSet = useMemo(
    () => new Set(result.wrongCells),
    [result.wrongCells]
  );
  const missedSet = useMemo(
    () => new Set(result.missedCells),
    [result.missedCells]
  );

  const getOriginalVariant = useMemo(
    () =>
      (index: number): GridCellVariant =>
        targetSet.has(index) ? 'active' : 'idle',
    [targetSet]
  );

  const getReconstructionVariant = useMemo(
    () =>
      (index: number): GridCellVariant => {
        if (correctSet.has(index)) {
          return 'correct';
        }
        if (wrongSet.has(index)) {
          return 'wrong';
        }
        if (missedSet.has(index)) {
          return 'missed';
        }
        return 'idle';
      },
    [correctSet, wrongSet, missedSet]
  );

  return (
    <section className="w-full flex flex-col items-center gap-2.5 sm:gap-3 py-0.5 ai-animate-result">
      <ScoreSummary result={result} />

      <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] p-2.5 flex flex-col items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ai-text-secondary)]">
            Original
          </span>
          <MemoryGrid
            getCellVariant={getOriginalVariant}
            size="sm"
            ariaLabel="Original target pattern"
          />
        </div>

        <div className="rounded-2xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] p-2.5 flex flex-col items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ai-text-secondary)]">
            Yours
          </span>
          <MemoryGrid
            getCellVariant={getReconstructionVariant}
            size="sm"
            ariaLabel="Your reconstructed pattern"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-[var(--ai-text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[var(--ai-success)]" />
          Correct
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[var(--ai-error)]" />
          Wrong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-[var(--ai-lavender)] bg-[rgba(139,117,245,0.2)]" />
          Missed
        </span>
      </div>

      {playerStats && playerStats.gamesPlayed > 0 ? (
        <div className="w-full grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Streak
            </div>
            <div className="text-sm font-bold text-[var(--ai-lavender)] tabular-nums">
              {playerStats.currentStreak}d
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Best
            </div>
            <div className="text-sm font-bold text-[var(--ai-text-primary)] tabular-nums">
              {playerStats.bestScore ?? result.score}/100
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Played
            </div>
            <div className="text-sm font-bold text-[var(--ai-text-primary)] tabular-nums">
              {playerStats.gamesPlayed}
            </div>
          </div>
        </div>
      ) : null}

      <CommunityStats stats={communityStats} />

      {!persisted ? (
        <p className="text-[11px] text-center text-[var(--ai-text-secondary)]">
          Sign in to Reddit to save your streak and contribute to community stats.
        </p>
      ) : null}

      <p className="text-xs text-center text-[var(--ai-text-secondary)] pt-0.5">
        One official attempt per day • Next pattern in{' '}
        <span className="text-[var(--ai-lavender)] font-semibold tabular-nums">
          {nextResetIn}
        </span>{' '}
        (UTC). Come back tomorrow!
      </p>
    </section>
  );
};
