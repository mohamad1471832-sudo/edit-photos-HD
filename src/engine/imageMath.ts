import type { OutputDimensionPlan, ScaleFactor } from '../types/enhancer';

/**
 * Maximum safe canvas dimension on mobile/desktop browsers so 4x upscaling
 * never triggers out-of-memory tab crashes while preserving full detail.
 */
export const MAX_SAFE_DIMENSION = 3600;

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Compute non-destructive output dimensions preserving exact aspect ratio.
 * Only caps when exceeding MAX_SAFE_DIMENSION for browser memory stability.
 */
export function calculateOutputDimensions(
  sourceWidth: number,
  sourceHeight: number,
  scale: ScaleFactor,
  maxDimension: number = MAX_SAFE_DIMENSION
): OutputDimensionPlan {
  const safeW = Math.max(1, Math.round(sourceWidth));
  const safeH = Math.max(1, Math.round(sourceHeight));
  const targetW = safeW * scale;
  const targetH = safeH * scale;
  const longest = Math.max(targetW, targetH);

  if (longest <= maxDimension) {
    return {
      width: targetW,
      height: targetH,
      effectiveScale: scale,
      cappedByMemory: false,
    };
  }

  const ratio = maxDimension / longest;
  const width = Math.max(safeW, Math.round(targetW * ratio));
  const height = Math.max(safeH, Math.round(targetH * ratio));
  const effectiveScale = Number((width / safeW).toFixed(2));

  return {
    width,
    height,
    effectiveScale,
    cappedByMemory: true,
  };
}

/**
 * Catmull-Rom cubic interpolation kernel (a = -0.5).
 * Produces crisp edges with significantly less blur than bilinear scaling
 * and lower ringing than overly aggressive Lanczos kernels.
 */
export function catmullRomWeight(t: number): number {
  const x = Math.abs(t);
  if (x <= 1) {
    return 1.5 * x * x * x - 2.5 * x * x + 1;
  }
  if (x < 2) {
    return -0.5 * x * x * x + 2.5 * x * x - 4 * x + 2;
  }
  return 0;
}

/**
 * Estimate probability [0..1] that a pixel represents natural human skin tone
 * using a YCbCr chromaticity envelope. Used to preserve pores/texture and
 * prevent waxy over-smoothing or unnatural orange shifts on faces.
 */
export function detectSkinProbability(r: number, g: number, b: number): number {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 38 || y > 246) return 0;

  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  // Classic soft skin cluster in YCbCr centered around (Cb=104, Cr=152)
  const dCb = (cb - 104) / 21;
  const dCr = (cr - 152) / 20;
  const distSq = dCb * dCb + dCr * dCr;

  if (distSq >= 2.25) return 0;

  // Require mild luminance dominance of R over B to avoid warm grays/walls
  if (r < g - 8 || r < b + 12) return 0;

  return clampUnit(Math.exp(-distSq * 0.95));
}

/**
 * iPhone-like Smart HDR tone curve in normalized [0..1] luminance.
 * Gently lifts deep shadows, softly rolls off bright highlights, and applies
 * a restrained natural S-curve without looking fake or over-processed.
 */
export function applySmartHdrTone(normalizedLuma: number, amount: number): number {
  const l = clampUnit(normalizedLuma);
  const a = clampUnit(amount);
  if (a === 0) return l;

  // Gentle shadow recovery peaking in deep-to-lower midtones
  const shadowLift = Math.pow(1 - l, 2.35) * l * 0.56 * a;

  // Soft highlight compression preventing harsh clipped skies/lights
  const highlightRoll = Math.pow(l, 2.2) * (1 - l) * 0.28 * a;

  // Subtle natural midtone contrast (S-curve)
  const sCurveDelta = (l - 0.5) * (1 - Math.abs(l - 0.5) * 2) * 0.22 * a;

  return clampUnit(l + shadowLift - highlightRoll + sCurveDelta);
}

/**
 * Apply subtle golden warm white-balance shift inspired by natural iPhone color
 * rendering. Strongly moderates warmth on detected skin tones so portraits
 * remain lifelike rather than orange.
 */
export function computeWarmBalance(
  r: number,
  g: number,
  b: number,
  warmth: number,
  skinMask: number
): [number, number, number] {
  const w = clampUnit(warmth);
  if (w === 0) return [r, g, b];

  const effectiveWarmth = w * (1 - skinMask * 0.62);
  // Subtle natural sunlit warmth: slightly richer red/amber, barely cooler deep blue
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Emphasize warmth in midtones/highlights, keep deep shadows clean/neutral
  const toneGate = 0.35 + 0.65 * Math.sin(luma * Math.PI);

  const shift = effectiveWarmth * toneGate;
  const nr = clampByte(r + shift * 8.5);
  const ng = clampByte(g + shift * 3.0);
  const nb = clampByte(b - shift * 6.5);
  return [nr, ng, nb];
}

/**
 * Natural vibrance boost: enhances muted colors (sky, foliage, stone) more
 * than already-saturated pixels and strongly damps boost on skin tones.
 */
export function applyNaturalVibrance(
  r: number,
  g: number,
  b: number,
  vibrance: number,
  skinMask: number
): [number, number, number] {
  const v = clampUnit(vibrance);
  if (v === 0) return [r, g, b];

  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
  const avg = (r + g + b) / 3;

  // Boost muted colors gently while avoiding neon oversaturation or orange skin
  const boost = v * (1 - sat * 0.72) * (1 - skinMask * 0.68) * 0.28;
  return [
    clampByte(r + (r - avg) * boost),
    clampByte(g + (g - avg) * boost),
    clampByte(b + (b - avg) * boost),
  ];
}

/**
 * Soft-clipping unsharp delta to eliminate white halo artifacts along strong
 * contrast edges (hair, rooflines, bright text).
 */
export function softClipSharpenDelta(delta: number, threshold: number, maxOvershoot: number): number {
  const absD = Math.abs(delta);
  if (absD <= threshold) return 0;
  const sign = delta < 0 ? -1 : 1;
  const excess = absD - threshold;
  const compressed = maxOvershoot * Math.tanh(excess / Math.max(1, maxOvershoot));
  return sign * compressed;
}

/**
 * Linear non-destructive blend between original pixel value and enhanced value.
 */
export function blendChannel(original: number, enhanced: number, strength: number): number {
  const s = clampUnit(strength);
  return clampByte(original + (enhanced - original) * s);
}

/**
 * Format pixel dimensions cleanly for RTL Arabic UI with Latin tabular numerals.
 */
export function formatDimensions(width: number, height: number): string {
  return `${Math.round(width)} × ${Math.round(height)}`;
}
