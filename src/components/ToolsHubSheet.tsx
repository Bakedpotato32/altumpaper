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
import { hapticTap } from '../lib/haptics';
import { LiquidSheet } from './LiquidSheet';
import { SettingGroup, SettingRow } from './ui/HumanPrimitives';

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

  const runTool = (fn: () => void) => {
    hapticTap();
    onClose();
    fn();
  };

  return (
    <LiquidSheet
      onClose={onClose}
      zIndexClass="z-[80]"
      backdropClass="bg-slate-900/35"
      maxWidthClass="max-w-md"
      panelClass="rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 pb-3 border-b border-white/60 shrink-0 space-y-2.5">
        <div className="w-10 h-1.5 rounded-full bg-slate-400/45 mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">Exam Tools</h3>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                Classroom quiz, OMR, analytics &amp; school admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full glass-pill text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        {/* Classroom & Exam Extras */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => runTool(onOpenProjectorQuiz)}
            className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
          >
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
              <MonitorPlay className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900">Projector Quiz</div>
            <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
              Present questions live on classroom screen
            </div>
          </button>

          <button
            type="button"
            onClick={() => runTool(onOpenOmr)}
            className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <CircleDot className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900">OMR Sheet</div>
            <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
              Printable bubble sheet for MCQ exams
            </div>
          </button>
        </div>

        {/* Analysis */}
        <SettingGroup title="Paper Analysis">
          <SettingRow
            icon={<BarChart3 className="w-4 h-4 text-pink-600" />}
            title="Blueprint & Marks Stats"
            subtitle="Question type distribution & marks breakdown"
            onClick={() => runTool(onOpenBlueprintStats)}
          />
        </SettingGroup>

        {/* School Admin */}
        <SettingGroup title="School Exam Printables">
          <SettingRow
            icon={<ClipboardList className="w-4 h-4 text-amber-600" />}
            title="Attendance & Marks Register"
            subtitle="Printable class marks & roll-number sheet"
            onClick={() => runTool(onOpenRegister)}
          />
          <SettingRow
            icon={<Calendar className="w-4 h-4 text-sky-600" />}
            title="Exam Date Sheet"
            subtitle="Build & print class timetable notice"
            onClick={() => runTool(onOpenDateSheet)}
          />
          <SettingRow
            icon={<Building2 className="w-4 h-4 text-indigo-600" />}
            title="School Admin Hub"
            subtitle="Admit cards, seating & school templates"
            onClick={() => runTool(onOpenAdminHub)}
          />
        </SettingGroup>
      </div>
    </LiquidSheet>
  );
};
