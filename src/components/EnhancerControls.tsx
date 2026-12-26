import React, { useState } from 'react';
import {
  Download,
  RefreshCw,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  SunMedium,
} from 'lucide-react';
import { formatDimensions } from '../engine/imageMath';
import type {
  EnhancementSettings,
  ExportFormat,
  ProcessedResult,
  ProcessingProfile,
  ScaleFactor,
} from '../types/enhancer';
import { ControlSlider } from './ControlSlider';

interface EnhancerControlsProps {
  settings: EnhancementSettings;
  result: ProcessedResult | null;
  hasPendingChanges: boolean;
  isProcessing: boolean;
  exportFormat: ExportFormat;
  isExporting: boolean;
  onExportFormatChange: (format: ExportFormat) => void;
  onChangeSetting: <K extends keyof EnhancementSettings>(
    key: K,
    value: EnhancementSettings[K]
  ) => void;
  onScaleSelect: (scale: ScaleFactor) => void;
  onProfileSelect: (profile: ProcessingProfile) => void;
  onReapply: () => void;
  onResetDefaults: () => void;
  onDownload: () => void;
  onShare: () => void;
}

type InspectorTab = 'enhance' | 'tone' | 'export';

export const EnhancerControls: React.FC<EnhancerControlsProps> = ({
  settings,
  result,
  hasPendingChanges,
  isProcessing,
  exportFormat,
  isExporting,
  onExportFormatChange,
  onChangeSetting,
  onScaleSelect,
  onProfileSelect,
  onReapply,
  onResetDefaults,
  onDownload,
  onShare,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('enhance');

  return (
    <aside
      aria-label="أدوات تحسين الصورة"
      className="w-full lg:w-[348px] xl:w-[372px] shrink-0 bg-[#141418] border-t lg:border-t-0 lg:border-r border-[#24242A] flex flex-col lg:h-full lg:rounded-2xl lg:border lg:overflow-hidden"
    >
      {/* Always-accessible Strength slider in thumb reach */}
      <div className="px-4 pt-3 pb-2.5 lg:pt-4 lg:pb-3 border-b border-[#222228]">
        <ControlSlider
          id="strength-slider"
          label="قوة التأثير"
          value={settings.strength}
          accent
          hint="مزج فوري مع الأصل دون تعديل الصورة الأصلية"
          onChange={(val) => onChangeSetting('strength', val)}
        />
      </div>

      {/* Mobile-only compact segmented tabs (on desktop all sections remain visible) */}
      <div
        role="tablist"
        aria-label="أقسام التعديل"
        className="lg:hidden grid grid-cols-3 gap-1 px-3 py-2 border-b border-[#222228] bg-[#111115]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'enhance'}
          onClick={() => setActiveTab('enhance')}
          className={`min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'enhance'
              ? 'bg-[#222229] text-[#F5F5F7]'
              : 'text-[#8E8E98] hover:text-[#D4D4DB]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>الدقة</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tone'}
          onClick={() => setActiveTab('tone')}
          className={`min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'tone'
              ? 'bg-[#222229] text-[#F5F5F7]'
              : 'text-[#8E8E98] hover:text-[#D4D4DB]'
          }`}
        >
          <SunMedium className="w-3.5 h-3.5" aria-hidden="true" />
          <span>الألوان</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'export'}
          onClick={() => setActiveTab('export')}
          className={`min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'export'
              ? 'bg-[#222229] text-[#F5F5F7]'
              : 'text-[#8E8E98] hover:text-[#D4D4DB]'
          }`}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>حفظ</span>
        </button>
      </div>

      {/* Scrollable settings body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 lg:py-3.5 lg:space-y-4">
        {/* Section 1: Upscale & Profile & Denoise/Sharpness */}
        <section
          className={`space-y-3 ${activeTab === 'enhance' ? 'block' : 'hidden lg:block'}`}
        >
          {/* Scale selector 2x / 4x */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#E4E4EA]">رفع الدقة</span>
              {result?.cappedByMemory && (
                <span className="text-[11px] text-[#E0B46C]">
                  محدود لحماية ذاكرة الجهاز ({result.effectiveScale}x)
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#1C1C22]">
              {([2, 4] as ScaleFactor[]).map((factor) => {
                const active = settings.scale === factor;
                return (
                  <button
                    key={factor}
                    type="button"
                    onClick={() => onScaleSelect(factor)}
                    disabled={isProcessing}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold font-mono transition-colors ${
                      active
                        ? 'bg-[#F5F5F7] text-[#111113]'
                        : 'text-[#B4B4BE] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {factor}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Processing profile */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#E4E4EA] block">نمط التحسين</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#1C1C22]">
              <button
                type="button"
                onClick={() => onProfileSelect('natural_iphone')}
                disabled={isProcessing}
                className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.profile === 'natural_iphone'
                    ? 'bg-[#2C2C35] text-[#F5F5F7]'
                    : 'text-[#90909A] hover:text-[#E4E4EA]'
                }`}
              >
                طبيعي iPhone
              </button>
              <button
                type="button"
                onClick={() => onProfileSelect('ultra_detail')}
                disabled={isProcessing}
                className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.profile === 'ultra_detail'
                    ? 'bg-[#2C2C35] text-[#F5F5F7]'
                    : 'text-[#90909A] hover:text-[#E4E4EA]'
                }`}
              >
                تفاصيل فائقة
              </button>
            </div>
          </div>

          <ControlSlider
            id="denoise-slider"
            label="إزالة التشويش والضبابية"
            value={settings.denoise}
            onChange={(val) => onChangeSetting('denoise', val)}
          />

          <ControlSlider
            id="sharpness-slider"
            label="الحدة والتفاصيل"
            value={settings.sharpness}
            onChange={(val) => onChangeSetting('sharpness', val)}
          />
        </section>

        {/* Section 2: iPhone Natural Color & Smart HDR */}
        <section
          className={`space-y-3 lg:pt-3.5 lg:border-t lg:border-[#222228] ${
            activeTab === 'tone' ? 'block' : 'hidden lg:block'
          }`}
        >
          <ControlSlider
            id="hdr-slider"
            label="HDR خفيف وموازنة الظلال"
            value={settings.hdr}
            onChange={(val) => onChangeSetting('hdr', val)}
          />

          <ControlSlider
            id="warmth-slider"
            label="دفء الألوان الطبيعي"
            value={settings.warmth}
            onChange={(val) => onChangeSetting('warmth', val)}
          />

          {/* Natural skin protection toggle */}
          <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer select-none min-h-[44px]">
            <div className="space-y-0.5">
              <span className="text-xs sm:text-[13px] font-medium text-[#E4E4EA] block">
                حماية ملامح الوجه والبشرة
              </span>
              <span className="text-[11px] text-[#8E8E98] block">
                يمنع التنعيم المبالغ فيه ويحافظ على الملمس الطبيعي
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.skinProtection}
              onChange={(e) => onChangeSetting('skinProtection', e.target.checked)}
              className="sr-only peer"
            />
            <span
              aria-hidden="true"
              className="relative w-11 h-6 rounded-full bg-[#2C2C34] peer-checked:bg-[#E0B46C] transition-colors shrink-0 after:content-[''] after:absolute after:top-0.5 after:right-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:-translate-x-5"
            />
          </label>
        </section>

        {/* Re-apply bar when sliders affecting pixels changed */}
        {hasPendingChanges && activeTab !== 'export' && (
          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onReapply}
              disabled={isProcessing}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#E0B46C] hover:bg-[#E8C17F] text-[#111113] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F7]"
            >
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>تطبيق التعديلات</span>
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              aria-label="إعادة الضبط الافتراضي"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#202027] hover:bg-[#2A2A33] text-[#D4D4DB] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Section 3: Full-Resolution Export & Share */}
        <section
          className={`space-y-4 lg:pt-4 lg:border-t lg:border-[#222228] ${
            activeTab === 'export' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#E4E4EA]">دقة الحفظ الكاملة</span>
            {result && (
              <span className="font-mono tabular-nums text-[#E0B46C]" dir="ltr">
                {formatDimensions(result.outputDims.width, result.outputDims.height)} px
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#1C1C22]">
            <button
              type="button"
              onClick={() => onExportFormatChange('png')}
              className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors ${
                exportFormat === 'png'
                  ? 'bg-[#2C2C35] text-[#F5F5F7]'
                  : 'text-[#90909A] hover:text-[#E4E4EA]'
              }`}
            >
              PNG دون فقدان
            </button>
            <button
              type="button"
              onClick={() => onExportFormatChange('jpeg')}
              className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors ${
                exportFormat === 'jpeg'
                  ? 'bg-[#2C2C35] text-[#F5F5F7]'
                  : 'text-[#90909A] hover:text-[#E4E4EA]'
              }`}
            >
              JPEG جودة 98%
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDownload}
              disabled={!result || isProcessing || isExporting}
              className="min-h-[46px] px-3 rounded-xl bg-[#F5F5F7] hover:bg-white disabled:opacity-45 text-[#111113] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isExporting ? 'جارٍ الحفظ...' : 'حفظ بأعلى جودة'}</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              disabled={!result || isProcessing || isExporting}
              className="min-h-[46px] px-3 rounded-xl bg-[#1F1F26] hover:bg-[#2A2A33] disabled:opacity-45 border border-[#303038] text-[#F5F5F7] text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>مشاركة</span>
            </button>
          </div>

          {!hasPendingChanges && (
            <button
              type="button"
              onClick={onResetDefaults}
              className="w-full min-h-[38px] rounded-lg text-xs text-[#8E8E98] hover:text-[#D4D4DB] flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إعادة الإعدادات الافتراضية</span>
            </button>
          )}
        </section>
      </div>
    </aside>
  );
};
