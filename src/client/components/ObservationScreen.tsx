import { useMemo } from 'react';
import { GameTimer } from './GameTimer';
import { MemoryGrid } from './MemoryGrid';

type ObservationScreenProps = {
  targetCells: readonly number[];
  totalMs: number;
  remainingMs: number;
};

export const ObservationScreen = ({
  targetCells,
  totalMs,
  remainingMs,
}: ObservationScreenProps) => {
  const targetSet = useMemo(() => new Set(targetCells), [targetCells]);

  const getCellVariant = useMemo(
    () => (index: number) => (targetSet.has(index) ? 'active' : 'idle'),
    [targetSet]
  );

  return (
    <section
      className="w-full flex flex-col items-center gap-4 py-2 ai-animate-fade"
      aria-disabled="true"
    >
      <div className="text-center space-y-1">
        <h2 className="text-base sm:text-lg font-bold tracking-[0.14em] uppercase text-[var(--ai-text-primary)]">
          MEMORIZE THE PATTERN
        </h2>
        <p className="text-xs sm:text-sm text-[var(--ai-text-secondary)]">
          Remember the highlighted positions.
        </p>
      </div>

      <div className="w-full max-w-[296px] sm:max-w-[340px]">
        <GameTimer
          totalMs={totalMs}
          remainingMs={remainingMs}
          label="Memorize"
        />
      </div>

      <div className="w-full pointer-events-none select-none">
        <MemoryGrid
          getCellVariant={getCellVariant}
          interactive={false}
          staggerReveal={true}
          ariaLabel="Pattern to memorize"
        />
      </div>

      <p className="text-xs text-[var(--ai-text-secondary)] tabular-nums">
        {targetCells.length} active cells • Grid unlocks automatically
      </p>
    </section>
  );
};
