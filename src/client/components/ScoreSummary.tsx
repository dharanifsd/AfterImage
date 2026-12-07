import { showToast } from '@devvit/web/client';
import { formatChallengeNumber } from '../../shared/dailyChallenge';
import type { DailySubmissionResult } from '../../shared/gameTypes';
import { formatShareSummary } from '../../shared/scoring';

type ScoreSummaryProps = {
  result: DailySubmissionResult;
};

export const ScoreSummary = ({ result }: ScoreSummaryProps) => {
  const shareText = formatShareSummary(result);
  const roundedAccuracy = Math.round(result.accuracy);

  const handleCopySummary = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        showToast('Clipboard access unavailable.');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      showToast('Result copied to clipboard!');
    } catch {
      showToast('Could not copy automatically.');
    }
  };

  return (
    <div className="w-full space-y-2.5">
      <div className="rounded-2xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] p-3.5 text-center space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--ai-lavender)]">
          AFTERIMAGE {formatChallengeNumber(result.challengeNumber)}
        </div>
        <div className="flex items-baseline justify-center gap-1">
          <span className="text-4xl font-extrabold text-[var(--ai-text-primary)] tabular-nums">
            {result.score}
          </span>
          <span className="text-base font-medium text-[var(--ai-text-secondary)]">
            / 100
          </span>
        </div>
        <p className="text-sm font-semibold text-[var(--ai-lavender)]">
          {result.performanceMessage}
        </p>

        <div className="grid grid-cols-4 gap-2 pt-2">
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Accuracy
            </div>
            <div className="text-sm font-bold text-[var(--ai-text-primary)] tabular-nums">
              {roundedAccuracy}%
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[rgba(67,201,154,0.28)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Correct
            </div>
            <div className="text-sm font-bold text-[var(--ai-success)] tabular-nums">
              {result.correctCells.length}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[rgba(240,113,131,0.28)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Wrong
            </div>
            <div className="text-sm font-bold text-[var(--ai-error)] tabular-nums">
              {result.wrongCells.length}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] py-2 px-1">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ai-text-secondary)]">
              Missed
            </div>
            <div className="text-sm font-bold text-[var(--ai-lavender)] tabular-nums">
              {result.missedCells.length}
            </div>
          </div>
        </div>

        <div className="text-xs text-[var(--ai-text-secondary)] pt-1 tabular-nums">
          Recall Time: <span className="text-[var(--ai-text-primary)] font-semibold">{result.timeSeconds}s</span>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-border)] p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        <pre className="min-w-0 flex-1 text-[11px] leading-snug text-[var(--ai-text-secondary)] font-mono whitespace-pre-wrap text-left m-0">
          {shareText}
        </pre>
        <button
          type="button"
          onClick={() => void handleCopySummary()}
          className="shrink-0 py-2.5 px-3.5 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[var(--ai-violet)] text-[var(--ai-text-primary)] hover:bg-[#9b87ff] active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
        >
          SHARE RESULT
        </button>
      </div>
    </div>
  );
};
