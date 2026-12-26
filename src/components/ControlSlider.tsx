import React from 'react';

interface ControlSliderProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  hint?: string;
  accent?: boolean;
  onChange: (value: number) => void;
}

export const ControlSlider: React.FC<ControlSliderProps> = ({
  id,
  label,
  value,
  min = 0,
  max = 100,
  unit = '%',
  hint,
  accent = false,
  onChange,
}) => {
  const ratio = ((value - min) / Math.max(1, max - min)) * 100;
  const fillColor = accent ? '#E0B46C' : '#D4D4DB';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs sm:text-[13px] font-medium text-[#E4E4EA]">
          {label}
        </label>
        <span className="text-xs font-mono tabular-nums text-[#B4B4BE]" dir="ltr">
          {value}
          {unit}
        </span>
      </div>

      <div className="relative flex items-center h-7">
        {/* Background track + active fill aligned for RTL */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 h-1 rounded-full bg-[#2A2A32] overflow-hidden pointer-events-none"
        >
          <div
            className="absolute inset-y-0 right-0 rounded-full transition-[width] duration-75"
            style={{ width: `${ratio}%`, backgroundColor: fillColor }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="studio-slider relative z-10"
        />
      </div>

      {hint && <p className="text-[11px] text-[#8E8E98] leading-snug">{hint}</p>}
    </div>
  );
};
