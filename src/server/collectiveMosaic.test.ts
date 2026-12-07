import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
  buildCollectiveMosaic,
  getMosaicIntensityLevel,
  interpretCollectiveMosaic,
} from '../shared/collectiveMosaic.ts';

void describe('THE COLLECTIVE AFTERIMAGE mosaic generator', () => {
  void it('maps recall rates deterministically to the 4 intensity tiers', () => {
    assert.equal(getMosaicIntensityLevel(0), 'dark_violet');
    assert.equal(getMosaicIntensityLevel(0.19), 'dark_violet');
    assert.equal(getMosaicIntensityLevel(0.2), 'medium_violet');
    assert.equal(getMosaicIntensityLevel(0.45), 'bright_violet');
    assert.equal(getMosaicIntensityLevel(0.75), 'lavender_glow');
    assert.equal(getMosaicIntensityLevel(1), 'lavender_glow');
  });

  void it('generates identical 25-tile mosaics for identical aggregate counts', () => {
    const counts = new Array<number>(25).fill(0);
    counts[2] = 5;
    counts[7] = 3;
    counts[12] = 2;
    counts[20] = 1;

    const first = buildCollectiveMosaic({
      recallCounts: counts,
      eligibleSubmissions: COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
    });
    const second = buildCollectiveMosaic({
      recallCounts: counts,
      eligibleSubmissions: COLLECTIVE_MOSAIC_MIN_PARTICIPANTS,
    });

    assert.equal(first.length, 25);
    assert.deepEqual(first, second);
    assert.equal(first[2]?.intensity, 'lavender_glow');
    assert.equal(first[7]?.intensity, 'bright_violet');
    assert.equal(first[12]?.intensity, 'medium_violet');
    assert.equal(first[20]?.intensity, 'medium_violet');
    assert.equal(first[0]?.intensity, 'dark_violet');
  });

  void it('produces meaningful interpretations from aggregate metrics', () => {
    const counts = new Array<number>(25).fill(0);
    counts[0] = 5;
    counts[1] = 5;
    counts[2] = 5;
    counts[3] = 5;
    counts[4] = 5;
    counts[5] = 5;

    const mosaic = buildCollectiveMosaic({
      recallCounts: counts,
      eligibleSubmissions: 5,
    });
    const message = interpretCollectiveMosaic({
      mosaic,
      averageScore: 95,
      perfectRate: 60,
    });

    assert.match(message, /Strong community agreement/);
  });
});
