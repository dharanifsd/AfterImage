import type { KeyboardEvent } from 'react';
import { GRID_SIZE } from '../../shared/dailyChallenge';

export type GridCellVariant =
  | 'idle'
  | 'active'
  | 'selected'
  | 'correct'
  | 'wrong'
  | 'missed';

type GridCellProps = {
  index: number;
  variant: GridCellVariant;
  interactive: boolean;
  size: 'sm' | 'md';
  revealDelayMs?: number;
  buttonRef?: (element: HTMLButtonElement | null) => void;
  onKeyDown?: (index: number, event: KeyboardEvent<HTMLButtonElement>) => void;
  onToggle?: (index: number) => void;
};

const getVariantClasses = (
  variant: GridCellVariant,
  interactive: boolean
): string => {
  switch (variant) {
    case 'active':
      return 'ai-cell-active ai-animate-reveal';
    case 'selected':
      return 'ai-cell-selected ai-animate-select';
    case 'correct':
      return 'ai-cell-correct';
    case 'wrong':
      return 'ai-cell-wrong';
    case 'missed':
      return 'ai-cell-missed';
    case 'idle':
    default:
      return interactive
        ? 'bg-[var(--ai-cell-idle)] border-[rgba(182,166,255,0.12)] hover:bg-[var(--ai-cell-hover)] hover:border-[rgba(182,166,255,0.34)] active:scale-95'
        : 'bg-[var(--ai-cell-idle)] border-[rgba(182,166,255,0.08)]';
  }
};

const getAriaStateText = (variant: GridCellVariant): string => {
  switch (variant) {
    case 'active':
      return 'active';
    case 'selected':
      return 'selected';
    case 'correct':
      return 'correct';
    case 'wrong':
      return 'incorrect selection';
    case 'missed':
      return 'missed';
    case 'idle':
    default:
      return 'empty';
  }
};

export const GridCell = ({
  index,
  variant,
  interactive,
  size,
  revealDelayMs,
  buttonRef,
  onKeyDown,
  onToggle,
}: GridCellProps) => {
  const row = Math.floor(index / GRID_SIZE) + 1;
  const col = (index % GRID_SIZE) + 1;
  const radiusClass = size === 'sm' ? 'rounded-md' : 'rounded-xl';
  const variantClasses = getVariantClasses(variant, interactive);

  const label = `Row ${row}, Column ${col}: ${getAriaStateText(variant)}`;

  const innerMarker = (() => {
    if (variant === 'correct') {
      return (
        <svg
          className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5'}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 10.5L8.2 14.2L15.5 6.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }
    if (variant === 'wrong') {
      return (
        <svg
          className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5'}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6 6L14 14M14 6L6 14"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );
    }
    if (variant === 'missed') {
      return (
        <span
          className={`rounded-full bg-[var(--ai-lavender)] opacity-75 ${
            size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'
          }`}
          aria-hidden="true"
        />
      );
    }
    return null;
  })();

  if (!interactive) {
    return (
      <div
        role="img"
        aria-label={label}
        style={
          revealDelayMs !== undefined && variant === 'active'
            ? { animationDelay: `${revealDelayMs}ms` }
            : undefined
        }
        className={`aspect-square w-full border flex items-center justify-center transition-all duration-150 select-none ${radiusClass} ${variantClasses}`}
      >
        {innerMarker}
      </div>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      aria-pressed={variant === 'selected'}
      onClick={() => onToggle?.(index)}
      onKeyDown={(event) => onKeyDown?.(index, event)}
      className={`aspect-square w-full border flex items-center justify-center transition-all duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-lavender)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ai-bg)] ${radiusClass} ${variantClasses}`}
    >
      {innerMarker}
    </button>
  );
};
