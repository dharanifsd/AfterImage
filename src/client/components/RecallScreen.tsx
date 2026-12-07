import { useMemo } from 'react';
import { MemoryGrid } from './MemoryGrid';

type RecallScreenProps = {
  expectedCount: number;
  selectedCells: readonly number[];
  elapsedSeconds: number;
  isSubmitting: boolean;
  submitError: string | null;
  onToggleCell: (index: number) => void;
  onClearSelection: () => void;
  onSubmitAnswer: () => void;
};

export const RecallScreen = ({
  expectedCount,
  selectedCells,
  elapsedSeconds,
  isSubmitting,
  submitError,
  onToggleCell,
  onClearSelection,
  onSubmitAnswer,
}: RecallScreenProps) => {
  const selectedSet = useMemo(() => new Set(selectedCells), [selectedCells]);

  const getCellVariant = useMemo(
    () => (index: number) => (selectedSet.has(index) ? 'selected' : 'idle'),
    [selectedSet]
  );

  const selectedCount = selectedCells.length;
  const canClear = selectedCount > 0 && !isSubmitting;
  const canSubmit = selectedCount > 0 && !isSubmitting;

  return (
    <section className="w-full flex flex-col items-center gap-4 py-2 ai-animate-fade">
      <div className="text-center space-y-1">
        <h2 className="text-base sm:text-lg font-bold tracking-[0.14em] uppercase text-[var(--ai-text-primary)]">
          RECREATE THE PATTERN
        </h2>
        <p className="text-xs sm:text-sm text-[var(--ai-text-secondary)]">
          Select the cells you remember.
        </p>
      </div>

      <div className="w-full max-w-[296px] sm:max-w-[340px] flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--ai-surface-elevated)] border border-[var(--ai-border)] text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--ai-text-secondary)]">Selected:</span>
          <span
            className={`font-bold tabular-nums ${
              selectedCount === expectedCount
                ? 'text-[var(--ai-lavender)]'
                : 'text-[var(--ai-text-primary)]'
            }`}
          >
            {selectedCount} / {expectedCount}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--ai-text-secondary)]">Time:</span>
          <span className="font-semibold text-[var(--ai-text-primary)] tabular-nums">
            {elapsedSeconds}s
          </span>
        </div>
      </div>

      <MemoryGrid
        getCellVariant={getCellVariant}
        interactive={!isSubmitting}
        onToggleCell={onToggleCell}
        ariaLabel="Interactive 5 by 5 recall grid"
      />

      {submitError ? (
        <p
          role="alert"
          className="text-xs text-[var(--ai-error)] bg-[rgba(240,113,131,0.12)] border border-[rgba(240,113,131,0.3)] rounded-lg px-3 py-1.5"
        >
          {submitError}
        </p>
      ) : null}

      <div className="w-full max-w-[296px] sm:max-w-[340px] grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onClearSelection}
          disabled={!canClear}
          className="py-3 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider border border-[var(--ai-border)] bg-[var(--ai-surface-elevated)] text-[var(--ai-text-secondary)] hover:text-[var(--ai-text-primary)] hover:border-[rgba(182,166,255,0.35)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
        >
          CLEAR SELECTION
        </button>
        <button
          type="button"
          onClick={onSubmitAnswer}
          disabled={!canSubmit}
          className="py-3 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[var(--ai-violet)] text-[var(--ai-text-primary)] hover:bg-[#9b87ff] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-[0_8px_22px_rgba(139,117,245,0.34)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)]"
        >
          {isSubmitting ? 'CHECKING...' : 'SUBMIT ANSWER'}
        </button>
      </div>
    </section>
  );
};
