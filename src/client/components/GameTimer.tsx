type GameTimerProps = {
  totalMs: number;
  remainingMs: number;
  label?: string;
};

export const GameTimer = ({
  totalMs,
  remainingMs,
  label = 'Time remaining',
}: GameTimerProps) => {
  const safeTotal = totalMs > 0 ? totalMs : 1;
  const ratio = Math.max(0, Math.min(1, remainingMs / safeTotal));
  const secondsDisplay = (remainingMs / 1000).toFixed(1);
  const isUrgent = remainingMs <= 1200;

  return (
    <div className="w-full space-y-1.5" role="timer" aria-live="off">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--ai-text-secondary)] font-medium uppercase tracking-wider">
          {label}
        </span>
        <span
          className={`font-semibold tabular-nums ${
            isUrgent
              ? 'text-[var(--ai-lavender)]'
              : 'text-[var(--ai-text-primary)]'
          }`}
        >
          {secondsDisplay}s
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-[var(--ai-surface-elevated)] overflow-hidden border border-[var(--ai-border)]">
        <div
          className="h-full rounded-full transition-[width] duration-75 ease-linear"
          style={{
            width: `${ratio * 100}%`,
            background: isUrgent
              ? 'linear-gradient(90deg, var(--ai-violet), var(--ai-lavender))'
              : 'linear-gradient(90deg, #6f58e8, var(--ai-violet))',
          }}
        />
      </div>
    </div>
  );
};
