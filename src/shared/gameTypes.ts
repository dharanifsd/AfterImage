export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type DifficultyConfig = {
  level: DifficultyLevel;
  label: string;
  minCells: number;
  maxCells: number;
  observationMs: number;
};

export type DailyChallenge = {
  dateKey: string;
  challengeNumber: number;
  difficulty: DifficultyLevel;
  difficultyLabel: string;
  gridSize: number;
  targetCells: number[];
  targetCount: number;
  observationMs: number;
};

export type PublicDailyChallenge = Omit<DailyChallenge, 'targetCells'>;

export type StartDailyResponse = {
  dateKey: string;
  targetCells: number[];
};

export type EvaluationResult = {
  score: number;
  accuracy: number;
  correctCells: number[];
  wrongCells: number[];
  missedCells: number[];
  isPerfect: boolean;
  performanceMessage: string;
};

export type DailySubmissionResult = EvaluationResult & {
  dateKey: string;
  challengeNumber: number;
  selectedCells: number[];
  targetCells: number[];
  timeSeconds: number;
  submittedAt: string;
  contributionId?: string;
};

export type PlayerStats = {
  bestScore: number | null;
  currentStreak: number;
  longestStreak: number;
  gamesPlayed: number;
  lastCompletedDate: string | null;
};

export type DifficultTileStat = {
  cellIndex: number;
  row: number;
  col: number;
  errorCount: number;
  errorRate: number;
};

export type MosaicIntensityLevel =
  | 'dark_violet'
  | 'medium_violet'
  | 'bright_violet'
  | 'lavender_glow';

export type CollectiveMosaicTile = {
  index: number;
  recallRate: number;
  intensity: MosaicIntensityLevel;
};

export type CollectiveMosaicStatus =
  | 'locked_incomplete'
  | 'insufficient_participants'
  | 'ready';

export type CommunityStats = {
  dateKey: string;
  totalCompletions: number;
  minParticipants: number;
  mosaicStatus: CollectiveMosaicStatus;
  averageScore: number | null;
  averageAccuracy: number | null;
  perfectRate: number | null;
  mostDifficultTile: DifficultTileStat | null;
  mostDifficultPositions: DifficultTileStat[];
  mosaic: CollectiveMosaicTile[] | null;
  interpretation: string | null;
};

export type DailyStateResponse = {
  challenge: PublicDailyChallenge;
  username: string;
  isAuthenticated: boolean;
  todayResult: DailySubmissionResult | null;
  playerStats: PlayerStats;
  communityStats: CommunityStats;
};

export type SubmitDailyRequest = {
  dateKey: string;
  selectedCells: number[];
  timeSeconds: number;
};

export type SubmitDailyResponse = {
  result: DailySubmissionResult;
  playerStats: PlayerStats;
  communityStats: CommunityStats;
  persisted: boolean;
  alreadySubmitted: boolean;
};

export type SplashSummaryResponse = {
  dateKey: string;
  challengeNumber: number;
  difficultyLabel: string;
  targetCount: number;
  observationSeconds: number;
  hasPlayedToday: boolean;
  todayScore: number | null;
  currentStreak: number;
  totalCompletions: number;
};
