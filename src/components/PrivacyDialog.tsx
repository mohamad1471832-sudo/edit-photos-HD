import React from 'react';
import { Lock, ServerOff, ShieldCheck, X } from 'lucide-react';

interface PrivacyDialogProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyDialog: React.FC<PrivacyDialogProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-dialog-title"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#16161A] border border-[#282830] p-6 pb-safe space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="privacy-dialog-title" className="text-base font-semibold text-[#F5F5F7]">
              الخصوصية ومحرك المعالجة
            </h2>
            <p className="text-xs text-[#90909A]">كيف يتعامل تطبيق وضوح مع صورك</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[#222228] text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-[#D4D4DB] leading-relaxed">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#E0B46C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#F5F5F7]">
                معالجة محلية على جهازك بالكامل
              </div>
              <p className="text-xs text-[#A1A1AA]">
                يُنفَّذ رفع الدقة (Catmull-Rom متدرج 2x/4x)، تقليل التشويش الحافظ للحواف، وموازنة ألوان HDR الدافئة مباشرة داخل متصفح جهازك دون رفع الصورة لأي خادم خارجي.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#E0B46C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#F5F5F7]">
                الصورة الأصلية لا تتغير أبداً
              </div>
              <p className="text-xs text-[#A1A1AA]">
                تبقى صورتك الأصلية كما هي على جهازك، ويتم الحفظ كملف جديد بأعلى دقة دون تصغير.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <ServerOff className="w-5 h-5 text-[#A1A1AA] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#F5F5F7]">
                حول نماذج الذكاء الاصطناعي السحابية (مثل Real-ESRGAN)
              </div>
              <p className="text-xs text-[#A1A1AA]">
                تشغيل الشبكات العصبية الضخمة مثل Real-ESRGAN يتطلب عادةً رفع الصورة إلى خادم خارجي. يعمل هذا التطبيق الآن بالمعالجة المحلية فقط لحماية خصوصيتك الكاملة والعمل دون إنترنت.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-xl bg-[#E0B46C] hover:bg-[#E8C17F] text-[#111113] text-sm font-semibold transition-colors"
        >
          حسناً، فهمت
        </button>
      </div>
    </div>
  );
};
