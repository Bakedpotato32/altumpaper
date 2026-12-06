import React from 'react';
import {
  BarChart3,
  BookMarked,
  Building2,
  Calendar,
  CircleDot,
  ClipboardList,
  Layers,
  MonitorPlay,
  Share2,
  Wrench,
  X,
} from 'lucide-react';
import { SettingGroup, SettingRow, ToolTile } from './ui/HumanPrimitives';

interface ToolsHubSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMultiSet: () => void;
  onQuickSharePaper: () => void;
  onOpenHandouts: () => void;
  onOpenProjectorQuiz: () => void;
  onOpenOmr: () => void;
  onOpenRegister: () => void;
  onOpenDateSheet: () => void;
  onOpenBlueprintStats: () => void;
  onOpenAdminHub: () => void;
}

export const ToolsHubSheet: React.FC<ToolsHubSheetProps> = ({
  isOpen,
  onClose,
  onOpenMultiSet,
  onQuickSharePaper,
  onOpenHandouts,
  onOpenProjectorQuiz,
  onOpenOmr,
  onOpenRegister,
  onOpenDateSheet,
  onOpenBlueprintStats,
  onOpenAdminHub,
}) => {
  if (!isOpen) return null;

  const run = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2 bg-white/75">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Exam &amp; School Tools</h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Sets, printables, projector quiz &amp; admin
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Calm Frosted Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 bg-slate-50/60">
          {/* 1. Finish & Share */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Finish &amp; Share
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <ToolTile
                icon={<Layers className="w-4 h-4" />}
                tint="pink"
                title="Sets A / B / C / D"
                subtitle="Shuffled anti-cheating sets + Master Key"
                onClick={() => run(onOpenMultiSet)}
              />
              <ToolTile
                icon={<Share2 className="w-4 h-4" />}
                tint="sky"
                title="1-Tap Share"
                subtitle="Send paper to WhatsApp or Print Shop"
                onClick={() => run(onQuickSharePaper)}
              />
              <ToolTile
                icon={<BookMarked className="w-4 h-4" />}
                tint="amber"
                title="Notes & Rubric"
                subtitle="Colorful student PDF & marking scheme"
                onClick={() => run(onOpenHandouts)}
              />
              <ToolTile
                icon={<MonitorPlay className="w-4 h-4" />}
                tint="emerald"
                title="Projector Quiz"
                subtitle="Fullscreen classroom slides & timer"
                onClick={() => run(onOpenProjectorQuiz)}
              />
            </div>
          </div>

          {/* 2. Exam Room Printables */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Exam Room Printables
            </div>
            <SettingGroup>
              <SettingRow
                icon={<CircleDot className="w-4 h-4" />}
                tint="emerald"
                title="OMR Bubble Sheet"
                subtitle="Matches your MCQ count with Roll No. grid"
                showChevron
                onClick={() => run(onOpenOmr)}
              />
              <SettingRow
                icon={<ClipboardList className="w-4 h-4" />}
                tint="sky"
                title="Attendance & Marks Register"
                subtitle="35-row invigilator sheet ready to print"
                showChevron
                onClick={() => run(onOpenRegister)}
              />
              <SettingRow
                icon={<Calendar className="w-4 h-4" />}
                tint="amber"
                title="Exam Date Sheet"
                subtitle="School timetable PDF & WhatsApp notice"
                showChevron
                onClick={() => run(onOpenDateSheet)}
              />
            </SettingGroup>
          </div>

          {/* 3. School Admin & Checks */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              School Admin &amp; Health
            </div>
            <SettingGroup>
              <SettingRow
                icon={<BarChart3 className="w-4 h-4" />}
                tint="sky"
                title="Marks & Chapter Check"
                subtitle="Chapter weightage & Objective/Subjective ratio"
                showChevron
                onClick={() => run(onOpenBlueprintStats)}
              />
              <SettingRow
                icon={<Building2 className="w-4 h-4" />}
                tint="slate"
                title="School Admin & Vault Health"
                subtitle="Switch School & Clone, Checklist, Storage Optimizer"
                showChevron
                onClick={() => run(onOpenAdminHub)}
              />
            </SettingGroup>
          </div>
        </div>
      </div>
    </div>
  );
};
