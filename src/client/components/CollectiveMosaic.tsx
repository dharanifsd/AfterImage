import { GRID_SIZE } from '../../shared/dailyChallenge';
import type {
  CollectiveMosaicTile,
  MosaicIntensityLevel,
} from '../../shared/gameTypes';

type CollectiveMosaicProps = {
  mosaic: readonly CollectiveMosaicTile[];
};

const getIntensityClass = (intensity: MosaicIntensityLevel): string => {
  switch (intensity) {
    case 'lavender_glow':
      return 'ai-mosaic-lavender';
    case 'bright_violet':
      return 'ai-mosaic-bright';
    case 'medium_violet':
      return 'ai-mosaic-medium';
    case 'dark_violet':
    default:
      return 'ai-mosaic-dark';
  }
};

const getIntensityLabel = (intensity: MosaicIntensityLevel): string => {
  switch (intensity) {
    case 'lavender_glow':
      return 'strong community agreement';
    case 'bright_violet':
      return 'high recall activity';
    case 'medium_violet':
      return 'moderate recall activity';
    case 'dark_violet':
    default:
      return 'low recall activity';
  }
};

export const CollectiveMosaic = ({ mosaic }: CollectiveMosaicProps) => {
  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      <div
        role="group"
        aria-label="5 by 5 Collective Afterimage mosaic"
        className="w-full max-w-[216px] mx-auto grid grid-cols-5 gap-1.5 p-2 rounded-xl bg-[var(--ai-bg)] border border-[var(--ai-border)]"
      >
        {mosaic.map((tile) => {
          const row = Math.floor(tile.index / GRID_SIZE) + 1;
          const col = (tile.index % GRID_SIZE) + 1;
          const percent = Math.round(tile.recallRate * 100);
          return (
            <div
              key={tile.index}
              role="img"
              aria-label={`Row ${row}, Column ${col}: ${percent}% recall activity (${getIntensityLabel(tile.intensity)})`}
              title={`R${row}·C${col}: ${percent}% recall`}
              className={`aspect-square w-full rounded-md border transition-all duration-300 ${getIntensityClass(tile.intensity)}`}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[var(--ai-text-secondary)]">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] border ai-mosaic-dark" />
          Low
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] border ai-mosaic-medium" />
          Moderate
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] border ai-mosaic-bright" />
          High
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px] border ai-mosaic-lavender" />
          Strong agreement
        </span>
      </div>
    </div>
  );
};
