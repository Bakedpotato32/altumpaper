import React from 'react';
import { Pencil, Plus, Shapes, X } from 'lucide-react';
import { SettingGroup, SettingRow } from './ui/HumanPrimitives';

interface StudioAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDiagram: () => void;
  onAddPrimaryActivity: () => void;
  onAddBlankQuestion: () => void;
}

export const StudioAddSheet: React.FC<StudioAddSheetProps> = ({
  isOpen,
  onClose,
  onAddDiagram,
  onAddPrimaryActivity,
  onAddBlankQuestion,
}) => {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[85] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3.5 animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Add to Paper</h3>
            <p className="text-[11px] font-medium text-slate-500">
              Insert a new question, diagram, or primary activity
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <SettingGroup>
          <SettingRow
            icon={<Plus className="w-4 h-4" />}
            tint="sky"
            title="New Blank Question"
            subtitle="Adds a short question to the last section (tap to edit)"
            showChevron
            onClick={() => {
              onClose();
              onAddBlankQuestion();
            }}
          />
          <SettingRow
            icon={<Pencil className="w-4 h-4" />}
            tint="emerald"
            title="4:3 Monochrome Diagram Lab"
            subtitle="Draw a figure or whiteout textbook labels & stamp A, B, C"
            showChevron
            onClick={() => {
              onClose();
              onAddDiagram();
            }}
          />
          <SettingRow
            icon={<Shapes className="w-4 h-4" />}
            tint="amber"
            title="Primary Worksheet (LKG–Class 2)"
            subtitle="4-line English, 2-line Hindi, Count boxes & Odd One Out"
            showChevron
            onClick={() => {
              onClose();
              onAddPrimaryActivity();
            }}
          />
        </SettingGroup>
      </div>
    </div>
  );
};
