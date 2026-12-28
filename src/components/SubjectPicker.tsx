import React, { useState } from 'react';
import { getAllSubjectChips, rememberCustomSubject } from '../lib/storage';
import { hapticTap } from '../lib/haptics';

interface SubjectPickerProps {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  placeholder?: string;
  compact?: boolean;
  extraChip?: { label: string; value: string } | null;
}

export const SubjectPicker: React.FC<SubjectPickerProps> = ({
  value,
  onChange,
  label = 'Subject',
  placeholder = 'e.g. E.V.S, G.K., Computer, Maths...',
  compact = false,
  extraChip = null,
}) => {
  const [chips, setChips] = useState<string[]>(() => getAllSubjectChips());

  const commitCustom = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    rememberCustomSubject(cleaned);
    setChips(getAllSubjectChips());
  };

  const trimmedValue = value.trim();
  const isCustomActive =
    trimmedValue.length > 0 &&
    !chips.some((sub) => sub.toLowerCase() === trimmedValue.toLowerCase());

  return (
    <div>
      {label && (
        <div className="flex items-center justify-between gap-2 ml-1">
          <label className="text-[11px] font-extrabold text-slate-500 block">
            {label}
          </label>
          {isCustomActive && (
            <span className="px-2 py-0.5 rounded-full bg-pink-500 text-white text-[10px] font-extrabold shadow-sm">
              Custom: {trimmedValue}
            </span>
          )}
        </div>
      )}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => commitCustom(e.target.value)}
        placeholder={placeholder}
        className={`glass-input w-full rounded-2xl ${
          compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs'
        } font-bold mt-0.5 ${isCustomActive ? 'border-pink-400 ring-1 ring-pink-300/60' : ''}`}
      />
      <div className="flex gap-1.5 overflow-x-auto mt-1.5 pb-0.5">
        {extraChip &&
          extraChip.value.trim().toLowerCase() !== value.trim().toLowerCase() && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onChange(extraChip.value);
              }}
              className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-sky-50 text-sky-700 border-sky-300"
            >
              {extraChip.label}
            </button>
          )}
        {chips.map((sub) => {
          const active = value.trim().toLowerCase() === sub.toLowerCase();
          return (
            <button
              key={sub}
              type="button"
              onClick={() => {
                hapticTap();
                onChange(sub);
              }}
              className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                active
                  ? 'bg-pink-500 text-white border-pink-500 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {sub}
            </button>
          );
        })}
      </div>
    </div>
  );
};
