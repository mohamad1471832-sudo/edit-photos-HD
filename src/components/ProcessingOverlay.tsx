import React from 'react';
import { formatDimensions } from '../engine/imageMath';
import type { ImageDimensions, ProcessingProgress, ScaleFactor } from '../types/enhancer';

interface ProcessingOverlayProps {
  progress: ProcessingProgress;
  sourceDims: ImageDimensions | null;
  targetScale: ScaleFactor;
  onCancel: () => void;
}

export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({
  progress,
  sourceDims,
  targetScale,
  onCancel,
}) => {
  const clampedPercent = Math.max(2, Math.min(100, Math.round(progress.percent)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="processing-title"
      className="fixed inset-0 z-50 bg-[#0B0B0D]/80 backdrop-blur-md flex items-center justify-center p-5"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#16161A] border border-[#282830] p-6 shadow-2xl space-y-5">
        <div className="space-y-1.5 text-center">
          <h2 id="processing-title" className="text-base font-semibold text-[#F5F5F7]">
            جارٍ تحسين الصورة على جهازك
          </h2>
          <p className="text-xs text-[#A1A1AA] min-h-[1.25rem]">
            {progress.stageLabel}
          </p>
        </div>

        <div className="space-y-2.5">
          <div
            role="progressbar"
            aria-valuenow={clampedPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="تقدم معالجة الصورة"
            className="w-full h-2.5 rounded-full bg-[#24242A] overflow-hidden"
          >
            <div
              className="h-full bg-[#E0B46C] rounded-full transition-transform duration-150 origin-right"
              style={{ transform: `scaleX(${clampedPercent / 100})` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#90909A]">
            <span className="font-mono tabular-nums text-[#F5F5F7] font-medium">
              {clampedPercent}%
            </span>
            {sourceDims && (
              <span className="font-mono tabular-nums" dir="ltr">
                {formatDimensions(sourceDims.width, sourceDims.height)} → {targetScale}x
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="w-full min-h-[44px] rounded-xl bg-[#202026] hover:bg-[#292930] text-sm font-medium text-[#D4D4DB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
        >
          إلغاء
        </button>
      </div>
    </div>
  );
};
