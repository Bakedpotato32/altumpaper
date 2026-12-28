import React, { useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  CircleDot,
  Columns2,
  FilePlus2,
  FileSignature,
  FileText,
  Frame,
  Grid2x2,
  Layers,
  Minimize2,
  PenLine,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Tag,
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
import { LiquidSegment } from './LiquidSegment';
import { LiquidSheet } from './LiquidSheet';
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
  onUpdateSection?: (sectionId: string, patch: Partial<QuestionSection>) => void;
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

type DesignTab = 'presets' | 'spacing' | 'rules';

const FONT_PACKS: { id: PaperFontPack; label: string; sample: string }[] = [
  { id: 'classic', label: 'Classic', sample: 'Board Serif' },
  { id: 'modern', label: 'Modern', sample: 'Clean Sans' },
  { id: 'primary', label: 'Primary', sample: 'Large Clear' },
  { id: 'devanagari', label: 'Hindi', sample: 'देवनागरी' },
];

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
  onUpdateSection,
}) => {
  const [tab, setTab] = useState<DesignTab>('presets');

  if (!isOpen) return null;

  const fitScale = typeof layout.fitScale === 'number' ? layout.fitScale : 1;
  const fontSize = typeof layout.fontSize === 'number' ? layout.fontSize : 11;
  const lineHeight = typeof layout.lineHeight === 'number' ? layout.lineHeight : 1.4;
  const marginMm = typeof layout.marginMm === 'number' ? layout.marginMm : 12;
  const colsStr = String(layout.columns === 2 ? 2 : 1) as '1' | '2';
  const fontFamily = layout.fontFamily === 'serif' ? 'serif' : 'sans';
  const mcqColsStr = String(layout.mcqColumns ?? 'auto') as 'auto' | '1' | '2' | '4';
  const tfStyle: TrueFalseStyle = layout.tfStyle || 'full';
  const qPrefix: QuestionPrefixStyle = layout.qPrefixStyle || 'auto';
  const numMode: NumberingMode = layout.numberingMode || 'continuous';

  const applyPreset = (id: 'standard' | 'tight' | 'twoup' | 'primary') => {
    hapticSuccess();
    if (id === 'standard') {
      onUpdateLayout({
        fontPack: 'classic',
        fontSize: 11,
        lineHeight: 1.4,
        marginMm: 12,
        columns: 1,
        fitScale: 1,
        mcqColumns: 'auto',
        twoUpMode: false,
        worksheetMode: false,
        showStudentStrip: true,
        showPtoFooter: true,
      });
    } else if (id === 'tight') {
      onUpdateLayout({
        fontPack: 'modern',
        fontSize: 9.5,
        lineHeight: 1.25,
        marginMm: 8,
        columns: 2,
        fitScale: 0.9,
        mcqColumns: 4,
        twoUpMode: false,
        worksheetMode: false,
        showStudentStrip: false,
        showPtoFooter: false,
      });
    } else if (id === 'twoup') {
      onUpdateLayout({
        fontPack: 'modern',
        fontSize: 10,
        lineHeight: 1.3,
        marginMm: 9,
        columns: 1,
        fitScale: 0.92,
        mcqColumns: 2,
        twoUpMode: true,
        worksheetMode: false,
      });
    } else if (id === 'primary') {
      onUpdateLayout({
        fontPack: 'primary',
        fontSize: 12.5,
        lineHeight: 1.55,
        marginMm: 12,
        columns: 1,
        fitScale: 1.05,
        mcqColumns: 2,
        twoUpMode: false,
        worksheetMode: true,
        showStudentStrip: true,
        tfStyle: 'box',
      });
    }
  };

  return (
    <LiquidSheet
      onClose={onClose}
      zIndexClass="z-[80]"
      backdropClass="bg-slate-900/35"
      maxWidthClass="max-w-md"
      panelClass="rounded-[32px] flex flex-col h-[82vh] max-h-[88vh] overflow-hidden"
    >
      <div className="p-4 pb-3 border-b border-white/60 shrink-0 space-y-3">
        <div className="w-10 h-1.5 rounded-full bg-slate-400/45 mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">Paper Design</h3>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                1-tap presets, spacing &amp; all print rules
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

        <LiquidSegment<DesignTab>
          options={[
            { id: 'presets', label: 'Presets', icon: <Sparkles className="w-3 h-3 text-pink-500 shrink-0" /> },
            { id: 'spacing', label: 'Spacing', icon: <SlidersHorizontal className="w-3 h-3 text-sky-600 shrink-0" /> },
            { id: 'rules', label: 'Rules', icon: <CheckSquare className="w-3 h-3 text-emerald-600 shrink-0" /> },
          ]}
          value={tab}
          onChange={setTab}
          size="md"
        />
      </div>

      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        {tab === 'presets' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => applyPreset('standard')}
                className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
              >
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-slate-900">Standard A4</div>
                <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
                  Balanced 11pt font, 12mm margins &amp; name strip
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('tight')}
                className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                  <Minimize2 className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-slate-900">Tight 2-Col</div>
                <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
                  Compact 9.5pt, 2 columns &amp; 4-col MCQs
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('twoup')}
                className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                  <Columns2 className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-slate-900">2-Up Half Sheet</div>
                <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
                  Print 2 unit-test copies side-by-side on 1 A4
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('primary')}
                className="btn-bouncy glass-card rounded-2xl p-3 text-left space-y-1.5"
              >
                <div className="w-8 h-8 rounded-xl bg-pink-500/15 text-pink-600 flex items-center justify-center">
                  <PenLine className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-slate-900">Primary Worksheet</div>
                <div className="text-[10.5px] font-semibold text-slate-500 leading-snug">
                  Large LKG–Class 2 font + answer writing lines
                </div>
              </button>
            </div>

            {(hasFillSections || hasMatchQuestions) && (
              <SettingGroup title="Smart Question Polish">
                {hasFillSections && (
                  <SettingRow
                    icon={<Sparkles className="w-4 h-4 text-emerald-600" />}
                    title="Auto-Fill Word Banks"
                    subtitle="Create help boxes for Fill-in-the-Blank sections"
                    onClick={() => {
                      hapticSuccess();
                      onAutoFillHelpBoxes();
                    }}
                  />
                )}
                {hasMatchQuestions && (
                  <SettingRow
                    icon={<Shuffle className="w-4 h-4 text-amber-600" />}
                    title="Shuffle All Match Columns"
                    subtitle="Randomize Column B across every Match question"
                    onClick={() => {
                      hapticSuccess();
                      onShuffleAllMatches();
                    }}
                  />
                )}
              </SettingGroup>
            )}
          </div>
        )}

        {tab === 'spacing' && (
          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-3 space-y-3">
              <div>
                <div className="flex justify-between text-xs font-extrabold text-slate-800">
                  <span>Font Size</span>
                  <span className="text-sky-600">{fontSize}pt</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={16}
                  step={0.5}
                  value={fontSize}
                  onChange={(e) => onUpdateLayout({ fontSize: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-extrabold text-slate-800">
                  <span>Line Spacing</span>
                  <span className="text-emerald-600">{lineHeight.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={1.1}
                  max={1.9}
                  step={0.05}
                  value={lineHeight}
                  onChange={(e) => onUpdateLayout({ lineHeight: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-extrabold text-slate-800">
                  <span>Page Margins</span>
                  <span className="text-pink-600">{marginMm}mm</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={20}
                  step={1}
                  value={marginMm}
                  onChange={(e) => onUpdateLayout({ marginMm: Number(e.target.value) })}
                  className="w-full accent-pink-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-extrabold text-slate-800">
                  <span>Page Fit Scale</span>
                  <span className="text-amber-600">{Math.round(fitScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.78}
                  max={1.12}
                  step={0.02}
                  value={fitScale}
                  onChange={(e) => onUpdateLayout({ fitScale: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1">
                  Page Columns
                </div>
                <LiquidSegment<'1' | '2'>
                  options={[
                    { id: '1', label: '1 Col' },
                    { id: '2', label: '2 Col' },
                  ]}
                  value={colsStr}
                  onChange={(v) => onUpdateLayout({ columns: Number(v) as 1 | 2 })}
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1">
                  Font Type
                </div>
                <LiquidSegment<'sans' | 'serif'>
                  options={[
                    { id: 'sans', label: 'Sans' },
                    { id: 'serif', label: 'Serif' },
                  ]}
                  value={fontFamily}
                  onChange={(v) => onUpdateLayout({ fontFamily: v })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1 flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-sky-500" /> Paper Font Pack
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {FONT_PACKS.map((fp) => {
                  const active = (layout.fontPack || 'classic') === fp.id;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onUpdateLayout({ fontPack: fp.id });
                      }}
                      className={`btn-bouncy py-2 px-1 rounded-2xl text-center border ${
                        active
                          ? 'glass-nav-pill text-slate-950 border-white shadow-sm'
                          : 'bg-white/50 text-slate-600 border-white/60'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold">{fp.label}</div>
                      <div className="text-[9px] font-semibold text-slate-500">{fp.sample}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1 flex items-center gap-1">
                <Grid2x2 className="w-3.5 h-3.5 text-emerald-500" /> MCQ Option Columns
              </div>
              <LiquidSegment<'auto' | '1' | '2' | '4'>
                options={[
                  { id: 'auto', label: 'Auto' },
                  { id: '1', label: '1 Col' },
                  { id: '2', label: '2 Col' },
                  { id: '4', label: '4 Col' },
                ]}
                value={mcqColsStr}
                onChange={(v) =>
                  onUpdateLayout({
                    mcqColumns: (v === 'auto' ? 'auto' : Number(v)) as McqColumnsMode,
                  })
                }
              />
            </div>

            <SettingGroup title="Sheet Mode">
              <SettingRow
                icon={<PenLine className="w-4 h-4 text-emerald-600" />}
                title="Worksheet Writing Lines"
                subtitle="On-paper answer lines for LKG–Class 2"
                right={
                  <IosSwitch
                    checked={Boolean(layout.worksheetMode)}
                    onChange={(v) => onUpdateLayout({ worksheetMode: v })}
                  />
                }
              />
              <SettingRow
                icon={<Columns2 className="w-4 h-4 text-amber-600" />}
                title="2-Up Half-Page Print"
                subtitle="Fit 2 copies on one landscape A4 sheet"
                right={
                  <IosSwitch
                    checked={Boolean(layout.twoUpMode)}
                    onChange={(v) => onUpdateLayout({ twoUpMode: v })}
                  />
                }
              />
            </SettingGroup>
          </div>
        )}

        {tab === 'rules' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1">
                True / False Format
              </div>
              <LiquidSegment<TrueFalseStyle>
                options={[
                  { id: 'box', label: '☐ Box' },
                  { id: 'tf', label: '[T/F]' },
                  { id: 'full', label: 'Full' },
                  { id: 'none', label: 'Hide' },
                ]}
                value={tfStyle}
                onChange={(v) => onUpdateLayout({ tfStyle: v })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1">
                Question Prefix
              </div>
              <LiquidSegment<QuestionPrefixStyle>
                options={[
                  { id: 'auto', label: 'Auto' },
                  { id: 'Q', label: 'Q1.' },
                  { id: 'num', label: '1.' },
                  { id: 'hi', label: 'प्र.1' },
                ]}
                value={qPrefix}
                onChange={(v) => onUpdateLayout({ qPrefixStyle: v })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider px-1">
                Question Numbering
              </div>
              <LiquidSegment<NumberingMode>
                options={[
                  { id: 'continuous', label: 'Continuous (1..20)' },
                  { id: 'per-section', label: 'Reset Per Section' },
                ]}
                value={numMode}
                onChange={(v) => onUpdateLayout({ numberingMode: v })}
              />
            </div>

            <SettingGroup title="Paper & Header Toggles">
              <SettingRow
                icon={<Frame className="w-4 h-4 text-slate-700" />}
                title="Page Border Frame"
                right={
                  <IosSwitch
                    checked={Boolean(layout.showBorder)}
                    onChange={(v) => onUpdateLayout({ showBorder: v })}
                  />
                }
              />
              <SettingRow
                icon={<Tag className="w-4 h-4 text-emerald-600" />}
                title="Marks Badge [2]"
                right={
                  <IosSwitch
                    checked={layout.showMarksBadge !== false}
                    onChange={(v) => onUpdateLayout({ showMarksBadge: v })}
                  />
                }
              />
              <SettingRow
                icon={<Minimize2 className="w-4 h-4 text-sky-600" />}
                title="Compact Header"
                right={
                  <IosSwitch
                    checked={Boolean(layout.compactHeader)}
                    onChange={(v) => onUpdateLayout({ compactHeader: v })}
                  />
                }
              />
              <SettingRow
                icon={<UserSquare2 className="w-4 h-4 text-sky-600" />}
                title="Student Name / Roll Strip"
                right={
                  <IosSwitch
                    checked={layout.showStudentStrip !== false}
                    onChange={(v) => onUpdateLayout({ showStudentStrip: v })}
                  />
                }
              />
              <SettingRow
                icon={<Layers className="w-4 h-4 text-indigo-600" />}
                title="Section Total Marks"
                right={
                  <IosSwitch
                    checked={layout.showSectionMarks !== false}
                    onChange={(v) => onUpdateLayout({ showSectionMarks: v })}
                  />
                }
              />
              <SettingRow
                icon={<FileText className="w-4 h-4 text-slate-600" />}
                title="Running Header (Page 2+)"
                right={
                  <IosSwitch
                    checked={Boolean(layout.showRunningHeader)}
                    onChange={(v) => onUpdateLayout({ showRunningHeader: v })}
                  />
                }
              />
              <SettingRow
                icon={<FileSignature className="w-4 h-4 text-emerald-600" />}
                title="Invigilator Signature Box"
                right={
                  <IosSwitch
                    checked={Boolean(layout.showInvigilatorBox)}
                    onChange={(v) => onUpdateLayout({ showInvigilatorBox: v })}
                  />
                }
              />
              <SettingRow
                icon={<FileText className="w-4 h-4 text-amber-600" />}
                title="P.T.O. & Page Footer"
                right={
                  <IosSwitch
                    checked={layout.showPtoFooter !== false && layout.showFooter !== false}
                    onChange={(v) => onUpdateLayout({ showPtoFooter: v, showFooter: v })}
                  />
                }
              />
            </SettingGroup>

            <SettingGroup title="Exam Extras">
              <SettingRow
                icon={<CircleDot className="w-4 h-4 text-emerald-600" />}
                title="Bottom OMR Bubble Strip"
                right={
                  <IosSwitch
                    checked={Boolean(layout.showOmrStrip)}
                    onChange={(v) => onUpdateLayout({ showOmrStrip: v })}
                  />
                }
              />
              <SettingRow
                icon={<BarChart3 className="w-4 h-4 text-pink-600" />}
                title="Blueprint Summary Box"
                right={
                  <IosSwitch
                    checked={Boolean(layout.showBlueprintSummary)}
                    onChange={(v) => onUpdateLayout({ showBlueprintSummary: v })}
                  />
                }
              />
              <SettingRow
                icon={<FilePlus2 className="w-4 h-4 text-sky-600" />}
                title="Append Rough Work Page"
                right={
                  <IosSwitch
                    checked={Boolean(layout.appendRoughWorkPage)}
                    onChange={(v) => onUpdateLayout({ appendRoughWorkPage: v })}
                  />
                }
              />
            </SettingGroup>

            <div className="glass-card rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Stamp className="w-3.5 h-3.5 text-pink-500" /> Diagonal Watermark
                </span>
                {schoolName && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onUpdateLayout({
                        watermarkText: layout.watermarkText ? '' : schoolName.toUpperCase(),
                      });
                    }}
                    className="text-[10.5px] font-extrabold text-sky-600"
                  >
                    {layout.watermarkText ? 'Clear' : 'Use School Name'}
                  </button>
                )}
              </div>
              <input
                type="text"
                value={layout.watermarkText || ''}
                onChange={(e) => onUpdateLayout({ watermarkText: e.target.value })}
                placeholder="Optional faint background text..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
              />
            </div>

            {sections.length > 0 && (
              <div className="glass-card rounded-2xl p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                    Section Marks, Attempt Any &amp; Rules
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {sections.length} Sections
                  </span>
                </div>
                <div className="space-y-2.5">
                  {sections.map((sec) => {
                    const qCount = sec.questions.length;
                    const currentM = Number(sec.questions[0]?.marks ?? 1);
                    const attemptLim =
                      sec.attemptAny && sec.attemptAny > 0 && sec.attemptAny < qCount
                        ? sec.attemptAny
                        : sec.attemptCount && sec.attemptCount > 0 && sec.attemptCount < qCount
                        ? sec.attemptCount
                        : 0;
                    const effectiveQ = attemptLim > 0 ? attemptLim : qCount;
                    const secTotal = Number((effectiveQ * currentM).toFixed(2));

                    return (
                      <div
                        key={sec.id}
                        className="rounded-xl bg-white/75 border border-white p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {sec.title}
                          </span>
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 text-[10px] font-extrabold">
                            {effectiveQ} × {formatMarksValue(currentM)} = {formatMarksValue(secTotal)}m
                          </span>
                        </div>

                        {/* Custom Marks Stepper + Direct Input */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold text-slate-500">
                            Marks / Q
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                const next = Math.max(0.25, Number((currentM - 0.5).toFixed(2)));
                                onSetSectionMarks(sec.id, next);
                              }}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0.25}
                              max={50}
                              step={0.5}
                              value={currentM}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (Number.isFinite(val) && val > 0) {
                                  onSetSectionMarks(sec.id, val);
                                }
                              }}
                              className="w-14 text-center rounded-lg bg-white border border-slate-200 py-0.5 text-xs font-extrabold text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                const next = Math.min(50, Number((currentM + 0.5).toFixed(2)));
                                onSetSectionMarks(sec.id, next);
                              }}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Attempt Any X of Y */}
                        {onUpdateSection && qCount > 1 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-bold text-slate-500">
                              Attempt Any (of {qCount})
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  hapticTap();
                                  const next =
                                    attemptLim === 0
                                      ? qCount - 1
                                      : attemptLim > 1
                                      ? attemptLim - 1
                                      : 1;
                                  onUpdateSection(sec.id, {
                                    attemptAny: next,
                                    attemptCount: next,
                                  });
                                }}
                                className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  hapticTap();
                                  onUpdateSection(sec.id, {
                                    attemptAny: undefined,
                                    attemptCount: undefined,
                                  });
                                }}
                                className={`px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold border min-w-[64px] text-center ${
                                  attemptLim > 0
                                    ? 'bg-sky-600 text-white border-sky-600'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {attemptLim > 0 ? `Any ${attemptLim}` : `All (${qCount})`}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  hapticTap();
                                  if (attemptLim === 0 || attemptLim >= qCount - 1) {
                                    onUpdateSection(sec.id, {
                                      attemptAny: undefined,
                                      attemptCount: undefined,
                                    });
                                  } else {
                                    const next = attemptLim + 1;
                                    onUpdateSection(sec.id, {
                                      attemptAny: next,
                                      attemptCount: next,
                                    });
                                  }
                                }}
                                className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Custom Section Instruction */}
                        {onUpdateSection && (
                          <input
                            type="text"
                            value={sec.instruction || ''}
                            onChange={(e) =>
                              onUpdateSection(sec.id, { instruction: e.target.value })
                            }
                            placeholder="Optional section instruction (e.g. Answer in 30-40 words)..."
                            className="w-full rounded-lg bg-white/90 border border-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </LiquidSheet>
  );
};
