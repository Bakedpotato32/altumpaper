import React, { useEffect, useMemo, useState } from 'react';
import { LiquidSegment } from './LiquidSegment';
import { useBackHandler } from '../hooks/useBackHandler';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckSquare,
  Image as ImageIcon,
  ListChecks,
  Lock,
  Unlock,
  Minus,
  PenLine,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Square,
  Star,
  Wand2,
  X,
  ChevronDown,
  ChevronUp,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';
import {
  buildPaperFromSelectedBankItems,
  generateAutoPaperFromBank,
} from '../lib/chapterBank';
import type { ChapterSummary } from '../lib/chapterBank';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { showUndoSnackbar } from '../lib/toast';
import { rememberCustomSubject } from '../lib/storage';
import { SubjectPicker } from './SubjectPicker';
import { QuickHeaderSheet } from './QuickHeaderSheet';
import { formatMarksValue } from '../lib/paperHelpers';
import {
  autoBalanceBlueprint,
  autoFillManualRemaining,
  balanceManualMarks,
  getBlueprintRowMarks,
  getBlueprintTotalMarks,
  getMaxPickableForRow,
} from '../lib/smartBalancer';
import type { AutoBalanceMode, PaperVibe } from '../lib/smartBalancer';
import { BOARD_PRESETS_2026, EXAM_PRESETS } from '../lib/presets';
import type {
  BankQuestion,
  BlueprintRow,
  BoardPreset,
  DifficultyLevel,
  ExamPaper,
  HeaderStyle,
  LayoutSettings,
  PaperMeta,
  QuestionType,
  TrueFalseStyle,
  WorksheetLineStyle,
} from '../lib/types';

export interface WizardSchoolOption {
  id: string;
  name?: string;
  schoolName?: string;
  address?: string;
  schoolAddress?: string;
  logoDataUrl?: string;
  defaultLanguage?: PaperMeta['language'];
}

interface PaperBuilderWizardProps {
  mode: 'auto' | 'manual' | null;
  selectedChapters: ChapterSummary[];
  schools?: WizardSchoolOption[];
  customPresets: BoardPreset[];
  defaultMeta: PaperMeta;
  defaultLayout: LayoutSettings;
  onClose: () => void;
  onComplete: (paper: ExamPaper, usedBankIds: string[], note: string) => void;
  onUpdateBankMeta?: (
    bankId: string,
    patch: { starred?: boolean; pyqTag?: string; difficulty?: DifficultyLevel | undefined }
  ) => void;
  onToast: (msg: string) => void;
}

const TYPE_META: { type: QuestionType; label: string; defaultMarks: number }[] = [
  { type: 'mcq', label: 'MCQ', defaultMarks: 1 },
  { type: 'fill', label: 'Fill Blanks', defaultMarks: 1 },
  { type: 'tf', label: 'True / False', defaultMarks: 1 },
  { type: 'match', label: 'Match', defaultMarks: 4 },
  { type: 'assertion', label: 'Assertion', defaultMarks: 1 },
  { type: 'short', label: 'Short Q', defaultMarks: 2 },
  { type: 'long', label: 'Long Q', defaultMarks: 5 },
  { type: 'passage', label: 'Passage', defaultMarks: 4 },
];

const MARKS_QUICK = [20, 30, 40, 50, 70, 80, 100];
const TIME_QUICK = ['45 Min', '1 Hr', '1 Hr 30 Min', '2 Hrs', '3 Hrs', '3 Hrs 15 Min'];
const TF_STYLES: { id: TrueFalseStyle; label: string }[] = [
  { id: 'box', label: '☐ Box' },
  { id: 'tf', label: '[T/F]' },
  { id: 'full', label: '[True/False]' },
  { id: 'none', label: 'None' },
];

