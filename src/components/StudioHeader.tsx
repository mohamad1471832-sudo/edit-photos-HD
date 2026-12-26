import React from 'react';
import { Download, ImagePlus, ShieldCheck } from 'lucide-react';

interface StudioHeaderProps {
  hasImage: boolean;
  isProcessing: boolean;
  showInstallButton: boolean;
  onInstallClick: () => void;
  onOpenPrivacy: () => void;
  onNewPhoto: () => void;
  onQuickSave: () => void;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  hasImage,
  isProcessing,
  showInstallButton,
  onInstallClick,
  onOpenPrivacy,
  onNewPhoto,
  onQuickSave,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0F0F11]/90 backdrop-blur-md border-b border-[#242429] px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Zone 1: Single-line brand wordmark */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className="w-7 h-7 rounded-lg bg-[#1A1A1F] border border-[#2C2C33] flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <span className="w-3.5 h-3.5 rounded-full border-2 border-[#F5F5F7] relative overflow-hidden">
            <span className="absolute inset-y-0 left-0 w-1/2 bg-[#E0B46C]" />
          </span>
        </span>
        <span className="text-lg font-bold tracking-tight text-[#F5F5F7] whitespace-nowrap shrink-0">
          وضوح
        </span>
      </div>

      {/* Zone 2: Minimal functional actions (single-line text links on desktop) */}
      <nav aria-label="أدوات التطبيق" className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="min-h-[40px] px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-medium text-[#B4B4BE] hover:text-[#F5F5F7] hover:bg-[#1C1C21] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          aria-label="معلومات الخصوصية ومحرك المعالجة"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">على الجهاز</span>
        </button>

        {showInstallButton && (
          <button
            type="button"
            onClick={onInstallClick}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-medium text-[#E0B46C] hover:bg-[#E0B46C]/10 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          >
            <span>تثبيت التطبيق</span>
          </button>
        )}

        {hasImage && (
          <button
            type="button"
            onClick={onNewPhoto}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-medium text-[#B4B4BE] hover:text-[#F5F5F7] hover:bg-[#1C1C21] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          >
            <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">صورة جديدة</span>
          </button>
        )}
      </nav>

      {/* Zone 3: Primary contextual action */}
      <div className="flex items-center shrink-0">
        {hasImage ? (
          <button
            key="header-save"
            type="button"
            onClick={onQuickSave}
            disabled={isProcessing}
            className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-[#E0B46C] hover:bg-[#E8C17F] disabled:opacity-45 disabled:pointer-events-none text-[#121214] text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F0F11]"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>حفظ</span>
          </button>
        ) : (
          <button
            key="header-pick"
            type="button"
            onClick={onNewPhoto}
            className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-[#F5F5F7] hover:bg-white text-[#121214] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
          >
            اختر صورة
          </button>
        )}
      </div>
    </header>
  );
};
