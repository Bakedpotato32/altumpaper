import { SubjectPicker } from './SubjectPicker';
import { hapticTap } from '../lib/haptics';
import { useBackHandler } from '../hooks/useBackHandler';
import { useSheetSwipeDismiss } from '../hooks/useSheetSwipeDismiss';
import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Wand2,
  Clock,
  Edit3,
  Eye,
  FileJson,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  Lock,
  Minus,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BOARD_PRESETS_2026, EXAM_PRESETS, INSTRUCTION_PRESETS } from '../lib/presets';
import {
  BlueprintRow,
  BlueprintTemplate,
  BoardPreset,
  HeaderStyle,
  Language,
  LayoutSettings,
  PaperMeta,
  PromptConfig,
  QuestionType,
  SchoolPreset,
  WorksheetLineStyle,
} from '../lib/types';

interface SetupScreenProps {
  schools: SchoolPreset[];
  onUpdateSchools: (schools: SchoolPreset[]) => void;
  meta: PaperMeta;
  onChangeMeta: (meta: PaperMeta) => void;
  layout: LayoutSettings;
  onChangeLayout: (patch: Partial<LayoutSettings>) => void;
  promptConfig: PromptConfig;
  onChangePromptConfig: (cfg: PromptConfig) => void;
  blueprints: BlueprintTemplate[];
  onUpdateBlueprints: (templates: BlueprintTemplate[]) => void;
  customPresets: BoardPreset[];
  onUpdateCustomPresets: (presets: BoardPreset[]) => void;
  onSheetToggle?: (open: boolean) => void;
  onOpenPrompt: () => void;
  onOpenImport: () => void;
  onOpenPreview: () => void;
  bankStats?: { chapters: number; questions: number };
  lastPaperSummary?: {
    className: string;
    subject: string;
    examName: string;
    questionCount: number;
    totalMarks: number;
  } | null;
  onOpenDigitize?: () => void;
  onOpenBank?: () => void;
}

const QTYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: 'mcq', label: 'MCQ' },
  { value: 'fill', label: 'Fill Blanks' },
  { value: 'tf', label: 'True / False' },
  { value: 'match', label: 'Match' },
  { value: 'short', label: 'Short Answer' },
  { value: 'long', label: 'Long Answer' },
  { value: 'assertion', label: 'Assertion–Reason' },
  { value: 'passage', label: 'Passage / Case Study' },
];

const CLASS_CHIPS = [
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];


