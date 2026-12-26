import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Maximize2, MoveHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import { formatDimensions } from '../engine/imageMath';
import type { ProcessedResult } from '../types/enhancer';

interface BeforeAfterViewportProps {
  result: ProcessedResult;
  strength: number;
}

interface Point {
  x: number;
  y: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export const BeforeAfterViewport: React.FC<BeforeAfterViewportProps> = ({
  result,
  strength,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const origCanvasRef = useRef<HTMLCanvasElement>(null);
  const enhCanvasRef = useRef<HTMLCanvasElement>(null);

  // Percentage from physical left edge (0 = all enhanced, 100 = all original)
  const [splitPct, setSplitPct] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);

  // Active pointers for two-finger pinch zoom & one-finger pan
  const activePointers = useRef<Map<number, Point>>(new Map());
  const draggingSplit = useRef(false);
  const lastPinchDist = useRef<number | null>(null);
  const lastPanMid = useRef<Point | null>(null);
  const lastTapTime = useRef(0);

  // Copy processed offscreen canvases into the visible stacked display canvases
  useEffect(() => {
    const origTarget = origCanvasRef.current;
    const enhTarget = enhCanvasRef.current;
    if (!origTarget || !enhTarget) return;

    origTarget.width = result.outputDims.width;
    origTarget.height = result.outputDims.height;
    const oCtx = origTarget.getContext('2d');
    oCtx?.drawImage(result.originalUpscaledCanvas, 0, 0);

    enhTarget.width = result.outputDims.width;
    enhTarget.height = result.outputDims.height;
    const eCtx = enhTarget.getContext('2d');
    eCtx?.drawImage(result.enhancedCanvas, 0, 0);

    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSplitPct(50);
  }, [result]);

  const clampPan = useCallback((nextPan: Point, nextZoom: number): Point => {
    const el = stageRef.current;
    if (!el || nextZoom <= 1.01) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const maxOffsetX = (rect.width * (nextZoom - 1)) / 2;
    const maxOffsetY = (rect.height * (nextZoom - 1)) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextPan.x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextPan.y)),
    };
  }, []);

  const updateZoom = useCallback(
    (targetZoom: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(targetZoom.toFixed(2))));
      setZoom(clamped);
      setPan((prev) => clampPan(prev, clamped));
    },
    [clampPan]
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(2, Math.min(98, pct)));
  }, []);

  const handleDividerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    draggingSplit.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleDividerPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingSplit.current) return;
    e.stopPropagation();
    updateSplitFromClientX(e.clientX);
  };

  const handleDividerPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingSplit.current) return;
    e.stopPropagation();
    draggingSplit.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSplit.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 1) {
      lastPanMid.current = { x: e.clientX, y: e.clientY };
      lastPinchDist.current = null;

      // Double-tap / double-click zoom toggle
      const now = Date.now();
      if (now - lastTapTime.current < 260) {
        updateZoom(zoom > 1.2 ? 1 : 2.5);
        lastTapTime.current = 0;
      } else {
        lastTapTime.current = now;
      }
    } else if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      lastPinchDist.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      lastPanMid.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };

      if (lastPinchDist.current && lastPinchDist.current > 0) {
        const scaleRatio = dist / lastPinchDist.current;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * scaleRatio));
        setZoom(nextZoom);

        if (lastPanMid.current) {
          const dx = mid.x - lastPanMid.current.x;
          const dy = mid.y - lastPanMid.current.y;
          setPan((prev) => clampPan({ x: prev.x + dx, y: prev.y + dy }, nextZoom));
        }
      }

      lastPinchDist.current = dist;
      lastPanMid.current = mid;
    } else if (activePointers.current.size === 1 && zoom > 1.01 && lastPanMid.current) {
      const dx = e.clientX - lastPanMid.current.x;
      const dy = e.clientY - lastPanMid.current.y;
      setPan((prev) => clampPan({ x: prev.x + dx, y: prev.y + dy }, zoom));
      lastPanMid.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2) {
      lastPinchDist.current = null;
    }
    if (activePointers.current.size === 1) {
      const remaining = Array.from(activePointers.current.values())[0];
      lastPanMid.current = remaining;
    } else if (activePointers.current.size === 0) {
      lastPanMid.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.16 : 0.86;
    updateZoom(zoom * factor);
  };

  const effectiveStrength = isPeekingOriginal ? 0 : Math.max(0, Math.min(1, strength / 100));

  return (
    <div className="flex flex-col w-full lg:h-full min-h-0">
      {/* Main interactive darkroom stage (dir="ltr" strictly for exact physical split coords) */}
      <div
        ref={stageRef}
        dir="ltr"
        data-testid="comparison-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onWheel={handleWheel}
        className="relative w-full h-[44dvh] min-h-[290px] max-h-[380px] lg:h-[calc(100dvh-146px)] lg:max-h-none overflow-hidden darkroom-stage select-none touch-none rounded-none lg:rounded-2xl lg:border lg:border-[#232329]"
      >
        {/* Synchronized zoom/pan frame keeping Before & After 100% pixel-aligned */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-transform duration-75 will-change-transform"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {/* Base layer: Original upscaled untouched */}
          <canvas
            ref={origCanvasRef}
            data-testid="original-canvas"
            className="max-w-full max-h-full w-auto h-auto object-contain block pointer-events-none"
          />

          {/* Clipped overlay layer: Enhanced image blended over original */}
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{
              clipPath: isPeekingOriginal ? 'inset(0 100% 0 0)' : `inset(0 0 0 ${splitPct}%)`,
            }}
          >
            {/* Copy original under enhanced inside clipped region so strength < 100 blends smoothly */}
            <canvas
              ref={enhCanvasRef}
              data-testid="enhanced-canvas"
              className="max-w-full max-h-full w-auto h-auto object-contain block"
              style={{ opacity: effectiveStrength }}
            />
          </div>
        </div>

        {/* Crisp split divider handle spanning viewport */}
        {!isPeekingOriginal && (
          <div
            className="absolute inset-y-0 z-20 pointer-events-none"
            style={{ left: `${splitPct}%` }}
          >
            <div className="w-[2px] h-full bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.65)] -translate-x-1/2" />
            <button
              type="button"
              role="slider"
              aria-label="شريط المقارنة بين قبل وبعد"
              aria-valuemin={2}
              aria-valuemax={98}
              aria-valuenow={Math.round(splitPct)}
              onPointerDown={handleDividerPointerDown}
              onPointerMove={handleDividerPointerMove}
              onPointerUp={handleDividerPointerUp}
              onPointerCancel={handleDividerPointerUp}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(2, p - 4));
                if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(98, p + 4));
              }}
              className="pointer-events-auto absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 rounded-full bg-[#121215]/90 backdrop-blur-md border-2 border-white/90 text-white shadow-[0_4px_18px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-ew-resize active:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Quiet corner labels over dark gradient scrim */}
        <span
          className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-sm text-xs font-medium text-white/90 pointer-events-none"
          aria-hidden="true"
        >
          قبل
        </span>
        <span
          className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-sm text-xs font-medium text-[#E0B46C] pointer-events-none"
          aria-hidden="true"
        >
          {isPeekingOriginal ? 'الأصل' : 'بعد'}
        </span>

        {/* Bottom inline status meta (no pills/boxes) */}
        <div
          dir="rtl"
          className="absolute bottom-2.5 inset-x-3 z-10 flex items-center justify-between text-[11px] text-white/80 pointer-events-none"
        >
          <span className="px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm font-mono tabular-nums" dir="ltr">
            {formatDimensions(result.sourceDims.width, result.sourceDims.height)} →{' '}
            {formatDimensions(result.outputDims.width, result.outputDims.height)}
          </span>
          <span className="hidden sm:inline px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm">
            اسحب للمقارنة · كبّر بإصبعين أو العجلة
          </span>
        </div>
      </div>

      {/* Compact zoom & peek toolbar directly beneath the stage */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#141418] border-b lg:border-b-0 lg:bg-transparent lg:px-1 lg:pt-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateZoom(zoom - 0.5)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="تصغير الصورة"
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[#1E1E24] disabled:opacity-35 text-[#D4D4DB] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => updateZoom(zoom > 1.2 ? 1 : 2)}
            className="min-h-[40px] px-2.5 rounded-lg hover:bg-[#1E1E24] text-xs font-mono tabular-nums text-[#F5F5F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            aria-label="تبديل مستوى التكبير"
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            type="button"
            onClick={() => updateZoom(zoom + 0.5)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="تكبير الصورة"
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[#1E1E24] disabled:opacity-35 text-[#D4D4DB] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>

          {zoom > 1.05 && (
            <button
              type="button"
              onClick={resetView}
              className="min-h-[40px] px-2.5 rounded-lg hover:bg-[#1E1E24] text-xs text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ملاءمة</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onPointerDown={() => setIsPeekingOriginal(true)}
          onPointerUp={() => setIsPeekingOriginal(false)}
          onPointerLeave={() => setIsPeekingOriginal(false)}
          onClick={() => setIsPeekingOriginal((v) => !v)}
          aria-pressed={isPeekingOriginal}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C] ${
            isPeekingOriginal
              ? 'bg-[#E0B46C] text-[#111113]'
              : 'bg-[#1D1D23] hover:bg-[#26262E] text-[#E4E4EA]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isPeekingOriginal ? 'يعرض الأصل' : 'عرض الأصل'}</span>
        </button>
      </div>
    </div>
  );
};
