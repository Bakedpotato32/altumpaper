import React from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  CircleDot,
  ClipboardList,
  MonitorPlay,
  Wrench,
  X,
} from 'lucide-react';
import { SettingGroup, SettingRow, ToolTile } from './ui/HumanPrimitives';

interface ToolsHubSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProjectorQuiz: () => void;
  onOpenOmr: () => void;
  onOpenRegister: () => void;
  onOpenDateSheet: () => void;
  onOpenBlueprintStats: () => void;
  onOpenAdminHub: () => void;
  // Kept optional for backward compatibility
  onOpenMultiSet?: () => void;
  onQuickSharePaper?: () => void;
  onOpenHandouts?: () => void;
}

export const ToolsHubSheet: React.FC<ToolsHubSheetProps> = ({
  isOpen,
  onClose,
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
                <h3 className="text-base font-extrabold text-slate-900">Classroom &amp; School Tools</h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Projector, OMR, registers, timetables &amp; admin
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

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 bg-slate-50/60">
          {/* 1. Classroom & Exam Room Tiles */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Classroom &amp; Exam Room
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <ToolTile
                icon={<MonitorPlay className="w-4 h-4" />}
                tint="emerald"
                title="Projector Quiz"
                subtitle="Fullscreen live slides & timer"
                onClick={() => run(onOpenProjectorQuiz)}
              />
              <ToolTile
                icon={<CircleDot className="w-4 h-4" />}
                tint="sky"
                title="OMR Sheet"
                subtitle="Auto-matched (A)–(D) bubbles"
                onClick={() => run(onOpenOmr)}
              />
              <ToolTile
                icon={<ClipboardList className="w-4 h-4" />}
                tint="amber"
                title="Attendance Sheet"
                subtitle="35-row invigilator register"
                onClick={() => run(onOpenRegister)}
              />
              <ToolTile
                icon={<Calendar className="w-4 h-4" />}
                tint="pink"
                title="Exam Date Sheet"
                subtitle="Timetable PDF & WhatsApp"
                onClick={() => run(onOpenDateSheet)}
              />
            </div>
          </div>

          {/* 2. School Admin & Checks */}
          <SettingGroup title="School Admin & Health">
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
              subtitle="Switch School & Clone, Exam Checklist, Storage"
              showChevron
              onClick={() => run(onOpenAdminHub)}
            />
          </SettingGroup>
        </div>
      </div>
    </div>
  );
};