export const SetupScreen: React.FC<SetupScreenProps> = ({
  schools,
  onUpdateSchools,
  meta,
  onChangeMeta,
  layout,
  onChangeLayout,
  promptConfig,
  onChangePromptConfig,
  blueprints,
  onUpdateBlueprints,
  customPresets,
  onUpdateCustomPresets,
  onSheetToggle,
  onOpenPrompt,
  onOpenImport,
  onOpenPreview,
  bankStats = { chapters: 0, questions: 0 },
  lastPaperSummary = null,
  onOpenDigitize,
  onOpenBank,
}) => {
  const [showHeaderSheet, setShowHeaderSheet] = useState(false);
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [showNewPresetSheet, setShowNewPresetSheet] = useState(false);
  const [showDirectAI, setShowDirectAI] = useState(bankStats.chapters === 0);

  // Explicit active preset state so tapping again cleanly unselects it
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [prePresetSnapshot, setPrePresetSnapshot] = useState<{
    maxMarks: number;
    time: string;
    readingTimeNote?: boolean;
    mode: PromptConfig['mode'];
    blueprint: BlueprintRow[];
    headerStyle?: HeaderStyle;
    worksheetMode?: boolean;
    worksheetLineStyle?: WorksheetLineStyle;
  } | null>(null);

  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolAddr, setNewSchoolAddr] = useState('');
  const [newSchoolTag, setNewSchoolTag] = useState('');
  const [newSchoolLang, setNewSchoolLang] = useState<Language>('en');

  // Custom Preset form state
  const [presetName, setPresetName] = useState('');
  const [presetMarks, setPresetMarks] = useState(meta.maxMarks);
  const [presetTime, setPresetTime] = useState(meta.time);
  const [presetReadingNote, setPresetReadingNote] = useState(Boolean(meta.readingTimeNote));
  const [presetHeaderStyle, setPresetHeaderStyle] = useState<HeaderStyle>(
    layout?.headerStyle || 'classic'
  );
  const [presetWorksheetMode, setPresetWorksheetMode] = useState<
    'off' | 'single' | 'fourLine'
  >(
    layout?.worksheetMode
      ? layout?.worksheetLineStyle === 'fourLine'
        ? 'fourLine'
        : 'single'
      : 'off'
  );

  const [showSaveBp, setShowSaveBp] = useState(false);
  const [newBpName, setNewBpName] = useState('');

  const isVerbatim = promptConfig.verbatimBookOnly !== false;
  const allPresets = [...BOARD_PRESETS_2026, ...(Array.isArray(customPresets) ? customPresets : [])];

  useEffect(() => {
    onSheetToggle?.(showHeaderSheet || showAddSchool || showNewPresetSheet);
  }, [showHeaderSheet, showAddSchool, showNewPresetSheet, onSheetToggle]);

  useBackHandler(showHeaderSheet, () => setShowHeaderSheet(false));
  const headerSwipe = useSheetSwipeDismiss({
    onDismiss: () => setShowHeaderSheet(false),
    threshold: 80,
  });

  const blueprintTotal = promptConfig.blueprint.reduce(
    (sum, r) => sum + Math.max(0, r.count) * Math.max(0, r.marksEach),
    0
  );

  const selectSchool = (school: SchoolPreset) => {
    onChangeMeta({
      ...meta,
      schoolName: school.name,
      address: school.address,
      tagline: school.tagline || '',
      language: school.defaultLanguage,
      instructions:
        school.defaultLanguage === 'hi'
          ? [...INSTRUCTION_PRESETS.hi]
          : [...INSTRUCTION_PRESETS.en],
      logoBase64: school.logoBase64,
    });
  };

  const restorePrePreset = () => {
    if (prePresetSnapshot) {
      onChangeMeta({
        ...meta,
        maxMarks: prePresetSnapshot.maxMarks,
        time: prePresetSnapshot.time,
        readingTimeNote: prePresetSnapshot.readingTimeNote,
      });
      onChangeLayout({
        headerStyle: prePresetSnapshot.headerStyle,
        worksheetMode: prePresetSnapshot.worksheetMode,
        worksheetLineStyle: prePresetSnapshot.worksheetLineStyle,
      });
      onChangePromptConfig({
        ...promptConfig,
        mode: prePresetSnapshot.mode,
        blueprint: JSON.parse(JSON.stringify(prePresetSnapshot.blueprint)),
      });
      setPrePresetSnapshot(null);
    }
    setActivePresetId(null);
  };

  const toggleBoardPreset = (preset: BoardPreset) => {
    // Tap again to unselect AND restore previous Marks, Time, Mode, Blueprint & Layout
    if (activePresetId === preset.id) {
      restorePrePreset();
      return;
    }

    // Snapshot user's normal settings only when entering preset mode from unselected state
    if (!activePresetId) {
      setPrePresetSnapshot({
        maxMarks: meta.maxMarks,
        time: meta.time,
        readingTimeNote: meta.readingTimeNote,
        mode: promptConfig.mode,
        blueprint: JSON.parse(JSON.stringify(promptConfig.blueprint)),
        headerStyle: layout?.headerStyle,
        worksheetMode: layout?.worksheetMode,
        worksheetLineStyle: layout?.worksheetLineStyle,
      });
    }

    setActivePresetId(preset.id);
    const clonedRows = preset.rows.map((r, i) => ({
      ...r,
      id: `bp-${Date.now()}-${i}`,
    }));

    onChangeMeta({
      ...meta,
      maxMarks: preset.maxMarks,
      time: preset.time,
      readingTimeNote: preset.readingTimeNote,
    });

    if (preset.headerStyle || typeof preset.worksheetMode === 'boolean') {
      const layoutPatch: Partial<LayoutSettings> = {};
      if (preset.headerStyle) layoutPatch.headerStyle = preset.headerStyle;
      if (typeof preset.worksheetMode === 'boolean') {
        layoutPatch.worksheetMode = preset.worksheetMode;
        if (preset.worksheetLineStyle) {
          layoutPatch.worksheetLineStyle = preset.worksheetLineStyle;
        }
      }
      onChangeLayout(layoutPatch);
    }

    onChangePromptConfig({
      ...promptConfig,
      mode: 'textbook',
      blueprint: clonedRows,
    });
  };

  const openCreatePresetSheet = () => {
    setPresetName('');
    setPresetMarks(blueprintTotal > 0 ? blueprintTotal : meta.maxMarks);
    setPresetTime(meta.time);
    setPresetReadingNote(Boolean(meta.readingTimeNote));
    setPresetHeaderStyle(layout?.headerStyle || 'classic');
    setPresetWorksheetMode(
      layout?.worksheetMode
        ? layout?.worksheetLineStyle === 'fourLine'
          ? 'fourLine'
          : 'single'
        : 'off'
    );
    setShowNewPresetSheet(true);
  };

  const handleSaveCustomPreset = () => {
    if (!presetName.trim()) return;
    const wsTag =
      presetWorksheetMode === 'fourLine'
        ? ' • 4-Line'
        : presetWorksheetMode === 'single'
        ? ' • Lines'
        : '';
    const newPreset: BoardPreset = {
      id: 'custom-' + Date.now(),
      label: presetName.trim(),
      badge: `${presetMarks}m • ${presetTime}${wsTag}`,
      maxMarks: presetMarks,
      time: presetTime.trim() || '1 Hr',
      readingTimeNote: presetReadingNote,
      isCustom: true,
      headerStyle: presetHeaderStyle,
      worksheetMode: presetWorksheetMode !== 'off',
      worksheetLineStyle:
        presetWorksheetMode === 'fourLine' ? 'fourLine' : 'single',
      rows: JSON.parse(JSON.stringify(promptConfig.blueprint)),
    };
    const updated = [...customPresets, newPreset];
    onUpdateCustomPresets(updated);
    setActivePresetId(newPreset.id);
    setShowNewPresetSheet(false);
  };

  const handleDeleteCustomPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateCustomPresets(customPresets.filter((p) => p.id !== id));
    if (activePresetId === id) restorePrePreset();
  };

  const handleAddSchool = () => {
    if (!newSchoolName.trim()) return;
    const preset: SchoolPreset = {
      id: 'school-' + Date.now(),
      name: newSchoolName.trim(),
      address: newSchoolAddr.trim(),
      tagline: newSchoolTag.trim(),
      defaultLanguage: newSchoolLang,
    };
    const updated = [...schools, preset];
    onUpdateSchools(updated);
    selectSchool(preset);
    setNewSchoolName('');
    setNewSchoolAddr('');
    setNewSchoolTag('');
    setShowAddSchool(false);
  };

  const handleDeleteSchool = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (schools.length <= 1) return;
    onUpdateSchools(schools.filter((s) => s.id !== id));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 180;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.filter = 'grayscale(100%) contrast(165%)';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const bwLogo = canvas.toDataURL('image/png');
        onChangeMeta({ ...meta, logoBase64: bwLogo });
        const updated = schools.map((s) =>
          s.name === meta.schoolName ? { ...s, logoBase64: bwLogo } : s
        );
        onUpdateSchools(updated);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const updateBlueprintRow = (id: string, patch: Partial<BlueprintRow>) => {
    setActivePresetId(null);
    const next = promptConfig.blueprint.map((row) =>
      row.id === id ? { ...row, ...patch } : row
    );
    onChangePromptConfig({ ...promptConfig, blueprint: next });
  };

  const addBlueprintRow = () => {
    setActivePresetId(null);
    const next: BlueprintRow = {
      id: 'bp-' + Date.now(),
      type: 'short',
      label: 'Short Answer',
      count: 2,
      marksEach: 2,
    };
    onChangePromptConfig({
      ...promptConfig,
      blueprint: [...promptConfig.blueprint, next],
    });
  };

  const removeBlueprintRow = (id: string) => {
    setActivePresetId(null);
    onChangePromptConfig({
      ...promptConfig,
      blueprint: promptConfig.blueprint.filter((r) => r.id !== id),
    });
  };

  const applyBlueprintTemplate = (tpl: BlueprintTemplate) => {
    setActivePresetId(null);
    const clonedRows = tpl.rows.map((r, i) => ({
      ...r,
      id: `bp-${Date.now()}-${i}`,
    }));
    onChangePromptConfig({ ...promptConfig, blueprint: clonedRows });
    const sum = clonedRows.reduce((acc, r) => acc + r.count * r.marksEach, 0);
    if (sum > 0) onChangeMeta({ ...meta, maxMarks: sum });
  };

  const saveCurrentBlueprint = () => {
    if (!newBpName.trim()) return;
    const nextTpl: BlueprintTemplate = {
      id: 'tpl-' + Date.now(),
      name: newBpName.trim(),
      rows: JSON.parse(JSON.stringify(promptConfig.blueprint)),
    };
    onUpdateBlueprints([...blueprints, nextTpl]);
    setNewBpName('');
    setShowSaveBp(false);
  };

  const langLabel =
    meta.language === 'hi' ? 'हिन्दी' : meta.language === 'bilingual' ? 'Bilingual' : 'English';

  return (
    <div className="space-y-4 pb-28">
      {/* 1. School Switcher Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
        {schools.map((s) => {
          const active = meta.schoolName === s.name;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => selectSchool(s)}
              className={`btn-bouncy shrink-0 rounded-full px-4 py-2.5 flex items-center gap-2 border transition-all ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/15'
                  : 'glass-pill text-slate-700 border-white/95'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  active ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
              <span className="text-xs font-extrabold whitespace-nowrap">{s.name}</span>
              {schools.length > 1 && !active && (
                <span
                  onClick={(e) => handleDeleteSchool(s.id, e)}
                  className="ml-0.5 text-slate-400 hover:text-rose-500"
                >
                  <X className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowAddSchool(true)}
          className="btn-bouncy shrink-0 w-10 h-10 rounded-full glass-pill text-sky-600 flex items-center justify-center"
          title="Add School Preset"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Continue Last Paper Quick-Resume Card */}
      {lastPaperSummary && (
        <section className="glass-card rounded-[24px] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                Continue Last Paper
              </span>
            </div>
            <div className="text-xs font-extrabold text-slate-900 truncate">
              {lastPaperSummary.className} • {lastPaperSummary.subject}
              <span className="font-bold text-slate-500"> — {lastPaperSummary.examName}</span>
            </div>
            <div className="text-[10.5px] font-bold text-slate-500">
              {lastPaperSummary.questionCount} Q{lastPaperSummary.questionCount === 1 ? '' : 's'} •{' '}
              {lastPaperSummary.totalMarks} Marks
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onOpenPreview();
            }}
            className="btn-bouncy shrink-0 px-3.5 py-2.5 rounded-2xl bg-slate-900 text-white text-[11px] font-extrabold shadow-sm flex items-center gap-1"
          >
            Resume in Studio
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* 3. Active Paper Hero Card */}
      <section
        onClick={() => setShowHeaderSheet(true)}
        className="btn-bouncy liquid-surface rounded-[28px] p-4 cursor-pointer relative overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700">
                {meta.examName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-700">
                {meta.session}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-500/15 text-pink-700">
                {langLabel}
              </span>
              {meta.readingTimeNote && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-800">
                  +15m Read
                </span>
              )}
            </div>

            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight truncate pt-0.5">
              {meta.className} • {meta.subject}
            </h2>
            <p className="text-xs font-medium text-slate-500 truncate">
              {meta.schoolName} — {meta.address}
            </p>
          </div>

          <div className="w-10 h-10 rounded-2xl bg-white/90 border border-slate-200/70 text-sky-600 flex items-center justify-center shrink-0 shadow-sm">
            <Edit3 className="w-4 h-4" />
          </div>
        </div>

        <div className="mt-3.5 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3 text-slate-700 font-bold">
            <span className="flex items-center gap-1">
              <GraduationCap className="w-4 h-4 text-emerald-500" />
              {meta.maxMarks} Marks
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4 text-amber-500" />
              {meta.time}
            </span>
          </div>
          <span className="text-xs font-extrabold text-sky-600 flex items-center gap-0.5">
            Edit Header <ChevronRight className="w-4 h-4" />
          </span>
        </div>
      </section>

      {/* ===== PRIORITY #1: OFFLINE BOOK BANK HERO ===== */}
      <section className="rounded-[30px] p-4 bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-600 text-white shadow-xl shadow-sky-200/80 space-y-3.5 relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Priority #1 · Offline Forever
            </div>
            <h3 className="text-base font-extrabold leading-tight">
              Book Bank Paper Builder
            </h3>
            <p className="text-[11px] font-medium text-white/90 leading-snug">
              Digitize textbook exercises once → generate unlimited exams offline in 10 seconds.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-2xl bg-white/15 backdrop-blur-md text-center shrink-0">
            <div className="text-sm font-extrabold leading-none">{bankStats.chapters}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-white/85 mt-0.5">
              Chapters
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenDigitize?.()}
            className="btn-bouncy py-3 px-3 rounded-2xl bg-white text-emerald-800 text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Digitize Chapter
          </button>
          <button
            type="button"
            onClick={() => onOpenBank?.()}
            className="btn-bouncy py-3 px-3 rounded-2xl bg-slate-900/90 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Wand2 className="w-4 h-4 text-emerald-400" />
            {bankStats.questions > 0 ? `Build (${bankStats.questions} Qs)` : 'Open Book Bank'}
          </button>
        </div>
      </section>

      {/* ===== PRIORITY #2: QUICK DIRECT AI PAPER (COLLAPSIBLE) ===== */}
      <button
        type="button"
        onClick={() => setShowDirectAI((v) => !v)}
        className="btn-bouncy w-full liquid-surface rounded-[22px] px-4 py-3 flex items-center justify-between gap-2 text-left"
      >
        <div className="min-w-0">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-pink-600">
            Method 2 · Quick Direct AI Paper
          </div>
          <div className="text-xs font-extrabold text-slate-800 truncate">
            Handwritten Sheet, Exam Presets &amp; Direct Prompt
          </div>
        </div>
        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
          {showDirectAI ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {showDirectAI && (
        <div className="space-y-4">
      {/* 3. Toggleable Board & Custom Exam Presets */}
      <section className="liquid-surface rounded-[26px] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Award className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-slate-900 truncate">
                Exam Presets (Tap to Toggle)
              </h3>
              <p className="text-[10px] text-slate-500 truncate">
                {activePresetId
                  ? 'Tap active preset again to unselect'
                  : 'Apply board rules or create your own'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreatePresetSheet}
            className="btn-bouncy shrink-0 px-2.5 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center gap-1 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {allPresets.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <div
                key={preset.id}
                onClick={() => toggleBoardPreset(preset)}
                className={`btn-bouncy relative cursor-pointer p-2.5 rounded-2xl text-left border transition-all ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-emerald-400/70'
                    : preset.isCustom
                    ? 'bg-emerald-50/70 text-slate-800 border-emerald-200/80'
                    : 'bg-white/85 text-slate-800 border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="text-xs font-extrabold leading-tight truncate">
                    {preset.label}
                  </div>
                  {preset.isCustom ? (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteCustomPreset(preset.id, e)}
                      className={`p-0.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'text-white/70 hover:text-rose-300'
                          : 'text-slate-400 hover:text-rose-500'
                      }`}
                      title="Delete custom preset"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                </div>
                <div
                  className={`text-[10px] mt-0.5 truncate ${
                    isSelected ? 'text-white/75' : 'text-slate-500'
                  }`}
                >
                  {preset.badge}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Source Mode Selector & Blueprint */}
      <section className="liquid-surface rounded-[28px] p-4 space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold text-slate-800">Source Material</h3>
          <p className="text-[11px] text-slate-500">Pick what photos you will attach in AI</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangePromptConfig({ ...promptConfig, mode: 'handwritten' })}
            className={`btn-bouncy p-3.5 rounded-2xl text-left border transition-all ${
              promptConfig.mode === 'handwritten'
                ? 'bg-gradient-to-br from-emerald-500 to-sky-500 text-white border-transparent shadow-lg shadow-sky-200/80'
                : 'bg-white/80 text-slate-700 border-white/95'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center mb-2 ${
                promptConfig.mode === 'handwritten'
                  ? 'bg-white/20 text-white'
                  : 'bg-sky-50 text-sky-600'
              }`}
            >
              <PenTool className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold">Handwritten Sheet</div>
            <div
              className={`text-[11px] mt-0.5 leading-snug ${
                promptConfig.mode === 'handwritten' ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              Exact copy from pen paper
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangePromptConfig({ ...promptConfig, mode: 'textbook' })}
            className={`btn-bouncy p-3.5 rounded-2xl text-left border transition-all ${
              promptConfig.mode === 'textbook'
                ? 'bg-gradient-to-br from-amber-500 via-pink-500 to-rose-500 text-white border-transparent shadow-lg shadow-pink-200/80'
                : 'bg-white/80 text-slate-700 border-white/95'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center mb-2 ${
                promptConfig.mode === 'textbook'
                  ? 'bg-white/20 text-white'
                  : 'bg-pink-50 text-pink-600'
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold">Book Exercises</div>
            <div
              className={`text-[11px] mt-0.5 leading-snug ${
                promptConfig.mode === 'textbook' ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              Generate by marks blueprint
            </div>
          </button>
        </div>

        {/* Textbook Blueprint Builder */}
        {promptConfig.mode === 'textbook' && (
          <div className="space-y-3 pt-3 border-t border-slate-200/60 animate-slide-up">
            <input
              type="text"
              value={promptConfig.chaptersRange}
              onChange={(e) =>
                onChangePromptConfig({ ...promptConfig, chaptersRange: e.target.value })
              }
              placeholder="Chapters scope (e.g. Lesson 4 to Lesson 8)"
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Saved Blueprints</span>
                <button
                  type="button"
                  onClick={() => setShowSaveBp(!showSaveBp)}
                  className="text-xs font-extrabold text-sky-600"
                >
                  {showSaveBp ? 'Cancel' : '+ Save Current'}
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {blueprints.map((tpl) => (
                  <div
                    key={tpl.id}
                    onClick={() => applyBlueprintTemplate(tpl)}
                    className="btn-bouncy shrink-0 cursor-pointer px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                  >
                    <span>{tpl.name}</span>
                    {blueprints.length > 1 && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateBlueprints(blueprints.filter((b) => b.id !== tpl.id));
                        }}
                        className="text-slate-400 hover:text-rose-500 pl-0.5"
                      >
                        ×
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {showSaveBp && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newBpName}
                    onChange={(e) => setNewBpName(e.target.value)}
                    placeholder="Template name (e.g. 40m Science)"
                    className="glass-input flex-1 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={saveCurrentBlueprint}
                    className="btn-bouncy px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700">Marks Blueprint</span>
                <button
                  type="button"
                  onClick={() =>
                    blueprintTotal > 0 && onChangeMeta({ ...meta, maxMarks: blueprintTotal })
                  }
                  className={`btn-bouncy px-3 py-1 rounded-full text-xs font-extrabold ${
                    blueprintTotal === meta.maxMarks
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {blueprintTotal} / {meta.maxMarks}m
                  {blueprintTotal !== meta.maxMarks ? ' • Sync' : ' ✓'}
                </button>
              </div>

              {promptConfig.blueprint.map((row) => (
                <div
                  key={row.id}
                  className="bg-white/90 p-2.5 rounded-2xl border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={row.type}
                      onChange={(e) => {
                        const t = e.target.value as QuestionType;
                        const found = QTYPE_OPTIONS.find((o) => o.value === t);
                        updateBlueprintRow(row.id, {
                          type: t,
                          label: found ? found.label : row.label,
                        });
                      }}
                      className="flex-1 glass-input rounded-xl px-2.5 py-2 text-xs font-bold"
                    >
                      {QTYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <span className="text-xs font-extrabold text-emerald-700 px-2 py-1 rounded-lg bg-emerald-50">
                      ={row.count * row.marksEach}m
                    </span>

                    <button
                      type="button"
                      onClick={() => removeBlueprintRow(row.id)}
                      className="p-2 rounded-xl bg-rose-50 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                      <span className="text-[11px] font-bold text-slate-500">Questions</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlueprintRow(row.id, { count: Math.max(1, row.count - 1) })
                          }
                          className="btn-bouncy w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold text-slate-900">
                          {row.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateBlueprintRow(row.id, { count: row.count + 1 })}
                          className="btn-bouncy w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                      <span className="text-[11px] font-bold text-slate-500">Marks ea</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateBlueprintRow(row.id, {
                              marksEach: Math.max(0.5, Number((row.marksEach - 0.5).toFixed(1))),
                            })
                          }
                          className="btn-bouncy w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold text-emerald-700">
                          {row.marksEach}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlueprintRow(row.id, {
                              marksEach: Number((row.marksEach + 0.5).toFixed(1)),
                            })
                          }
                          className="btn-bouncy w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addBlueprintRow}
                className="btn-bouncy w-full py-2.5 rounded-2xl border border-dashed border-sky-300 text-sky-600 text-xs font-extrabold bg-sky-50/40 flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add Question Type Row
              </button>
            </div>
          </div>
        )}

        {/* Strict Verbatim Lock + Answer Key Toggle + Note */}
        <div className="space-y-2.5 pt-1">
          <input
            type="text"
            value={promptConfig.extraNotes}
            onChange={(e) => onChangePromptConfig({ ...promptConfig, extraNotes: e.target.value })}
            placeholder="Optional note for AI (e.g. include 2 internal OR choices)"
            className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
          />

          <button
            type="button"
            onClick={() =>
              onChangePromptConfig({
                ...promptConfig,
                verbatimBookOnly: !isVerbatim,
              })
            }
            className="btn-bouncy w-full flex items-center justify-between p-3 rounded-2xl bg-sky-50/80 border border-sky-200/80 text-left"
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-600 shrink-0" />
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Strict Verbatim Book-Only Lock
                </div>
                <div className="text-[10px] text-slate-500">
                  Forces AI to copy exact book wording (zero invented Qs)
                </div>
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                isVerbatim ? 'bg-sky-500' : 'bg-slate-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  isVerbatim ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangePromptConfig({
                ...promptConfig,
                includeAnswers: !promptConfig.includeAnswers,
              })
            }
            className="btn-bouncy w-full flex items-center justify-between p-3 rounded-2xl bg-white/80 border border-white/95 text-left"
          >
            <div>
              <div className="text-xs font-extrabold text-slate-800">Include Teacher Answer Key</div>
              <div className="text-[11px] text-slate-500">
                1-tap toggle to print answers separately
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                promptConfig.includeAnswers ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  promptConfig.includeAnswers ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>
      </section>

      {/* 5. Primary Action Dock */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onOpenPrompt}
          className="btn-bouncy w-full py-4 rounded-[24px] bg-gradient-to-r from-emerald-500 via-sky-500 to-blue-500 text-white font-extrabold text-sm shadow-xl shadow-sky-200/80 flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          1. Generate &amp; Copy AI Prompt
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="btn-bouncy py-3.5 rounded-[22px] bg-gradient-to-r from-pink-500 to-amber-500 text-white font-extrabold text-xs shadow-lg shadow-pink-200/70 flex items-center justify-center gap-1.5"
          >
            <FileJson className="w-4 h-4" />
            2. Paste AI JSON
          </button>

          <button
            type="button"
            onClick={onOpenPreview}
            className="btn-bouncy py-3.5 rounded-[22px] glass-pill text-slate-800 font-extrabold text-xs flex items-center justify-center gap-1.5"
          >
            <Eye className="w-4 h-4 text-sky-500" />
            Open A4 Studio
          </button>
        </div>
      </div>

        </div>
      )}

      {/* ===== iOS Bottom Sheet: Create Custom Named Preset ===== */}
      {showNewPresetSheet && (
        <div
          onClick={() => setShowNewPresetSheet(false)}
          className="fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[32px] p-4 space-y-3.5 max-h-[88vh] overflow-y-auto animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">New Custom Preset</h3>
                  <p className="text-[11px] text-slate-500">
                    Saves current blueprint + layout rules for 1-tap reuse
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPresetSheet(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 ml-1">Preset Name</label>
              <input
                type="text"
                placeholder="e.g. Winner's UT-1 (20m) or LKG Worksheet"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-bold mt-0.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Max Marks</label>
                <input
                  type="number"
                  value={presetMarks}
                  onChange={(e) => setPresetMarks(Number(e.target.value) || 0)}
                  className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs font-extrabold text-emerald-700 mt-0.5"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Duration / Time</label>
                <input
                  type="text"
                  value={presetTime}
                  onChange={(e) => setPresetTime(e.target.value)}
                  placeholder="e.g. 1 Hr / 3 Hrs 15 Min"
                  className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs font-bold mt-0.5"
                />
              </div>
            </div>

            {/* Linked Header Style */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-500 ml-1">Header Template</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'classic', label: 'Classic' },
                    { id: 'cbse', label: 'CBSE Box' },
                    { id: 'compact', label: 'Compact' },
                  ] as { id: HeaderStyle; label: string }[]
                ).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setPresetHeaderStyle(h.id)}
                    className={`btn-bouncy py-2 rounded-xl text-xs font-bold border ${
                      presetHeaderStyle === h.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Linked Primary Worksheet Mode */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-500 ml-1">
                Worksheet Writing Lines (LKG–Class 2)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'single', label: 'Single Ruled' },
                    { id: 'fourLine', label: '4-Line' },
                  ] as const
                ).map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => setPresetWorksheetMode(ws.id)}
                    className={`btn-bouncy py-2 rounded-xl text-xs font-bold border ${
                      presetWorksheetMode === ws.id
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {ws.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPresetReadingNote(!presetReadingNote)}
              className="btn-bouncy w-full flex items-center justify-between p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-left"
            >
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Include 15-Min Reading Note
                </div>
                <div className="text-[10px] text-slate-600">Board exam reading time notice</div>
              </div>
              <div
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  presetReadingNote ? 'bg-amber-500' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    presetReadingNote ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>

            <button
              type="button"
              disabled={!presetName.trim()}
              onClick={handleSaveCustomPreset}
              className="btn-bouncy w-full py-3.5 rounded-2xl bg-slate-900 disabled:opacity-40 text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Save Custom Preset
            </button>
          </div>
        </div>
      )}

      {/* ===== iOS Bottom Sheet: Edit Paper Header Details (with 1-Tap Class & Subject Chips) ===== */}
      {showHeaderSheet && (
        <div
          onClick={() => setShowHeaderSheet(false)}
          style={{
            ...headerSwipe.backdropStyle,
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          }}
          className="fixed inset-0 z-[80] bg-slate-900/30 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4 animate-backdrop-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={headerSwipe.sheetStyle}
            className={`glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden ${
              headerSwipe.dragY === 0 && !headerSwipe.isClosing ? 'animate-sheet-up' : ''
            }`}
          >
            <div
              {...headerSwipe.handleProps}
              className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2 touch-none select-none"
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Paper Header Details</h3>
                  <p className="text-[11px] text-slate-500">Printed at the top of the A4 sheet</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHeaderSheet(false)}
                  aria-label="Close"
                  className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {schools.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1 ml-1">
                    <Building2 className="w-3 h-3" /> 1-Tap School Profile Switcher
                  </label>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {schools.map((sch) => {
                      const active = meta.schoolName === sch.name;
                      return (
                        <button
                          key={sch.id}
                          type="button"
                          onClick={() => {
                            hapticTap();
                            selectSchool(sch);
                          }}
                          className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border max-w-[220px] flex items-center gap-1.5 ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {sch.logoBase64 && (
                            <img
                              src={sch.logoBase64}
                              alt=""
                              className="w-3.5 h-3.5 rounded-full object-contain bg-white shrink-0"
                            />
                          )}
                          <span className="truncate">{sch.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-white/90 border border-slate-200/70">
                <div className="flex items-center gap-2.5">
                  {meta.logoBase64 ? (
                    <img
                      src={meta.logoBase64}
                      alt="Logo"
                      className="w-10 h-10 object-contain rounded-xl border border-slate-200 bg-white p-0.5"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-extrabold text-slate-800">School B&amp;W Logo</div>
                    <div className="text-[10px] text-slate-500">Auto-converted to crisp monochrome</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {meta.logoBase64 && (
                    <button
                      type="button"
                      onClick={() => onChangeMeta({ ...meta, logoBase64: undefined })}
                      className="px-2 py-1 text-xs font-bold text-rose-500"
                    >
                      Clear
                    </button>
                  )}
                  <label className="btn-bouncy cursor-pointer px-3 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold">
                    {meta.logoBase64 ? 'Change' : 'Upload'}
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">School Name</label>
                <input
                  type="text"
                  value={meta.schoolName}
                  onChange={(e) => onChangeMeta({ ...meta, schoolName: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-bold text-slate-800 mt-0.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Address</label>
                  <input
                    type="text"
                    value={meta.address}
                    onChange={(e) => onChangeMeta({ ...meta, address: e.target.value })}
                    className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Session</label>
                  <input
                    type="text"
                    value={meta.session}
                    onChange={(e) => onChangeMeta({ ...meta, session: e.target.value })}
                    className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs font-bold mt-0.5"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Exam Name</label>
                <input
                  type="text"
                  value={meta.examName}
                  onChange={(e) => onChangeMeta({ ...meta, examName: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold mt-0.5"
                />
                <div className="flex gap-1.5 overflow-x-auto mt-2 pb-0.5">
                  {EXAM_PRESETS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => onChangeMeta({ ...meta, examName: ex })}
                      className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                        meta.examName === ex
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              {/* Class with 1-Tap Chips */}
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Class</label>
                <input
                  type="text"
                  value={meta.className}
                  onChange={(e) => onChangeMeta({ ...meta, className: e.target.value })}
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold mt-0.5"
                />
                <div className="flex gap-1.5 overflow-x-auto mt-1.5 pb-0.5">
                  {CLASS_CHIPS.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => onChangeMeta({ ...meta, className: cls })}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        meta.className === cls
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject with Custom Memory & 1-Tap Chips */}
              <SubjectPicker
                value={meta.subject}
                onChange={(nextSub) => onChangeMeta({ ...meta, subject: nextSub })}
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Max Marks</label>
                  <input
                    type="number"
                    value={meta.maxMarks}
                    onChange={(e) =>
                      onChangeMeta({ ...meta, maxMarks: Number(e.target.value) || 0 })
                    }
                    className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs font-extrabold text-emerald-700 mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Time</label>
                  <input
                    type="text"
                    value={meta.time}
                    onChange={(e) => onChangeMeta({ ...meta, time: e.target.value })}
                    className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs font-bold mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Date</label>
                  <input
                    type="text"
                    value={meta.date}
                    onChange={(e) => onChangeMeta({ ...meta, date: e.target.value })}
                    placeholder="Optional"
                    className="glass-input w-full rounded-2xl px-3 py-2.5 text-xs mt-0.5"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onChangeMeta({ ...meta, readingTimeNote: !meta.readingTimeNote })
                }
                className="btn-bouncy w-full flex items-center justify-between p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-left"
              >
                <div>
                  <div className="text-xs font-extrabold text-slate-800">
                    15-Min Board Reading Time Note
                  </div>
                  <div className="text-[10px] text-slate-600">
                    Prints official UP Board / CBSE 15-minute reading notice
                  </div>
                </div>
                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                    meta.readingTimeNote ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      meta.readingTimeNote ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>

              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-bold text-slate-500 ml-1 flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5 text-pink-500" /> Language &amp; Instructions
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'en', label: 'English' },
                      { id: 'hi', label: 'हिन्दी' },
                      { id: 'bilingual', label: 'Both' },
                    ] as { id: Language; label: string }[]
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() =>
                        onChangeMeta({
                          ...meta,
                          language: lang.id,
                          instructions:
                            lang.id === 'hi'
                              ? [...INSTRUCTION_PRESETS.hi]
                              : [...INSTRUCTION_PRESETS.en],
                        })
                      }
                      className={`btn-bouncy py-2.5 rounded-2xl text-xs font-bold border ${
                        meta.language === lang.id
                          ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white border-transparent'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200/70 bg-white/75 shrink-0">
              <button
                type="button"
                onClick={() => setShowHeaderSheet(false)}
                className="btn-bouncy w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-sm flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== iOS Bottom Sheet: Add School Preset ===== */}
      {showAddSchool && (
        <div
          onClick={() => setShowAddSchool(false)}
          className="fixed inset-0 z-[80] bg-slate-900/30 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[32px] p-4 space-y-3 animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-emerald-500 text-white flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">New School Preset</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSchool(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              placeholder="School Name"
              value={newSchoolName}
              onChange={(e) => setNewSchoolName(e.target.value)}
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-bold"
            />
            <input
              type="text"
              placeholder="Address"
              value={newSchoolAddr}
              onChange={(e) => setNewSchoolAddr(e.target.value)}
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Subtitle (optional)"
                value={newSchoolTag}
                onChange={(e) => setNewSchoolTag(e.target.value)}
                className="glass-input rounded-2xl px-3 py-2.5 text-xs"
              />
              <select
                value={newSchoolLang}
                onChange={(e) => setNewSchoolLang(e.target.value as Language)}
                className="glass-input rounded-2xl px-3 py-2.5 text-xs font-bold"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="bilingual">Bilingual</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleAddSchool}
              className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-sm font-extrabold shadow-md"
            >
              Save School Preset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
