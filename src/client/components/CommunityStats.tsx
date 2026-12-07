import { context, exitExpandedMode, navigateTo } from '@devvit/web/client';
import type { MouseEvent } from 'react';
import type { CommunityStats as CommunityStatsData } from '../../shared/gameTypes';
import { CollectiveMosaic } from './CollectiveMosaic';

type CommunityStatsProps = {
  stats: CommunityStatsData | null;
};

export const CommunityStats = ({ stats }: CommunityStatsProps) => {
  const handleOpenDiscussion = (event: MouseEvent<HTMLButtonElement>) => {
    try {
      exitExpandedMode(event.nativeEvent);
      return;
    } catch {
      // Fallback to post URL navigation if not currently in expanded mode
    }
    if (context.subredditName && context.postId) {
      const cleanPostId = context.postId.replace(/^t3_/, '');
      navigateTo(
        `https://www.reddit.com/r/${context.subredditName}/comments/${cleanPostId}`
      );
    }
  };

  if (!stats || stats.mosaicStatus === 'locked_incomplete') {
    return (
      <section className="w-full rounded-2xl bg-[var(--ai-surface)] border border-[var(--ai-border)] p-3.5 text-center space-y-1.5">
        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--ai-lavender)]">
          THE COLLECTIVE AFTERIMAGE
        </h3>
        <p className="text-xs text-[var(--ai-text-secondary)]">
          Complete today&apos;s official challenge to unlock the shared
          community mosaic and aggregate statistics.
        </p>
      </section>
    );
  }

  const remainingForMosaic = Math.max(
    0,
    stats.minParticipants - stats.totalCompletions
  );

  return (
    <section className="w-full rounded-2xl bg-[var(--ai-surface)] border border-[var(--ai-border)] p-3.5 sm:p-4 space-y-3">
      <div className="text-center space-y-0.5">
        <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--ai-lavender)]">
          THE COLLECTIVE AFTERIMAGE
        </h3>
        <p className="text-[11px] text-[var(--ai-text-secondary)]">
          Your memory is now part of something bigger.
        </p>
      </div>

      {stats.totalCompletions === 0 ? (
        <p className="text-xs text-center text-[var(--ai-text-secondary)] py-1">
          No verified Reddit submissions recorded yet today. As players finish,
          their collective recall forms here.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] py-2 px-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
                Players
              </div>
              <div className="text-sm font-bold text-[var(--ai-text-primary)] tabular-nums">
                {stats.totalCompletions}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] py-2 px-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
                Avg Score
              </div>
              <div className="text-sm font-bold text-[var(--ai-text-primary)] tabular-nums">
                {stats.averageScore !== null ? `${stats.averageScore}` : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] py-2 px-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
                Accuracy
              </div>
              <div className="text-sm font-bold text-[var(--ai-lavender)] tabular-nums">
                {stats.averageAccuracy !== null
                  ? `${stats.averageAccuracy}%`
                  : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] py-2 px-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
                Perfect
              </div>
              <div className="text-sm font-bold text-[var(--ai-success)] tabular-nums">
                {stats.perfectRate !== null ? `${stats.perfectRate}%` : '—'}
              </div>
            </div>
          </div>

          {stats.mosaicStatus === 'ready' && stats.mosaic ? (
            <div className="space-y-2 pt-0.5">
              <CollectiveMosaic mosaic={stats.mosaic} />
              {stats.interpretation ? (
                <p className="text-[11px] text-center text-[var(--ai-text-secondary)] leading-relaxed px-1">
                  {stats.interpretation}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] p-3 text-center space-y-1">
              <p className="text-xs font-medium text-[var(--ai-text-primary)] tabular-nums">
                {stats.totalCompletions} of {stats.minParticipants} memories
                collected
              </p>
              <p className="text-[11px] text-[var(--ai-text-secondary)]">
                {remainingForMosaic}{' '}
                {remainingForMosaic === 1 ? 'more player' : 'more players'}{' '}
                needed to reveal today&apos;s collective mosaic.
              </p>
            </div>
          )}

          {stats.mostDifficultPositions.length > 0 ? (
            <div className="text-[11px] text-center text-[var(--ai-text-secondary)]">
              Most missed:{' '}
              <span className="text-[var(--ai-text-primary)] font-medium tabular-nums">
                {stats.mostDifficultPositions
                  .map((pos) => `R${pos.row}·C${pos.col} (${pos.errorRate}%)`)
                  .join(', ')}
              </span>
            </div>
          ) : null}
        </>
      )}

      <div className="pt-1 border-t border-[var(--ai-border)] flex flex-col items-center gap-2 text-center">
        <p className="text-[11px] text-[var(--ai-text-secondary)] leading-snug">
          Share your recall strategy, hardest tiles, and thoughts on the
          collective artwork in the comments.
        </p>
        <button
          type="button"
          onClick={handleOpenDiscussion}
          className="w-full py-2 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider border border-[var(--ai-border)] bg-[var(--ai-surface-elevated)] text-[var(--ai-lavender)] hover:border-[rgba(182,166,255,0.42)] hover:text-[var(--ai-text-primary)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
        >
          DISCUSS IN POST COMMENTS
        </button>
      </div>
    </section>
  );
};
