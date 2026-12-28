import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckSquare,
  ChevronRight,
  Edit3,
  FolderDown,
  ListChecks,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  buildReviewPaperFromChapterSummary,
  exportChapterPackToDownloads,
  findDuplicateGroupsInBank,
  getBankBookSummaries,
} from '../lib/chapterBank';
import type { ChapterSummary } from '../lib/chapterBank';
import { hapticSuccess, hapticTap, hapticWarn } from '../lib/haptics';
import type {
  BankQuestion,
  BoardPreset,
  DifficultyLevel,
  ChapterReviewContext,
  ExamPaper,
  LayoutSettings,
  PaperMeta,
  QuestionType,
} from '../lib/types';
import { DuplicateCleanerModal } from './DuplicateCleanerModal';
import { PaperBuilderWizard } from './PaperBuilderWizard';
import { SubjectPicker } from './SubjectPicker';
import type { WizardSchoolOption } from './PaperBuilderWizard';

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
  onRenameBook?: (
    oldClassName: string,
    oldSubject: string,
    newClassName: string,
    newSubject: string
  ) => void;
  onImportChapterPack: (rawJson: string) => void;
  onSheetToggle?: (open: boolean) => void;
  onUpdateBankMeta?: (
    bankId: string,
    patch: { starred?: boolean; pyqTag?: string; difficulty?: DifficultyLevel | undefined }
  ) => void;
  onReplaceBank?: (nextBank: BankQuestion[], msg: string) => void;
  onToast: (msg: string) => void;
}

