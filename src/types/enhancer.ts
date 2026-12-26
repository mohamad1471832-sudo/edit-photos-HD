export type ScaleFactor = 2 | 4;

export type ProcessingProfile = 'natural_iphone' | 'ultra_detail';

export type ExportFormat = 'png' | 'jpeg';

export interface EnhancementSettings {
  scale: ScaleFactor;
  profile: ProcessingProfile;
  /** Overall blend strength between original upscaled and enhanced (0 to 100). */
  strength: number;
  /** Edge-preserving noise reduction (0 to 100). */
  denoise: number;
  /** Moderate halo-free sharpness & micro-detail (0 to 100). */
  sharpness: number;
  /** Smart HDR shadow recovery & highlight balance (0 to 100). */
  hdr: number;
  /** Subtle iPhone-like warm natural color shift (0 to 100). */
  warmth: number;
  /** Lock natural skin texture & tone to avoid plastic smoothing. */
  skinProtection: boolean;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface OutputDimensionPlan {
  width: number;
  height: number;
  effectiveScale: number;
  cappedByMemory: boolean;
}

export interface ProcessingProgress {
  percent: number;
  stageLabel: string;
}

export interface ProcessedResult {
  /** Data URL of the upscaled untouched original (for exact pixel-aligned before/after comparison). */
  originalUpscaledCanvas: HTMLCanvasElement;
  /** Data URL / Canvas of the fully enhanced output (strength = 100). */
  enhancedCanvas: HTMLCanvasElement;
  /** Source untouched original image dimensions. */
  sourceDims: ImageDimensions;
  /** Final output pixel dimensions. */
  outputDims: ImageDimensions;
  /** Whether the browser memory limit capped the max dimension. */
  cappedByMemory: boolean;
  /** Effective scale factor achieved. */
  effectiveScale: number;
  /** Processing duration in milliseconds. */
  durationMs: number;
  /** Settings used to generate this base processed pass. */
  baseSettings: {
    scale: ScaleFactor;
    profile: ProcessingProfile;
    denoise: number;
    sharpness: number;
    hdr: number;
    warmth: number;
    skinProtection: boolean;
  };
}

export interface SamplePhoto {
  id: string;
  title: string;
  category: string;
  src: string;
  note: string;
}

export const DEFAULT_SETTINGS: EnhancementSettings = {
  scale: 2,
  profile: 'natural_iphone',
  strength: 82,
  denoise: 36,
  sharpness: 46,
  hdr: 60,
  warmth: 42,
  skinProtection: true,
};
