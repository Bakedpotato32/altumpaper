import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Columns2,
  FileSignature,
  Grid2x2,
  Hash,
  Layers,
  Minimize2,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Type,
  UserSquare2,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { formatMarksValue } from '../lib/paperHelpers';
import type {
  LayoutSettings,
  McqColumnsMode,
  NumberingMode,
  PaperFontPack,
  QuestionPrefixStyle,
  QuestionSection,
  TrueFalseStyle,
} from '../lib/types';
import { IosSwitch, SettingGroup, SettingRow } from './ui/HumanPrimitives';

interface PrintPolishSheetProps {
  isOpen: boolean;
  layout: LayoutSettings;
  sections: QuestionSection[];
  schoolName?: string;
  hasFillSections: boolean;
  hasMatchQuestions: boolean;
  onClose: () => void;
  onUpdateLayout: (patch: Partial<LayoutSettings>) => void;
  onAutoFillHelpBoxes: () => void;
  onShuffleAllMatches: () => void;
  onSetSectionMarks: (sectionId: string, marks: number) => void;
  // Kept optional for backward compatibility
  onOpenMultiSet?: () => void;
  onOpenPrintables?: () => void;
  onQuickSharePaper?: () => void;
  onOpenProjectorQuiz?: () => void;
  onOpenHandouts?: () => void;
  onOpenBlueprintStats?: () => void;
  onOpenPrimaryTools?: () => void;
  onOpenDiagramStudio?: () => void;
  onOpenAdminHub?: () => void;
}

