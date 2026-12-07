import { useCallback, useRef, type KeyboardEvent } from 'react';
import { GRID_SIZE, TOTAL_CELLS } from '../../shared/dailyChallenge';
import { GridCell, type GridCellVariant } from './GridCell';

type MemoryGridProps = {
  getCellVariant: (index: number) => GridCellVariant;
  interactive?: boolean;
  size?: 'sm' | 'md';
  staggerReveal?: boolean;
  ariaLabel?: string;
  onToggleCell?: (index: number) => void;
};

const CELL_INDICES = Array.from({ length: TOTAL_CELLS }, (_, idx) => idx);

export const MemoryGrid = ({
  getCellVariant,
  interactive = false,
  size = 'md',
  staggerReveal = false,
  ariaLabel = '5 by 5 memory grid',
  onToggleCell,
}: MemoryGridProps) => {
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleCellKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      const row = Math.floor(index / GRID_SIZE);
      const col = index % GRID_SIZE;
      let nextIndex: number | null = null;

      if (event.key === 'ArrowRight') {
        nextIndex = row * GRID_SIZE + ((col + 1) % GRID_SIZE);
      } else if (event.key === 'ArrowLeft') {
        nextIndex = row * GRID_SIZE + ((col + GRID_SIZE - 1) % GRID_SIZE);
      } else if (event.key === 'ArrowDown') {
        nextIndex = ((row + 1) % GRID_SIZE) * GRID_SIZE + col;
      } else if (event.key === 'ArrowUp') {
        nextIndex = ((row + GRID_SIZE - 1) % GRID_SIZE) * GRID_SIZE + col;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        cellRefs.current[nextIndex]?.focus();
      }
    },
    []
  );

  const containerClasses =
    size === 'sm'
      ? 'gap-1.5 p-2 rounded-xl max-w-[176px]'
      : 'gap-1.5 sm:gap-2.5 p-2 sm:p-3 rounded-2xl max-w-[296px] sm:max-w-[340px]';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`w-full mx-auto grid grid-cols-5 bg-[var(--ai-surface)] border border-[var(--ai-border)] shadow-inner ${containerClasses}`}
    >
      {CELL_INDICES.map((index) => {
        const variant = getCellVariant(index);
        const revealDelayMs =
          staggerReveal && variant === 'active'
            ? (index % 5) * 24 + Math.floor(index / 5) * 18
            : undefined;

        return (
          <GridCell
            key={index}
            index={index}
            variant={variant}
            interactive={interactive}
            size={size}
            {...(interactive
              ? {
                  buttonRef: (el: HTMLButtonElement | null) => {
                    cellRefs.current[index] = el;
                  },
                  onKeyDown: handleCellKeyDown,
                }
              : {})}
            {...(revealDelayMs !== undefined ? { revealDelayMs } : {})}
            {...(onToggleCell ? { onToggle: onToggleCell } : {})}
          />
        );
      })}
    </div>
  );
};