export const PaperBuilderWizard: React.FC<PaperBuilderWizardProps> = ({
  mode,
  selectedChapters,
  schools = [],
  customPresets,
  defaultMeta,
  defaultLayout,
  onClose,
  onComplete,
  onUpdateBankMeta,
  onToast,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  const resolveInitialSubject = () => {
    const metaSub = (defaultMeta.subject || '').trim();
    const bookSub = (selectedChapters[0]?.subject || '').trim();
    // Always preserve the teacher's explicitly configured header subject first
    // (including custom subjects like E.V.S, G.K., Computer, Sanskrit, Science, etc.)
    if (metaSub) return metaSub;
    return bookSub || 'Science';
  };

  // Step 1: Paper Setup State
  const [schoolName, setSchoolName] = useState(defaultMeta.schoolName);
  const [schoolAddress, setSchoolAddress] = useState(defaultMeta.address || '');
  const [paperClassName, setPaperClassName] = useState(
    selectedChapters[0]?.className || defaultMeta.className || 'Class 7'
  );
  const [paperSubject, setPaperSubject] = useState(resolveInitialSubject);
  const [examName, setExamName] = useState(defaultMeta.examName || 'Unit Test - 1');
  const [paperSession, setPaperSession] = useState(defaultMeta.session || '2026-27');
  const [paperDate, setPaperDate] = useState(defaultMeta.date || '');
  const [paperLanguage, setPaperLanguage] = useState(defaultMeta.language || 'en');
  const [showQuickHeader, setShowQuickHeader] = useState(false);
  const [targetMarks, setTargetMarks] = useState<number>(defaultMeta.maxMarks || 20);
  const [targetMarksInput, setTargetMarksInput] = useState<string>(String(defaultMeta.maxMarks || 20));
  const [examTime, setExamTime] = useState(defaultMeta.time || '1 Hr');
  const [readingTimeNote, setReadingTimeNote] = useState(Boolean(defaultMeta.readingTimeNote));
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Step 1: Polish & Layout Rules
  const [tfStyle, setTfStyle] = useState<TrueFalseStyle>(defaultLayout.tfStyle || 'box');
  const [autoHelpBox, setAutoHelpBox] = useState(true);
  const [autoShuffleMatch, setAutoShuffleMatch] = useState(true);
  const [showStudentStrip, setShowStudentStrip] = useState(
    defaultLayout.showStudentStrip ?? Boolean(defaultLayout.worksheetMode)
  );
  const [headerStyle, setHeaderStyle] = useState<HeaderStyle | undefined>(defaultLayout.headerStyle);
  const [worksheetMode, setWorksheetMode] = useState<boolean | undefined>(defaultLayout.worksheetMode);
  const [worksheetLineStyle, setWorksheetLineStyle] = useState<WorksheetLineStyle | undefined>(
    defaultLayout.worksheetLineStyle
  );

  // Step 2: Auto-Generator State
  const [autoRows, setAutoRows] = useState<BlueprintRow[]>([]);
  const [liveAutoBalance, setLiveAutoBalance] = useState(true);
  const [balanceMode, setBalanceMode] = useState<AutoBalanceMode>('full-smart');
  const [paperVibe, setPaperVibe] = useState<PaperVibe>('balanced');
  const [wholeMarksOnly, setWholeMarksOnly] = useState(true);
  const [autoBalanceChapters, setAutoBalanceChapters] = useState(true);
  const [autoOrForLong, setAutoOrForLong] = useState(false);
  const [prioritizeStarred, setPrioritizeStarred] = useState(false);
  const [difficultyMix, setDifficultyMix] = useState<'any' | 'balanced' | 'easy' | 'hard'>('any');
  const [manualStarredOnly, setManualStarredOnly] = useState(false);
  const [manualDiffFilter, setManualDiffFilter] = useState<'ALL' | DifficultyLevel>('ALL');

  // Step 2: Manual Picker State
  const [manualSearch, setManualSearch] = useState('');
  const [showPickerFilters, setShowPickerFilters] = useState(false);
  const [expandedCardIds, setExpandedCardIds] = useState<string[]>([]);
  const [manualChapterFilter, setManualChapterFilter] = useState<string>('ALL');
  const [manualTypeFilter, setManualTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [marksByBankId, setMarksByBankId] = useState<Record<string, number>>({});

  const selectedPool: BankQuestion[] = useMemo(
    () => selectedChapters.flatMap((ch) => ch.items),
    [selectedChapters]
  );

  const availableByType = useMemo(() => {
    const counts: Partial<Record<QuestionType, number>> = {};
    selectedPool.forEach((it) => {
      counts[it.question.type] = (counts[it.question.type] || 0) + 1;
    });
    return counts;
  }, [selectedPool]);

  // Keep text input synced when quick chips or presets change targetMarks
  useEffect(() => {
    setTargetMarksInput((prev) => {
      if (prev === '') return prev;
      return parseInt(prev, 10) === targetMarks ? prev : String(targetMarks);
    });
  }, [targetMarks]);

  // Auto-balance when entering Step 2 in Auto mode
  useEffect(() => {
    if (mode === 'auto' && step === 2 && liveAutoBalance && autoRows.length > 0) {
      const current = getBlueprintTotalMarks(autoRows);
      if (Math.abs(current - targetMarks) > 0.01) {
        setAutoRows((prev) =>
          autoBalanceBlueprint({
            rows: prev,
            targetMarks,
            availableByType,
            mode: balanceMode,
            vibe: paperVibe,
            wholeMarksOnly,
          })
        );
      }
    }
  }, [step, mode]);

  const runSmartBalance = (
    nextMode: AutoBalanceMode = balanceMode,
    nextVibe: PaperVibe = paperVibe,
    nextWhole: boolean = wholeMarksOnly
  ) => {
    setAutoRows((prev) =>
      autoBalanceBlueprint({
        rows: prev,
        targetMarks,
        availableByType,
        mode: nextMode,
        vibe: nextVibe,
        wholeMarksOnly: nextWhole,
      })
    );
  };

  const handleAutoFillTarget = () => {
    hapticSuccess();
    runSmartBalance(balanceMode, paperVibe, wholeMarksOnly);
  };

  const updateAutoRow = (
    rowId: string,
    updater: (r: BlueprintRow, maxCap: number) => BlueprintRow,
    rebalance = true,
    lockEditedRow = true
  ) => {
    setAutoRows((prev) => {
      const editedIndex = prev.findIndex((r) => r.id === rowId);
      if (editedIndex === -1) return prev;
      const next = prev.map((r) => {
        if (r.id !== rowId) return r;
        const maxCap = getMaxPickableForRow(r, availableByType);
        return updater(r, maxCap);
      });
      if (!liveAutoBalance || !rebalance) return next;
      return autoBalanceBlueprint({
        rows: next,
        targetMarks,
        availableByType,
        editedIndex: lockEditedRow ? editedIndex : undefined,
        mode: balanceMode,
        vibe: paperVibe,
        wholeMarksOnly,
      });
    });
  };

  const handleManualAutoFillRemaining = () => {
    hapticSuccess();
    const res = autoFillManualRemaining({
      pool: selectedPool,
      pickedIds,
      marksByBankId,
      targetMarks,
      vibe: paperVibe,
      wholeMarksOnly,
    });
    if (res.addedCount === 0) {
      onToast(
        res.finalMarks >= targetMarks
          ? 'Already at or above target marks!'
          : 'No more matching questions available in selected chapters.'
      );
      return;
    }
    setPickedIds(res.pickedIds);
    setMarksByBankId(res.marksByBankId);
    onToast(`Auto-picked +${res.addedCount} Qs • Total ${formatMarksValue(res.finalMarks)}/${targetMarks}m`);
  };

  const handleManualBalanceMarks = () => {
    if (pickedIds.length === 0) return;
    hapticSuccess();
    const pickedSet = new Set(pickedIds);
    const pickedItems = selectedPool.filter((it) => pickedSet.has(it.id));
    const res = balanceManualMarks({
      pickedItems,
      marksByBankId,
      targetMarks,
      wholeMarksOnly,
    });
    setMarksByBankId(res.marksByBankId);
    onToast(`Balanced marks across ${pickedItems.length} Qs → ${formatMarksValue(res.finalMarks)}/${targetMarks}m`);
  };

  const manualPickedByType = useMemo(() => {
    const pickedSet = new Set(pickedIds);
    const map = new Map<QuestionType, BankQuestion[]>();
    selectedPool.forEach((it) => {
      if (!pickedSet.has(it.id)) return;
      const list = map.get(it.question.type) || [];
      list.push(it);
      map.set(it.question.type, list);
    });
    return Array.from(map.entries());
  }, [pickedIds, selectedPool]);

  const setBulkMarksForManualType = (type: QuestionType, delta: number) => {
    hapticTap();
    const step = wholeMarksOnly ? 1 : 0.5;
    const pickedSet = new Set(pickedIds);
    const matching = selectedPool.filter(
      (it) => pickedSet.has(it.id) && it.question.type === type
    );
    if (matching.length === 0) return;
    const first = matching[0];
    const curr = marksByBankId[first.id] ?? (Number(first.question.marks) || 1);
    const minM = wholeMarksOnly ? 1 : 0.5;
    const nextVal = Math.max(minM, Math.min(20, Number((curr + delta * step).toFixed(1))));
    setMarksByBankId((prev) => {
      const next = { ...prev };
      matching.forEach((it) => {
        next[it.id] = nextVal;
      });
      return next;
    });
  };

  const liveAutoTotalMarks = useMemo(() => getBlueprintTotalMarks(autoRows), [autoRows]);
  const liveManualTotalMarks = useMemo(() => {
    return Number(
      pickedIds
        .reduce((sum, id) => {
          const override = marksByBankId[id];
          if (typeof override === 'number') return sum + override;
          for (const ch of selectedChapters) {
            const found = ch.items.find((it) => it.id === id);
            if (found) return sum + (Number(found.question.marks) || 1);
          }
          return sum + 1;
        }, 0)
        .toFixed(2)
    );
  }, [pickedIds, marksByBankId, selectedChapters]);

  const allPresets = useMemo(
    () => [...BOARD_PRESETS_2026, ...(Array.isArray(customPresets) ? customPresets : [])],
    [customPresets]
  );

  // Reset wizard whenever opened
  useEffect(() => {
    if (!mode) return;
    setStep(1);
    setSchoolName(defaultMeta.schoolName);
    setSchoolAddress(defaultMeta.address || '');
    setPaperClassName((defaultMeta.className || '').trim() || selectedChapters[0]?.className || 'Class 7');
    setPaperSubject(resolveInitialSubject());
    setExamName(defaultMeta.examName || 'Unit Test - 1');
    setPaperSession(defaultMeta.session || '2026-27');
    setPaperDate(defaultMeta.date || '');
    setPaperLanguage(defaultMeta.language || 'en');
    setShowQuickHeader(false);
    setTargetMarks(defaultMeta.maxMarks || 20);
    setExamTime(defaultMeta.time || '1 Hr');
    setReadingTimeNote(Boolean(defaultMeta.readingTimeNote));
    setActivePresetId(null);

    setTfStyle(defaultLayout.tfStyle || 'box');
    setAutoHelpBox(true);
    setAutoShuffleMatch(true);
    setShowStudentStrip(defaultLayout.showStudentStrip ?? Boolean(defaultLayout.worksheetMode));
    setHeaderStyle(defaultLayout.headerStyle);
    setWorksheetMode(defaultLayout.worksheetMode);
    setWorksheetLineStyle(defaultLayout.worksheetLineStyle);

    // Seed Auto Blueprint rows based on available question types
    const seeded: BlueprintRow[] = [];
    TYPE_META.forEach((tm, idx) => {
      const avail = availableByType[tm.type] || 0;
      if (avail > 0) {
        seeded.push({
          id: `auto-${idx}`,
          type: tm.type,
          label: tm.label,
          count: Math.min(avail, tm.type === 'long' ? 2 : tm.type === 'match' ? 1 : 4),
          marksEach: tm.defaultMarks,
        });
      }
    });
    setAutoRows(seeded);
    setAutoBalanceChapters(true);
    setAutoOrForLong(false);
    setPrioritizeStarred(false);
    setDifficultyMix('any');
    setManualStarredOnly(false);
    setManualDiffFilter('ALL');

    // Reset Manual Picker
    setManualSearch('');
    setManualChapterFilter('ALL');
    setManualTypeFilter('ALL');
    setPickedIds([]);
    setMarksByBankId({});
  }, [mode]);

  const manualFilteredPool = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    return selectedPool.filter((e) => {
      if (
        manualChapterFilter !== 'ALL' &&
        (e.chapter || 'General / Unsorted') !== manualChapterFilter
      ) {
        return false;
      }
      if (manualTypeFilter !== 'ALL' && e.question.type !== manualTypeFilter) {
        return false;
      }
      if (manualStarredOnly && !e.starred) {
        return false;
      }
      if (manualDiffFilter !== 'ALL' && e.difficulty !== manualDiffFilter) {
        return false;
      }
      if (q) {
        const rawQNo = (e.question.bookQNo || "").toLowerCase();
        const normQNo = rawQNo.replace(/[\s.#:-]+/g, "");
        const normQuery = q.replace(/[\s.#:-]+/g, "");
        const optStr = Array.isArray(e.question.options) ? e.question.options.join(" ") : "";
        const hay = `${rawQNo} ${e.question.text || ""} ${optStr} ${e.question.answer || ""} ${e.chapter || ""}`.toLowerCase();
        const qNoHit =
          (normQNo && (normQNo === normQuery || normQNo.includes(normQuery) || ("q" + normQuery) === normQNo)) ||
          (rawQNo && rawQNo.includes(q));
        if (!qNoHit && !hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedPool, manualChapterFilter, manualTypeFilter, manualStarredOnly, manualDiffFilter, manualSearch]);

  const manualPickedByChapter = useMemo(() => {
    const counts = new Map<string, number>();
    selectedPool.forEach((e) => {
      if (pickedIds.includes(e.id)) {
        const ch = e.chapter || 'General';
        counts.set(ch, (counts.get(ch) || 0) + 1);
      }
    });
    return Array.from(counts.entries());
  }, [selectedPool, pickedIds]);

  const manualPickedMarks = useMemo(
    () =>
      selectedPool
        .filter((e) => pickedIds.includes(e.id))
        .reduce((sum, e) => {
          const m = marksByBankId[e.id] ?? (Number(e.question.marks) || 0);
          return sum + m;
        }, 0),
    [selectedPool, pickedIds, marksByBankId]
  );

  const autoTotalMarks = getBlueprintTotalMarks(autoRows);
  const autoTotalQs = autoRows.reduce((s, r) => s + r.count, 0);

  useBackHandler(Boolean(mode && selectedChapters.length > 0), onClose);

  if (!mode || selectedChapters.length === 0) return null;

  const primaryBookLabel = `${paperClassName || selectedChapters[0].className} • ${paperSubject || selectedChapters[0].subject}`;

  const handleApplyPreset = (preset: BoardPreset) => {
    hapticTap();
    if (activePresetId === preset.id) {
      setActivePresetId(null);
      return;
    }
    setActivePresetId(preset.id);
    setTargetMarks(preset.maxMarks);
    setExamTime(preset.time);
    setReadingTimeNote(Boolean(preset.readingTimeNote));
    if (preset.headerStyle) setHeaderStyle(preset.headerStyle);
    if (typeof preset.worksheetMode === 'boolean') {
      setWorksheetMode(preset.worksheetMode);
      setShowStudentStrip(preset.worksheetMode);
      if (preset.worksheetLineStyle) setWorksheetLineStyle(preset.worksheetLineStyle);
    }
    setAutoRows(
      preset.rows.map((r, i) => ({
        ...r,
        id: `preset-${Date.now()}-${i}`,
        count: Math.min(r.count, availableByType[r.type] || r.count),
      }))
    );
  };

  const handleSelectSchool = (sch: WizardSchoolOption) => {
    hapticTap();
    const sName = sch.schoolName || sch.name || defaultMeta.schoolName;
    const sAddr = sch.address || sch.schoolAddress || '';
    setSchoolName(sName);
    setSchoolAddress(sAddr);
  };

  const togglePickedId = (entry: BankQuestion) => {
    hapticTap();
    setPickedIds((prev) =>
      prev.includes(entry.id) ? prev.filter((x) => x !== entry.id) : [...prev, entry.id]
    );
  };

  const adjustPickedMark = (entry: BankQuestion, delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    hapticTap();
    const current = marksByBankId[entry.id] ?? (Number(entry.question.marks) || 1);
    const next = Math.max(0.5, Math.min(20, Number((current + delta).toFixed(1))));
    setMarksByBankId((prev) => ({ ...prev, [entry.id]: next }));
  };

  const buildMetaPatch = (): Partial<PaperMeta> => {
    const cleanSub = paperSubject.trim() || selectedChapters[0]?.subject || defaultMeta.subject;
    if (cleanSub) rememberCustomSubject(cleanSub);
    return {
      schoolName: schoolName.trim() || defaultMeta.schoolName,
      address: schoolAddress.trim(),
      className: paperClassName.trim() || selectedChapters[0]?.className || defaultMeta.className,
      subject: cleanSub,
      examName: examName.trim() || 'Unit Test - 1',
      session: paperSession.trim() || defaultMeta.session,
      date: paperDate.trim(),
      language: paperLanguage,
      time: examTime.trim() || '1 Hr',
      readingTimeNote,
    };
  };

  const buildLayoutPatch = (): Partial<LayoutSettings> => ({
    tfStyle,
    showStudentStrip,
    ...(headerStyle ? { headerStyle } : {}),
    ...(typeof worksheetMode === 'boolean' ? { worksheetMode } : {}),
    ...(worksheetLineStyle ? { worksheetLineStyle } : {}),
  });

  const handleFinishAuto = () => {
    const res = generateAutoPaperFromBank(
      selectedChapters,
      autoRows,
      defaultMeta,
      defaultLayout,
      {
        maxMarks: targetMarks || autoTotalMarks,
        time: examTime,
        readingTimeNote,
        examName,
        balanceChapters: autoBalanceChapters,
        autoOrForLong,
        autoHelpBox,
        autoShuffleMatch,
        prioritizeStarred,
        difficultyMix,
        metaPatch: buildMetaPatch(),
        layoutPatch: buildLayoutPatch(),
      }
    );
    if (res.error || !res.paper) {
      onToast(res.error || 'Could not generate paper.');
      return;
    }
    hapticSuccess();
    const note =
      res.shortfallNotes.length > 0
        ? `Generated paper (${res.shortfallNotes.join(', ')})`
        : `Generated ${examName} (${res.usedBankIds.length} Qs • ${formatMarksValue(autoTotalMarks)}m)!`;
    onComplete(res.paper, res.usedBankIds, note);
  };

  const handleFinishManual = () => {
    const chosen = selectedPool.filter((e) => pickedIds.includes(e.id));
    const res = buildPaperFromSelectedBankItems(chosen, defaultMeta, defaultLayout, {
      examName,
      maxMarks: targetMarks || manualPickedMarks,
      time: examTime,
      readingTimeNote,
      marksByBankId,
      autoHelpBox,
      autoShuffleMatch,
      metaPatch: buildMetaPatch(),
      layoutPatch: buildLayoutPatch(),
    });
    if (res.error || !res.paper) {
      onToast(res.error || 'Pick at least one question.');
      return;
    }
    hapticSuccess();
    onComplete(
      res.paper,
      res.usedBankIds,
      `Built ${examName} (${chosen.length} Qs • ${formatMarksValue(manualPickedMarks)}m)!`
    );
  };

  const progressPct =
    targetMarks > 0 ? Math.min(100, Math.round((manualPickedMarks / targetMarks) * 100)) : 0;
  const exactMatch = targetMarks > 0 && Math.abs(manualPickedMarks - targetMarks) < 0.01;
  const overTarget = targetMarks > 0 && manualPickedMarks > targetMarks + 0.01;

  const isFullPicker = step === 2 && mode === "manual";
  const activeFilterCount =
    (manualChapterFilter !== "ALL" ? 1 : 0) +
    (manualStarredOnly ? 1 : 0) +
    (manualDiffFilter !== "ALL" ? 1 : 0);

  const toggleCardExpand = (id: string) => {
    hapticTap();
    setExpandedCardIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div
      onClick={onClose}
      className={`no-print fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center ${
        isFullPicker ? "p-0 sm:p-3" : "p-2 sm:p-4"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`glass-sheet w-full flex flex-col overflow-hidden animate-sheet-up ${
          isFullPicker
            ? "h-[100dvh] sm:h-[94vh] sm:max-w-2xl rounded-none sm:rounded-[32px]"
            : "max-w-lg rounded-[32px] max-h-[92vh]"
        }`}
      >
        {/* Wizard Header */}
        <div
          className={`border-b border-white/70 shrink-0 ${
            isFullPicker ? "px-3.5 pt-2.5 pb-2 space-y-2" : "p-4 pb-3 space-y-2.5"
          }`}
          style={isFullPicker ? { paddingTop: "max(0.65rem, env(safe-area-inset-top))" } : undefined}
        >
          {!isFullPicker && (
            <div className="w-10 h-1.5 rounded-full bg-slate-400/45 mx-auto" />
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`rounded-2xl text-white flex items-center justify-center shadow-sm shrink-0 ${
                  isFullPicker ? "w-8 h-8" : "w-9 h-9"
                } ${
                  mode === "auto"
                    ? "bg-gradient-to-br from-emerald-500 to-sky-500"
                    : "bg-gradient-to-br from-slate-800 to-slate-950"
                }`}
              >
                {mode === "auto" ? (
                  <Wand2 className="w-4 h-4" />
                ) : (
                  <ListChecks className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {mode === "auto" ? "Auto Paper Builder" : "Custom Paper Builder"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setShowQuickHeader(true);
                  }}
                  className="btn-bouncy mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-nav-pill text-slate-800 text-[10.5px] font-extrabold max-w-full"
                >
                  <PenLine className="w-3 h-3 text-sky-600 shrink-0" />
                  <span className="truncate">
                    {schoolName ? `${schoolName.split(' ').slice(0, 2).join(' ')} • ` : ''}
                    {primaryBookLabel} • {examName} ({targetMarks}m)
                  </span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="btn-bouncy w-9 h-9 rounded-full glass-pill text-slate-700 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Finger-Draggable Liquid Glass 2-Step Bar */}
          <LiquidSegment<"1" | "2">
            options={[
              { id: "1", label: "1. Paper Setup" },
              {
                id: "2",
                label: mode === "auto" ? "2. Question Counts" : `2. Pick Qs (${pickedIds.length})`,
              },
            ]}
            value={String(step) as "1" | "2"}
            onChange={(v) => setStep(Number(v) as 1 | 2)}
            size="sm"
          />
        </div>
        {/* ===== STEP 1: PAPER SETUP ===== */}
        {step === 1 ? (
          <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
            {/* School Picker (if multiple schools configured) */}
            {schools.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1 ml-1">
                  <Building2 className="w-3 h-3" /> School Header
                </label>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {schools.map((sch) => {
                    const sName = sch.schoolName || sch.name || 'School';
                    const active = sName === schoolName;
                    return (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={() => handleSelectSchool(sch)}
                        className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border max-w-[200px] truncate ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {sName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 1-Tap Quick Exam Recipes (Indian School Standards) */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                Quick Exam Recipes
              </label>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'r-20', label: '20m Class Test', exam: 'Class Test', marks: 20, time: '45 Mins', vibe: 'compact' as PaperVibe },
                    { id: 'r-40', label: '40m Monthly Test', exam: 'Monthly Test', marks: 40, time: '1 Hr 30 Mins', vibe: 'balanced' as PaperVibe },
                    { id: 'r-50', label: '50m Unit Test', exam: 'Unit Test', marks: 50, time: '1 Hr 30 Mins', vibe: 'balanced' as PaperVibe },
                    { id: 'r-80', label: '80m Term Exam', exam: 'Half-Yearly Examination', marks: 80, time: '2 Hrs 30 Mins', vibe: 'balanced' as PaperVibe },
                    { id: 'r-100', label: '100m Annual / Board', exam: 'Annual Examination', marks: 100, time: '3 Hrs', vibe: 'senior' as PaperVibe },
                  ]
                ).map((rec) => {
                  const isActive =
                    targetMarks === rec.marks &&
                    examName.trim().toLowerCase() === rec.exam.toLowerCase();
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setActivePresetId(rec.id);
                        setExamName(rec.exam);
                        setTargetMarks(rec.marks);
                        setTargetMarksInput(String(rec.marks));
                        setExamTime(rec.time);
                        setPaperVibe(rec.vibe);
                      }}
                      className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {rec.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Tap Presets */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                Quick Exam Presets (Optional)
              </label>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {allPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                      activePresetId === p.id
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Class & Paper Subject (Preserves Custom Subject like E.V.S / G.K.) */}
            <div className="space-y-2 p-3 rounded-2xl bg-white/70 border border-slate-200/80">
              <div className="grid grid-cols-3 gap-2 items-end">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1 block">
                    Class
                  </label>
                  <input
                    type="text"
                    value={paperClassName}
                    onChange={(e) => setPaperClassName(e.target.value)}
                    placeholder="Class 3"
                    className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-extrabold mt-0.5"
                  />
                </div>
                <div className="col-span-2 text-[10.5px] font-bold text-slate-500 pb-2 text-right truncate">
                  Book: {selectedChapters[0].className} • {selectedChapters[0].subject}
                </div>
              </div>
              <SubjectPicker
                label="Paper Header Subject"
                value={paperSubject}
                onChange={setPaperSubject}
                compact
                extraChip={
                  selectedChapters[0]?.subject
                    ? {
                        label: `Use Book: ${selectedChapters[0].subject}`,
                        value: selectedChapters[0].subject,
                      }
                    : null
                }
              />
            </div>

            {/* Exam Title */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-slate-500 ml-1">Exam Title</label>
              <input
                type="text"
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g. Unit Test - 1, Half-Yearly Examination"
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-slate-900"
              />
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {EXAM_PRESETS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setExamName(ex);
                    }}
                    className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                      examName === ex
                        ? 'bg-sky-500 text-white border-sky-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Max Marks & Time */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                  Target Max Marks
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="e.g. 80 or 100"
                  value={targetMarksInput}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^0-9]/g, '');
                    setTargetMarksInput(digits);
                    const parsed = parseInt(digits, 10);
                    if (!Number.isNaN(parsed) && parsed > 0) {
                      setTargetMarks(Math.min(500, parsed));
                    }
                  }}
                  onBlur={() => {
                    const parsed = parseInt(targetMarksInput, 10);
                    if (!targetMarksInput || Number.isNaN(parsed) || parsed < 1) {
                      setTargetMarksInput(String(targetMarks));
                    }
                  }}
                  className="glass-input w-full rounded-2xl px-3 py-2 text-sm font-extrabold text-emerald-700"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {MARKS_QUICK.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setTargetMarks(m);
                        setTargetMarksInput(String(m));
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                        targetMarks === m
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                  Exam Duration
                </label>
                <input
                  type="text"
                  value={examTime}
                  onChange={(e) => setExamTime(e.target.value)}
                  className="glass-input w-full rounded-2xl px-3 py-2 text-sm font-extrabold text-slate-800"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {TIME_QUICK.slice(0, 4).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setExamTime(t);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        examTime === t
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Paper Polish & Rules */}
            <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
              <div className="text-[11px] font-extrabold text-slate-600">
                Print &amp; Question Rules
              </div>

              {/* T/F Style */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500">True / False Format</span>
                <div className="grid grid-cols-4 gap-1">
                  {TF_STYLES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setTfStyle(opt.id);
                      }}
                      className={`btn-bouncy py-1.5 px-1 rounded-xl text-[10px] font-extrabold border ${
                        tfStyle === opt.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Boolean Toggles */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setAutoHelpBox(!autoHelpBox);
                  }}
                  className={`btn-bouncy py-2 px-2.5 rounded-xl text-[10.5px] font-extrabold border text-left ${
                    autoHelpBox
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Fill Help Box: {autoHelpBox ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setAutoShuffleMatch(!autoShuffleMatch);
                  }}
                  className={`btn-bouncy py-2 px-2.5 rounded-xl text-[10.5px] font-extrabold border text-left ${
                    autoShuffleMatch
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Shuffle Match: {autoShuffleMatch ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setShowStudentStrip(!showStudentStrip);
                  }}
                  className={`btn-bouncy py-2 px-2.5 rounded-xl text-[10.5px] font-extrabold border text-left ${
                    showStudentStrip
                      ? 'bg-sky-50 border-sky-300 text-sky-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Name/Roll Strip: {showStudentStrip ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setReadingTimeNote(!readingTimeNote);
                  }}
                  className={`btn-bouncy py-2 px-2.5 rounded-xl text-[10.5px] font-extrabold border text-left ${
                    readingTimeNote
                      ? 'bg-pink-50 border-pink-300 text-pink-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  +15m Reading: {readingTimeNote ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        ) : mode === 'auto' ? (
          /* ===== STEP 2A: AUTO-GENERATOR BLUEPRINT ===== */
          <div className="p-4 space-y-3 overflow-y-auto flex-1">
            {/* Step 1 Summary Pill */}
            <div className="px-3 py-2 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-between gap-2 text-[11px] font-extrabold text-sky-900">
              <span className="truncate">
                {examName} • {examTime}
              </span>
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-white text-sky-800 border border-sky-200">
                Target: {targetMarks}m
              </span>
            </div>

            {/* Multi-Chapter Smart Options */}
            {/* Sticky Live Marks Tracker + Auto-Fill Bar */}
            <div className="sticky top-0 z-20 -mx-1 px-3 py-2.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-sm space-y-2">
              {/* Row 1: Live Marks & Main Buttons */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-extrabold text-slate-900">
                    {formatMarksValue(liveAutoTotalMarks)} / {targetMarks}m
                  </div>
                  <div className="text-[10px] font-bold text-slate-500">
                    {Math.abs(liveAutoTotalMarks - targetMarks) < 0.01 ? (
                      <span className="text-emerald-600">Exact Target Match ✓</span>
                    ) : liveAutoTotalMarks < targetMarks ? (
                      <span className="text-amber-600">
                        {formatMarksValue(targetMarks - liveAutoTotalMarks)}m left
                      </span>
                    ) : (
                      <span className="text-rose-600">
                        +{formatMarksValue(liveAutoTotalMarks - targetMarks)}m over
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setLiveAutoBalance(!liveAutoBalance);
                    }}
                    className={`btn-bouncy px-2 py-1.5 rounded-xl text-[10px] font-extrabold border ${
                      liveAutoBalance
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Live: {liveAutoBalance ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoFillTarget}
                    className="btn-bouncy px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-[10px] font-extrabold flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    Auto-Fill
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    Math.abs(liveAutoTotalMarks - targetMarks) < 0.01
                      ? 'bg-emerald-500'
                      : liveAutoTotalMarks > targetMarks
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-emerald-500 to-sky-500'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.round((liveAutoTotalMarks / Math.max(1, targetMarks)) * 100))}%`,
                  }}
                />
              </div>

              {/* Row 2: 3-Way Smart Solver Mode */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-xl">
                {(
                  [
                    { id: 'full-smart', label: 'Full Smart' },
                    { id: 'auto-marks', label: 'Auto Marks' },
                    { id: 'auto-counts', label: 'Auto Counts' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setBalanceMode(m.id);
                      runSmartBalance(m.id, paperVibe, wholeMarksOnly);
                    }}
                    className={`py-1 rounded-lg text-[10px] font-extrabold transition-all ${
                      balanceMode === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] font-semibold text-slate-500 px-1 leading-snug">
                {balanceMode === 'full-smart'
                  ? 'Picks realistic question counts and clean marks to hit your exact target.'
                  : balanceMode === 'auto-marks'
                  ? 'Keeps your exact question counts and adjusts marks per question to match target.'
                  : 'Keeps your marks per question and picks balanced counts to match target.'}
              </p>

              {/* Row 3: Paper Vibe + Whole Marks Only */}
              <div className="flex items-center justify-between gap-1.5 overflow-x-auto">
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'junior', label: 'Junior' },
                      { id: 'senior', label: 'Senior' },
                      { id: 'compact', label: 'Compact' },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setPaperVibe(v.id);
                        if (balanceMode !== 'auto-marks') {
                          runSmartBalance(balanceMode, v.id, wholeMarksOnly);
                        }
                      }}
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${
                        paperVibe === v.id
                          ? 'bg-sky-50 border-sky-300 text-sky-800'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    const nextW = !wholeMarksOnly;
                    setWholeMarksOnly(nextW);
                    runSmartBalance(balanceMode, paperVibe, nextW);
                  }}
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${
                    wholeMarksOnly
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {wholeMarksOnly ? 'Whole Marks ✓' : '½m Allowed'}
                </button>
              </div>
            </div>
        
            {/* Even Chapter Mix & Long Q OR */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setAutoBalanceChapters(!autoBalanceChapters);
                }}
                className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border text-left ${
                  autoBalanceChapters
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Even Chapter Mix: {autoBalanceChapters ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setAutoOrForLong(!autoOrForLong);
                }}
                className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border text-left ${
                  autoOrForLong
                    ? 'bg-pink-50 border-pink-300 text-pink-900'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Auto OR (Long Q): {autoOrForLong ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Star Priority & Difficulty Ratio */}
            <div className="p-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-600">Smart Selection Bias</span>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setPrioritizeStarred(!prioritizeStarred);
                  }}
                  className={`btn-bouncy px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border flex items-center gap-1 ${
                    prioritizeStarred
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <Star className={`w-3 h-3 ${prioritizeStarred ? 'fill-white' : ''}`} />
                  Prioritize ★ IMP
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'any', label: 'Any Mix' },
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'easy', label: 'Easy Focus' },
                    { id: 'hard', label: 'Board Hard' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setDifficultyMix(d.id);
                    }}
                    className={`btn-bouncy py-1.5 rounded-xl text-[10px] font-extrabold border ${
                      difficultyMix === d.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Blueprint Rows */}
            <div className="space-y-2">
              {autoRows.map((row) => {
                const avail = availableByType[row.type] || 0;
                const maxCap = getMaxPickableForRow(row, availableByType);
                const rowMarks = getBlueprintRowMarks(row);
                const hasAttempt =
                  Boolean(row.attemptCount) &&
                  (row.attemptCount as number) > 0 &&
                  (row.attemptCount as number) < row.count;
                const canOr = avail >= 2;
                const markStep = wholeMarksOnly ? 1 : 0.5;
                const minMark = wholeMarksOnly ? 1 : 0.5;

                return (
                  <div
                    key={row.id}
                    className={`p-3 rounded-2xl border space-y-2.5 transition-colors ${
                      row.locked
                        ? 'bg-amber-50/40 border-amber-300/80'
                        : 'bg-white/95 border-slate-200/85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {row.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            maxCap >= row.count
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          Avail: {avail}
                        </span>
                        <button
                          type="button"
                          title={row.locked ? 'Unlock row for Auto-Balance' : 'Lock row from Auto-Balance'}
                          onClick={() => {
                            hapticTap();
                            updateAutoRow(row.id, (r) => ({ ...r, locked: !r.locked }), false);
                          }}
                          className={`p-1 rounded-lg border shrink-0 ${
                            row.locked
                              ? 'bg-amber-100 border-amber-300 text-amber-800'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          {row.locked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-extrabold text-sky-700">
                          ={formatMarksValue(rowMarks)}m
                        </span>
                        {hasAttempt && (
                          <div className="text-[9.5px] font-bold text-emerald-700">
                            any {row.attemptCount} of {row.count}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                        <span className="text-[10.5px] font-bold text-slate-500">Pick Qs</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              updateAutoRow(
                                row.id,
                                (r) => {
                                  const nextCount = Math.max(0, r.count - 1);
                                  const nextAttempt =
                                    r.attemptCount && r.attemptCount >= nextCount
                                      ? undefined
                                      : r.attemptCount;
                                  return { ...r, count: nextCount, attemptCount: nextAttempt };
                                },
                                true,
                                balanceMode !== 'auto-marks'
                              );
                            }}
                            className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold">
                            {row.count}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              updateAutoRow(
                                row.id,
                                (r, cap) => ({
                                  ...r,
                                  count: Math.min(cap, r.count + 1),
                                }),
                                true,
                                balanceMode !== 'auto-marks'
                              );
                            }}
                            className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                        <span className="text-[10.5px] font-bold text-slate-500">Marks ea</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              updateAutoRow(row.id, (r) => ({
                                ...r,
                                marksEach: Math.max(minMark, Number((r.marksEach - markStep).toFixed(1))),
                              }));
                            }}
                            className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold text-emerald-700">
                            {formatMarksValue(row.marksEach)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              updateAutoRow(row.id, (r) => ({
                                ...r,
                                marksEach: Math.min(20, Number((r.marksEach + markStep).toFixed(1))),
                              }));
                            }}
                            className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={row.count < 2}
                          onClick={() => {
                            hapticTap();
                            updateAutoRow(
                              row.id,
                              (r) => ({
                                ...r,
                                attemptCount:
                                  r.attemptCount && r.attemptCount < r.count
                                    ? undefined
                                    : Math.max(1, r.count - 2),
                              }),
                              true,
                              balanceMode !== 'auto-marks'
                            );
                          }}
                          className={`btn-bouncy px-2.5 py-1 rounded-xl text-[10px] font-extrabold border disabled:opacity-40 ${
                            hasAttempt
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          {hasAttempt ? `Attempt Any ${row.attemptCount}` : '+ Attempt Any'}
                        </button>

                        {hasAttempt && (
                          <div className="flex items-center gap-1 bg-emerald-50/70 border border-emerald-200 rounded-xl px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                updateAutoRow(
                                  row.id,
                                  (r) => ({
                                    ...r,
                                    attemptCount: Math.max(1, (r.attemptCount || 1) - 1),
                                  }),
                                  true,
                                  balanceMode !== 'auto-marks'
                                );
                              }}
                              className="btn-bouncy w-8 h-8 rounded-lg bg-white text-emerald-800 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-[10.5px] font-extrabold text-emerald-900 px-1">
                              {row.attemptCount}/{row.count}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                updateAutoRow(
                                  row.id,
                                  (r) => {
                                    const nextAtt = (r.attemptCount || 1) + 1;
                                    return {
                                      ...r,
                                      attemptCount: nextAtt >= r.count ? undefined : nextAtt,
                                    };
                                  },
                                  true,
                                  balanceMode !== 'auto-marks'
                                );
                              }}
                              className="btn-bouncy w-8 h-8 rounded-lg bg-white text-emerald-800 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canOr}
                        onClick={() => {
                          hapticTap();
                          updateAutoRow(row.id, (r) => {
                            const nextOr = !r.addOrChoices;
                            const nextCap = nextOr ? Math.floor(avail / 2) : avail;
                            const clampedCount = Math.min(r.count, nextCap);
                            const clampedAttempt =
                              r.attemptCount && r.attemptCount >= clampedCount
                                ? undefined
                                : r.attemptCount;
                            return {
                              ...r,
                              addOrChoices: nextOr,
                              count: clampedCount,
                              attemptCount: clampedAttempt,
                            };
                          });
                        }}
                        className={`btn-bouncy px-2.5 py-1 rounded-xl text-[10px] font-extrabold border disabled:opacity-40 ${
                          row.addOrChoices
                            ? 'bg-pink-50 border-pink-300 text-pink-800'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {row.addOrChoices ? 'OR Choice: ON' : '+ OR Choice'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          ) : (
          /* ===== STEP 2B: FULL-SCREEN LIQUID GLASS QUESTION PICKER (v8.1) ===== */
          <div className="flex flex-col flex-1 min-h-0">
            <div className="px-3.5 pt-2 pb-2 border-b border-white/70 space-y-2 shrink-0 bg-white/45 backdrop-blur-md">
              {/* Slim Live Marks Strip + Collapsible Filter Toggle */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-extrabold text-slate-900 shrink-0">
                    {pickedIds.length} Qs
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                    {formatMarksValue(liveManualTotalMarks)}/{targetMarks}m
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold truncate ${
                      Math.abs(liveManualTotalMarks - targetMarks) < 0.01
                        ? "bg-emerald-500/15 text-emerald-800"
                        : liveManualTotalMarks > targetMarks
                        ? "bg-rose-500/15 text-rose-700"
                        : "bg-amber-500/15 text-amber-800"
                    }`}
                  >
                    {Math.abs(liveManualTotalMarks - targetMarks) < 0.01
                      ? "Exact Target"
                      : liveManualTotalMarks < targetMarks
                      ? `${formatMarksValue(targetMarks - liveManualTotalMarks)}m left`
                      : `+${formatMarksValue(liveManualTotalMarks - targetMarks)}m over`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setShowPickerFilters((v) => !v);
                  }}
                  className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1 border ${
                    showPickerFilters || activeFilterCount > 0
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "glass-nav-pill text-slate-800 border-white"
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
                  {showPickerFilters ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>

              {/* Thin Marks Progress Bar */}
              <div className="w-full h-1 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    Math.abs(liveManualTotalMarks - targetMarks) < 0.01
                      ? "bg-emerald-500"
                      : liveManualTotalMarks > targetMarks
                      ? "bg-rose-500"
                      : "bg-gradient-to-r from-emerald-500 to-sky-500"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.round((liveManualTotalMarks / Math.max(1, targetMarks)) * 100))}%`,
                  }}
                />
              </div>

              {/* Always-Visible Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualSearch}
                  onChange={(e) => setManualSearch(e.target.value)}
                  placeholder="Search questions, keywords, or Q. number..."
                  className="glass-input w-full rounded-full pl-8 pr-8 py-1.5 text-xs font-semibold"
                />
                {manualSearch && (
                  <button
                    type="button"
                    onClick={() => setManualSearch("")}
                    className="w-5 h-5 rounded-full bg-slate-200/90 text-slate-600 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Always-Visible Type Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setManualTypeFilter("ALL");
                  }}
                  className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                    manualTypeFilter === "ALL"
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "glass-pill text-slate-700 border-white/80"
                  }`}
                >
                  All ({selectedPool.length})
                </button>
                {TYPE_META.filter((tm) => (availableByType[tm.type] || 0) > 0).map((tm) => (
                  <button
                    key={tm.type}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setManualTypeFilter(tm.type);
                    }}
                    className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                      manualTypeFilter === tm.type
                        ? "bg-sky-500 text-white border-sky-500 shadow-sm"
                        : "glass-pill text-slate-700 border-white/80"
                    }`}
                  >
                    {tm.label} ({availableByType[tm.type]})
                  </button>
                ))}
              </div>

              {/* Collapsible Filters & Smart Tools Drawer */}
              {showPickerFilters && (
                <div className="glass-card rounded-2xl p-2.5 space-y-2.5 animate-screen-in">
                  {/* Smart Actions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleManualAutoFillRemaining}
                      className="btn-bouncy px-2.5 py-1.5 rounded-full bg-slate-900 text-white text-[10.5px] font-extrabold flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      Auto-Fill Remaining
                    </button>

                    <button
                      type="button"
                      disabled={pickedIds.length === 0}
                      onClick={handleManualBalanceMarks}
                      className="btn-bouncy px-2.5 py-1.5 rounded-full glass-nav-pill text-sky-800 text-[10.5px] font-extrabold disabled:opacity-40 flex items-center gap-1"
                    >
                      <Scale className="w-3 h-3 text-sky-600" />
                      Balance Marks
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setWholeMarksOnly(!wholeMarksOnly);
                      }}
                      className={`px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold border ${
                        wholeMarksOnly
                          ? "bg-emerald-500/15 border-emerald-300 text-emerald-800"
                          : "bg-white/70 border-slate-200 text-slate-600"
                      }`}
                    >
                      {wholeMarksOnly ? "Whole Marks" : "Allow 0.5m"}
                    </button>

                    {pickedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          const prevIds = [...pickedIds];
                          const prevMarks = { ...marksByBankId };
                          setPickedIds([]);
                          setMarksByBankId({});
                          showUndoSnackbar(
                            `Cleared ${prevIds.length} picked question${prevIds.length === 1 ? '' : 's'}`,
                            () => {
                              hapticTap();
                              setPickedIds(prevIds);
                              setMarksByBankId(prevMarks);
                            }
                          );
                        }}
                        className="ml-auto px-2.5 py-1.5 rounded-full bg-rose-500/15 border border-rose-200 text-rose-700 text-[10.5px] font-extrabold"
                      >
                        Clear All
                      </button>
                    )}
                  </div>

                  {/* Bulk Marks by Picked Type */}
                  {manualPickedByType.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {manualPickedByType.map(([type, items]) => {
                        const currM =
                          marksByBankId[items[0].id] ?? (Number(items[0].question.marks) || 1);
                        return (
                          <div
                            key={type}
                            className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-full glass-nav-pill text-[10px] font-extrabold text-slate-700"
                          >
                            <span className="uppercase">{type}</span>
                            <span className="text-slate-400">({items.length})</span>
                            <button
                              type="button"
                              onClick={() => setBulkMarksForManualType(type, -1)}
                              className="w-4 h-4 rounded-full bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                            <span className="text-emerald-700 min-w-[20px] text-center">
                              {formatMarksValue(currM)}m
                            </span>
                            <button
                              type="button"
                              onClick={() => setBulkMarksForManualType(type, 1)}
                              className="w-4 h-4 rounded-full bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Chapter Filter Pills */}
                  {selectedChapters.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setManualChapterFilter("ALL")}
                        className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                          manualChapterFilter === "ALL"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-white/80 text-slate-600 border-slate-200"
                        }`}
                      >
                        All {selectedChapters.length} Ch
                      </button>
                      {selectedChapters.map((ch) => (
                        <button
                          key={ch.key}
                          type="button"
                          onClick={() => setManualChapterFilter(ch.chapter)}
                          className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border max-w-[160px] truncate ${
                            manualChapterFilter === ch.chapter
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white/80 text-slate-600 border-slate-200"
                          }`}
                        >
                          {ch.chapter} ({ch.totalQuestions})
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Live Chapter Weightage & Difficulty Mix Meter (v8.1) */}
                  {pickedIds.length > 0 && (() => {
                    const pickedEntries = selectedPool.filter((e) => pickedIds.includes(e.id));
                    const chMarksMap = new Map<string, number>();
                    let easyC = 0;
                    let medC = 0;
                    let hardC = 0;
                    pickedEntries.forEach((e) => {
                      const m = marksByBankId[e.id] ?? (Number(e.question.marks) || 1);
                      const ch = e.chapter || 'General';
                      chMarksMap.set(ch, Number(((chMarksMap.get(ch) || 0) + m).toFixed(2)));
                      if (e.difficulty === 'easy') easyC += 1;
                      else if (e.difficulty === 'medium') medC += 1;
                      else if (e.difficulty === 'hard') hardC += 1;
                    });
                    const chList = Array.from(chMarksMap.entries());
                    const totalM = Math.max(0.1, liveManualTotalMarks);
                    const colors = ['bg-emerald-500', 'bg-sky-500', 'bg-pink-500', 'bg-amber-500', 'bg-indigo-500'];
                    const taggedDiff = easyC + medC + hardC;
                    return (
                      <div className="rounded-xl bg-white/75 border border-white p-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-600">
                          <span>Chapter Weightage</span>
                          {taggedDiff > 0 && (
                            <span className="text-[9.5px] font-bold text-slate-500">
                              E {Math.round((easyC / taggedDiff) * 100)}% • M {Math.round((medC / taggedDiff) * 100)}% • H {Math.round((hardC / taggedDiff) * 100)}%
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden flex">
                          {chList.map(([chName, m], idx) => (
                            <div
                              key={chName}
                              className={`h-full ${colors[idx % colors.length]}`}
                              style={{ width: `${Math.max(4, Math.round((m / totalM) * 100))}%` }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-1 overflow-x-auto">
                          {chList.map(([chName, m], idx) => (
                            <span
                              key={chName}
                              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200/80 text-[9.5px] font-extrabold text-slate-700 max-w-[140px] truncate"
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${colors[idx % colors.length]}`} />
                              <span className="truncate">{chName}</span>
                              <span className="text-emerald-700 shrink-0">{formatMarksValue(m)}m</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Star & Difficulty Filter Pills */}
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setManualStarredOnly(!manualStarredOnly);
                      }}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border flex items-center gap-1 ${
                        manualStarredOnly
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-white/80 text-amber-800 border-amber-200"
                      }`}
                    >
                      <Star className={`w-3 h-3 ${manualStarredOnly ? "fill-white" : "fill-amber-400 text-amber-500"}`} />
                      IMP Only
                    </button>
                    {(["ALL", "easy", "medium", "hard"] as const).map((df) => (
                      <button
                        key={df}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setManualDiffFilter(df);
                        }}
                        className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border capitalize ${
                          manualDiffFilter === df
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white/80 text-slate-600 border-slate-200"
                        }`}
                      >
                        {df === "ALL" ? "All Levels" : df}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Scrollable Question Cards */}
            <div className="p-3.5 space-y-2 overflow-y-auto flex-1">
              {manualFilteredPool.length === 0 ? (
                <div className="glass-card rounded-[24px] p-6 text-center space-y-2.5 my-2">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-extrabold text-slate-800">
                    No matching questions found
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Try clearing your search or switching chapter / difficulty filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setManualSearch('');
                      setManualChapterFilter('ALL');
                      setManualTypeFilter('ALL');
                      setManualStarredOnly(false);
                      setManualDiffFilter('ALL');
                    }}
                    className="btn-bouncy px-4 py-2 rounded-full bg-slate-900 text-white text-[11px] font-extrabold"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                manualFilteredPool.map((entry, idx) => {
                  const checked = pickedIds.includes(entry.id);
                  const activeMark = marksByBankId[entry.id] ?? (Number(entry.question.marks) || 1);
                  const hasVisual = Boolean(
                    entry.question.diagram ||
                      entry.question.mathVisual ||
                      entry.question.figureBox ||
                      entry.question.graphGrid
                  );
                  return (
                    <div
                      key={entry.id}
                      onClick={() => togglePickedId(entry)}
                      className={`btn-bouncy cursor-pointer p-3 rounded-2xl border transition-all space-y-2 ${
                        checked
                          ? 'bg-emerald-50 border-emerald-400 shadow-sm'
                          : 'bg-white/90 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="pt-0.5 shrink-0">
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                entry.question.bookQNo
                                  ? "bg-indigo-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {entry.question.bookQNo || `#${idx + 1}`}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9.5px] font-extrabold uppercase">
                              {entry.question.type}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold">
                              {formatMarksValue(activeMark)}m
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 truncate">
                              {entry.chapter || 'General'}
                            </span>
                            {hasVisual && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9.5px] font-bold">
                                <ImageIcon className="w-2.5 h-2.5" /> Visual
                              </span>
                            )}
                            {onUpdateBankMeta && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  hapticTap();
                                  onUpdateBankMeta(entry.id, { starred: !entry.starred });
                                }}
                                title="Toggle Important Star"
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold inline-flex items-center gap-0.5 border ${
                                  entry.starred
                                    ? 'bg-amber-100 border-amber-300 text-amber-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                <Star className={`w-2.5 h-2.5 ${entry.starred ? 'fill-amber-400 text-amber-500' : ''}`} />
                                {entry.starred ? 'IMP' : 'Star'}
                              </button>
                            )}
                            {onUpdateBankMeta && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  hapticTap();
                                  const order: (DifficultyLevel | undefined)[] = ['easy', 'medium', 'hard', undefined];
                                  const next = order[(order.indexOf(entry.difficulty) + 1) % order.length];
                                  onUpdateBankMeta(entry.id, { difficulty: next });
                                }}
                                title="Cycle Difficulty (Easy / Med / Hard)"
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold capitalize border ${
                                  entry.difficulty === 'easy'
                                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                    : entry.difficulty === 'medium'
                                    ? 'bg-amber-100 border-amber-300 text-amber-800'
                                    : entry.difficulty === 'hard'
                                    ? 'bg-rose-100 border-rose-300 text-rose-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                {entry.difficulty || 'Lvl'}
                              </button>
                            )}
                          </div>
                          {(() => {
                            const isExp = expandedCardIds.includes(entry.id);
                            const qRaw = entry.question as unknown as Record<string, unknown>;
                            const opts = Array.isArray(qRaw.options) ? (qRaw.options as string[]) : [];
                            const ans = typeof qRaw.answer === "string" ? qRaw.answer : "";
                            const hasDetails = opts.length > 0 || Boolean(ans) || (entry.question.text || "").length > 90;
                            return (
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`text-[13px] font-semibold text-slate-900 leading-snug ${
                                      isExp ? "" : "line-clamp-3"
                                    }`}
                                  >
                                    {entry.question.text || "(No text)"}
                                  </p>
                                  {hasDetails && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleCardExpand(entry.id);
                                      }}
                                      aria-label={isExp ? "Collapse preview" : "Expand preview"}
                                      className="btn-bouncy shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mt-0.5"
                                    >
                                      {isExp ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>
                                {isExp && opts.length > 0 && (
                                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                                    {opts.map((opt, idx) => (
                                      <div
                                        key={idx}
                                        className="text-[11px] font-medium text-slate-700 bg-white/80 border border-slate-200/70 rounded-lg px-2 py-1"
                                      >
                                        ({String.fromCharCode(97 + idx)}) {String(opt)}
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {isExp && ans && (
                                  <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 rounded-lg px-2 py-1">
                                    Ans: {ans}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Inline Marks Stepper when Picked */}
                      {checked && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center justify-between pt-1.5 border-t border-emerald-200/80 pl-6"
                        >
                          <span className="text-[10.5px] font-bold text-emerald-800">
                            Marks for this Q
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => adjustPickedMark(entry, -0.5, e)}
                              className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-emerald-300 text-emerald-800 flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-9 text-center text-xs font-extrabold text-emerald-900">
                              {formatMarksValue(activeMark)}m
                            </span>
                            <button
                              type="button"
                              onClick={(e) => adjustPickedMark(entry, 0.5, e)}
                              className="btn-bouncy w-9 h-9 rounded-xl bg-white border border-emerald-300 text-emerald-800 flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Sticky Wizard Footer */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex items-center justify-between gap-2">
          {step === 1 ? (
            <>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {examName} • {targetMarks}m
                </div>
                <div className="text-[10px] font-bold text-slate-500 truncate">{examTime}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setStep(2);
                }}
                className="btn-bouncy shrink-0 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center gap-1.5"
              >
                {mode === 'auto' ? 'Next: Set Counts' : 'Next: Pick Questions'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : mode === 'auto' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setStep(1);
                }}
                className="btn-bouncy px-3.5 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" /> Setup
              </button>
              <button
                type="button"
                disabled={autoTotalQs === 0}
                onClick={handleFinishAuto}
                className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-40 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                Generate ({autoTotalQs} Qs • {formatMarksValue(autoTotalMarks)}m)
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setStep(1);
                }}
                className="btn-bouncy px-3 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" /> Setup
              </button>

              <button
                type="button"
                onClick={() => {
                  const visibleIds = manualFilteredPool.map((e) => e.id);
                  const allVisPicked =
                    visibleIds.length > 0 && visibleIds.every((id) => pickedIds.includes(id));
                  if (allVisPicked) {
                    setPickedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                  } else {
                    setPickedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                  }
                }}
                className="text-[10.5px] font-extrabold text-sky-600 px-1 shrink-0"
              >
                {manualFilteredPool.length > 0 &&
                manualFilteredPool.every((e) => pickedIds.includes(e.id))
                  ? 'Clear'
                  : 'All Vis'}
              </button>

              <button
                type="button"
                disabled={pickedIds.length === 0}
                onClick={handleFinishManual}
                className="btn-bouncy flex-1 py-3 rounded-2xl bg-slate-900 disabled:opacity-40 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Build ({pickedIds.length} Qs • {formatMarksValue(manualPickedMarks)}m)
              </button>
            </>
          )}
        </div>
      </div>

      <QuickHeaderSheet
        isOpen={showQuickHeader}
        meta={{
          ...defaultMeta,
          schoolName,
          address: schoolAddress,
          className: paperClassName,
          subject: paperSubject,
          examName,
          session: paperSession,
          date: paperDate,
          language: paperLanguage,
          maxMarks: targetMarks,
          time: examTime,
          readingTimeNote,
        }}
        layout={{
          ...defaultLayout,
          worksheetMode: Boolean(worksheetMode),
          showStudentStrip,
        }}
        onClose={() => setShowQuickHeader(false)}
        onApply={(metaPatch, layoutPatch) => {
          if (metaPatch.schoolName) setSchoolName(metaPatch.schoolName);
          if (metaPatch.address !== undefined) setSchoolAddress(metaPatch.address);
          if (metaPatch.className) setPaperClassName(metaPatch.className);
          if (metaPatch.subject) setPaperSubject(metaPatch.subject);
          if (metaPatch.examName) setExamName(metaPatch.examName);
          if (metaPatch.session) setPaperSession(metaPatch.session);
          if (metaPatch.date !== undefined) setPaperDate(metaPatch.date);
          if (metaPatch.language) setPaperLanguage(metaPatch.language);
          if (metaPatch.maxMarks) {
            setTargetMarks(metaPatch.maxMarks);
            setTargetMarksInput(String(metaPatch.maxMarks));
          }
          if (metaPatch.time) setExamTime(metaPatch.time);
          if (metaPatch.readingTimeNote !== undefined) {
            setReadingTimeNote(metaPatch.readingTimeNote);
          }
          if (layoutPatch?.worksheetMode !== undefined) {
            setWorksheetMode(layoutPatch.worksheetMode);
          }
          if (layoutPatch?.showStudentStrip !== undefined) {
            setShowStudentStrip(layoutPatch.showStudentStrip);
          }
          onToast('Paper header updated!');
        }}
      />
    </div>
  );
};
