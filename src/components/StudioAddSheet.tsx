import React from 'react';
import {
  AlignLeft,
  CheckSquare,
  CircleDot,
  FileText,
  Pencil,
  Plus,
  Shapes,
  Sparkles,
  TextCursorInput,
  X,
} from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import type { QuickBlankType } from '../lib/paperHelpers';
import { LiquidSheet } from './LiquidSheet';

interface StudioAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDiagram: () => void;
  onAddPrimaryActivity: () => void;
  onAddBlankQuestion: () => void;
  onQuickAddTemplate?: (type: QuickBlankType) => void;
}

const QUICK_TEMPLATES: {
  type: QuickBlankType;
  label: string;
  icon: React.FC<{ className?: string }>;
  tone: string;
}[] = [
  { type: 'mcq', label: 'MCQ', icon: CircleDot, tone: 'text-sky-600 bg-sky-50 border-sky-200' },
  { type: 'fill', label: 'Fill Blank', icon: TextCursorInput, tone: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  { type: 'tf', label: 'True/False', icon: CheckSquare, tone: 'text-violet-600 bg-violet-50 border-violet-200' },
  { type: 'short', label: 'Short Q', icon: AlignLeft, tone: 'text-amber-600 bg-amber-50 border-amber-200' },
  { type: 'long', label: 'Long Q', icon: FileText, tone: 'text-rose-600 bg-rose-50 border-rose-200' },
];

export const StudioAddSheet: React.FC<StudioAddSheetProps> = ({
  isOpen,
  onClose,
  onAddDiagram,
  onAddPrimaryActivity,
  onAddBlankQuestion,
  onQuickAddTemplate,
}) => {
  if (!isOpen) return null;

  const runAdd = (fn: () => void) => {
    hapticTap();
    onClose();
    fn();
  };

  return (
    <LiquidSheet
      onClose={onClose}
      zIndexClass="z-[85]"
      backdropClass="bg-slate-900/35"
      maxWidthClass="max-w-md"
      panelClass="rounded-[30px] p-4 space-y-3.5"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-400/45 mx-auto" />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm">
            <Plus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Add to Paper</h3>
            <p className="text-[11px] font-semibold text-slate-500">
              Insert a new question, diagram, or activity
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

      {onQuickAddTemplate && (
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
            Quick Add Blank Question
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              return (
                <button
                  key={tpl.type}
                  type="button"
                  onClick={() => runAdd(() => onQuickAddTemplate(tpl.type))}
                  className={`btn-bouncy flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-[11px] font-extrabold shadow-xs ${tpl.tone}`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tpl.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => runAdd(onAddBlankQuestion)}
          className="btn-bouncy w-full glass-card rounded-2xl p-3.5 flex items-center gap-3 text-left"
        >
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
            <Pencil className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900">Blank Question</div>
            <div className="text-[11px] font-semibold text-slate-500">
              Type an MCQ, Short, Long, Fill, Match, or Maths question
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => runAdd(onAddDiagram)}
          className="btn-bouncy w-full glass-card rounded-2xl p-3.5 flex items-center gap-3 text-left"
        >
          <div className="w-10 h-10 rounded-2xl bg-pink-500/15 text-pink-600 flex items-center justify-center shrink-0">
            <Shapes className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900">Diagram / Figure Question</div>
            <div className="text-[11px] font-semibold text-slate-500">
              Crop a textbook photo to B&amp;W ink or attach shapes
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => runAdd(onAddPrimaryActivity)}
          className="btn-bouncy w-full glass-card rounded-2xl p-3.5 flex items-center gap-3 text-left"
        >
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900">Primary Activity (LKG–Class 2)</div>
            <div className="text-[11px] font-semibold text-slate-500">
              Counting, tracing, matching &amp; picture worksheets
            </div>
          </div>
        </button>
      </div>
    </LiquidSheet>
  );
};
