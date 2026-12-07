import React from 'react';
import {
  BookMarked,
  Columns2,
  Download,
  Layers,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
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

  const run = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[82] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2 bg-white/75">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                <Download className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  Export &amp; Share
                </h3>
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  {paperTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 bg-slate-50/60">
          {/* Primary Finish Action */}
          <button
            type="button"
            onClick={() => {
              hapticSuccess();
              run(onExportPdf);
            }}
            className="btn-bouncy w-full py-3.5 px-4 rounded-[22px] bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 text-sm font-extrabold"
          >
            <Printer className="w-4 h-4" />
            Save / Print A4 PDF
          </button>

          <SettingGroup title="Print Option">
            <SettingRow
              icon={<Columns2 className="w-4 h-4" />}
              tint="sky"
              title="2 Papers on 1 Sheet"
              subtitle="Prints two half-A4 copies side-by-side (saves 50% paper)"
              right={
                <IosSwitch
                  checked={twoUpMode}
                  onChange={onToggleTwoUp}
                  ariaLabel="2 Papers on 1 Sheet"
                />
              }
            />
          </SettingGroup>

          <SettingGroup title="Share & More Formats">
            <SettingRow
              icon={<Share2 className="w-4 h-4" />}
              tint="sky"
              title="Share to WhatsApp / Print Shop"
              subtitle="Send formatted paper directly via Android Share"
              showChevron
              onClick={() => {
                hapticTap();
                run(onSharePaper);
              }}
            />
            <SettingRow
              icon={<Layers className="w-4 h-4" />}
              tint="pink"
              title="Anti-Cheating Sets (A / B / C / D)"
              subtitle="Shuffled question sets + Combined Master Answer Key"
              showChevron
              onClick={() => {
                hapticTap();
                run(onOpenMultiSet);
              }}
            />
            <SettingRow
              icon={<BookMarked className="w-4 h-4" />}
              tint="amber"
              title="Study Notes & Marking Scheme"
              subtitle="Colorful student revision PDF or board step-rubric"
              showChevron
              onClick={() => {
                hapticTap();
                run(onOpenHandouts);
              }}
            />
          </SettingGroup>
        </div>
      </div>
    </div>
  );
};
