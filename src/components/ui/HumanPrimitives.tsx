import React from 'react';
import { ChevronRight } from 'lucide-react';
import { hapticTap } from '../../lib/haptics';

export type AccentTint = 'emerald' | 'sky' | 'pink' | 'amber' | 'slate';

const TINT_STYLES: Record<AccentTint, string> = {
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
  sky: 'bg-sky-50 text-sky-600 border-sky-200/70',
  pink: 'bg-pink-50 text-pink-600 border-pink-200/70',
  amber: 'bg-amber-50 text-amber-600 border-amber-200/70',
  slate: 'bg-slate-100 text-slate-700 border-slate-200/80',
};

interface IosSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
}

export const IosSwitch: React.FC<IosSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={(e) => {
      e.stopPropagation();
      hapticTap();
      onChange(!checked);
    }}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
      checked ? 'bg-emerald-500' : 'bg-slate-200'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

interface SettingGroupProps {
  title?: string;
  children: React.ReactNode;
}

export const SettingGroup: React.FC<SettingGroupProps> = ({ title, children }) => (
  <div className="space-y-1.5">
    {title && (
      <div className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
        {title}
      </div>
    )}
    <div className="rounded-[22px] bg-white/95 border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
      {children}
    </div>
  </div>
);

interface SettingRowProps {
  icon?: React.ReactNode;
  tint?: AccentTint;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onClick?: () => void;
  showChevron?: boolean;
}

export const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  tint = 'slate',
  title,
  subtitle,
  right,
  onClick,
  showChevron = false,
}) => {
  const interactive = Boolean(onClick);
  const Wrapper = interactive ? 'button' : 'div';

  return (
    <Wrapper
      type={interactive ? 'button' : undefined}
      onClick={
        onClick
          ? () => {
              hapticTap();
              onClick();
            }
          : undefined
      }
      className={`w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left ${
        interactive ? 'active:bg-slate-50 transition-colors cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {icon && (
          <div
            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${TINT_STYLES[tint]}`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-slate-900 leading-snug">
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] font-medium text-slate-500 leading-snug mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {right}
        {showChevron && <ChevronRight className="w-4 h-4 text-slate-400" />}
      </div>
    </Wrapper>
  );
};

interface ToolTileProps {
  icon: React.ReactNode;
  tint: AccentTint;
  title: string;
  subtitle: string;
  onClick: () => void;
}

export const ToolTile: React.FC<ToolTileProps> = ({
  icon,
  tint,
  title,
  subtitle,
  onClick,
}) => (
  <button
    type="button"
    onClick={() => {
      hapticTap();
      onClick();
    }}
    className="btn-bouncy p-3.5 rounded-[22px] bg-white/95 border border-slate-200/80 hover:border-slate-300 text-left space-y-2 shadow-xs"
  >
    <div
      className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${TINT_STYLES[tint]}`}
    >
      {icon}
    </div>
    <div>
      <div className="text-[12.5px] font-extrabold text-slate-900 leading-tight">
        {title}
      </div>
      <div className="text-[10.5px] font-medium text-slate-500 mt-0.5 leading-snug">
        {subtitle}
      </div>
    </div>
  </button>
);
