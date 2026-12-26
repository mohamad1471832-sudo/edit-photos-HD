import type {
  EnhancementSettings,
  ExportFormat,
  ProcessedResult,
  ProcessingProgress,
} from '../types/enhancer';
import {
  applyNaturalVibrance,
  applySmartHdrTone,
  calculateOutputDimensions,
  catmullRomWeight,
  clampByte,
  computeWarmBalance,
  detectSkinProbability,
  softClipSharpenDelta,
} from './imageMath';

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Separable Catmull-Rom bicubic resampler operating on ImageData with
 * periodic UI yields so mobile browsers stay responsive and show real progress.
 */
async function resampleCatmullRom(
  srcData: ImageData,
  targetW: number,
  targetH: number,
  onSlice?: (fraction: number) => void
): Promise<ImageData> {
  const srcW = srcData.width;
  const srcH = srcData.height;
  const src = srcData.data;

  // Horizontal pass into Float32 buffer for zero banding
  const temp = new Float32Array(targetW * srcH * 4);
  const scaleX = srcW / targetW;

  const xIndices = new Int32Array(targetW * 4);
  const xWeights = new Float32Array(targetW * 4);
  for (let x = 0; x < targetW; x++) {
    const gx = (x + 0.5) * scaleX - 0.5;
    const base = Math.floor(gx);
    const frac = gx - base;
    let sum = 0;
    const offset = x * 4;
    for (let k = -1; k <= 2; k++) {
      const idx = Math.max(0, Math.min(srcW - 1, base + k));
      const w = catmullRomWeight(k - frac);
      xIndices[offset + k + 1] = idx * 4;
      xWeights[offset + k + 1] = w;
      sum += w;
    }
    const inv = sum !== 0 ? 1 / sum : 1;
    xWeights[offset] *= inv;
    xWeights[offset + 1] *= inv;
    xWeights[offset + 2] *= inv;
    xWeights[offset + 3] *= inv;
  }

  for (let y = 0; y < srcH; y++) {
    const rowSrc = y * srcW * 4;
    const rowDst = y * targetW * 4;
    for (let x = 0; x < targetW; x++) {
      const off = x * 4;
      const i0 = rowSrc + xIndices[off];
      const i1 = rowSrc + xIndices[off + 1];
      const i2 = rowSrc + xIndices[off + 2];
      const i3 = rowSrc + xIndices[off + 3];
      const w0 = xWeights[off];
      const w1 = xWeights[off + 1];
      const w2 = xWeights[off + 2];
      const w3 = xWeights[off + 3];

      const dstIdx = rowDst + off;
      temp[dstIdx] = src[i0] * w0 + src[i1] * w1 + src[i2] * w2 + src[i3] * w3;
      temp[dstIdx + 1] = src[i0 + 1] * w0 + src[i1 + 1] * w1 + src[i2 + 1] * w2 + src[i3 + 1] * w3;
      temp[dstIdx + 2] = src[i0 + 2] * w0 + src[i1 + 2] * w1 + src[i2 + 2] * w2 + src[i3 + 2] * w3;
      temp[dstIdx + 3] = 255;
    }
    if (y % 180 === 0 && y > 0) {
      onSlice?.((y / srcH) * 0.45);
      await yieldToBrowser();
    }
  }

  // Vertical pass into final Uint8Clamped ImageData
  const out = new ImageData(targetW, targetH);
  const dst = out.data;
  const scaleY = srcH / targetH;
  const rowStride = targetW * 4;

  for (let y = 0; y < targetH; y++) {
    const gy = (y + 0.5) * scaleY - 0.5;
    const base = Math.floor(gy);
    const frac = gy - base;

    const r0 = Math.max(0, Math.min(srcH - 1, base - 1)) * rowStride;
    const r1 = Math.max(0, Math.min(srcH - 1, base)) * rowStride;
    const r2 = Math.max(0, Math.min(srcH - 1, base + 1)) * rowStride;
    const r3 = Math.max(0, Math.min(srcH - 1, base + 2)) * rowStride;

    let w0 = catmullRomWeight(-1 - frac);
    let w1 = catmullRomWeight(0 - frac);
    let w2 = catmullRomWeight(1 - frac);
    let w3 = catmullRomWeight(2 - frac);
    const inv = 1 / (w0 + w1 + w2 + w3 || 1);
    w0 *= inv;
    w1 *= inv;
    w2 *= inv;
    w3 *= inv;

    const rowDst = y * rowStride;
    for (let x = 0; x < rowStride; x += 4) {
      dst[rowDst + x] = clampByte(
        temp[r0 + x] * w0 + temp[r1 + x] * w1 + temp[r2 + x] * w2 + temp[r3 + x] * w3
      );
      dst[rowDst + x + 1] = clampByte(
        temp[r0 + x + 1] * w0 +
          temp[r1 + x + 1] * w1 +
          temp[r2 + x + 1] * w2 +
          temp[r3 + x + 1] * w3
      );
      dst[rowDst + x + 2] = clampByte(
        temp[r0 + x + 2] * w0 +
          temp[r1 + x + 2] * w1 +
          temp[r2 + x + 2] * w2 +
          temp[r3 + x + 2] * w3
      );
      dst[rowDst + x + 3] = 255;
    }

    if (y % 200 === 0 && y > 0) {
      onSlice?.(0.45 + (y / targetH) * 0.55);
      await yieldToBrowser();
    }
  }

  return out;
}