const TYPE_META: { type: QuestionType; label: string }[] = [
  { type: 'mcq', label: 'MCQ' },
  { type: 'fill', label: 'Fill Blanks' },
  { type: 'tf', label: 'True / False' },
  { type: 'match', label: 'Match' },
  { type: 'assertion', label: 'Assertion' },
  { type: 'short', label: 'Short Q' },
  { type: 'long', label: 'Long Q' },
  { type: 'passage', label: 'Passage' },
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
  onRenameBook,
  onImportChapterPack,
  onSheetToggle,
  onUpdateBankMeta,
  onReplaceBank,
  onToast,
}) => {
  const [activeBookKey, setActiveBookKey] = useState<string | null>(null);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [impOnlyFilter, setImpOnlyFilter] = useState(false);

  const [renamingChapter, setRenamingChapter] = useState<ChapterSummary | null>(null);
  const [editingBook, setEditingBook] = useState<{
    oldClassName: string;
    oldSubject: string;
    className: string;
    subject: string;
  } | null>(null);
  const [renameText, setRenameText] = useState('');
  const [wizardMode, setWizardMode] = useState<'auto' | 'manual' | null>(null);
  const [showDupCleaner, setShowDupCleaner] = useState(false);

  const duplicateCount = useMemo(
    () => findDuplicateGroupsInBank(questionBank).reduce((s, g) => s + (g.items.length - 1), 0),
    [questionBank]
  );

  const books = useMemo(() => getBankBookSummaries(questionBank), [questionBank]);
  const totalChaptersCount = useMemo(
    () => books.reduce((sum, b) => sum + b.chapters.length, 0),
    [books]
  );

  const activeBook = useMemo(
    () => (activeBookKey ? books.find((b) => b.key === activeBookKey) || null : null),
    [books, activeBookKey]
  );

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

  const visibleBookChapters = useMemo(() => {
    if (!impOnlyFilter) return activeBookChapters;
    return activeBookChapters.filter((ch) => ch.items.some((it) => Boolean(it.starred)));
  }, [activeBookChapters, impOnlyFilter]);

  const impChapterCount = useMemo(
    () => activeBookChapters.filter((ch) => ch.items.some((it) => Boolean(it.starred))).length,
    [activeBookChapters]
  );

  const selectedChapters = useMemo(
    () => activeBookChapters.filter((ch) => selectedKeys.includes(ch.key)),
    [activeBookChapters, selectedKeys]
  );

  const selectedPool = useMemo(
    () => selectedChapters.flatMap((ch) => ch.items),
    [selectedChapters]
  );

  useEffect(() => {
    onSheetToggle?.(
      Boolean(wizardMode) || Boolean(renamingChapter) || selectedKeys.length > 0
    );
  }, [wizardMode, renamingChapter, selectedKeys.length, onSheetToggle]);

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
    setImpOnlyFilter(false);
    setActiveBookKey(bookKey);
  };

  const handleExportPack = async (
    items: BankQuestion[],
    label: string,
    e?: React.MouseEvent
  ) => {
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
    reader.onload = () => onImportChapterPack(String(reader.result || ''));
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

  return (
    <div className="space-y-4 pb-36">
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
                    {books.length} Book{books.length === 1 ? '' : 's'} • {totalChaptersCount} Ch •{' '}
                    {questionBank.length} Qs
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onReplaceBank && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setShowDupCleaner(true);
                    }}
                    className={`btn-bouncy px-2.5 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1 border shadow-sm ${
                      duplicateCount > 0
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    {duplicateCount > 0 ? `Clean (${duplicateCount})` : 'Clean'}
                  </button>
                )}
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

          {books.length === 0 ? (
            <div className="liquid-surface rounded-[28px] p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">No Books Digitized Yet</h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                  Snap textbook exercises once to build reusable exam papers in seconds.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onOpenDigitize();
                }}
                className="btn-bouncy px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Digitize First Chapter
              </button>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="liquid-surface rounded-[24px] p-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Search className="w-5 h-5" />
              </div>
              <div className="text-xs font-extrabold text-slate-800">
                No books match your search
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                Clear the search text or switch back to all classes.
              </p>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setSearchQuery('');
                  setClassFilter('ALL');
                }}
                className="btn-bouncy px-4 py-2 rounded-full bg-slate-900 text-white text-[11px] font-extrabold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="px-1 text-[11px] font-bold text-slate-500">
                Tap a book to pick chapters for a test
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
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[10px] font-extrabold">
                            {book.className}
                          </span>
                          <span className="text-[10.5px] font-bold text-slate-500">
                            {book.chapters.length} {book.chapters.length === 1 ? 'chapter' : 'chapters'} • {book.totalQuestions} Qs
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

              <div className="flex items-center gap-1.5">
                {onRenameBook && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setEditingBook({
                        oldClassName: activeBook.className,
                        oldSubject: activeBook.subject,
                        className: activeBook.className,
                        subject: activeBook.subject,
                      });
                    }}
                    className="btn-bouncy px-2.5 py-1.5 rounded-full bg-white border border-pink-200 text-pink-700 text-[11px] font-extrabold flex items-center gap-1 shadow-sm"
                  >
                    <PenLine className="w-3.5 h-3.5" /> Edit Book
                  </button>
                )}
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
                  <FolderDown className="w-3.5 h-3.5" /> Share
                </button>
              </div>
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

          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-bold text-slate-600 truncate">
              Tap chapters to include
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setImpOnlyFilter((v) => !v);
                }}
                className={`btn-bouncy px-2.5 py-1 rounded-full text-[11px] font-extrabold border flex items-center gap-1 ${
                  impOnlyFilter
                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                    : 'bg-white border-amber-200 text-amber-700'
                }`}
              >
                <Star className={`w-3 h-3 ${impOnlyFilter ? 'fill-white' : 'fill-amber-400 text-amber-500'}`} />
                IMP{impChapterCount > 0 ? ` (${impChapterCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const allKeys = visibleBookChapters.map((c) => c.key);
                  const allSelected =
                    allKeys.length > 0 && allKeys.every((k) => selectedKeys.includes(k));
                  setSelectedKeys(allSelected ? [] : allKeys);
                }}
                className="btn-bouncy px-3 py-1 rounded-full bg-white border border-sky-200 text-[11px] font-extrabold text-sky-700"
              >
                {visibleBookChapters.length > 0 &&
                visibleBookChapters.every((c) => selectedKeys.includes(c.key))
                  ? 'Clear All'
                  : `Select All (${visibleBookChapters.length})`}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {impOnlyFilter && visibleBookChapters.length === 0 && (
              <div className="liquid-surface rounded-[24px] p-5 text-center space-y-2">
                <Star className="w-7 h-7 text-amber-400 mx-auto" />
                <div className="text-xs font-extrabold text-slate-800">No starred IMP chapters yet</div>
                <p className="text-[11px] text-slate-500">
                  Star important questions while editing to quickly filter them here.
                </p>
                <button
                  type="button"
                  onClick={() => setImpOnlyFilter(false)}
                  className="btn-bouncy px-4 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold"
                >
                  Show All Chapters
                </button>
              </div>
            )}
            {visibleBookChapters.map((ch) => {
              const isSelected = selectedKeys.includes(ch.key);
              const starredCount = ch.items.filter((it) => Boolean(it.starred)).length;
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
                        {starredCount > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-extrabold text-amber-800 inline-flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                            {starredCount} IMP
                          </span>
                        )}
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

      {selectedChapters.length > 0 && !wizardMode && !renamingChapter && (
        <div className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none">
          <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
            <div className="flex items-center justify-between px-1">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {activeBook?.className} {activeBook?.subject} • {selectedChapters.length} Ch Selected
                </div>
                <div className="text-[11px] font-bold text-emerald-700">
                  {selectedPool.length} questions available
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
                onClick={() => {
                  hapticTap();
                  setWizardMode('auto');
                }}
                className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" /> Auto-Generate
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setWizardMode('manual');
                }}
                className="btn-bouncy py-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <ListChecks className="w-4 h-4" /> Manual Pick
              </button>
            </div>
          </div>
        </div>
      )}

      {editingBook && onRenameBook && (
        <div
          onClick={() => setEditingBook(null)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3 animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Edit Book Class / Subject</h3>
                <p className="text-[11px] text-slate-500">
                  Updates all chapters in this book (e.g. Science → E.V.S)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-500 ml-1 block">Class</label>
              <input
                type="text"
                value={editingBook.className}
                onChange={(e) =>
                  setEditingBook({ ...editingBook, className: e.target.value })
                }
                placeholder="e.g. Class 3"
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs font-extrabold mt-0.5"
              />
            </div>

            <SubjectPicker
              label="Book Subject"
              value={editingBook.subject}
              onChange={(sub) => setEditingBook({ ...editingBook, subject: sub })}
              compact
            />

            <button
              type="button"
              disabled={!editingBook.className.trim() || !editingBook.subject.trim()}
              onClick={() => {
                const nextClass = editingBook.className.trim();
                const nextSub = editingBook.subject.trim();
                hapticSuccess();
                onRenameBook(
                  editingBook.oldClassName,
                  editingBook.oldSubject,
                  nextClass,
                  nextSub
                );
                setActiveBookKey(`${nextClass}||${nextSub}`);
                setSelectedKeys([]);
                setEditingBook(null);
              }}
              className="btn-bouncy w-full py-3 rounded-2xl bg-slate-900 disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Save Book Details
            </button>
          </div>
        </div>
      )}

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
        onUpdateBankMeta={onUpdateBankMeta}
        onToast={onToast}
      />

      {onReplaceBank && (
        <DuplicateCleanerModal
          isOpen={showDupCleaner}
          questionBank={questionBank}
          onClose={() => setShowDupCleaner(false)}
          onReplaceBank={onReplaceBank}
        />
      )}
    </div>
  );
};
