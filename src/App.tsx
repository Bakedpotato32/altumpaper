import { hapticTap } from './lib/haptics';
import { consumeTopBackHandler } from './hooks/useBackHandler';
import { showUndoSnackbar, subscribeToToasts } from './lib/toast';
import type { ToastPayload } from './lib/toast';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  BookOpen,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  Heart,
  Sliders,
} from 'lucide-react';
import { AboutUpdateModal } from './components/AboutUpdateModal';
import { BookBankScreen } from './components/BookBankScreen';
import { BrandFooter } from './components/BrandFooter';
import { DiagramStudioModal } from './components/DiagramStudioModal';
import { DigitizeChapterModal } from './components/DigitizeChapterModal';
import { ImportModal } from './components/ImportModal';
import { PreviewStudio } from './components/PreviewStudio';
import { PromptBridgeModal } from './components/PromptBridgeModal';
import { QuestionEditorModal } from './components/QuestionEditorModal';
import { SetupScreen } from './components/SetupScreen';
import { SplashScreen } from './components/SplashScreen';
import { VaultScreen } from './components/VaultScreen';
import { DEFAULT_BLUEPRINT, DEFAULT_LAYOUT, createDemoPaper } from './lib/presets';
import {
  getBankChapterSummaries,
  importChapterPackFromJSON,
  markBankQuestionsUsed,
  renameBookInBank,
  renameChapterInBank,
  updateBankQuestionMeta,
  upsertQuestionsToChapterBank,
} from './lib/chapterBank';
import type { ChapterSummary } from './lib/chapterBank';
import {
  clonePaperAsRetest,
  findSwapCandidateFromBank,
  getShortTypeLabel,
} from './lib/paperHelpers';
import { buildAIPrompt } from './lib/promptGenerator';
import { generateShuffledSet } from './lib/shuffler';
import {
  deletePaperFromVault,
  deleteQuestionFromBank,
  exportFullAppBackup,
  importFullAppBackup,
  inspectFullAppBackup,
  loadActiveDraft,
  loadBlueprints,
  loadCustomPresets,
  loadQuestionBank,
  loadSchools,
  loadVault,
  saveActiveDraft,
  saveBlueprints,
  saveCustomPresets,
  saveMultiplePapersToVault,
  savePaperToVault,
  saveQuestionBankAll,
  saveQuestionToBank,
  saveSchools,
} from './lib/storage';
import type {
  BankQuestion,
  BlueprintTemplate,
  BoardPreset,
  DifficultyLevel,
  ChapterReviewContext,
  ExamPaper,
  FigureAlign,
  PromptConfig,
  QuestionItem,
  QuestionSection,
  SchoolPreset,
} from './lib/types';
import { checkForAppUpdate } from './lib/updater';
import type { UpdateInfo } from './lib/updater';

type Tab = 'setup' | 'bank' | 'studio' | 'vault';

