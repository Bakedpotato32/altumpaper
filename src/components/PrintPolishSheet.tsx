import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Grid2x2,
  Hash,
  Layers,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { formatMarksValue } from '../lib/paperHelpers';
import type {
  LayoutSettings,
  McqColumnsMode,
  NumberingMode,
  QuestionPrefixStyle,
  QuestionSection,
  TrueFalseStyle,
} from '../lib/types';

interface PrintPolishSheetProps {
  isOpen: boolean;
  layout: LayoutSettings;
  sections: QuestionSection[];
  hasFillSections: boolean;
  hasMatchQuestions: boolean;
  onClose: () => void;
  onUpdateLayout: (patch: Partial<LayoutSettings>) => void;
  onAutoFillHelpBoxes: () => void;
  onShuffleAllMatches: () => void;
  onSetSectionMarks: (sectionId: string, marks: number) => void;
}

const TF_OPTIONS: { id: TrueFalseStyle; label: string; sample: string }[] = [
  { id: 'box', label: 'Square Box', sample: '☐' },
  { id: 'tf', label: 'Short', sample: '[ T / F ]' },
  { id: 'full', label: 'Full', sample: '[ True / False ]' },
  { id: 'none', label: 'None', sample: 'Hide' },
];

const PREFIX_OPTIONS: { id: QuestionPrefixStyle; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'Q', label: 'Q1.' },
  { id: 'num', label: '1.' },
  { id: 'hi', label: 'प्र. 1.' },
];

const MCQ_COL_OPTIONS: { id: McqColumnsMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 4, label: '4-Col' },
  { id: 2, label: '2-Col' },
  { id: 1, label: '1-Col' },
];

const BULK_MARKS = [0.5, 1, 2, 3, 4, 5];

