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
import { BOARD_PRESETS_2026, EXAM_PRESETS } from '../lib/presets';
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

  // Sheets
  const [showAutoSheet, setShowAutoSheet] = useState(false);
  const [showManualSheet, setShowManualSheet] = useState(false);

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
      showAutoSheet || showManualSheet || Boolean(renamingChapter) || selectedKeys.length > 0
    );
  }, [showAutoSheet, showManualSheet, renamingChapter, selectedKeys.length, onSheetToggle]);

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
    setActivePresetId(null);
    setAutoExamName(defaultMeta.examName || 'Unit Test - 1');
    setAutoTime(defaultMeta.time || '1 Hr');
    setAutoReadingNote(false);
    setAutoBalanceChapters(true);
    setAutoOrForLong(false);
    setShowAutoSheet(true);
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
    setManualChapterFilter('ALL');
    setManualTypeFilter('ALL');
    setPickedIds([]);
    setShowManualSheet(true);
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
      {selectedChapters.length > 0 && !showAutoSheet && !showManualSheet && !renamingChapter && (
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

      {/* ===== BOTTOM SHEET: SMART OFFLINE AUTO-GENERATOR ===== */}
      {showAutoSheet && (
        <div
          onClick={() => setShowAutoSheet(false)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
          >
            <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
              <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center">
                    <Wand2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Auto-Generate Offline Paper
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {selectedChapters.length} chapter(s) • {selectedPool.length} available Qs
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAutoSheet(false)}
                  className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500">
                  Quick Exam Presets (Optional)
                </span>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {allPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPresetToAuto(p)}
                      className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                        activePresetId === p.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {autoRows.map((row) => {
                  const avail = availableByType[row.type] || 0;
                  return (
                    <div
                      key={row.id}
                      className="p-2.5 rounded-2xl bg-white/90 border border-slate-200/80 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-extrabold text-slate-900">{row.label}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              avail >= row.count
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            Avail: {avail}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-sky-700">
                          ={row.count * row.marksEach}m
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                          <span className="text-[10.5px] font-bold text-slate-500">Pick Qs</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setAutoRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? { ...r, count: Math.max(0, r.count - 1) }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-extrabold">
                              {row.count}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setAutoRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? { ...r, count: Math.min(avail, r.count + 1) }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between bg-slate-50 rounded-xl px-2 py-1 border border-slate-200/70">
                          <span className="text-[10.5px] font-bold text-slate-500">Marks ea</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setAutoRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? {
                                          ...r,
                                          marksEach: Math.max(
                                            0.5,
                                            Number((r.marksEach - 0.5).toFixed(1))
                                          ),
                                        }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-extrabold text-emerald-700">
                              {row.marksEach}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setAutoRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? {
                                          ...r,
                                          marksEach: Number((r.marksEach + 0.5).toFixed(1)),
                                        }
                                      : r
                                  )
                                )
                              }
                              className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Exam Name */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 ml-1">Exam Name</label>
                <input
                  type="text"
                  value={autoExamName}
                  onChange={(e) => setAutoExamName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
                />
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {EXAM_PRESETS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setAutoExamName(ex)}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        autoExamName === ex
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              {/* Multi-Chapter Smart Options */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAutoBalanceChapters(!autoBalanceChapters)}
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
                  onClick={() => setAutoOrForLong(!autoOrForLong)}
                  className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border text-left ${
                    autoOrForLong
                      ? 'bg-pink-50 border-pink-300 text-pink-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Auto OR (Long Q): {autoOrForLong ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 ml-1">Exam Time</label>
                  <input
                    type="text"
                    value={autoTime}
                    onChange={(e) => setAutoTime(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setAutoReadingNote(!autoReadingNote)}
                    className={`btn-bouncy w-full py-2 rounded-xl text-[11px] font-extrabold border ${
                      autoReadingNote
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    +15m Reading {autoReadingNote ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {autoTotalQs} Qs • {autoTotalMarks} Marks
                </div>
                <div className="text-[10px] font-bold text-slate-500">
                  Prioritizes fresh unused Qs
                </div>
              </div>
              <button
                type="button"
                disabled={autoTotalQs === 0}
                onClick={handleRunAutoGenerate}
                className="btn-bouncy px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-40 text-white text-xs font-extrabold shadow-md flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> Generate A4 Paper
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== BOTTOM SHEET: MANUAL CHECKBOX PICKER ===== */}
      {showManualSheet && (
        <div
          onClick={() => setShowManualSheet(false)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
          >
            <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
              <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Pick Exact Questions
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tap any question to include it in your A4 paper
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualSheet(false)}
                  className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Chapter Filter Pills (when multiple chapters selected) */}
              {selectedChapters.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setManualChapterFilter('ALL')}
                    className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                      manualChapterFilter === 'ALL'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    All {selectedChapters.length} Ch
                  </button>
                  {selectedChapters.map((ch) => (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => setManualChapterFilter(ch.chapter)}
                      className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[11px] font-bold border max-w-[140px] truncate ${
                        manualChapterFilter === ch.chapter
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {ch.chapter} ({ch.totalQuestions})
                    </button>
                  ))}
                </div>
              )}

              {/* Live Per-Chapter Pick Breakdown */}
              {manualPickedByChapter.length > 0 && selectedChapters.length > 1 && (
                <div className="flex items-center gap-1 overflow-x-auto text-[10px] font-extrabold text-emerald-800">
                  <span className="shrink-0 text-slate-500">Picked:</span>
                  {manualPickedByChapter.map(([chName, cnt]) => (
                    <span
                      key={chName}
                      className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 max-w-[120px] truncate"
                    >
                      {chName}: {cnt}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setManualTypeFilter('ALL')}
                  className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                    manualTypeFilter === 'ALL'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  All ({selectedPool.length})
                </button>
                {TYPE_META.filter((tm) => (availableByType[tm.type] || 0) > 0).map((tm) => (
                  <button
                    key={tm.type}
                    type="button"
                    onClick={() => setManualTypeFilter(tm.type)}
                    className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[11px] font-bold border ${
                      manualTypeFilter === tm.type
                        ? 'bg-sky-500 text-white border-sky-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {tm.label} ({availableByType[tm.type]})
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 space-y-2 overflow-y-auto flex-1">
              {manualFilteredPool.map((entry) => {
                const checked = pickedIds.includes(entry.id);
                const hasVisual = Boolean(
                  entry.question.diagram ||
                    entry.question.mathVisual ||
                    entry.question.figureBox ||
                    entry.question.graphGrid
                );
                return (
                  <div
                    key={entry.id}
                    onClick={() => togglePickedId(entry.id)}
                    className={`btn-bouncy cursor-pointer p-3 rounded-2xl border transition-all flex items-start gap-2.5 ${
                      checked
                        ? 'bg-emerald-50 border-emerald-400 shadow-sm'
                        : 'bg-white/90 border-slate-200/80'
                    }`}
                  >
                    <div className="pt-0.5 shrink-0">
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9.5px] font-extrabold uppercase">
                          {entry.question.type}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold">
                          {entry.question.marks}m
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 truncate">
                          {entry.chapter || 'General'}
                        </span>
                        {hasVisual && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9.5px] font-bold">
                            <ImageIcon className="w-2.5 h-2.5" /> Visual
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-800 line-clamp-2 leading-snug">
                        {entry.question.text || '(No text)'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {pickedIds.length} Q{pickedIds.length === 1 ? '' : 's'} • {manualPickedMarks} Marks
                </div>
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
                  className="text-[10.5px] font-extrabold text-sky-600"
                >
                  {manualFilteredPool.length > 0 &&
                  manualFilteredPool.every((e) => pickedIds.includes(e.id))
                    ? 'Unselect Visible'
                    : 'Select Visible'}
                </button>
              </div>
              <button
                type="button"
                disabled={pickedIds.length === 0}
                onClick={handleBuildManualPaper}
                className="btn-bouncy px-5 py-3 rounded-2xl bg-slate-900 disabled:opacity-40 text-white text-xs font-extrabold shadow-md flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Build A4 Paper
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