/**
 * Fast edge-preserving bilateral denoise operating on the source image before
 * upscaling so sensor grain never gets amplified during 2x/4x super-resolution.
 * Preserves authentic skin texture when skinProtection is enabled.
 */
async function applyEdgePreservingDenoise(
  srcData: ImageData,
  amount: number,
  skinProtection: boolean,
  onProgress?: (fraction: number) => void
): Promise<ImageData> {
  if (amount <= 0) return srcData;

  const w = srcData.width;
  const h = srcData.height;
  const src = srcData.data;
  const out = new Uint8ClampedArray(src.length);

  // Sigma range controls edge preservation: moderate values remove noise
  // while refusing to smear hair, eyes, eyebrows, or stone edges.
  const strength = amount / 100;
  const sigmaColor = 10 + strength * 24;
  const invTwoSigmaSq = 1 / (2 * sigmaColor * sigmaColor);

  const spatialWeights = [
    0.45, 0.78, 0.45,
    0.78, 1.0,  0.78,
    0.45, 0.78, 0.45,
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const cr = src[idx];
      const cg = src[idx + 1];
      const cb = src[idx + 2];

      const skinMask = skinProtection ? detectSkinProbability(cr, cg, cb) : 0;
      // Preserve natural skin pores: reduce smoothing dramatically on skin
      const localStrength = strength * (1 - skinMask * 0.68);
      if (localStrength < 0.04) {
        out[idx] = cr;
        out[idx + 1] = cg;
        out[idx + 2] = cb;
        out[idx + 3] = 255;
        continue;
      }

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumW = 0;
      let kIdx = 0;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = Math.max(0, Math.min(h - 1, y + dy));
        const row = ny * w;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.max(0, Math.min(w - 1, x + dx));
          const nIdx = (row + nx) * 4;
          const nr = src[nIdx];
          const ng = src[nIdx + 1];
          const nb = src[nIdx + 2];

          const dr = nr - cr;
          const dg = ng - cg;
          const db = nb - cb;
          const distSq = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          const weight = spatialWeights[kIdx++] * Math.exp(-distSq * invTwoSigmaSq);

          sumR += nr * weight;
          sumG += ng * weight;
          sumB += nb * weight;
          sumW += weight;
        }
      }

      const invW = 1 / (sumW || 1);
      const fr = sumR * invW;
      const fg = sumG * invW;
      const fb = sumB * invW;

      out[idx] = clampByte(cr + (fr - cr) * localStrength);
      out[idx + 1] = clampByte(cg + (fg - cg) * localStrength);
      out[idx + 2] = clampByte(cb + (fb - cb) * localStrength);
      out[idx + 3] = 255;
    }

    if (y % 220 === 0 && y > 0) {
      onProgress?.(y / h);
      await yieldToBrowser();
    }
  }

  return new ImageData(out, w, h);
}

/**
 * Separable 3-tap box/gaussian luminance blur used for halo-free multi-scale
 * sharpening without destroying fine skin detail.
 */
function buildBlurLuminance(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const luma = new Float32Array(w * h);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  const temp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const xm1 = x > 0 ? x - 1 : 0;
      const xp1 = x + 1 < w ? x + 1 : w - 1;
      temp[row + x] = luma[row + xm1] * 0.25 + luma[row + x] * 0.5 + luma[row + xp1] * 0.25;
    }
  }

  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ym1 = (y > 0 ? y - 1 : 0) * w;
    const y0 = y * w;
    const yp1 = (y + 1 < h ? y + 1 : h - 1) * w;
    for (let x = 0; x < w; x++) {
      out[y0 + x] = temp[ym1 + x] * 0.25 + temp[y0 + x] * 0.5 + temp[yp1 + x] * 0.25;
    }
  }

  return out;
}