const TF_OPTIONS: { id: TrueFalseStyle; label: string; sample: string }[] = [
  { id: 'box', label: 'Box', sample: '☐' },
  { id: 'tf', label: 'Short', sample: '[T/F]' },
  { id: 'full', label: 'Full', sample: 'True/False' },
  { id: 'none', label: 'Hide', sample: '—' },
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

const FONT_PACKS: { id: PaperFontPack; label: string }[] = [
  { id: 'classic', label: 'Classic Board' },
  { id: 'modern', label: 'Modern Sans' },
  { id: 'primary', label: 'Primary (LKG–2)' },
  { id: 'devanagari', label: 'Hindi Print' },
];

const FIT_LEVELS: { scale: number; label: string }[] = [
  { scale: 1, label: 'Normal' },
  { scale: 0.94, label: 'Tight' },
  { scale: 0.88, label: 'Fit' },
  { scale: 0.82, label: 'Max Fit' },
];

const BULK_MARKS = [0.5, 1, 2, 3, 4, 5];

export const PrintPolishSheet: React.FC<PrintPolishSheetProps> = ({
  isOpen,
  layout,
  sections,
  schoolName,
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
  const fontPack: PaperFontPack = layout.fontPack || 'classic';
  const fitScale = layout.fitScale || 1;
  const twoUpOn = Boolean(layout.twoUpMode);
  const invigilatorOn = Boolean(layout.showInvigilatorBox);
  const studentStripOn = layout.showStudentStrip ?? Boolean(layout.worksheetMode);
  const sectionMarksOn = layout.showSectionMarks !== false;
  const ptoOn = layout.showPtoFooter !== false;
  const runningHeaderOn = layout.showRunningHeader !== false;
  const footerOn = layout.showFooter !== false;

  const watermarkPresets = [
    '',
    'CONFIDENTIAL',
    'PRE-BOARD',
    schoolName ? schoolName.toUpperCase() : "WINNER'S ACADEMY",
  ];

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden animate-sheet-up"
      >
        {/* Clean Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2 bg-white/75">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Paper Style</h3>
                <p className="text-[11px] font-medium text-slate-500">
                  Control how this A4 sheet looks when printed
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

        {/* Scrollable Apple-Settings Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 bg-slate-50/60">
          {/* 1. Page Fit & Font */}
          <SettingGroup title="Page Fit & Font">
            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <Minimize2 className="w-4 h-4 text-emerald-600" />
                <span>Squeeze to Fit Page</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                {FIT_LEVELS.map((lvl) => {
                  const active = Math.abs(fitScale - lvl.scale) < 0.01;
                  return (
                    <button
                      key={lvl.scale}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onUpdateLayout({ fitScale: lvl.scale });
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-extrabold transition-all ${
                        active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <Type className="w-4 h-4 text-sky-600" />
                <span>Print Font Style</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {FONT_PACKS.map((fp) => {
                  const active = fontPack === fp.id;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onUpdateLayout({ fontPack: fp.id });
                      }}
                      className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11.5px] font-bold border text-center ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80'
                      }`}
                    >
                      {fp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <SettingRow
              icon={<Columns2 className="w-4 h-4" />}
              tint="sky"
              title="2 Papers on 1 Sheet"
              subtitle="Prints two half-A4 copies side-by-side (saves 50% paper)"
              right={
                <IosSwitch
                  checked={twoUpOn}
                  onChange={(v) => onUpdateLayout({ twoUpMode: v })}
                  ariaLabel="2 Papers on 1 Sheet"
                />
              }
            />
          </SettingGroup>

          {/* 2. Question Formatting */}
          <SettingGroup title="Questions">
            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <CheckSquare className="w-4 h-4 text-emerald-600" />
                <span>True / False Answer Box</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                {TF_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onUpdateLayout({ tfStyle: opt.id });
                    }}
                    className={`py-1.5 px-1 rounded-lg text-center transition-all ${
                      tfStyle === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold leading-tight">{opt.sample}</div>
                    <div className="text-[9px] font-semibold opacity-75">{opt.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <Hash className="w-4 h-4 text-sky-600" />
                <span>Question Numbering</span>
              </div>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onUpdateLayout({ numberingMode: 'continuous' });
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                    numberingMode === 'continuous'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500'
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
                  className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                    numberingMode === 'per-section'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Reset Per Section
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                {PREFIX_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onUpdateLayout({ qPrefixStyle: p.id });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                      prefixStyle === p.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <Grid2x2 className="w-4 h-4 text-pink-500" />
                <span>MCQ Options Per Row</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                {MCQ_COL_OPTIONS.map((c) => (
                  <button
                    key={String(c.id)}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onUpdateLayout({ mcqColumns: c.id });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-extrabold ${
                      mcqCols === c.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {sections.length > 0 && (
              <div className="p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                  <Layers className="w-4 h-4 text-amber-500" />
                  <span>Set Marks for Whole Section</span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setSelectedSecId(sec.id);
                      }}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border max-w-[160px] truncate ${
                        selectedSecId === sec.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {sec.title}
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
                      className="btn-bouncy py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-[11px] font-extrabold"
                    >
                      {formatMarksValue(m)}m
                    </button>
                  ))}
                </div>
              </div>
            )}
          </SettingGroup>

          {/* 3. Header, Footer & Watermark */}
          <SettingGroup title="Header & Footer">
            <SettingRow
              icon={<UserSquare2 className="w-4 h-4" />}
              tint="emerald"
              title="Student Name & Roll Strip"
              subtitle="Ideal for LKG–Class 2 worksheets"
              right={
                <IosSwitch
                  checked={studentStripOn}
                  onChange={(v) => onUpdateLayout({ showStudentStrip: v })}
                  ariaLabel="Student Name Strip"
                />
              }
            />
            <SettingRow
              icon={<FileSignature className="w-4 h-4" />}
              tint="amber"
              title="Invigilator & Principal Sign Box"
              subtitle="Prints signature & marks strip at bottom"
              right={
                <IosSwitch
                  checked={invigilatorOn}
                  onChange={(v) => onUpdateLayout({ showInvigilatorBox: v })}
                  ariaLabel="Invigilator Sign Box"
                />
              }
            />
            <SettingRow
              title="Section Marks Math"
              subtitle="Shows 5 × 1 = 5 on each section header"
              right={
                <IosSwitch
                  checked={sectionMarksOn}
                  onChange={(v) => onUpdateLayout({ showSectionMarks: v })}
                  ariaLabel="Section Marks Math"
                />
              }
            />
            <SettingRow
              title="Running Header (Pages 2+)"
              subtitle="Repeats school, class & subject at top of every new page"
              right={
                <IosSwitch
                  checked={runningHeaderOn}
                  onChange={(v) => onUpdateLayout({ showRunningHeader: v })}
                  ariaLabel="Running Header"
                />
              }
            />
            <SettingRow
              title="Page Footer (Page X of Y)"
              subtitle="Prints subject, page numbers & footer bar on every page"
              right={
                <IosSwitch
                  checked={footerOn}
                  onChange={(v) => onUpdateLayout({ showFooter: v })}
                  ariaLabel="Page Footer"
                />
              }
            />
                        <SettingRow
              title="P.T.O. Footer"
              subtitle="Automatically printed on multi-page papers"
              right={
                <IosSwitch
                  checked={ptoOn}
                  onChange={(v) => onUpdateLayout({ showPtoFooter: v })}
                  ariaLabel="P.T.O. Footer"
                />
              }
            />

            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                <Stamp className="w-4 h-4 text-pink-500" />
                <span>Subtle Print Watermark</span>
              </div>
              <input
                type="text"
                value={layout.watermarkText || ''}
                onChange={(e) => onUpdateLayout({ watermarkText: e.target.value })}
                placeholder="None (e.g. CONFIDENTIAL)"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
              />
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {watermarkPresets.map((wm, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onUpdateLayout({ watermarkText: wm });
                    }}
                    className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                      (layout.watermarkText || '') === wm
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {wm || 'None'}
                  </button>
                ))}
              </div>
            </div>
          </SettingGroup>

          {/* 4. 1-Tap Paper Fixes */}
          {(hasFillSections || hasMatchQuestions) && (
            <SettingGroup title="1-Tap Fixes">
              {hasFillSections && (
                <SettingRow
                  icon={<Sparkles className="w-4 h-4" />}
                  tint="emerald"
                  title="Add Word Box for Fill-ups"
                  subtitle="Auto-extracts & shuffles answers into a Help Box"
                  showChevron
                  onClick={() => {
                    hapticSuccess();
                    onAutoFillHelpBoxes();
                    onClose();
                  }}
                />
              )}
              {hasMatchQuestions && (
                <SettingRow
                  icon={<Shuffle className="w-4 h-4" />}
                  tint="amber"
                  title="Shuffle Match Column B"
                  subtitle="Mixes right-hand answers so they aren't aligned"
                  showChevron
                  onClick={() => {
                    hapticSuccess();
                    onShuffleAllMatches();
                    onClose();
                  }}
                />
              )}
            </SettingGroup>
          )}
        </div>
      </div>
    </div>
  );
};
