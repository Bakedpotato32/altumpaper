import React from 'react';
import {
  BookMarked,
  Columns2,
  Download,
  Layers,
  Share2,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { LiquidSheet } from './LiquidSheet';
import { IosSwitch, SettingGroup, SettingRow } from './ui/HumanPrimitives';

interface ExportHubSheetProps {
  isOpen: boolean;
  paperTitle: string;
  twoUpMode: boolean;
  onClose: () => void;
  onToggleTwoUp: (next: boolean) => void;
  onExportPdf: () => void;
  onSharePaper: () => void;
  onOpenMultiSet: () => void;
  onOpenHandouts: () => void;
}

export const ExportHubSheet: React.FC<ExportHubSheetProps> = ({
  isOpen,
  paperTitle,
  twoUpMode,
  onClose,
  onToggleTwoUp,
  onExportPdf,
  onSharePaper,
  onOpenMultiSet,
  onOpenHandouts,
}) => {
  if (!isOpen) return null;

  return (
    <LiquidSheet
      onClose={onClose}
      zIndexClass="z-[82]"
      backdropClass="bg-slate-900/35"
      maxWidthClass="max-w-md"
      panelClass="rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 pb-3 border-b border-white/60 shrink-0 space-y-2.5">
        <div className="w-10 h-1.5 rounded-full bg-slate-400/45 mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">Export &amp; Print</h3>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {paperTitle || 'Monochrome A4 Question Paper'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-bouncy w-9 h-9 rounded-full glass-pill text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        {/* Hero Primary Export Button */}
        <button
          type="button"
          onClick={() => {
            hapticSuccess();
            onClose();
            onExportPdf();
          }}
          className="btn-bouncy w-full p-4 rounded-[24px] bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 text-white shadow-lg shadow-sky-500/25 flex items-center justify-between gap-3 text-left"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm font-extrabold">Export A4 PDF</div>
            <div className="text-[11px] font-semibold text-white/85">
              Crisp monochrome vector print layout
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </div>
        </button>

        {/* Secondary Glass Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClose();
              onOpenHandouts();
            }}
            className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
          >
            <div className="w-8 h-8 rounded-xl bg-pink-500/15 text-pink-600 flex items-center justify-center">
              <BookMarked className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900">Notes &amp; Key</div>
            <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
              Study handouts &amp; marking scheme
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClose();
              onOpenMultiSet();
            }}
            className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900">Multi-Set A/B/C</div>
            <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
              Shuffled exam sets to prevent copying
            </div>
          </button>
        </div>

        {/* Print & Share Options */}
        <SettingGroup title="Quick Options">
          <SettingRow
            icon={<Columns2 className="w-4 h-4 text-sky-600" />}
            title="2-Up Half-Page Print"
            subtitle="Fit 2 copies side-by-side on one A4"
            right={
              <IosSwitch
                checked={twoUpMode}
                onChange={(v) => {
                  hapticTap();
                  onToggleTwoUp(v);
                }}
              />
            }
          />
          <SettingRow
            icon={<Share2 className="w-4 h-4 text-emerald-600" />}
            title="Share Paper File"
            subtitle="Send via WhatsApp or save backup"
            onClick={() => {
              hapticTap();
              onClose();
              onSharePaper();
            }}
          />
        </SettingGroup>
      </div>
    </LiquidSheet>
  );
};
