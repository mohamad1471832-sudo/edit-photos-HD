import React from 'react';
import { Camera, ImagePlus, ShieldCheck } from 'lucide-react';
import { SAMPLE_PHOTOS } from '../data/samples';
import type { SamplePhoto } from '../types/enhancer';

interface WelcomePickerProps {
  onPickGallery: () => void;
  onCaptureCamera: () => void;
  onSelectSample: (sample: SamplePhoto) => void;
  onOpenPrivacy: () => void;
}

export const WelcomePicker: React.FC<WelcomePickerProps> = ({
  onPickGallery,
  onCaptureCamera,
  onSelectSample,
  onOpenPrivacy,
}) => {
  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14 flex flex-col justify-between gap-10">
      {/* Upper hero split: clean typography & direct actions on right, visual sample grid on left (RTL) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-5 flex flex-col items-start gap-6">
          <div className="space-y-3">
            <p className="text-xs sm:text-sm font-medium text-[#E0B46C]">
              معالجة محلية خاصة على جهازك
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.22] tracking-tight text-[#F5F5F7] [text-wrap:balance]">
              تحسين صورك بدقة عالية وألوان طبيعية
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#A1A1AA] max-w-md">
              ارفع الدقة 2x أو 4x، قلّل التشويش، ووازن الإضاءة بلمسة دافئة قريبة من تصوير iPhone دون تغيير ملامح الوجه أو تعديل الصورة الأصلية.
            </p>
          </div>

          {/* Primary touch-friendly action buttons */}
          <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onPickGallery}
              className="min-h-[52px] px-6 rounded-2xl bg-[#E0B46C] hover:bg-[#E8C17F] active:scale-[0.985] text-[#111113] text-sm sm:text-base font-semibold transition-all flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F0F11]"
            >
              <ImagePlus className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>اختيار من المعرض</span>
            </button>

            <button
              type="button"
              onClick={onCaptureCamera}
              className="min-h-[52px] px-6 rounded-2xl bg-[#1A1A1F] hover:bg-[#232329] active:scale-[0.985] border border-[#2C2C33] text-[#F5F5F7] text-sm sm:text-base font-medium transition-all flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
            >
              <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>التقاط بالكاميرا</span>
            </button>
          </div>

          {/* Quiet privacy disclosure line */}
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="text-right text-xs text-[#8E8E98] hover:text-[#D4D4DB] transition-colors flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C] rounded-md py-1"
          >
            <ShieldCheck className="w-4 h-4 text-[#E0B46C] shrink-0" aria-hidden="true" />
            <span>لا تُرفع صورك إلى أي خادم · تعرف على طريقة المعالجة</span>
          </button>
        </div>

        {/* Sample photo strip for immediate 1-tap tryout */}
        <section
          aria-labelledby="samples-heading"
          className="lg:col-span-7 flex flex-col gap-4"
        >
          <div className="flex items-baseline justify-between gap-4 border-b border-[#222227] pb-2.5">
            <h2 id="samples-heading" className="text-sm font-semibold text-[#F5F5F7]">
              جرّب فوراً على صور نموذجية
            </h2>
            <span className="text-xs text-[#8E8E98]">اضغط على أي صورة لبدء التحسين</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SAMPLE_PHOTOS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                className="group text-right rounded-2xl overflow-hidden bg-[#17171B] border border-[#25252B] hover:border-[#E0B46C]/60 transition-all active:scale-[0.985] flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0B46C]"
              >
                <div className="relative w-full aspect-[4/3] sm:aspect-[3/4] overflow-hidden bg-[#111113]">
                  <img
                    src={sample.src}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />
                  <span className="absolute bottom-2.5 right-3 text-xs font-medium text-white/90">
                    {sample.category}
                  </span>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="text-sm font-semibold text-[#F5F5F7] group-hover:text-[#E0B46C] transition-colors">
                    {sample.title}
                  </div>
                  <div className="text-xs text-[#90909A] leading-relaxed">
                    {sample.note}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Quiet bottom feature summary with hairline separation (no boxes/pills) */}
      <footer className="border-t border-[#1E1E23] pt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-right">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#F5F5F7]">تكبير 2x و 4x واضح</div>
          <div className="text-xs text-[#8E8E98]">يحافظ على الحواف والتفاصيل دون ضبابية</div>
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#F5F5F7]">مظهر iPhone الطبيعي</div>
          <div className="text-xs text-[#8E8E98]">دفء خفيف و HDR متوازن للظلال والإضاءة</div>
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#F5F5F7]">حماية البشرة والملامح</div>
          <div className="text-xs text-[#8E8E98]">تنظيف التشويش دون تنعيم مبالغ فيه</div>
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#F5F5F7]">حفظ دون تصغير</div>
          <div className="text-xs text-[#8E8E98]">الأصل محفوظ كما هو دائماً مع مشاركة فورية</div>
        </div>
      </footer>
    </main>
  );
};
