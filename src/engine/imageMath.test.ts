import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SAFE_DIMENSION,
  applyNaturalVibrance,
  applySmartHdrTone,
  blendChannel,
  calculateOutputDimensions,
  catmullRomWeight,
  clampByte,
  computeWarmBalance,
  detectSkinProbability,
  formatDimensions,
  softClipSharpenDelta,
} from './imageMath';

test('clampByte handles bounds and invalid values safely', () => {
  assert.equal(clampByte(-12), 0);
  assert.equal(clampByte(300), 255);
  assert.equal(clampByte(127.6), 128);
  assert.equal(clampByte(Number.NaN), 0);
  assert.equal(clampByte(Number.POSITIVE_INFINITY), 0);
});

test('calculateOutputDimensions scales 2x and 4x exactly within memory cap', () => {
  const plan2x = calculateOutputDimensions(800, 600, 2);
  assert.equal(plan2x.width, 1600);
  assert.equal(plan2x.height, 1200);
  assert.equal(plan2x.effectiveScale, 2);
  assert.equal(plan2x.cappedByMemory, false);

  const plan4x = calculateOutputDimensions(800, 600, 4);
  assert.equal(plan4x.width, 3200);
  assert.equal(plan4x.height, 2400);
  assert.equal(plan4x.effectiveScale, 4);
  assert.equal(plan4x.cappedByMemory, false);
});

test('calculateOutputDimensions caps oversized 4x output while preserving aspect ratio', () => {
  const plan = calculateOutputDimensions(1600, 1200, 4);
  assert.equal(plan.cappedByMemory, true);
  assert.equal(plan.width, MAX_SAFE_DIMENSION);
  assert.equal(plan.height, Math.round(MAX_SAFE_DIMENSION * 0.75));
  assert.ok(plan.effectiveScale > 1 && plan.effectiveScale < 4);
});

test('catmullRomWeight peaks at 1 for t=0 and vanishes for |t| >= 2', () => {
  assert.equal(catmullRomWeight(0), 1);
  assert.equal(catmullRomWeight(1), 0);
  assert.equal(catmullRomWeight(2), 0);
  assert.equal(catmullRomWeight(-2.5), 0);
  assert.ok(catmullRomWeight(1.5) < 0); // subtle sharpening lobe
});

test('detectSkinProbability detects natural skin tones and ignores sky/gray', () => {
  const skinLight = detectSkinProbability(214, 170, 140);
  const skinMedium = detectSkinProbability(178, 128, 96);
  const skyBlue = detectSkinProbability(102, 158, 224);
  const neutralGray = detectSkinProbability(128, 128, 128);
  const foliageGreen = detectSkinProbability(68, 134, 72);

  assert.ok(skinLight > 0.5, `expected light skin > 0.5, got ${skinLight}`);
  assert.ok(skinMedium > 0.5, `expected medium skin > 0.5, got ${skinMedium}`);
  assert.equal(skyBlue, 0);
  assert.equal(neutralGray, 0);
  assert.equal(foliageGreen, 0);
});

test('applySmartHdrTone lifts shadows, rolls off highlights, and stays monotonic', () => {
  assert.equal(applySmartHdrTone(0.25, 0), 0.25);

  const liftedShadow = applySmartHdrTone(0.18, 0.7);
  assert.ok(liftedShadow > 0.18, 'expected shadows to lift gently');

  const rolledHighlight = applySmartHdrTone(0.92, 0.7);
  assert.ok(rolledHighlight <= 0.94, 'expected bright highlights to stay controlled');

  // Monotonicity check across range
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const val = applySmartHdrTone(i / 100, 0.8);
    assert.ok(val >= prev, `non-monotonic curve at i=${i}: ${val} < ${prev}`);
    assert.ok(val >= 0 && val <= 1);
    prev = val;
  }
});

test('computeWarmBalance warms scenes gently and moderates shift on skin tones', () => {
  const [wr, wg, wb] = computeWarmBalance(128, 128, 128, 0.8, 0);
  assert.ok(wr > 128 && wb < 128);
  assert.ok(wg >= 128);

  const [sr, , sb] = computeWarmBalance(180, 130, 100, 0.8, 1);
  const [ur, , ub] = computeWarmBalance(180, 130, 100, 0.8, 0);
  assert.ok(Math.abs(sr - 180) <= Math.abs(ur - 180));
  assert.ok(Math.abs(sb - 100) <= Math.abs(ub - 100));
});

test('applyNaturalVibrance lifts muted colors more than skin tones', () => {
  const [rSky, gSky, bSky] = applyNaturalVibrance(110, 135, 165, 0.8, 0);
  const satGainSky = Math.max(rSky, gSky, bSky) - Math.min(rSky, gSky, bSky) - (165 - 110);

  const [rSkin, gSkin, bSkin] = applyNaturalVibrance(195, 145, 115, 0.8, 1);
  const satGainSkin = Math.max(rSkin, gSkin, bSkin) - Math.min(rSkin, gSkin, bSkin) - (195 - 115);

  assert.ok(satGainSky > 0);
  assert.ok(satGainSkin < satGainSky);
});

test('softClipSharpenDelta ignores micro noise and clamps strong halos', () => {
  assert.equal(softClipSharpenDelta(1.5, 3, 24), 0);
  assert.equal(softClipSharpenDelta(-2, 3, 24), 0);
  const positive = softClipSharpenDelta(200, 3, 24);
  const negative = softClipSharpenDelta(-200, 3, 24);
  assert.ok(positive > 20 && positive <= 24);
  assert.ok(negative < -20 && negative >= -24);
});

test('blendChannel preserves exact original at 0 and full enhanced at 1', () => {
  assert.equal(blendChannel(80, 180, 0), 80);
  assert.equal(blendChannel(80, 180, 1), 180);
  assert.equal(blendChannel(80, 180, 0.5), 130);
});

test('formatDimensions formats cleanly with multiplication symbol', () => {
  assert.equal(formatDimensions(1920, 1080), '1920 × 1080');
});