export const PrintPolishSheet: React.FC<PrintPolishSheetProps> = ({
  isOpen,
  layout,
  sections,
  hasFillSections,
  hasMatchQuestions,
  onClose,
  onUpdateLayout,
  onAutoFillHelpBoxes,
  onShuffleAllMatches,
  onSetSectionMarks,
}) => {
  const [selectedSecId, setSelectedSecId] = useState<string>('');

  useEffect(() => {
    if (isOpen && sections.length > 0) {
      setSelectedSecId((prev) =>
        sections.some((s) => s.id === prev) ? prev : sections[0].id
      );
    }
  }, [isOpen, sections]);

  if (!isOpen) return null;

  const tfStyle: TrueFalseStyle = layout.tfStyle || 'full';
  const numberingMode: NumberingMode = layout.numberingMode || 'continuous';
  const prefixStyle: QuestionPrefixStyle = layout.qPrefixStyle || 'auto';
  const mcqCols: McqColumnsMode = layout.mcqColumns || 'auto';
  const studentStripOn = layout.showStudentStrip ?? Boolean(layout.worksheetMode);
  const sectionMarksOn = layout.showSectionMarks !== false;
  const ptoOn = layout.showPtoFooter !== false;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] p-4 space-y-4 animate-sheet-up max-h-[90vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center shadow-sm">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Exam Paper Polish</h3>
              <p className="text-[11px] text-slate-500">
                T/F boxes, Numbering, MCQ Grid &amp; Bulk Marks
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

        {/* 1. True / False Style */}
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-emerald-600" /> True / False Answer Style
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {TF_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onUpdateLayout({ tfStyle: opt.id });
                }}
                className={`btn-bouncy py-2 px-1.5 rounded-2xl border text-center transition-all ${
                  tfStyle === opt.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <div className="text-xs font-extrabold leading-tight">{opt.sample}</div>
                <div className="text-[9.5px] opacity-80 mt-0.5">{opt.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 2. Question Numbering & Prefix */}
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-sky-600" /> Question Numbering
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onUpdateLayout({ numberingMode: 'continuous' });
              }}
              className={`btn-bouncy py-2 px-2 rounded-xl text-[11px] font-extrabold border ${
                numberingMode === 'continuous'
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Continuous (1→30)
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onUpdateLayout({ numberingMode: 'per-section' });
              }}
              className={`btn-bouncy py-2 px-2 rounded-xl text-[11px] font-extrabold border ${
                numberingMode === 'per-section'
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Reset Per Section
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {PREFIX_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onUpdateLayout({ qPrefixStyle: p.id });
                }}
                className={`btn-bouncy py-1.5 rounded-xl text-[11px] font-extrabold border ${
                  prefixStyle === p.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Smart MCQ Column Layout */}
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <Grid2x2 className="w-3.5 h-3.5 text-pink-500" /> MCQ Options Layout
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {MCQ_COL_OPTIONS.map((c) => (
              <button
                key={String(c.id)}
                type="button"
                onClick={() => {
                  hapticTap();
                  onUpdateLayout({ mcqColumns: c.id });
                }}
                className={`btn-bouncy py-1.5 rounded-xl text-[11px] font-extrabold border ${
                  mcqCols === c.id
                    ? 'bg-pink-500 text-white border-pink-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Bulk Section Marks Setter */}
        {sections.length > 0 && (
          <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2">
            <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-500" /> Bulk Set Marks for a Section
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setSelectedSecId(sec.id);
                  }}
                  className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border max-w-[160px] truncate ${
                    selectedSecId === sec.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {sec.title} ({sec.questions.length})
                </button>
              ))}
            </div>
            <div className="grid grid-cols-6 gap-1">
              {BULK_MARKS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (!selectedSecId) return;
                    hapticSuccess();
                    onSetSectionMarks(selectedSecId, m);
                  }}
                  className="btn-bouncy py-1.5 rounded-xl bg-white border border-amber-200 text-amber-900 text-[11px] font-extrabold hover:bg-amber-50"
                >
                  {formatMarksValue(m)}m
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 5. Print Detail Toggles */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onUpdateLayout({ showStudentStrip: !studentStripOn });
            }}
            className={`btn-bouncy w-full p-3 rounded-2xl border flex items-center justify-between text-left ${
              studentStripOn
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <div>
              <div className="text-xs font-extrabold">Student Name / Roll No. Strip</div>
              <div className="text-[10.5px] opacity-75">
                Prints Name, Roll No. &amp; Sec box under header
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                studentStripOn ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {studentStripOn ? 'ON' : 'OFF'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onUpdateLayout({ showSectionMarks: !sectionMarksOn });
              }}
              className={`btn-bouncy p-2.5 rounded-2xl border text-left ${
                sectionMarksOn
                  ? 'bg-sky-50 border-sky-300 text-sky-950'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <div className="text-[11px] font-extrabold">Section Marks</div>
              <div className="text-[10px] opacity-75">5 × 1 = 5 ({sectionMarksOn ? 'ON' : 'OFF'})</div>
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                onUpdateLayout({ showPtoFooter: !ptoOn });
              }}
              className={`btn-bouncy p-2.5 rounded-2xl border text-left ${
                ptoOn
                  ? 'bg-sky-50 border-sky-300 text-sky-950'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <div className="text-[11px] font-extrabold">P.T.O. Footer</div>
              <div className="text-[10px] opacity-75">Multi-page ({ptoOn ? 'ON' : 'OFF'})</div>
            </button>
          </div>
        </div>

        {/* 6. Quick 1-Tap Paper Actions */}
        {(hasFillSections || hasMatchQuestions) && (
          <div className="space-y-1.5 pt-1 border-t border-slate-200/70">
            <span className="text-[11px] font-extrabold text-slate-500">1-Tap Section Actions</span>
            <div className="grid grid-cols-1 gap-2">
              {hasFillSections && (
                <button
                  type="button"
                  onClick={() => {
                    hapticSuccess();
                    onAutoFillHelpBoxes();
                    onClose();
                  }}
                  className="btn-bouncy w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" /> Auto-Add Shuffled Help Box to Fill Sections
                </button>
              )}
              {hasMatchQuestions && (
                <button
                  type="button"
                  onClick={() => {
                    hapticSuccess();
                    onShuffleAllMatches();
                    onClose();
                  }}
                  className="btn-bouncy w-full py-2.5 px-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5"
                >
                  Shuffle Column B on All Match Questions
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
