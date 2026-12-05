import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckSquare,
  ChevronRight,
  Edit3,
  FolderDown,
  Image as ImageIcon,
  ListChecks,
  Minus,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  buildPaperFromSelectedBankItems,
  buildReviewPaperFromChapterSummary,
  exportChapterPackToDownloads,
  generateAutoPaperFromBank,
  getBankBookSummaries,
} from '../lib/chapterBank';
import type { ChapterSummary } from '../lib/chapterBank';
import { hapticSuccess, hapticTap, hapticWarn } from '../lib/haptics';
import { PaperBuilderWizard } from './PaperBuilderWizard';
import type { WizardSchoolOption } from './PaperBuilderWizard';
import type {
  BankQuestion,
  BlueprintRow,
  BoardPreset,
  ChapterReviewContext,
  ExamPaper,
  LayoutSettings,
  PaperMeta,
  QuestionType,
} from '../lib/types';

interface BookBankScreenProps {
  questionBank: BankQuestion[];
  schools?: WizardSchoolOption[];
  customPresets: BoardPreset[];
  defaultMeta: PaperMeta;
  defaultLayout: LayoutSettings;
  onOpenDigitize: (prefill?: Partial<ChapterReviewContext>) => void;
  onEditChapterInA4: (reviewPaper: ExamPaper, count: number) => void;
  onBuildPaperFromBank: (paper: ExamPaper, usedBankIds: string[], note?: string) => void;
  onDeleteChapter: (summary: ChapterSummary) => void;
  onRenameChapter: (summary: ChapterSummary, newName: string) => void;
  onImportChapterPack: (rawJson: string) => void;
  onSheetToggle?: (open: boolean) => void;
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

export const BookBankScreen: React.FC<BookBankScreenProps> = ({
  questionBank,
  schools = [],
  customPresets,
  defaultMeta,
  defaultLayout,
  onOpenDigitize,
  onEditChapterInA4,
  onBuildPaperFromBank,
  onDeleteChapter,
  onRenameChapter,
  onImportChapterPack,
  onSheetToggle,
  onToast,
}) => {
  // Level 1 (null = Bookshelf) vs Level 2 (activeBookKey = Inside a Subject Book)
  const [activeBookKey, setActiveBookKey] = useState<string | null>(null);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  // Rename Chapter modal state
  const [renamingChapter, setRenamingChapter] = useState<ChapterSummary | null>(null);
  const [renameText, setRenameText] = useState('');

  // 2-Step Paper Builder Wizard mode
  const [wizardMode, setWizardMode] = useState<'auto' | 'manual' | null>(null);

  // Auto-generator state
  const [autoRows, setAutoRows] = useState<BlueprintRow[]>([]);
  const [autoExamName, setAutoExamName] = useState(defaultMeta.examName || 'Unit Test - 1');
  const [autoTime, setAutoTime] = useState(defaultMeta.time || '1 Hr');
  const [autoReadingNote, setAutoReadingNote] = useState(false);
  const [autoBalanceChapters, setAutoBalanceChapters] = useState(true);
  const [autoOrForLong, setAutoOrForLong] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Manual picker state
  const [manualChapterFilter, setManualChapterFilter] = useState<string>('ALL');
  const [manualTypeFilter, setManualTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  const books = useMemo(() => getBankBookSummaries(questionBank), [questionBank]);
  const totalChaptersCount = useMemo(
    () => books.reduce((sum, b) => sum + b.chapters.length, 0),
    [books]
  );

  const activeBook = useMemo(
    () => (activeBookKey ? books.find((b) => b.key === activeBookKey) || null : null),
    [books, activeBookKey]
  );

  // If the active book was emptied/deleted, return to Bookshelf
  useEffect(() => {
    if (activeBookKey && !activeBook) {
      setActiveBookKey(null);
      setSelectedKeys([]);
    }
  }, [activeBookKey, activeBook]);

  const classList = useMemo(
    () => Array.from(new Set(books.map((b) => b.className))),
    [books]
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (classFilter !== 'ALL' && b.className !== classFilter) return false;
      if (q) {
        const chapterNames = b.chapters.map((c) => c.chapter).join(' ');
        const hay = `${b.className} ${b.subject} ${chapterNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [books, classFilter, searchQuery]);

  const activeBookChapters = useMemo(() => activeBook?.chapters || [], [activeBook]);

  const selectedChapters = useMemo(
    () => activeBookChapters.filter((ch) => selectedKeys.includes(ch.key)),
    [activeBookChapters, selectedKeys]
  );

  const selectedPool = useMemo(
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

  const allPresets = useMemo(
    () => [...BOARD_PRESETS_2026, ...(Array.isArray(customPresets) ? customPresets : [])],
    [customPresets]
  );

  useEffect(() => {
    onSheetToggle?.(
      Boolean(wizardMode) || Boolean(renamingChapter) || selectedKeys.length > 0
    );
  }, [wizardMode, renamingChapter, selectedKeys.length, onSheetToggle]);

  // Drop stale selections if chapters were renamed/deleted
  useEffect(() => {
    const valid = new Set(activeBookChapters.map((c) => c.key));
    setSelectedKeys((prev) => {
      const next = prev.filter((k) => valid.has(k));
      return next.length === prev.length ? prev : next;
    });
  }, [activeBookChapters]);

  const toggleChapterKey = (key: string) => {
    hapticTap();
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const openBook = (bookKey: string) => {
    hapticTap();
    setSelectedKeys([]);
    setActiveBookKey(bookKey);
  };

  const openAutoGenerator = () => {
    if (selectedChapters.length === 0) return;
    hapticTap();
    setWizardMode('auto');
  };

  const applyPresetToAuto = (preset: BoardPreset) => {
    hapticTap();
    if (activePresetId === preset.id) {
      setActivePresetId(null);
      return;
    }
    setActivePresetId(preset.id);
    setAutoTime(preset.time);
    setAutoReadingNote(Boolean(preset.readingTimeNote));
    setAutoRows(
      preset.rows.map((r, i) => ({
        ...r,
        id: `preset-${Date.now()}-${i}`,
        count: Math.min(r.count, availableByType[r.type] || r.count),
      }))
    );
  };

  const handleRunAutoGenerate = () => {
    const totalMarks = autoRows.reduce((s, r) => s + r.count * r.marksEach, 0);
    const res = generateAutoPaperFromBank(
      selectedChapters,
      autoRows,
      defaultMeta,
      defaultLayout,
      {
        maxMarks: totalMarks,
        time: autoTime,
        readingTimeNote: autoReadingNote,
        examName: autoExamName,
        balanceChapters: autoBalanceChapters,
        autoOrForLong,
      }
    );
    if (res.error || !res.paper) {
      onToast(res.error || 'Could not generate paper.');
      return;
    }
    hapticSuccess();
    setShowAutoSheet(false);
    setSelectedKeys([]);
    const note =
      res.shortfallNotes.length > 0
        ? `Generated offline paper (${res.shortfallNotes.join(', ')})`
        : `Generated offline paper (${res.usedBankIds.length} Qs • ${totalMarks}m)!`;
    onBuildPaperFromBank(res.paper, res.usedBankIds, note);
  };

  const openManualPicker = () => {
    if (selectedChapters.length === 0) return;
    hapticTap();
    setWizardMode('manual');
  };

  const togglePickedId = (id: string) => {
    hapticTap();
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBuildManualPaper = () => {
    const chosen = selectedPool.filter((e) => pickedIds.includes(e.id));
    const res = buildPaperFromSelectedBankItems(chosen, defaultMeta, defaultLayout);
    if (res.error || !res.paper) {
      onToast(res.error || 'Pick at least one question.');
      return;
    }
    hapticSuccess();
    setShowManualSheet(false);
    setSelectedKeys([]);
    onBuildPaperFromBank(
      res.paper,
      res.usedBankIds,
      `Built custom paper (${chosen.length} Qs • ${res.paper.meta.maxMarks}m)!`
    );
  };

  const handleExportPack = async (items: BankQuestion[], label: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    hapticTap();
    try {
      const res = await exportChapterPackToDownloads(items, label);
      hapticSuccess();
      onToast(`Pack saved: ${res.savedPath}`);
    } catch (err: any) {
      onToast(`Export failed: ${err?.message || 'Try again'}`);
    }
  };

  const handlePackFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportChapterPack(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRename = () => {
    if (!renamingChapter || !renameText.trim()) return;
    hapticSuccess();
    onRenameChapter(renamingChapter, renameText.trim());
    setRenamingChapter(null);
    setRenameText('');
  };

  const autoTotalMarks = autoRows.reduce((s, r) => s + r.count * r.marksEach, 0);
  const autoTotalQs = autoRows.reduce((s, r) => s + r.count, 0);

  const manualFilteredPool = useMemo(
    () =>
      selectedPool.filter((e) => {
        if (manualChapterFilter !== 'ALL' && (e.chapter || 'General / Unsorted') !== manualChapterFilter) {
          return false;
        }
        if (manualTypeFilter !== 'ALL' && e.question.type !== manualTypeFilter) {
          return false;
        }
        return true;
      }),
    [selectedPool, manualChapterFilter, manualTypeFilter]
  );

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
        .reduce((s, e) => s + (Number(e.question.marks) || 0), 0),
    [selectedPool, pickedIds]
  );

  return (
    <div className="space-y-4 pb-36">
      {/* ===== LEVEL 1: SUBJECT BOOKSHELF VIEW ===== */}
      {!activeBook ? (
        <>
          <section className="liquid-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center shadow-md shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-slate-900 truncate">
                    Subject Book Bank
                  </h2>
                  <p className="text-[11px] font-bold text-slate-500">
                    {books.length} Book{books.length === 1 ? '' : 's'} • {totalChaptersCount}{' '}
                    Ch • {questionBank.length} Qs
                  </p>
                </div>
              </div>

              <label className="btn-bouncy cursor-pointer shrink-0 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold flex items-center gap-1 shadow-sm">
                <Upload className="w-3.5 h-3.5 text-sky-500" />
                Import Pack
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handlePackFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenDigitize();
              }}
              className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 text-white text-xs font-extrabold shadow-lg shadow-sky-200/70 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Digitize New Book Chapter
            </button>
          </section>

          {/* Search & Class Filter Chips */}
          {books.length > 0 && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search class, subject, or chapter..."
                  className="glass-input w-full rounded-2xl pl-9 pr-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              {classList.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setClassFilter('ALL')}
                    className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                      classFilter === 'ALL'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'glass-pill text-slate-600 border-white'
                    }`}
                  >
                    All Classes
                  </button>
                  {classList.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setClassFilter(cls)}
                      className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                        classFilter === cls
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'glass-pill text-slate-600 border-white'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subject Book Cards */}
          {books.length === 0 ? (
            <div className="liquid-surface rounded-[28px] p-6 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">No Books Digitized Yet</h3>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                Digitize end-of-chapter textbook exercises once. They organize automatically into
                Class &amp; Subject Books so you can combine multiple chapters into any exam.
              </p>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="liquid-surface rounded-[24px] p-5 text-center text-xs font-bold text-slate-500">
              No subject books match your filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="px-1 text-[11px] font-extrabold text-slate-500">
                Open a Subject Book to combine multiple chapters
              </div>
              {filteredBooks.map((book) => (
                <div
                  key={book.key}
                  onClick={() => openBook(book.key)}
                  className="btn-bouncy cursor-pointer liquid-surface rounded-[26px] p-4 border border-white/95 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex flex-col items-center justify-center shadow-sm shrink-0">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 text-[10px] font-extrabold">
                            {book.className}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                            {book.chapters.length} Ch • {book.totalQuestions} Qs
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 truncate mt-0.5">
                          {book.subject}
                        </h3>
                      </div>
                    </div>

                    <div className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Chapter Preview Chips */}
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {book.chapters.slice(0, 4).map((ch) => (
                      <span
                        key={ch.key}
                        className="px-2 py-0.5 rounded-lg bg-white/85 border border-slate-200/80 text-[10px] font-bold text-slate-600 truncate max-w-[140px]"
                      >
                        {ch.chapter} ({ch.totalQuestions})
                      </span>
                    ))}
                    {book.chapters.length > 4 && (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 text-[10px] font-extrabold">
                        +{book.chapters.length - 4} more
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* ===== LEVEL 2: INSIDE A SUBJECT BOOK (MULTI-CHAPTER BUILDER) ===== */
        <>
          <section className="liquid-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setSelectedKeys([]);
                  setActiveBookKey(null);
                }}
                className="btn-bouncy px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-extrabold flex items-center gap-1 shadow-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> All Books
              </button>

              <button
                type="button"
                onClick={() =>
                  handleExportPack(
                    activeBook.items,
                    `${activeBook.className}_${activeBook.subject}_FullBook`
                  )
                }
                className="btn-bouncy px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-emerald-700 text-[11px] font-extrabold flex items-center gap-1 shadow-sm"
              >
                <FolderDown className="w-3.5 h-3.5" /> Share Full Book
              </button>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 text-[10.5px] font-extrabold">
                  {activeBook.className}
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 truncate mt-1">
                  {activeBook.subject}
                </h2>
                <p className="text-[11px] font-bold text-slate-500">
                  {activeBook.chapters.length} Chapter{activeBook.chapters.length === 1 ? '' : 's'}{' '}
                  • {activeBook.totalQuestions} Banked Qs
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onOpenDigitize({
                    className: activeBook.className,
                    subject: activeBook.subject,
                    language: activeBook.language,
                    chapter: `Ch ${activeBook.chapters.length + 1}: `,
                  });
                }}
                className="btn-bouncy shrink-0 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add Chapter
              </button>
            </div>
          </section>

          {/* Multi-Chapter Selection Bar */}
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold text-slate-600">
              Tick 1 or multiple chapters for your exam
            </span>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                const allKeys = activeBookChapters.map((c) => c.key);
                const allSelected =
                  allKeys.length > 0 && allKeys.every((k) => selectedKeys.includes(k));
                setSelectedKeys(allSelected ? [] : allKeys);
              }}
              className="btn-bouncy px-3 py-1 rounded-full bg-white border border-sky-200 text-[11px] font-extrabold text-sky-700"
            >
              {activeBookChapters.length > 0 &&
              activeBookChapters.every((c) => selectedKeys.includes(c.key))
                ? 'Clear All'
                : `Select All (${activeBookChapters.length})`}
            </button>
          </div>

          {/* Chapter Cards inside this Subject Book */}
          <div className="space-y-2.5">
            {activeBookChapters.map((ch) => {
              const isSelected = selectedKeys.includes(ch.key);
              return (
                <div
                  key={ch.key}
                  onClick={() => toggleChapterKey(ch.key)}
                  className={`btn-bouncy cursor-pointer rounded-[24px] p-3.5 border transition-all space-y-2.5 ${
                    isSelected
                      ? 'bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-400/40 shadow-md'
                      : 'liquid-surface border-white/90'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="pt-0.5 shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">
                          {ch.chapter}
                        </h3>
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                          {ch.totalQuestions} Qs
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {TYPE_META.filter((tm) => (ch.byType[tm.type] || 0) > 0).map((tm) => (
                          <span
                            key={tm.type}
                            className="px-2 py-0.5 rounded-lg bg-white/90 border border-slate-200/80 text-[10px] font-bold text-slate-600"
                          >
                            {ch.byType[tm.type]} {tm.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Chapter Actions */}
                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/60 flex-wrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticTap();
                        setRenamingChapter(ch);
                        setRenameText(ch.chapter);
                      }}
                      className="btn-bouncy px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                    >
                      <PenLine className="w-3 h-3 text-amber-500" /> Rename
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticTap();
                        const rev = buildReviewPaperFromChapterSummary(
                          ch,
                          defaultMeta,
                          defaultLayout
                        );
                        onEditChapterInA4(rev, ch.totalQuestions);
                      }}
                      className="btn-bouncy px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3 text-sky-500" /> Edit A4
                    </button>

                    <button
                      type="button"
                      onClick={(e) =>
                        handleExportPack(
                          ch.items,
                          `${ch.className}_${ch.subject}_${ch.chapter}`,
                          e
                        )
                      }
                      className="btn-bouncy px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                    >
                      <FolderDown className="w-3 h-3 text-emerald-600" /> Pack
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticWarn();
                        onDeleteChapter(ch);
                      }}
                      className="btn-bouncy p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-500"
                      title="Delete Chapter"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ===== FLOATING MULTI-CHAPTER ACTION DOCK ===== */}
      {selectedChapters.length > 0 && !wizardMode && !renamingChapter && (
        <div className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none">
          <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
            <div className="flex items-center justify-between px-1">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {activeBook?.className} {activeBook?.subject} • {selectedChapters.length} Ch Selected
                </div>
                <div className="text-[11px] font-bold text-emerald-700">
                  {selectedPool.length} questions ready offline
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedKeys([])}
                className="btn-bouncy p-1.5 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openAutoGenerator}
                className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" /> Auto-Generate
              </button>

              <button
                type="button"
                onClick={openManualPicker}
                className="btn-bouncy py-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <ListChecks className="w-4 h-4" /> Manual Pick
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== BOTTOM SHEET: RENAME / MERGE CHAPTER ===== */}
      {renamingChapter && (
        <div
          onClick={() => setRenamingChapter(null)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3 animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Rename / Merge Chapter</h3>
                <p className="text-[11px] text-slate-500">
                  Using an existing chapter name merges them together
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRenamingChapter(null)}
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              autoFocus
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              placeholder="e.g. Ch 1: Nutrition in Plants"
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-slate-900"
            />

            <button
              type="button"
              disabled={!renameText.trim()}
              onClick={handleConfirmRename}
              className="btn-bouncy w-full py-3 rounded-2xl bg-slate-900 disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Save Chapter Name
            </button>
          </div>
        </div>
      )}

      {/* ===== 2-STEP OFFLINE PAPER BUILDER WIZARD ===== */}
      <PaperBuilderWizard
        mode={wizardMode}
        selectedChapters={selectedChapters}
        schools={schools}
        customPresets={customPresets}
        defaultMeta={defaultMeta}
        defaultLayout={defaultLayout}
        onClose={() => setWizardMode(null)}
        onComplete={(paper, usedIds, note) => {
          setWizardMode(null);
          setSelectedKeys([]);
          onBuildPaperFromBank(paper, usedIds, note);
        }}
        onToast={onToast}
      />
    </div>
  );
};
