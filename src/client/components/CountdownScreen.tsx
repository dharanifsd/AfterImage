import { useMemo } from 'react';
import { MemoryGrid } from './MemoryGrid';

type CountdownScreenProps = {
  countdownValue: number;
};

export const CountdownScreen = ({ countdownValue }: CountdownScreenProps) => {
  const displayValue = Math.max(1, countdownValue);
  const getIdleVariant = useMemo(() => () => 'idle' as const, []);

  return (
    <section
      className="w-full flex flex-col items-center justify-center text-center gap-5 py-4 ai-animate-fade"
      aria-live="polite"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--ai-lavender)]">
          GET READY
        </p>
        <p className="text-sm text-[var(--ai-text-secondary)]">
          Focus on the grid. The pattern flashes next.
        </p>
      </div>

      <div className="relative w-full max-w-[296px] sm:max-w-[340px]">
        <div className="opacity-35 pointer-events-none" aria-hidden="true">
          <MemoryGrid getCellVariant={getIdleVariant} interactive={false} />
        </div>

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span
              key={`ring-${displayValue}`}
              className="absolute w-24 h-24 rounded-2xl border border-[rgba(182,166,255,0.55)] ai-animate-countdown-ring pointer-events-none"
              aria-hidden="true"
            />
            <div
              key={displayValue}
              className="w-24 h-24 rounded-2xl bg-[rgba(11,16,32,0.88)] border border-[rgba(182,166,255,0.45)] shadow-[0_0_36px_rgba(139,117,245,0.4)] flex items-center justify-center ai-animate-countdown"
            >
              <span className="text-5xl font-extrabold text-[var(--ai-text-primary)] tabular-nums">
                {displayValue}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