/**
 * Full on-device photo enhancement pipeline.
 * Never mutates the original image element.
 */
export async function processImageOnDevice(
  sourceImg: HTMLImageElement,
  settings: EnhancementSettings,
  onProgress: (progress: ProcessingProgress) => void
): Promise<ProcessedResult> {
  const startedAt = performance.now();
  const srcW = sourceImg.naturalWidth || sourceImg.width;
  const srcH = sourceImg.naturalHeight || sourceImg.height;

  const plan = calculateOutputDimensions(srcW, srcH, settings.scale);

  onProgress({ percent: 6, stageLabel: 'تحليل أبعاد الصورة وتفاصيل الإضاءة...' });
  await yieldToBrowser();

  // Draw untouched source image to an offscreen canvas
  const srcCanvas = createCanvas(srcW, srcH);
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) {
    throw new Error('تعذر إنشاء مساحة المعالجة على هذا الجهاز.');
  }
  srcCtx.drawImage(sourceImg, 0, 0, srcW, srcH);
  const rawSourceData = srcCtx.getImageData(0, 0, srcW, srcH);

  // Build exact untouched upscaled reference canvas for Before/After comparison
  const originalUpscaledCanvas = createCanvas(plan.width, plan.height);
  const origCtx = originalUpscaledCanvas.getContext('2d');
  if (!origCtx) {
    throw new Error('تعذر تحضير نسخة المقارنة.');
  }
  origCtx.imageSmoothingEnabled = true;
  origCtx.imageSmoothingQuality = 'high';
  origCtx.drawImage(srcCanvas, 0, 0, plan.width, plan.height);

  // Stage 1: Edge-preserving denoise on native pixels before upscaling
  const effectiveDenoise =
    settings.profile === 'ultra_detail'
      ? Math.min(100, settings.denoise * 1.1)
      : settings.denoise;

  onProgress({ percent: 14, stageLabel: 'تقليل التشويش مع حماية ملامح الوجه...' });
  const denoisedData = await applyEdgePreservingDenoise(
    rawSourceData,
    effectiveDenoise,
    settings.skinProtection,
    (f) => onProgress({ percent: Math.round(14 + f * 20), stageLabel: 'تقليل التشويش مع حماية ملامح الوجه...' })
  );

  // Stage 2: High-precision upscaling (Catmull-Rom cubic, progressive 2-pass for ultra 4x)
  let upscaledData: ImageData;
  const shouldProgressive = settings.profile === 'ultra_detail' && settings.scale === 4 && plan.width > srcW * 2;

  if (shouldProgressive) {
    const midW = Math.min(plan.width, Math.round(srcW * 2));
    const midH = Math.min(plan.height, Math.round(srcH * 2));
    onProgress({ percent: 36, stageLabel: 'رفع الدقة — المرحلة الأولى (2x)...' });
    const midData = await resampleCatmullRom(denoisedData, midW, midH, (f) =>
      onProgress({ percent: Math.round(36 + f * 20), stageLabel: 'رفع الدقة — المرحلة الأولى (2x)...' })
    );
    onProgress({ percent: 56, stageLabel: 'رفع الدقة — المرحلة الثانية (4x)...' });
    upscaledData = await resampleCatmullRom(midData, plan.width, plan.height, (f) =>
      onProgress({ percent: Math.round(56 + f * 18), stageLabel: 'رفع الدقة — المرحلة الثانية (4x)...' })
    );
  } else {
    onProgress({
      percent: 36,
      stageLabel: `رفع الدقة بدقة عالية (${plan.effectiveScale}x)...`,
    });
    upscaledData = await resampleCatmullRom(denoisedData, plan.width, plan.height, (f) =>
      onProgress({
        percent: Math.round(36 + f * 38),
        stageLabel: `رفع الدقة بدقة عالية (${plan.effectiveScale}x)...`,
      })
    );
  }

  // Stage 3: Moderate halo-free sharpness & detail recovery
  onProgress({ percent: 76, stageLabel: 'استعادة الحدة والتفاصيل الدقيقة باعتدال...' });
  await yieldToBrowser();

  const pixels = upscaledData.data;
  const totalPixels = plan.width * plan.height;
  const blurredLuma = buildBlurLuminance(pixels, plan.width, plan.height);

  const sharpAmount =
    (settings.sharpness / 100) * (settings.profile === 'ultra_detail' ? 1.18 : 0.92);
  const hdrAmount = settings.hdr / 100;
  const warmAmount = settings.warmth / 100;
  const vibranceAmount = settings.profile === 'natural_iphone' ? hdrAmount * 0.42 + 0.14 : hdrAmount * 0.36 + 0.1;

  // Stage 4: iPhone-style Smart HDR tone mapping, warm natural colors & skin protection
  onProgress({ percent: 86, stageLabel: 'موازنة الإضاءة وألوان البشرة الطبيعية...' });
  await yieldToBrowser();

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    let r = pixels[p];
    let g = pixels[p + 1];
    let b = pixels[p + 2];

    const skinMask = settings.skinProtection ? detectSkinProbability(r, g, b) : 0;

    // Smart HDR luminance tone curve preserving hue ratios
    if (hdrAmount > 0.01) {
      const origLuma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (origLuma > 0.5) {
        const targetLuma = applySmartHdrTone(origLuma / 255, hdrAmount) * 255;
        // Blend softly so deep contrast remains photographic
        const gain = targetLuma / origLuma;
        // Clamp extreme gain in very dark noise shadows
        const safeGain = Math.min(1.65, Math.max(0.75, gain));
        r = clampByte(r * safeGain);
        g = clampByte(g * safeGain);
        b = clampByte(b * safeGain);
      }
    }

    // Subtle golden warm white balance with skin tone protection
    if (warmAmount > 0.01) {
      [r, g, b] = computeWarmBalance(r, g, b, warmAmount, skinMask);
    }

    // Natural vibrance boosting muted tones more than skin
    [r, g, b] = applyNaturalVibrance(r, g, b, vibranceAmount, skinMask);

    // Halo-free unsharp detail restoration (gentler on skin to preserve soft natural look)
    if (sharpAmount > 0.01) {
      const curLuma = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
      const rawDetail = (curLuma - blurredLuma[i]) * (1.25 + sharpAmount * 1.45);
      const skinSharpScale = 1 - skinMask * 0.42;
      const threshold = 1.6 + (1 - sharpAmount) * 1.4;
      const maxOvershoot = 14 + sharpAmount * 14;
      const delta = softClipSharpenDelta(rawDetail * skinSharpScale, threshold, maxOvershoot);
      r = clampByte(r + delta);
      g = clampByte(g + delta);
      b = clampByte(b + delta);
    }

    pixels[p] = r;
    pixels[p + 1] = g;
    pixels[p + 2] = b;
    pixels[p + 3] = 255;

    if (i > 0 && i % 420000 === 0) {
      onProgress({
        percent: Math.min(97, Math.round(86 + (i / totalPixels) * 11)),
        stageLabel: 'موازنة الإضاءة وألوان البشرة الطبيعية...',
      });
      await yieldToBrowser();
    }
  }

  const enhancedCanvas = createCanvas(plan.width, plan.height);
  const enhCtx = enhancedCanvas.getContext('2d');
  if (!enhCtx) {
    throw new Error('تعذر إخراج الصورة المحسّنة.');
  }
  enhCtx.putImageData(upscaledData, 0, 0);

  onProgress({ percent: 100, stageLabel: 'اكتمل التحسين بنجاح' });

  return {
    originalUpscaledCanvas,
    enhancedCanvas,
    sourceDims: { width: srcW, height: srcH },
    outputDims: { width: plan.width, height: plan.height },
    cappedByMemory: plan.cappedByMemory,
    effectiveScale: plan.effectiveScale,
    durationMs: Math.round(performance.now() - startedAt),
    baseSettings: {
      scale: settings.scale,
      profile: settings.profile,
      denoise: settings.denoise,
      sharpness: settings.sharpness,
      hdr: settings.hdr,
      warmth: settings.warmth,
      skinProtection: settings.skinProtection,
    },
  };
}

/**
 * Render final full-resolution export Blob blending originalUpscaledCanvas and
 * enhancedCanvas at the exact user strength (0-100) without downscaling.
 */
export async function exportResultBlob(
  result: ProcessedResult,
  strengthPercent: number,
  format: ExportFormat
): Promise<Blob> {
  const canvas = createCanvas(result.outputDims.width, result.outputDims.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تجهيز ملف الحفظ.');
  }

  ctx.globalAlpha = 1;
  ctx.drawImage(result.originalUpscaledCanvas, 0, 0);

  const alpha = Math.max(0, Math.min(1, strengthPercent / 100));
  if (alpha > 0) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(result.enhancedCanvas, 0, 0);
  }
  ctx.globalAlpha = 1;

  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
  const quality = format === 'jpeg' ? 0.98 : undefined;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('تعذر حفظ الصورة بهذه الصيغة على الجهاز.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Helper to load any URL/ObjectURL cleanly into an HTMLImageElement.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة ملف الصورة. تأكد من أنها صيغة صورة مدعومة.'));
    img.src = src;
  });
}
