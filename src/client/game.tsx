import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CountdownScreen } from './components/CountdownScreen';
import { GameHeader } from './components/GameHeader';
import { LandingScreen } from './components/LandingScreen';
import { ObservationScreen } from './components/ObservationScreen';
import { RecallScreen } from './components/RecallScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { useDailyGame } from './hooks/useDailyGame';

export const App = () => {
  const {
    phase,
    errorMessage,
    challenge,
    activeTargetCells,
    todayResult,
    playerStats,
    communityStats,
    countdownValue,
    observationRemainingMs,
    selectedCells,
    recallElapsedSeconds,
    isSubmitting,
    submitError,
    persisted,
    reload,
    startChallenge,
    viewTodayResult,
    toggleCell,
    clearSelection,
    submitAnswer,
  } = useDailyGame();

  return (
    <main className="ai-shell min-h-screen w-full flex items-center justify-center p-2.5 sm:p-4">
      <div className="ai-card w-full max-w-[496px] rounded-2xl p-3.5 sm:p-5 flex flex-col items-center gap-2.5 sm:gap-3">
        {challenge ? (
          <GameHeader
            challengeNumber={challenge.challengeNumber}
            dateKey={challenge.dateKey}
            difficultyLabel={challenge.difficultyLabel}
          />
        ) : null}

        {phase === 'loading' ? (
          <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-center">
            <div
              className="w-8 h-8 rounded-full border-2 border-[var(--ai-cell-idle)] border-t-[var(--ai-violet)] animate-spin"
              aria-hidden="true"
            />
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--ai-text-secondary)]">
              Loading daily pattern...
            </p>
          </div>
        ) : null}

        {phase === 'error' ? (
          <div className="w-full py-10 flex flex-col items-center text-center gap-4">
            <div className="space-y-1">
              <h1 className="text-base font-bold text-[var(--ai-text-primary)]">
                Could not load AFTERIMAGE
              </h1>
              <p className="text-xs text-[var(--ai-text-secondary)] max-w-xs">
                {errorMessage ?? 'An unexpected error occurred.'}
              </p>
            </div>
            <button
              type="button"
              onClick={reload}
              className="py-2.5 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[var(--ai-violet)] text-[var(--ai-text-primary)] hover:bg-[#9b87ff] transition-colors cursor-pointer"
            >
              RETRY
            </button>
          </div>
        ) : null}

        {phase === 'landing' && challenge ? (
          <LandingScreen
            challenge={challenge}
            playerStats={playerStats}
            todayResult={todayResult}
            communityCount={communityStats?.totalCompletions ?? 0}
            onStartChallenge={startChallenge}
            onViewTodayResult={viewTodayResult}
          />
        ) : null}

        {phase === 'countdown' ? (
          <CountdownScreen countdownValue={countdownValue} />
        ) : null}

        {phase === 'observation' && challenge && activeTargetCells ? (
          <ObservationScreen
            targetCells={activeTargetCells}
            totalMs={challenge.observationMs}
            remainingMs={observationRemainingMs}
          />
        ) : null}

        {phase === 'recall' && challenge ? (
          <RecallScreen
            expectedCount={challenge.targetCount}
            selectedCells={selectedCells}
            elapsedSeconds={recallElapsedSeconds}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onToggleCell={toggleCell}
            onClearSelection={clearSelection}
            onSubmitAnswer={() => void submitAnswer()}
          />
        ) : null}

        {phase === 'results' && todayResult ? (
          <ResultsScreen
            result={todayResult}
            playerStats={playerStats}
            communityStats={communityStats}
            persisted={persisted}
          />
        ) : null}
      </div>
    </main>
  );
};

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