function normalizePaper(p: ExamPaper): ExamPaper {
  return {
    ...p,
    layout: { ...DEFAULT_LAYOUT, ...(p.layout || {}) },
  };
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [navDragPos, setNavDragPos] = useState<number | null>(null);
  const navTrackRef = React.useRef<HTMLDivElement | null>(null);
  const lastNavHapticIdx = React.useRef<number>(-1);
  const [schools, setSchools] = useState<SchoolPreset[]>(() => loadSchools());
  const [blueprints, setBlueprints] = useState<BlueprintTemplate[]>(() => loadBlueprints());
  const [customPresets, setCustomPresets] = useState<BoardPreset[]>(() => loadCustomPresets());
  const [vault, setVault] = useState<ExamPaper[]>(() => loadVault());
  const [questionBank, setQuestionBank] = useState<BankQuestion[]>(() => loadQuestionBank());

  const [paper, setPaper] = useState<ExamPaper>(() => {
    const draft = loadActiveDraft();
    if (draft && !draft.reviewContext) return normalizePaper(draft);
    const saved = loadVault();
    return saved.length > 0 ? normalizePaper(saved[0]) : createDemoPaper();
  });
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  const [past, setPast] = useState<ExamPaper[]>([]);
  const [future, setFuture] = useState<ExamPaper[]>([]);

  const [promptConfig, setPromptConfig] = useState<PromptConfig>({
    mode: 'handwritten',
    chaptersRange: 'Lesson 4 to Lesson 8',
    extraNotes: '',
    includeAnswers: true,
    verbatimBookOnly: true,
    blueprint: DEFAULT_BLUEPRINT,
  });

  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showDigitizeModal, setShowDigitizeModal] = useState(false);
  const [digitizePrefill, setDigitizePrefill] = useState<Partial<ChapterReviewContext> | null>(null);
  const previousExamPaperRef = useRef<ExamPaper | null>(null);
  const [reviewBatch, setReviewBatch] = useState<ExamPaper[]>([]);
  const [activeReviewIdx, setActiveReviewIdx] = useState(0);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [setupSheetOpen, setSetupSheetOpen] = useState(false);
  const [studioSheetOpen, setStudioSheetOpen] = useState(false);
  const [bankSheetOpen, setBankSheetOpen] = useState(false);

  const [editingTarget, setEditingTarget] = useState<{
    sectionId: string;
    question: QuestionItem;
  } | null>(null);

  const [diagramTarget, setDiagramTarget] = useState<{
    sectionId: string;
    question: QuestionItem;
    returnToEditor: boolean;
  } | null>(null);

  const [toast, setToast] = useState<ToastPayload | null>(null);
  const lastBackPressRef = useRef<number>(0);

  const anyModalOpen =
    showPromptModal ||
    showImportModal ||
    showDigitizeModal ||
    showAboutModal ||
    setupSheetOpen ||
    studioSheetOpen ||
    bankSheetOpen ||
    Boolean(editingTarget) ||
    Boolean(diagramTarget);

  const fullModalOpen =
    showPromptModal ||
    showImportModal ||
    showDigitizeModal ||
    showAboutModal ||
    setupSheetOpen ||
    Boolean(editingTarget) ||
    Boolean(diagramTarget);

  useEffect(() => {
    document.body.style.overflow = fullModalOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [fullModalOpen]);

  const showToast = (msg: string) =>
    setToast({ id: Date.now(), message: msg, durationMs: 2600 });

  useEffect(() => {
    return subscribeToToasts((payload) => {
      setToast(payload);
    });
  }, []);

  useEffect(() => {
    checkForAppUpdate()
      .then((info) => setUpdateInfo(info))
      .catch(() => {});
  }, []);

  const updatePaper = (next: ExamPaper | ((prev: ExamPaper) => ExamPaper)) => {
    setPaper((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      setPast((h) => [...h.slice(-24), prev]);
      setFuture([]);
      return normalizePaper(resolved);
    });
  };

  const loadPaperClean = (next: ExamPaper) => {
    setPast([]);
    setFuture([]);
    setPaper(normalizePaper(next));
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [paper, ...f.slice(0, 24)]);
    setPaper(normalizePaper(previous));
    showToast('Undone');
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h.slice(-24), paper]);
    setPaper(normalizePaper(next));
    showToast('Redone');
  };

  useEffect(() => {
    if (!toast) return;
    const ms = toast.durationMs ?? (toast.actionLabel ? 5000 : 2600);
    const t = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setSaveState('saving');
    const timer = setTimeout(() => {
      saveActiveDraft(paper);
      if (!paper.reviewContext) {
        const updated = savePaperToVault(paper);
        setVault(updated);
      }
      setSaveState('saved');
    }, 400);
    return () => clearTimeout(timer);
  }, [paper]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let handle: { remove: () => Promise<void> } | null = null;

    CapApp.addListener('backButton', () => {
      // 1) Close any topmost registered sheet, modal, or wizard first
      if (consumeTopBackHandler()) {
        return;
      }
      // 1b) Close App-level modals if open
      if (showAboutModal) {
        setShowAboutModal(false);
        return;
      }
      if (diagramTarget) {
        setDiagramTarget(null);
        return;
      }
      if (editingTarget) {
        setEditingTarget(null);
        return;
      }
      if (showDigitizeModal) {
        setShowDigitizeModal(false);
        return;
      }
      if (showImportModal) {
        setShowImportModal(false);
        return;
      }
      if (showPromptModal) {
        setShowPromptModal(false);
        return;
      }
      // 2) Navigate back to Home from secondary tabs (Bank, Studio, Vault)
      if (activeTab !== 'setup') {
        setActiveTab('setup');
        return;
      }
      // 3) Double-back within 2 seconds on Home to exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        showToast('Press back again to exit');
      }
    }).then((h) => {
      if (active) {
        handle = h;
      } else {
        h.remove();
      }
    });

    return () => {
      active = false;
      if (handle) handle.remove();
    };
  }, [showAboutModal, diagramTarget, editingTarget, showDigitizeModal, showImportModal, showPromptModal, activeTab]);

  const handleUpdateSchools = (next: SchoolPreset[]) => {
    setSchools(next);
    saveSchools(next);
  };

  const handleUpdateBlueprints = (next: BlueprintTemplate[]) => {
    setBlueprints(next);
    saveBlueprints(next);
  };

  const handleUpdateCustomPresets = (next: BoardPreset[]) => {
    setCustomPresets(next);
    saveCustomPresets(next);
  };

  const bankStats = useMemo(() => {
    const summaries = getBankChapterSummaries(questionBank);
    return { chapters: summaries.length, questions: questionBank.length };
  }, [questionBank]);

  const lastPaperSummary = useMemo(() => {
    if (paper.reviewContext) return null;
    const questionCount = paper.sections.reduce((acc, s) => acc + s.questions.length, 0);
    if (questionCount === 0) return null;
    const totalMarks = paper.sections.reduce(
      (acc, s) => acc + s.questions.reduce((qs, q) => qs + (Number(q.marks) || 0), 0),
      0
    );
    return {
      className: paper.meta.className || 'Class',
      subject: paper.meta.subject || 'Subject',
      examName: paper.meta.examName || 'Exam Paper',
      questionCount,
      totalMarks: paper.meta.maxMarks || totalMarks,
    };
  }, [paper]);

  const generatedPrompt = useMemo(
    () => buildAIPrompt(paper.meta, promptConfig),
    [paper.meta, promptConfig]
  );

  const handleSaveQuestion = (updatedQ: QuestionItem) => {
    if (!editingTarget) return;
    updatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === editingTarget.sectionId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q)),
            }
          : sec
      ),
    }));
    showToast('Question updated');
  };

  const handleSaveDiagram = (data: {
    diagram?: string;
    diagramWidth: number;
    diagramAlign: FigureAlign;
  }) => {
    if (!diagramTarget) return;
    const updatedQ: QuestionItem = {
      ...diagramTarget.question,
      diagram: data.diagram,
      diagramWidth: data.diagramWidth,
      diagramAlign: data.diagramAlign,
    };

    updatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === diagramTarget.sectionId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q)),
            }
          : sec
      ),
    }));

    if (diagramTarget.returnToEditor) {
      setEditingTarget({ sectionId: diagramTarget.sectionId, question: updatedQ });
    }
    showToast(data.diagram ? 'B&W Diagram attached!' : 'Diagram removed');
  };

  const handleMergeImport = (newSections: QuestionSection[], addedCount: number) => {
    updatePaper((prev) => ({
      ...prev,
      sections: [...prev.sections, ...newSections],
    }));
    setActiveTab('studio');
    showToast(`Merged ${addedCount} question(s) into active paper!`);
  };

  const handleSaveToBank = (q: QuestionItem) => {
    const next = saveQuestionToBank(q, paper.meta.className, paper.meta.subject);
    setQuestionBank(next);
    showToast(`Saved to Question Bank (${paper.meta.subject})`);
  };

  const handleStartChapterReview = (reviewPaper: ExamPaper, count: number) => {
    if (!paper.reviewContext) {
      previousExamPaperRef.current = paper;
    }
    setReviewBatch([reviewPaper]);
    setActiveReviewIdx(0);
    loadPaperClean(reviewPaper);
    setActiveTab('studio');
    showToast(`Loaded ${count} Q(s) in A4 Review — edit, add figures & save to Bank!`);
  };

  const handleStartMultiChapterReview = (reviewPapers: ExamPaper[], totalCount: number) => {
    if (reviewPapers.length === 0) return;
    if (!paper.reviewContext) {
      previousExamPaperRef.current = paper;
    }
    setReviewBatch(reviewPapers);
    setActiveReviewIdx(0);
    loadPaperClean(reviewPapers[0]);
    setActiveTab('studio');
    showToast(
      `Loaded ${reviewPapers.length} chapters (${totalCount} Qs) in A4 Review! Flip tabs & Save All.`
    );
  };

  const handleSelectReviewChapter = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= reviewBatch.length || nextIdx === activeReviewIdx) return;
    // Save any edits made to the current chapter back into the batch queue
    const updatedBatch = reviewBatch.map((item, idx) => (idx === activeReviewIdx ? paper : item));
    setReviewBatch(updatedBatch);
    setActiveReviewIdx(nextIdx);
    loadPaperClean(updatedBatch[nextIdx]);
  };

  const handleRenameReviewChapter = (newTitle: string) => {
    if (!paper.reviewContext) return;
    const updatedPaper: ExamPaper = {
      ...paper,
      reviewContext: { ...paper.reviewContext, chapter: newTitle },
      meta: { ...paper.meta, examName: newTitle },
    };
    setPaper(updatedPaper);
    setReviewBatch((prev) => prev.map((item, idx) => (idx === activeReviewIdx ? updatedPaper : item)));
    showToast(`Chapter title set to "${newTitle}"`);
  };

  const handleSaveSingleToChapter = (secId: string, q: QuestionItem) => {
    if (!paper.reviewContext) return;
    const res = upsertQuestionsToChapterBank(questionBank, [q], paper.reviewContext);
    setQuestionBank(res.bank);
    const assignedId = res.savedIdMap[q.id];
    if (assignedId) {
      const updatedPaper: ExamPaper = {
        ...paper,
        sections: paper.sections.map((sec) =>
          sec.id === secId
            ? {
                ...sec,
                questions: sec.questions.map((item) =>
                  item.id === q.id ? { ...item, bankId: assignedId } : item
                ),
              }
            : sec
        ),
      };
      setPaper(updatedPaper);
      setReviewBatch((prev) =>
        prev.map((item, idx) => (idx === activeReviewIdx ? updatedPaper : item))
      );
    }
    showToast(
      res.updatedCount > 0
        ? `Updated question in ${paper.reviewContext.chapter}`
        : `Saved question to ${paper.reviewContext.chapter}`
    );
  };

  const handleSaveAllToChapter = () => {
    if (!paper.reviewContext) return;
    const allQs = paper.sections.flatMap((s) => s.questions);
    if (allQs.length === 0) {
      showToast('No questions to save');
      return;
    }
    const res = upsertQuestionsToChapterBank(questionBank, allQs, paper.reviewContext);
    setQuestionBank(res.bank);
    const updatedPaper: ExamPaper = {
      ...paper,
      sections: paper.sections.map((sec) => ({
        ...sec,
        questions: sec.questions.map((item) =>
          res.savedIdMap[item.id] ? { ...item, bankId: res.savedIdMap[item.id] } : item
        ),
      })),
    };
    setPaper(updatedPaper);
    setReviewBatch((prev) =>
      prev.map((item, idx) => (idx === activeReviewIdx ? updatedPaper : item))
    );
    showToast(
      `Banked ${res.addedCount} new & updated ${res.updatedCount} in ${paper.reviewContext.chapter}!`
    );
  };

  const handleSaveAllBatchChapters = () => {
    const syncedBatch = reviewBatch.map((item, idx) => (idx === activeReviewIdx ? paper : item));
    if (syncedBatch.length === 0) return;

    let currentBank = [...questionBank];
    let totalAdded = 0;
    let totalUpdated = 0;

    const updatedBatch = syncedBatch.map((chPaper) => {
      if (!chPaper.reviewContext) return chPaper;
      const allQs = chPaper.sections.flatMap((s) => s.questions);
      if (allQs.length === 0) return chPaper;
      const res = upsertQuestionsToChapterBank(currentBank, allQs, chPaper.reviewContext);
      currentBank = res.bank;
      totalAdded += res.addedCount;
      totalUpdated += res.updatedCount;
      return {
        ...chPaper,
        sections: chPaper.sections.map((sec) => ({
          ...sec,
          questions: sec.questions.map((item) =>
            res.savedIdMap[item.id] ? { ...item, bankId: res.savedIdMap[item.id] } : item
          ),
        })),
      };
    });

    setQuestionBank(currentBank);
    setReviewBatch(updatedBatch);
    if (updatedBatch[activeReviewIdx]) {
      setPaper(updatedBatch[activeReviewIdx]);
    }
    showToast(
      `Saved all ${updatedBatch.length} chapters! (${totalAdded} new, ${totalUpdated} updated)`
    );
  };

  const handleExitChapterReview = () => {
    const restore =
      previousExamPaperRef.current ||
      (vault.length > 0 ? vault[0] : createDemoPaper());
    previousExamPaperRef.current = null;
    setReviewBatch([]);
    setActiveReviewIdx(0);
    loadPaperClean(restore);
    showToast('Exited Chapter Review Mode');
  };

  const reviewQueueSummary = useMemo(
    () =>
      reviewBatch.map((chPaper, idx) => {
        const current = idx === activeReviewIdx ? paper : chPaper;
        let totalQs = 0;
        let savedQs = 0;
        current.sections.forEach((s) =>
          s.questions.forEach((q) => {
            totalQs += 1;
            if (q.bankId) savedQs += 1;
          })
        );
        return {
          id: current.id,
          chapter: current.reviewContext?.chapter || `Ch ${idx + 1}`,
          totalQs,
          savedQs,
        };
      }),
    [reviewBatch, activeReviewIdx, paper]
  );

  const handleBuildPaperFromBank = (
    generatedPaper: ExamPaper,
    usedBankIds: string[],
    note?: string
  ) => {
    const updatedBank = markBankQuestionsUsed(questionBank, usedBankIds);
    setQuestionBank(updatedBank);
    previousExamPaperRef.current = null;
    loadPaperClean(generatedPaper);
    setActiveTab('studio');
    showToast(note || 'Paper generated from Book Bank!');
  };

  const handleUpdateBankMeta = (
    bankId: string,
    patch: { starred?: boolean; pyqTag?: string; difficulty?: DifficultyLevel | undefined }
  ) => {
    const next = updateBankQuestionMeta(questionBank, bankId, patch);
    setQuestionBank(next);
  };

  const handleReplaceBank = (nextBank: BankQuestion[], msg: string) => {
    setQuestionBank(nextBank);
    showToast(msg);
  };

  const handleRenameChapter = (summary: ChapterSummary, newName: string) => {
    const next = renameChapterInBank(questionBank, summary, newName);
    setQuestionBank(next);
    showToast(`Renamed chapter to "${newName}"`);
  };

  const handleRenameBook = (
    oldClassName: string,
    oldSubject: string,
    newClassName: string,
    newSubject: string
  ) => {
    const next = renameBookInBank(
      questionBank,
      oldClassName,
      oldSubject,
      newClassName,
      newSubject
    );
    setQuestionBank(next);
    showToast(`Updated book to ${newClassName} • ${newSubject}`);
  };

  const handleDeleteChapter = (summary: ChapterSummary) => {
    const removeIds = new Set(summary.items.map((i) => i.id));
    const next = saveQuestionBankAll(questionBank.filter((q) => !removeIds.has(q.id)));
    setQuestionBank(next);
    showToast(`Removed ${summary.chapter} from Book Bank`);
  };

  const handleSwapQuestionFromBank = (secId: string, currentQ: QuestionItem) => {
    const candidate = findSwapCandidateFromBank(questionBank, currentQ, paper);

    if (!candidate) {
      showToast(`No other unused ${getShortTypeLabel(currentQ.type)} questions in Book Bank`);
      return;
    }

    const prevPaperSnapshot = paper;
    const prevBankSnapshot = questionBank;
    const { entry: picked, replacement: replacementQ } = candidate;

    updatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === currentQ.id ? replacementQ : q)),
            }
          : sec
      ),
    }));

    setQuestionBank(markBankQuestionsUsed(questionBank, [picked.id]));
    showUndoSnackbar(`Swapped with another ${getShortTypeLabel(currentQ.type)} question`, () => {
      hapticTap();
      setPaper(prevPaperSnapshot);
      setQuestionBank(saveQuestionBankAll(prevBankSnapshot));
    });
  };

  const handleImportChapterPack = (rawJson: string) => {
    const res = importChapterPackFromJSON(rawJson, questionBank);
    if (res.error || !res.bank) {
      showToast(res.error || 'Could not import chapter pack.');
      return;
    }
    setQuestionBank(res.bank);
    showToast(`Imported ${res.added} new & updated ${res.updated} question(s)!`);
  };

  const handleBatchSaveSets = (shuffleOptions: boolean) => {
    const now = Date.now();
    const setA = generateShuffledSet(paper, 'A', shuffleOptions);
    setA.id = `paper-setA-${now}`;
    setA.updatedAt = now + 1;

    const setB = generateShuffledSet(paper, 'B', shuffleOptions);
    setB.id = `paper-setB-${now}`;
    setB.updatedAt = now;

    const updatedVault = saveMultiplePapersToVault([setA, setB]);
    setVault(updatedVault);
    loadPaperClean(setA);
    showToast('Saved Set A & Set B to Vault! Currently viewing Set A.');
  };

  const handleInsertBankQuestion = (entry: BankQuestion) => {
    const clonedQ: QuestionItem = {
      ...JSON.parse(JSON.stringify(entry.question)),
      id: 'q-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    };
    updatePaper((prev) => {
      if (prev.sections.length === 0) {
        return {
          ...prev,
          sections: [
            {
              id: 'sec-' + Date.now(),
              title: 'Section A',
              questions: [clonedQ],
            },
          ],
        };
      }
      const lastIdx = prev.sections.length - 1;
      return {
        ...prev,
        sections: prev.sections.map((s, idx) =>
          idx === lastIdx ? { ...s, questions: [...s.questions, clonedQ] } : s
        ),
      };
    });
    setActiveTab('studio');
    showToast('Inserted question into active paper!');
  };

  const handleDeleteBankQuestion = (bankId: string) => {
    setQuestionBank(deleteQuestionFromBank(bankId));
    showToast('Removed from Question Bank');
  };

  const handleBackupVault = async () => {
    try {
      const res = await exportFullAppBackup();
      showToast(
        `Backup saved (${res.counts.booksCount} books, ${res.counts.papersCount} papers): ${res.savedPath}`
      );
    } catch (err: any) {
      showToast(`Backup failed: ${err?.message || 'Try again'}`);
    }
  };

  const handleRestoreVault = (rawJson: string) => {
    const check = inspectFullAppBackup(rawJson);
    if (!check.valid || !check.counts) {
      showToast(check.error || 'Invalid backup file.');
      return;
    }

    const ok = window.confirm(
      `Restore ${check.counts.booksCount} book(s), ${check.counts.papersCount} saved paper(s) & ${check.counts.schoolsCount} school profile(s)?`
    );
    if (!ok) return;

    const res = importFullAppBackup(rawJson);
    if (res.error) {
      showToast(res.error);
      return;
    }
    if (res.schools) setSchools(res.schools);
    if (res.vault) setVault(res.vault);
    if (res.questionBank) setQuestionBank(res.questionBank);
    if (res.blueprints) setBlueprints(res.blueprints);
    if (res.customPresets) setCustomPresets(res.customPresets);
    if (res.activeDraft) {
      loadPaperClean(res.activeDraft);
    }
    showToast(
      `Restored ${res.counts?.booksCount || 0} book(s), ${res.counts?.papersCount || 0} paper(s) & ${res.counts?.schoolsCount || 0} school(s)!`
    );
  };

  const handleCreateNewPaper = () => {
    const fresh = createDemoPaper();
    fresh.meta = { ...paper.meta, setCode: '' };
    loadPaperClean(fresh);
    setActiveTab('setup');
    showToast('Started a fresh exam paper');
  };

  const handleDuplicatePaper = (source: ExamPaper) => {
    const clone: ExamPaper = {
      ...JSON.parse(JSON.stringify(source)),
      id: 'paper-' + Date.now(),
      updatedAt: Date.now(),
    };
    loadPaperClean(clone);
    setActiveTab('studio');
    showToast('Duplicated paper');
  };

  const handleCloneRetestPaper = (source: ExamPaper) => {
    const cloned = clonePaperAsRetest(source);
    const updatedVault = savePaperToVault(cloned);
    setVault(updatedVault);
    loadPaperClean(cloned);
    setActiveTab('studio');
    const label = cloned.meta.setCode ? `Set ${cloned.meta.setCode}` : 'Retest';
    showToast(`Cloned as ${label} & saved to Vault`);
  };

  const handleDeleteVaultPaper = (id: string) => {
    const removed = vault.find((p) => p.id === id);
    const next = deletePaperFromVault(id);
    setVault(next);
    if (removed) {
      showUndoSnackbar('Paper removed from Vault', () => {
        hapticTap();
        const restored = savePaperToVault(removed);
        setVault(restored);
      });
    } else {
      showToast('Paper removed from Vault');
    }
  };

  return (
    <div className="min-h-screen liquid-bg relative overflow-x-clip">
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

      {/* Top Glass Header */}
      <header className="no-print sticky top-0 z-40 px-3 pt-3 pb-2">
        <div className="max-w-2xl mx-auto glass-pill rounded-[24px] px-3.5 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAboutModal(true)}
            className="btn-bouncy flex items-center gap-2.5 min-w-0 text-left relative"
          >
            <div className="relative shrink-0">
              <img
                src="./favicon.svg"
                alt="AltumPaper"
                className="w-8 h-8 rounded-xl shadow-sm"
              />
              {updateInfo?.hasUpdate && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border-2 border-white" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-slate-900 leading-tight">
                AltumPaper
              </h1>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-slate-400 truncate">
                Altumcore Corp.
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => { setDigitizePrefill(null); setShowDigitizeModal(true); }}
              className="btn-bouncy px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-sm flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Digitize
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="btn-bouncy px-3 py-1.5 rounded-full bg-gradient-to-r from-pink-500 to-amber-500 text-white text-xs font-extrabold shadow-sm flex items-center gap-1"
            >
              <FileJson className="w-3.5 h-3.5" />
              JSON
            </button>
          </div>
        </div>
      </header>

      {updateInfo?.hasUpdate && (
        <div className="no-print max-w-2xl mx-auto px-3 pb-2">
          <button
            type="button"
            onClick={() => setShowAboutModal(true)}
            className="btn-bouncy w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white px-4 py-2.5 text-xs font-extrabold flex items-center justify-between shadow-md"
          >
            <span className="flex items-center gap-2">
              <Download className="w-4 h-4" />
              AltumPaper v{updateInfo.latestVersion} is available!
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px]">
              Update
            </span>
          </button>
        </div>
      )}

      <main className="max-w-2xl mx-auto px-3 pt-1">
        <div key={activeTab} className="animate-screen-in">
        {activeTab === 'setup' && (
          <>
            <SetupScreen
              schools={schools}
              onUpdateSchools={handleUpdateSchools}
              meta={paper.meta}
              onChangeMeta={(meta) => updatePaper((prev) => ({ ...prev, meta }))}
              layout={paper.layout}
              onChangeLayout={(patch) =>
                updatePaper((prev) => ({
                  ...prev,
                  layout: { ...prev.layout, ...patch },
                }))
              }
              promptConfig={promptConfig}
              onChangePromptConfig={setPromptConfig}
              blueprints={blueprints}
              onUpdateBlueprints={handleUpdateBlueprints}
              customPresets={customPresets}
              onUpdateCustomPresets={handleUpdateCustomPresets}
              onSheetToggle={setSetupSheetOpen}
              onOpenPrompt={() => setShowPromptModal(true)}
              onOpenImport={() => setShowImportModal(true)}
              onOpenPreview={() => setActiveTab('studio')}
              bankStats={bankStats}
              lastPaperSummary={lastPaperSummary}
              onOpenDigitize={() => { setDigitizePrefill(null); setShowDigitizeModal(true); }}
              onOpenBank={() => setActiveTab('bank')}
            />
            <div className="-mt-24 pb-28">
              <BrandFooter
                onOpenAbout={() => setShowAboutModal(true)}
                hasUpdate={updateInfo?.hasUpdate}
              />
            </div>
          </>
        )}

        {activeTab === 'bank' && (
          <>
            <BookBankScreen
              schools={schools}
              questionBank={questionBank}
              customPresets={customPresets}
              defaultMeta={paper.meta}
              defaultLayout={paper.layout}
              onOpenDigitize={(prefill) => {
                setDigitizePrefill(prefill || null);
                setShowDigitizeModal(true);
              }}
              onEditChapterInA4={handleStartChapterReview}
              onBuildPaperFromBank={handleBuildPaperFromBank}
              onDeleteChapter={handleDeleteChapter}
              onRenameChapter={handleRenameChapter}
              onRenameBook={handleRenameBook}
              onUpdateBankMeta={handleUpdateBankMeta}
              onReplaceBank={handleReplaceBank}
              onImportChapterPack={handleImportChapterPack}
              onSheetToggle={setBankSheetOpen}
              onToast={showToast}
            />
            <div className="-mt-28 pb-28">
              <BrandFooter
                onOpenAbout={() => setShowAboutModal(true)}
                hasUpdate={updateInfo?.hasUpdate}
              />
            </div>
          </>
        )}

        {activeTab === 'studio' && (
          <>
            <PreviewStudio
              paper={paper}
              onChangePaper={updatePaper}
              onEditQuestion={(sectionId, question) =>
                setEditingTarget({ sectionId, question })
              }
              onQuickDiagram={(sectionId, question) =>
                setDiagramTarget({ sectionId, question, returnToEditor: false })
              }
              onSheetToggle={setStudioSheetOpen}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSaveToBank={handleSaveToBank}
              onSwapFromBank={handleSwapQuestionFromBank}
              onSaveQuestionToChapter={handleSaveSingleToChapter}
              onSaveAllToChapter={handleSaveAllToChapter}
              questionBank={questionBank}
              onExitChapterReview={handleExitChapterReview}
              reviewQueue={reviewQueueSummary}
              activeReviewIndex={activeReviewIdx}
              onSelectReviewChapter={handleSelectReviewChapter}
              onRenameReviewChapter={handleRenameReviewChapter}
              onSaveAllBatchChapters={handleSaveAllBatchChapters}
              onBatchSaveSets={handleBatchSaveSets}
              onCloneRetest={handleCloneRetestPaper}
              saveState={saveState}
              onToast={showToast}
            />
            <div className="no-print -mt-12 pb-32 flex flex-col items-center gap-1.5 text-center">
              <div className="w-24 h-px bg-gradient-to-r from-transparent via-slate-300/80 to-transparent" />
              <button
                type="button"
                onClick={() => setShowAboutModal(true)}
                className="btn-bouncy inline-flex flex-col items-center gap-1"
              >
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/75 backdrop-blur-md border border-white shadow-sm text-[10.5px] font-bold text-slate-700">
                  made by <span className="font-extrabold text-slate-900">karan</span> with love
                  <Heart className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
                </span>
                <span className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-slate-400">
                  a product of Altumcore Corp.
                </span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'vault' && (
          <>
            <VaultScreen
              papers={vault}
              questionBank={questionBank}
              currentPaperId={paper.id}
              onOpenPaper={(p) => {
                loadPaperClean(p);
                setActiveTab('studio');
                showToast(`Opened ${p.meta.subject} (${p.meta.className})`);
              }}
              onDuplicatePaper={handleDuplicatePaper}
              onCloneRetestPaper={handleCloneRetestPaper}
              onDeletePaper={handleDeleteVaultPaper}
              onCreateNew={handleCreateNewPaper}
              onInsertBankQuestion={handleInsertBankQuestion}
              onDeleteBankQuestion={handleDeleteBankQuestion}
              onBackupVault={handleBackupVault}
              onRestoreVault={handleRestoreVault}
              onOpenBookBank={() => setActiveTab('bank')}
            />
            <div className="-mt-24 pb-28">
              <BrandFooter
                onOpenAbout={() => setShowAboutModal(true)}
                hasUpdate={updateInfo?.hasUpdate}
              />
            </div>
          </>
        )}
        </div>
      </main>

      {/* v8.0 Finger-Draggable Transparent Liquid Glass Dock */}
      {(() => {
        const navTabs = [
          { id: 'setup', label: 'Home', icon: Sliders },
          { id: 'bank', label: 'Bank', icon: BookOpen },
          { id: 'studio', label: 'Studio', icon: FileText },
          { id: 'vault', label: 'Vault', icon: FolderOpen },
        ] as const;
        const activeIdx = Math.max(0, navTabs.findIndex((t) => t.id === activeTab));
        const pillPos = navDragPos !== null ? navDragPos : activeIdx;
        const highlightedIdx = Math.round(pillPos);

        const computePosFromClientX = (clientX: number) => {
          const el = navTrackRef.current;
          if (!el) return activeIdx;
          const rect = el.getBoundingClientRect();
          const pad = 6;
          const innerW = Math.max(1, rect.width - pad * 2);
          const tabW = innerW / navTabs.length;
          const relX = clientX - rect.left - pad - tabW / 2;
          return Math.max(0, Math.min(navTabs.length - 1, relX / tabW));
        };

        const handleDockTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
          if (e.touches.length !== 1) return;
          const pos = computePosFromClientX(e.touches[0].clientX);
          lastNavHapticIdx.current = Math.round(pos);
          setNavDragPos(pos);
        };

        const handleDockTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
          if (e.touches.length !== 1 || navDragPos === null) return;
          const pos = computePosFromClientX(e.touches[0].clientX);
          const nearest = Math.round(pos);
          if (nearest !== lastNavHapticIdx.current) {
            lastNavHapticIdx.current = nearest;
            hapticTap();
          }
          setNavDragPos(pos);
        };

        const handleDockTouchEnd = () => {
          if (navDragPos === null) return;
          const targetIdx = Math.max(0, Math.min(navTabs.length - 1, Math.round(navDragPos)));
          const targetTab = navTabs[targetIdx].id;
          setNavDragPos(null);
          if (targetTab !== activeTab) {
            hapticTap();
            setActiveTab(targetTab);
          }
        };

        return (
          <nav
            className={`no-print fixed left-0 right-0 z-20 px-3.5 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              anyModalOpen ? 'translate-y-28 opacity-0 scale-95' : 'translate-y-0 opacity-100 scale-100'
            }`}
            style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <div
              ref={navTrackRef}
              onTouchStart={handleDockTouchStart}
              onTouchMove={handleDockTouchMove}
              onTouchEnd={handleDockTouchEnd}
              onTouchCancel={() => setNavDragPos(null)}
              className="relative max-w-[370px] mx-auto glass-dock rounded-full p-1.5 grid grid-cols-4 pointer-events-auto touch-none"
            >
              {/* Transparent Liquid-Glass Sliding Pill */}
              <div
                aria-hidden="true"
                className="absolute top-1.5 bottom-1.5 left-1.5 rounded-full glass-nav-pill pointer-events-none"
                style={{
                  width: 'calc((100% - 12px) / 4)',
                  transform: `translate3d(${pillPos * 100}%, 0, 0) scale(${navDragPos !== null ? 1.04 : 1})`,
                  transition:
                    navDragPos !== null
                      ? 'transform 40ms linear'
                      : 'transform 340ms cubic-bezier(0.22, 1.25, 0.36, 1)',
                }}
              />
              {navTabs.map((tab, idx) => {
                const Icon = tab.icon;
                const active = highlightedIdx === idx;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (activeTab !== tab.id) {
                        hapticTap();
                        setActiveTab(tab.id);
                      }
                    }}
                    className={`relative z-10 py-2.5 rounded-full text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
                      active
                        ? 'text-slate-950'
                        : 'text-slate-700/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 transition-transform duration-200 ${
                        active ? 'scale-110 text-sky-600' : 'scale-100'
                      }`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        );
      })()}

      {/* Modals */}
      <AboutUpdateModal
        isOpen={showAboutModal}
        updateInfo={updateInfo}
        onUpdateInfo={setUpdateInfo}
        onClose={() => setShowAboutModal(false)}
        onToast={showToast}
      />

      <PromptBridgeModal
        isOpen={showPromptModal}
        onClose={() => setShowPromptModal(false)}
        promptText={generatedPrompt}
        onProceedToImport={() => setShowImportModal(true)}
        onToast={showToast}
      />

      <DigitizeChapterModal
        isOpen={showDigitizeModal}
        defaultMeta={paper.meta}
        defaultLayout={paper.layout}
        prefillContext={digitizePrefill}
        onClose={() => setShowDigitizeModal(false)}
        onStartChapterReview={handleStartChapterReview}
        onStartMultiChapterReview={handleStartMultiChapterReview}
        onToast={showToast}
      />

      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        meta={paper.meta}
        layout={paper.layout}
        onImportSuccess={(newPaper) => {
          loadPaperClean(newPaper);
          setActiveTab('studio');
        }}
        onMergeSuccess={handleMergeImport}
        onLoadDemo={() => {
          loadPaperClean(createDemoPaper());
          setActiveTab('studio');
          showToast('Loaded Demo Paper');
        }}
        onToast={showToast}
      />

      <QuestionEditorModal
        question={editingTarget?.question || null}
        onClose={() => setEditingTarget(null)}
        onSave={handleSaveQuestion}
        onOpenDiagramStudio={(draftQ) => {
          if (!editingTarget) return;
          const secId = editingTarget.sectionId;
          setEditingTarget(null);
          setDiagramTarget({ sectionId: secId, question: draftQ, returnToEditor: true });
        }}
      />

      <DiagramStudioModal
        isOpen={Boolean(diagramTarget)}
        initialImage={diagramTarget?.question.diagram}
        initialWidth={diagramTarget?.question.diagramWidth}
        initialAlign={diagramTarget?.question.diagramAlign}
        onClose={() => setDiagramTarget(null)}
        onSave={handleSaveDiagram}
      />

      {/* High-Contrast Liquid-Glass Snackbar / Toast (Tap to Dismiss or 1-Tap UNDO) */}
      {toast && (() => {
        const lower = toast.message.toLowerCase();
        const isErr = lower.includes('fail') || lower.includes('error') || lower.includes('deleted') || lower.includes('removed') || lower.includes('cleared');
        const isOk = lower.includes('saved') || lower.includes('restored') || lower.includes('synced') || lower.includes('applied') || lower.includes('attached');
        const dotCls = isErr ? 'bg-rose-500' : isOk ? 'bg-emerald-500' : 'bg-sky-500';
        const ringCls = isErr ? 'border-rose-200' : isOk ? 'border-emerald-200' : 'border-sky-200';
        const isActionSnackbar = Boolean(toast.actionLabel && toast.onAction);
        return (
          <div
            className="no-print fixed inset-x-3 z-[95] flex justify-center pointer-events-none"
            style={
              isActionSnackbar
                ? { bottom: 'calc(5.2rem + env(safe-area-inset-bottom))' }
                : { top: 'max(0.75rem, env(safe-area-inset-top))' }
            }
          >
            <div
              className={`pointer-events-auto max-w-sm w-full sm:w-auto px-3.5 py-2.5 rounded-2xl glass-dock text-slate-900 text-[11.5px] font-extrabold border ${ringCls} ${
                isActionSnackbar ? 'animate-sheet-up' : 'animate-toast-drop'
              } flex items-center gap-2.5 text-left break-words leading-snug shadow-xl`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ring-4 ring-white/60 ${dotCls}`} />
              <span className="flex-1 min-w-0">{toast.message}</span>
              {isActionSnackbar && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = toast.onAction;
                    hapticTap();
                    setToast(null);
                    fn?.();
                  }}
                  className="btn-bouncy shrink-0 px-3 py-1 rounded-xl bg-slate-900 text-amber-300 text-[11px] font-extrabold tracking-wide shadow-sm"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => {
                  hapticTap();
                  setToast(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-base leading-none pl-0.5 shrink-0"
              >
                ×
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
