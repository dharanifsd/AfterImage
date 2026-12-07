import { TOTAL_CELLS } from './dailyChallenge.ts';
import type {
  CollectiveMosaicTile,
  MosaicIntensityLevel,
} from './gameTypes.ts';

export const COLLECTIVE_MOSAIC_MIN_PARTICIPANTS = 5;

export const getMosaicIntensityLevel = (
  recallRate: number
): MosaicIntensityLevel => {
  if (recallRate >= 0.75) {
    return 'lavender_glow';
  }
  if (recallRate >= 0.45) {
    return 'bright_violet';
  }
  if (recallRate >= 0.2) {
    return 'medium_violet';
  }
  return 'dark_violet';
};

export const buildCollectiveMosaic = (params: {
  recallCounts: readonly number[];
  eligibleSubmissions: number;
}): CollectiveMosaicTile[] => {
  const { recallCounts, eligibleSubmissions } = params;
  const safeDenominator = Math.max(1, eligibleSubmissions);

  const tiles: CollectiveMosaicTile[] = [];
  for (let index = 0; index < TOTAL_CELLS; index += 1) {
    const count = Math.max(0, recallCounts[index] ?? 0);
    const recallRate = Math.min(1, Number((count / safeDenominator).toFixed(3)));
    tiles.push({
      index,
      recallRate,
      intensity: getMosaicIntensityLevel(recallRate),
    });
  }

  return tiles;
};

export const interpretCollectiveMosaic = (params: {
  mosaic: readonly CollectiveMosaicTile[];
  averageScore: number | null;
  perfectRate: number | null;
}): string => {
  const { mosaic, averageScore, perfectRate } = params;
  const strongAgreementCount = mosaic.filter(
    (tile) => tile.intensity === 'lavender_glow'
  ).length;
  const highOrStrongCount = mosaic.filter(
    (tile) =>
      tile.intensity === 'lavender_glow' || tile.intensity === 'bright_violet'
  ).length;

  if ((perfectRate ?? 0) >= 40 || strongAgreementCount >= 6) {
    return 'Strong community agreement — most players locked onto the same focal tiles.';
  }
  if ((averageScore ?? 0) >= 75 && highOrStrongCount >= 5) {
    return 'Clear shared recall around the core structure, with subtle variation on secondary cells.';
  }
  if (highOrStrongCount >= 3) {
    return 'Diverging memory impressions — several anchor tiles stood out while edges split the community.';
  }
  return 'Fragmented collective recall — today’s geometry scattered attention across the grid.';
};
