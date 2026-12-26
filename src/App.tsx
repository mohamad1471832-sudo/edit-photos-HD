import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BeforeAfterViewport } from './components/BeforeAfterViewport';
import { EnhancerControls } from './components/EnhancerControls';
import { PrivacyDialog } from './components/PrivacyDialog';
import { ProcessingOverlay } from './components/ProcessingOverlay';
import { PWAInstallSheet } from './components/PWAInstallSheet';
import { StudioHeader } from './components/StudioHeader';
import { WelcomePicker } from './components/WelcomePicker';
import {
  exportResultBlob,
  loadImageElement,
  processImageOnDevice,
} from './engine/imageProcessor';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  EnhancementSettings,
  ExportFormat,
  ImageDimensions,
  ProcessedResult,
  ProcessingProfile,
  ProcessingProgress,
  SamplePhoto,
  ScaleFactor,
} from './types/enhancer';
import { DEFAULT_SETTINGS } from './types/enhancer';

export default function App() {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const runTokenRef = useRef(0);
  const objectUrlRef = useRef<string | null>(null);

  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('photo');
  const [sourceDims, setSourceDims] = useState<ImageDimensions | null>(null);

  const [settings, setSettings] = useState<EnhancementSettings>(DEFAULT_SETTINGS);
  const [result, setResult] = useState<ProcessedResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<ProcessingProgress>({
    percent: 0,
    stageLabel: '',
  });

  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [iosInstallOpen, setIosInstallOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const runEnhancement = useCallback(
    async (img: HTMLImageElement, nextSettings: EnhancementSettings) => {
      const token = ++runTokenRef.current;
      setIsProcessing(true);
      setProgress({ percent: 4, stageLabel: 'تحضير محرك المعالجة المحلي...' });

      try {
        const processed = await processImageOnDevice(img, nextSettings, (p) => {
          if (runTokenRef.current === token) {
            setProgress(p);
          }
        });

        if (runTokenRef.current === token) {
          setResult(processed);
          setIsProcessing(false);
        }
      } catch (err) {
        if (runTokenRef.current === token) {
          setIsProcessing(false);
          const msg =
            err instanceof Error
              ? err.message
              : 'حدث خطأ أثناء معالجة الصورة على الجهاز.';
          showToast(msg, 'error');
        }
      }
    },
    [showToast]
  );

  const loadFromSrc = useCallback(
    async (src: string, cleanName: string, isBlobUrl: boolean) => {
      try {
        const img = await loadImageElement(src);
        if (objectUrlRef.current && objectUrlRef.current !== src) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = isBlobUrl ? src : null;

        setSourceImage(img);
        setSourceName(cleanName);
        setSourceDims({
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        });
        setResult(null);
        await runEnhancement(img, settings);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'تعذر تحميل الصورة المختارة.';
        showToast(msg, 'error');
      }
    },
    [runEnhancement, settings, showToast]
  );

  const handleFilePicked = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).', 'error');
        return;
      }
      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'photo';
      const url = URL.createObjectURL(file);
      void loadFromSrc(url, baseName, true);
    },
    [loadFromSrc, showToast]
  );

  const handleSelectSample = useCallback(
    (sample: SamplePhoto) => {
      void loadFromSrc(sample.src, sample.id, false);
    },
    [loadFromSrc]
  );

  const handlePickGallery = () => {
    galleryInputRef.current?.click();
  };

  const handleCaptureCamera = () => {
    cameraInputRef.current?.click();
  };

  const handleCancelProcessing = () => {
    runTokenRef.current += 1;
    setIsProcessing(false);
    showToast('تم إلغاء المعالجة');
  };

  const handleChangeSetting = useCallback(
    <K extends keyof EnhancementSettings>(key: K, value: EnhancementSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleScaleSelect = useCallback(
    (scale: ScaleFactor) => {
      const next: EnhancementSettings = { ...settings, scale };
      setSettings(next);
      if (sourceImage) {
        void runEnhancement(sourceImage, next);
      }
    },
    [runEnhancement, settings, sourceImage]
  );

  const handleProfileSelect = useCallback(
    (profile: ProcessingProfile) => {
      const preset =
        profile === 'natural_iphone'
          ? { denoise: 36, sharpness: 46, hdr: 60, warmth: 42, skinProtection: true }
          : { denoise: 42, sharpness: 64, hdr: 54, warmth: 28, skinProtection: true };
      const next: EnhancementSettings = { ...settings, profile, ...preset };
      setSettings(next);
      if (sourceImage) {
        void runEnhancement(sourceImage, next);
      }
    },
    [runEnhancement, settings, sourceImage]
  );

  const handleReapply = useCallback(() => {
    if (!sourceImage) return;
    void runEnhancement(sourceImage, settings);
  }, [runEnhancement, settings, sourceImage]);

  const handleResetDefaults = useCallback(() => {
    const next = { ...DEFAULT_SETTINGS, scale: settings.scale };
    setSettings(next);
    if (sourceImage) {
      void runEnhancement(sourceImage, next);
    }
  }, [runEnhancement, settings.scale, sourceImage]);

  const hasPendingChanges = useMemo(() => {
    if (!result) return false;
    const b = result.baseSettings;
    return (
      b.scale !== settings.scale ||
      b.profile !== settings.profile ||
      b.denoise !== settings.denoise ||
      b.sharpness !== settings.sharpness ||
      b.hdr !== settings.hdr ||
      b.warmth !== settings.warmth ||
      b.skinProtection !== settings.skinProtection
    );
  }, [result, settings]);

  const buildOutputFileName = (format: ExportFormat, scale: number) =>
    `${sourceName}-wudooh-${scale}x.${format === 'png' ? 'png' : 'jpg'}`;

  const handleDownload = useCallback(async () => {
    if (!result) return;
    setIsExporting(true);
    try {
      const blob = await exportResultBlob(result, settings.strength, exportFormat);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = buildOutputFileName(exportFormat, result.effectiveScale);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('تم حفظ الصورة بأعلى دقة دون تصغير');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ الصورة.',
        'error'
      );
    } finally {
      setIsExporting(false);
    }
  }, [exportFormat, result, settings.strength, showToast, sourceName]);

  const handleShare = useCallback(async () => {
    if (!result) return;
    setIsExporting(true);
    try {
      const blob = await exportResultBlob(result, settings.strength, exportFormat);
      const fileName = buildOutputFileName(exportFormat, result.effectiveScale);
      const file = new File([blob], fileName, {
        type: exportFormat === 'png' ? 'image/png' : 'image/jpeg',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'صورة محسّنة عبر تطبيق وضوح',
        });
        showToast('تمت المشاركة بنجاح');
      } else {
        // Fallback: save file directly if browser doesn't support native file sharing
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast('المتصفح لا يدعم المشاركة المباشرة، تم حفظ الملف بجودة عالية');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      showToast('تعذر مشاركة الصورة حالياً.', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [exportFormat, result, settings.strength, showToast, sourceName]);

  const handleInstallClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setIosInstallOpen(true);
    }
  };

  const showInstallButton = !isInstalled && (isInstallable || isIOS);

  return (
    <div
      data-state={isProcessing ? 'processing' : result ? 'editing' : 'welcome'}
      className="min-h-dvh flex flex-col bg-[#0F0F11] text-[#F5F5F7]"
    >
      {/* Hidden native inputs for Gallery & Camera capture */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
        aria-label="اختيار صورة من المعرض"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFilePicked}
        className="hidden"
        aria-label="التقاط صورة بالكاميرا"
      />

      <StudioHeader
        hasImage={Boolean(sourceImage && result)}
        isProcessing={isProcessing}
        showInstallButton={showInstallButton}
        onInstallClick={handleInstallClick}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onNewPhoto={handlePickGallery}
        onQuickSave={handleDownload}
      />

      {!sourceImage ? (
        <WelcomePicker
          onPickGallery={handlePickGallery}
          onCaptureCamera={handleCaptureCamera}
          onSelectSample={handleSelectSample}
          onOpenPrivacy={() => setPrivacyOpen(true)}
        />
      ) : (
        <main className="w-full max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-0 lg:gap-5 lg:p-4 lg:flex-none lg:h-[calc(100dvh-56px)] lg:overflow-hidden">
          {/* Interactive Before / After Pinch-Zoom Stage */}
          <div className="w-full lg:flex-1 flex flex-col min-w-0 lg:h-full">
            {result ? (
              <BeforeAfterViewport result={result} strength={settings.strength} />
            ) : (
              <div className="h-[44dvh] min-h-[290px] lg:h-[calc(100dvh-146px)] darkroom-stage lg:rounded-2xl lg:border lg:border-[#232329] flex items-center justify-center p-6">
                <p className="text-sm text-[#90909A]">جارٍ تحضير الصورة...</p>
              </div>
            )}
          </div>

          {/* Control Inspector (Side panel on desktop, thumb-friendly bottom drawer on mobile) */}
          <EnhancerControls
            settings={settings}
            result={result}
            hasPendingChanges={hasPendingChanges}
            isProcessing={isProcessing}
            exportFormat={exportFormat}
            isExporting={isExporting}
            onExportFormatChange={setExportFormat}
            onChangeSetting={handleChangeSetting}
            onScaleSelect={handleScaleSelect}
            onProfileSelect={handleProfileSelect}
            onReapply={handleReapply}
            onResetDefaults={handleResetDefaults}
            onDownload={handleDownload}
            onShare={handleShare}
          />
        </main>
      )}

      {isProcessing && (
        <ProcessingOverlay
          progress={progress}
          sourceDims={sourceDims}
          targetScale={settings.scale}
          onCancel={handleCancelProcessing}
        />
      )}

      <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <PWAInstallSheet open={iosInstallOpen} onClose={() => setIosInstallOpen(false)} />

      {/* Subtle offline notice — app keeps working 100% locally */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-40 px-3.5 py-2 rounded-xl bg-[#222228] border border-[#34343D] text-xs text-[#E4E4EA] shadow-lg"
        >
          وضع دون إنترنت · المعالجة المحلية تعمل بشكل طبيعي
        </div>
      )}

      {/* Non-blocking feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium shadow-2xl transition-opacity ${
            toast.tone === 'error'
              ? 'bg-[#3B1F22] border border-[#72333B] text-[#FDE8EA]'
              : 'bg-[#1D1D24] border border-[#34343E] text-[#F5F5F7]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
