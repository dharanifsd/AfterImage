import { formatChallengeNumber, formatDisplayDate } from '../../shared/dailyChallenge';

type GameHeaderProps = {
  challengeNumber: number;
  dateKey: string;
  difficultyLabel: string;
  compact?: boolean;
};

export const GameHeader = ({
  challengeNumber,
  dateKey,
  difficultyLabel,
  compact = false,
}: GameHeaderProps) => {
  return (
    <header
      className={`w-full flex items-center justify-between gap-2 ${
        compact ? 'pb-2' : 'pb-3 border-b border-[var(--ai-border)]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-7 h-7 rounded-lg grid grid-cols-2 gap-0.5 p-1 bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] shrink-0"
          aria-hidden="true"
        >
          <span className="rounded-[2px] bg-[var(--ai-violet)]" />
          <span className="rounded-[2px] bg-[var(--ai-cell-idle)]" />
          <span className="rounded-[2px] bg-[var(--ai-cell-idle)]" />
          <span className="rounded-[2px] bg-[var(--ai-lavender)]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm sm:text-base font-bold tracking-[0.14em] text-[var(--ai-text-primary)]">
              AFTERIMAGE
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[rgba(139,117,245,0.16)] text-[var(--ai-lavender)] border border-[rgba(182,166,255,0.22)] tabular-nums">
              {formatChallengeNumber(challengeNumber)}
            </span>
          </div>
          <p className="text-[11px] text-[var(--ai-text-secondary)] truncate">
            {formatDisplayDate(dateKey)}
          </p>
        </div>
      </div>

      <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[var(--ai-surface-elevated)] text-[var(--ai-text-secondary)] border border-[var(--ai-border)] shrink-0">
        {difficultyLabel}
      </span>
    </header>
  );
};
