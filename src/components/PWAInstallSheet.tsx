import React from 'react';
import { PlusSquare, Share, X } from 'lucide-react';

interface PWAInstallSheetProps {
  open: boolean;
  onClose: () => void;
}

export const PWAInstallSheet: React.FC<PWAInstallSheetProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#16161A] border border-[#282830] p-6 pb-safe space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="ios-install-title" className="text-base font-semibold text-[#F5F5F7]">
              تثبيت وضوح على iPhone / iPad
            </h2>
            <p className="text-xs text-[#90909A]">
              يعمل كتطبيق كامل على الشاشة الرئيسية ودون إنترنت
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#222228] text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <ol className="space-y-3 text-xs text-[#D4D4DB] leading-relaxed">
          <li className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-[#22222A] text-[#E0B46C] flex items-center justify-center shrink-0">
              <Share className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>
              اضغط على زر <strong>المشاركة</strong> في شريط متصفح Safari.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-[#22222A] text-[#E0B46C] flex items-center justify-center shrink-0">
              <PlusSquare className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>
              اختر <strong>إضافة إلى الشاشة الرئيسية</strong> ثم اضغط <strong>إضافة</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#24242C] hover:bg-[#2E2E38] text-[#F5F5F7] text-sm font-medium transition-colors"
        >
          إغلاق
        </button>
      </div>
    </div>
  );
};
