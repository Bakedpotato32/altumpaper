import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ChevronRight,
  FilePlus,
  CircleDot,
  Columns2,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  Files,
  FileSpreadsheet,
  Image as ImageIcon,
  KeyRound,
  Layers,
  ListOrdered,
  Loader2,
  Maximize2,
  Minus,
  PenLine,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Scissors,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  SplitSquareVertical,
  Tag,
  Trash2,
  Type,
  Undo2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { exportPagesToPDF } from '../lib/pdfExport';
import { hapticSuccess, hapticTap, hapticWarn } from '../lib/haptics';
import { showUndoSnackbar } from '../lib/toast';
import { autoFixPaperForPrint, hasAutoFixableIssues, runPreflightCheck } from '../lib/preflight';
import type { PreflightIssue } from '../lib/preflight';
import { ASSERTION_OPTIONS_EN, ASSERTION_OPTIONS_HI, READING_TIME_NOTES } from '../lib/presets';
import { exportProjectorQuizHTML } from '../lib/quizExport';
import {
  generateShuffledSet,
  shuffleAllMcqOptionsWithKeySync,
  shuffleQuestionsInSections,
} from '../lib/shuffler';
import { calculatePaperMarks, calculateSectionMarks, triggerPrintPDF } from '../lib/storage';
import {
  ExamPaper,
  FigureAlign,
  GraphGrid,
  HeaderStyle,
  LayoutSettings,
  QuestionItem,
  QuestionSection,
  SetCode,
  WorksheetLineStyle,
} from '../lib/types';
import { FigureDock, FigureStripDock } from './FigureDock';
import type { FigureKind } from './FigureDock';
import { InteractiveFigure } from './InteractiveFigure';
import { HelpBoxModal } from './HelpBoxModal';
import { MathText } from './MathText';
import { BlueprintStatsModal } from './BlueprintStatsModal';
import { DiagramAnnotatorModal } from './DiagramAnnotatorModal';
import { FormulaAndBlankModal } from './FormulaAndBlankModal';
import { PrimaryWorksheetModal } from './PrimaryWorksheetModal';
import { QuickFindModal } from './QuickFindModal';
import type { QuickActionId } from './QuickFindModal';
import { SchoolAdminHubModal } from './SchoolAdminHubModal';
import { StudioAddSheet } from './StudioAddSheet';
import { ExportHubSheet } from './ExportHubSheet';
import { ToolsHubSheet } from './ToolsHubSheet';
import { ExamPrintablesModal } from './ExamPrintablesModal';
import { HandoutsModal } from './HandoutsModal';
import { ProjectorQuizModal } from './ProjectorQuizModal';
import { MultiSetModal } from './MultiSetModal';
import { buildPaperShareText, shareViaNativeSheet } from '../lib/printablesEngine';
import { PrintPolishSheet } from './PrintPolishSheet';
import { QuickHeaderSheet } from './QuickHeaderSheet';
import { LiquidSegment } from './LiquidSegment';
import { StudioQuickDock } from './StudioQuickDock';
import { FigureStudioSheet } from './FigureStudioSheet';
import { DEFAULT_FIGURE_LAYOUT } from '../lib/figureHelpers';
import {
  buildFillWordBankFromSection,
  createBlankQuestionTemplate,
  findSwapCandidateFromBank,
  formatMarksValue,
  formatQuestionPrefix,
  formatSectionBreakdownChip,
  formatSectionMarksFormula,
  getMcqGridClass,
  getShortTypeLabel,
  shuffleMatchColumnB,
} from '../lib/paperHelpers';
import type { QuickBlankType } from '../lib/paperHelpers';
import { sanitizeMathSvg } from '../lib/svgSanitizer';
import { FigureBoxView, MathVisualSvg } from './MathVisualSvg';
import { OmrSheetModal } from './OmrSheetModal';
import { PreflightModal } from './PreflightModal';
import { ReorderSheetModal } from './ReorderSheetModal';

interface PreviewStudioProps {
  paper: ExamPaper;
  onChangePaper: (paper: ExamPaper) => void;
  onEditQuestion: (sectionId: string, question: QuestionItem) => void;
  onQuickDiagram: (sectionId: string, question: QuestionItem) => void;
  onSheetToggle?: (open: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveToBank: (question: QuestionItem) => void;
  onSwapFromBank?: (sectionId: string, question: QuestionItem) => void;
  onSaveQuestionToChapter?: (sectionId: string, question: QuestionItem) => void;
  onSaveAllToChapter?: () => void;
  onExitChapterReview?: () => void;
  reviewQueue?: { id: string; chapter: string; totalQs: number; savedQs: number }[];
  activeReviewIndex?: number;
  onSelectReviewChapter?: (index: number) => void;
  onRenameReviewChapter?: (newTitle: string) => void;
  onSaveAllBatchChapters?: () => void;
  onBatchSaveSets: (shuffleOptions: boolean) => void;
  onCloneRetest?: (paper: ExamPaper) => void;
  saveState?: 'saved' | 'saving';
  questionBank?: import('../lib/types').BankQuestion[];
  onToast: (msg: string) => void;
}

type FlowBlock =
  | {
      key: string;
      kind: 'sec-header';
      sec: QuestionSection;
      secIdx: number;
      pageBreakBefore: boolean;
    }
  | {
      key: string;
      kind: 'question';
      sec: QuestionSection;
      q: QuestionItem;
      globalQNum: number;
    }
  | {
      key: string;
      kind: 'ans-sec-header';
      sec: QuestionSection;
    }
  | {
      key: string;
      kind: 'ans-item';
      q: QuestionItem;
      globalQNum: number;
    }
  | {
      key: string;
      kind: 'omr-strip';
    }
  | {
      key: string;
      kind: 'blueprint-summary';
    };

const ROMAN_NUMS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const toRoman = (idx: number) => ROMAN_NUMS[idx] || String(idx + 1);

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const MM_TO_PX = 3.7795275591;

export const PreviewStudio: React.FC<PreviewStudioProps> = ({
  paper,
  onChangePaper,
  onEditQuestion,
  onQuickDiagram,
  onSheetToggle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveToBank,
  onSwapFromBank,
  onSaveQuestionToChapter,
  onSaveAllToChapter,
  onExitChapterReview,
  reviewQueue,
  activeReviewIndex = 0,
  onSelectReviewChapter,
  onRenameReviewChapter,
  onSaveAllBatchChapters,
  onBatchSaveSets,
  onCloneRetest,
  saveState = 'saved',
  questionBank = [],
  onToast,
}) => {
  const [showLayoutSheet, setShowLayoutSheet] = useState(false);
  const [showPreflight, setShowPreflight] = useState(false);
  const [showReorder, setShowReorder] = useState(false);
  const [showOmrModal, setShowOmrModal] = useState(false);
  const [wordBankEditor, setWordBankEditor] = useState<{
    secId: string;
    secTitle: string;
    rawWords: string;
  } | null>(null);

  const [selectedQ, setSelectedQ] = useState<{ secId: string; qId: string } | null>(null);
  const [selectedSecId, setSelectedSecId] = useState<string | null>(null);
  const [selectedFigure, setSelectedFigure] = useState<{ secId: string; qId: string; kind: FigureKind } | null>(null);
  const [inlineEditQId, setInlineEditQId] = useState<string | null>(null);

  const [shuffleMcqOpts, setShuffleMcqOpts] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [isAutoFitting, setIsAutoFitting] = useState(false);
  const [fitScale, setFitScale] = useState(0.45);
  const [zoomMul, setZoomMul] = useState(1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [compactToolbar, setCompactToolbar] = useState(true);
  const [showMarksHint, setShowMarksHint] = useState(false);
  const pageSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const [showPolishSheet, setShowPolishSheet] = useState(false);
  const [showHeaderSheet, setShowHeaderSheet] = useState(false);
  const [figureStudioTarget, setFigureStudioTarget] = useState<{ secId: string; qId: string } | null>(null);
  const [selectedStripQ, setSelectedStripQ] = useState<{ secId: string; qId: string } | null>(null);
  const [showMultiSetModal, setShowMultiSetModal] = useState(false);
  const [showPrintablesModal, setShowPrintablesModal] = useState(false);
  const [showProjectorModal, setShowProjectorModal] = useState(false);
  const [showHandoutsModal, setShowHandoutsModal] = useState(false);
  const [showBlueprintStats, setShowBlueprintStats] = useState(false);
  const [showPrimaryModal, setShowPrimaryModal] = useState(false);
  const [showAdminHub, setShowAdminHub] = useState(false);
  const [showQuickFind, setShowQuickFind] = useState(false);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showSectionJump, setShowSectionJump] = useState(false);
  const [renameSectionDraft, setRenameSectionDraft] = useState<{ secId: string; title: string } | null>(null);
  const [qSheetDragY, setQSheetDragY] = useState(0);
  const qSheetTouchStartRef = useRef<number | null>(null);
  const [showToolsHub, setShowToolsHub] = useState(false);
  const [showExportHub, setShowExportHub] = useState(false);
  const [printablesTab, setPrintablesTab] = useState<'omr' | 'register' | 'datesheet'>('omr');
  const [diagramTarget, setDiagramTarget] = useState<{
    secId: string;
    qId: string;
    dataUrl?: string;
    caption?: string;
  } | null>(null);
  const [showNewDiagramModal, setShowNewDiagramModal] = useState(false);
  const [formulaTarget, setFormulaTarget] = useState<{
    secId: string;
    q: QuestionItem;
    tab: 'formula' | 'blank';
  } | null>(null);
  const [helpBoxSectionId, setHelpBoxSectionId] = useState<string | null>(null);
  const [editingChapterTitle, setEditingChapterTitle] = useState(false);
  const [chapterTitleDraft, setChapterTitleDraft] = useState('');
  const [pages, setPages] = useState<number[][]>([[]]);
  const [oversizedIssues, setOversizedIssues] = useState<PreflightIssue[]>([]);

  const onUpdatePaper = (updater: (prev: ExamPaper) => ExamPaper) => onChangePaper(updater(paper));
  const actualMarks = calculatePaperMarks(paper);

  const qNumberMap = useMemo(() => {
    const map: Record<string, number> = {};
    let counter = 1;
    paper.sections.forEach((sec) => {
      if (paper.layout.numberingMode === 'per-section') counter = 1;
      sec.questions.forEach((q) => {
        map[q.id] = counter;
        counter += 1;
      });
    });
    return map;
  }, [paper.sections, paper.layout.numberingMode]);

  const handleSetSectionMarks = (secId: string, marks: number) => {
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId
          ? { ...sec, questions: sec.questions.map((q) => ({ ...q, marks })) }
          : sec
      ),
    }));
    onToast('Set all questions in section to ' + formatMarksValue(marks) + 'm');
  };
  const hasFillSections = paper.sections.some((sec) =>
    sec.questions.some((q) => q.type === 'fill')
  );
  const hasMatchQuestions = paper.sections.some((sec) =>
    sec.questions.some((q) => q.type === 'match' && (q.matchPairs?.length || 0) >= 2)
  );
  const activeHelpBoxSection = helpBoxSectionId
    ? paper.sections.find((sec) => sec.id === helpBoxSectionId) || null
    : null;

  const handleSaveSectionWordBank = (secId: string, words: string[] | undefined) => {
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId ? { ...sec, wordBank: words } : sec
      ),
    }));
  };

  const handleAutoFillHelpBoxes = () => {
    let updated = 0;
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (!sec.questions.some((q) => q.type === 'fill')) return sec;
        const wb = buildFillWordBankFromSection(sec);
        if (wb.length === 0) return sec;
        updated += 1;
        return { ...sec, wordBank: wb };
      }),
    }));
    onToast(
      updated > 0
        ? `Generated shuffled Help Box for ${updated} Fill section(s)!`
        : 'Add answers to Fill questions first to auto-build a Help Box.'
    );
  };

  const handleShuffleSingleMatch = (secId: string, qId: string) => {
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              questions: sec.questions.map((q) =>
                q.id === qId && q.matchPairs && q.matchPairs.length >= 2
                  ? { ...q, matchPairs: shuffleMatchColumnB(q.matchPairs) }
                  : q
              ),
            }
          : sec
      ),
    }));
    onToast('Shuffled Column B!');
  };

  const handleShuffleAllMatches = () => {
    let count = 0;
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => ({
        ...sec,
        questions: sec.questions.map((q) => {
          if (q.type === 'match' && q.matchPairs && q.matchPairs.length >= 2) {
            count += 1;
            return { ...q, matchPairs: shuffleMatchColumnB(q.matchPairs) };
          }
          return q;
        }),
      })),
    }));
    onToast(count > 0 ? `Shuffled Column B on ${count} Match question(s)!` : 'No Match questions found.');
  };
  const reviewCtx = paper.reviewContext;
  const isReviewMode = Boolean(reviewCtx);
  const reviewStats = useMemo(() => {
    let total = 0;
    let saved = 0;
    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        total += 1;
        if (q.bankId) saved += 1;
      });
    });
    return { total, saved };
  }, [paper.sections]);
  const marksDiff = actualMarks - paper.meta.maxMarks;
  const { layout, meta } = paper;
  const isHi = meta.language === 'hi';
  const headerStyle: HeaderStyle = layout.headerStyle || 'classic';
  const isWorksheet = Boolean(layout.worksheetMode);
  const lineStyle: WorksheetLineStyle = layout.worksheetLineStyle || 'single';
  const showOmrStrip = Boolean(layout.showOmrStrip);
  const showBlueprintSummary = Boolean(layout.showBlueprintSummary);
  const showRunningHeader = layout.showRunningHeader !== false;
  const showStudentStrip = layout.showStudentStrip ?? isWorksheet;
  const showInvigilatorBox = Boolean(layout.showInvigilatorBox);
  const showPtoFooter = layout.showPtoFooter !== false;
  const activeWatermarkText =
    (layout.watermarkText || '').trim() || (layout.showWatermark ? meta.schoolName : '');
  const showWatermark = Boolean(activeWatermarkText);
  const showFooter = layout.showFooter !== false;
  const appendRoughWorkPage = Boolean(layout.appendRoughWorkPage);
  const hasRoughWorkPage = !layout.twoUp && !layout.showAnswerKey && appendRoughWorkPage && pages.length % 2 === 1;
  const totalDisplayPages = pages.length + (hasRoughWorkPage ? 1 : 0);
  const shortLines = layout.worksheetShortLines ?? 3;
  const longLines = layout.worksheetLongLines ?? 6;
  const effectiveScale = Math.min(1.4, fitScale * zoomMul);
  const preflightIssues = useMemo(() => [...runPreflightCheck(paper), ...oversizedIssues], [paper, oversizedIssues]);
  const canAutoFixPreflight = useMemo(() => hasAutoFixableIssues(paper), [paper]);

  const omrQuestionNumbers = useMemo(() => {
    const nums: number[] = [];
    if (!showOmrStrip) return nums;
    let qCounter = 0;
    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        qCounter += 1;
        if (q.type === 'mcq' || q.type === 'assertion') {
          nums.push(qCounter);
        }
      });
    });
    return nums;
  }, [paper.sections, showOmrStrip]);

  // Flatten paper into discrete paginatable blocks
  const flowBlocks = useMemo<FlowBlock[]>(() => {
    const list: FlowBlock[] = [];
    let qNum = 0;

    if (layout.showAnswerKey) {
      paper.sections.forEach((sec) => {
        list.push({
          key: `ans-sec-${sec.id}`,
          kind: 'ans-sec-header',
          sec,
        });
        sec.questions.forEach((q) => {
          qNum += 1;
          list.push({
            key: `ans-q-${q.id}`,
            kind: 'ans-item',
            q,
            globalQNum: qNum,
          });
        });
      });
    } else {
      paper.sections.forEach((sec, secIdx) => {
        list.push({
          key: `sec-${sec.id}`,
          kind: 'sec-header',
          sec,
          secIdx,
          pageBreakBefore: Boolean(sec.pageBreakBefore && secIdx > 0),
        });
        sec.questions.forEach((q) => {
          qNum += 1;
          list.push({
            key: `q-${q.id}`,
            kind: 'question',
            sec,
            q,
            globalQNum: qNum,
          });
        });
      });

      if (showOmrStrip && omrQuestionNumbers.length > 0) {
        list.push({ key: 'block-omr-strip', kind: 'omr-strip' });
      }
    }

    if (showBlueprintSummary) {
      list.push({ key: 'block-blueprint-summary', kind: 'blueprint-summary' });
    }

    return list;
  }, [paper.sections, layout.showAnswerKey, showOmrStrip, omrQuestionNumbers.length, showBlueprintSummary]);

  // Compute exact page-by-page packing by measuring each block at true 794px A4 width
  const recomputePages = useCallback(() => {
    if (layout.twoUp) {
      setPages([flowBlocks.map((_, i) => i)]);
      return;
    }
    const root = measureRef.current;
    if (!root) return;

    const p1HeaderH =
      root.querySelector<HTMLElement>('[data-m="p1-header"]')?.getBoundingClientRect().height || 0;
    const runHeaderH = showRunningHeader
      ? root.querySelector<HTMLElement>('[data-m="run-header"]')?.getBoundingClientRect().height || 0
      : 0;
    const footerH = showFooter
      ? root.querySelector<HTMLElement>('[data-m="footer"]')?.getBoundingClientRect().height || 0
      : 0;

    const outerPadPx = layout.marginMm * 2 * MM_TO_PX;
    const borderPadPx = layout.showBorder ? 8 * MM_TO_PX + 6 : 0;
    const colMultiplier = layout.columns === 2 ? 1.92 : 1;

    const p1Budget = Math.max(
      240,
      (A4_HEIGHT_PX - outerPadPx - borderPadPx - p1HeaderH - footerH - 18) * colMultiplier
    );
    const nextBudget = Math.max(
      240,
      (A4_HEIGHT_PX - outerPadPx - borderPadPx - runHeaderH - footerH - 18) * colMultiplier
    );

    const heights: number[] = flowBlocks.map((_, i) => {
      const el = root.querySelector<HTMLElement>(`[data-mb="${i}"]`);
      return el ? el.getBoundingClientRect().height : 0;
    });

    const nextOversized: PreflightIssue[] = [];
    flowBlocks.forEach((blk, i) => {
      if (blk.kind === 'question' && heights[i] > nextBudget) {
        nextOversized.push({
          id: `oversized-${blk.q.id}`,
          severity: 'warn',
          title: `Q${blk.globalQNum} is taller than 1 full A4 page`,
          detail: 'Shrink its diagram/table, lower font size, or split sub-parts so it never clips.',
          actionType: 'editQuestion',
          sectionId: blk.sec.id,
          question: blk.q,
        });
      }
    });
    setOversizedIssues((prev) =>
      prev.map((x) => x.id).join(',') === nextOversized.map((x) => x.id).join(',')
        ? prev
        : nextOversized
    );

    const nextPages: number[][] = [];
    let currentPage: number[] = [];
    let usedH = 0;

    const getBudget = () => (nextPages.length === 0 ? p1Budget : nextBudget);

    for (let i = 0; i < flowBlocks.length; i++) {
      const blk = flowBlocks[i];
      const h = heights[i];
      const budget = getBudget();

      // Honor manual section page breaks
      if (blk.kind === 'sec-header' && blk.pageBreakBefore && currentPage.length > 0) {
        nextPages.push(currentPage);
        currentPage = [];
        usedH = 0;
      }

      // Orphan-Header protection: keep section heading glued to its first question
      const isHeader = blk.kind === 'sec-header' || blk.kind === 'ans-sec-header';
      const nextH = isHeader && i + 1 < flowBlocks.length ? heights[i + 1] : 0;
      const neededH = isHeader ? h + nextH : h;

      if (currentPage.length > 0 && usedH + neededH > getBudget()) {
        nextPages.push(currentPage);
        currentPage = [];
        usedH = 0;
      }

      currentPage.push(i);
      usedH += h;
    }

    if (currentPage.length > 0 || nextPages.length === 0) {
      nextPages.push(currentPage);
    }

    setPages((prev) => {
      const prevSig = prev.map((pg) => pg.join(',')).join('|');
      const nextSig = nextPages.map((pg) => pg.join(',')).join('|');
      return prevSig === nextSig ? prev : nextPages;
    });
  }, [
    flowBlocks,
    layout.twoUp,
    layout.marginMm,
    layout.showBorder,
    layout.columns,
    showRunningHeader,
    showFooter,
    showStudentStrip,
    showInvigilatorBox,
    showPtoFooter,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => recomputePages());
    const timer = setTimeout(() => recomputePages(), 160);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => recomputePages());
    }
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [recomputePages, paper]);

  useEffect(() => {
    onSheetToggle?.(
      showLayoutSheet ||
        showHeaderSheet ||
        showSectionJump ||
        Boolean(renameSectionDraft) ||
        Boolean(figureStudioTarget) ||
        Boolean(wordBankEditor) ||
        showPreflight ||
        showReorder ||
        showOmrModal ||
        Boolean(selectedQ) ||
        Boolean(selectedSecId) ||
        Boolean(selectedFigure)
    );
  }, [
    showLayoutSheet,
    showHeaderSheet,
    showSectionJump,
    renameSectionDraft,
    wordBankEditor,
    showPreflight,
    showReorder,
    showOmrModal,
    selectedQ,
    selectedSecId,
    selectedFigure,
    onSheetToggle,
  ]);

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const avail = containerRef.current.clientWidth - 8;
      setFitScale(Math.min(1, Math.max(0.32, avail / A4_WIDTH_PX)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const clearSelection = () => {
    setSelectedQ(null);
    setSelectedSecId(null);
    setSelectedFigure(null);
    setInlineEditQId(null);
    setQSheetDragY(0);
    qSheetTouchStartRef.current = null;
  };

  const adjustQuestionMarks = (secId: string, qId: string, delta: number) => {
    hapticTap();
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              questions: sec.questions.map((q) => {
                if (q.id !== qId) return q;
                const nextMarks = Math.max(0.5, Number((q.marks + delta).toFixed(1)));
                return { ...q, marks: nextMarks };
              }),
            }
          : sec
      ),
    }));
  };

  const handleQuickAddTemplate = (type: QuickBlankType) => {
    const { question: newQ, sectionTitle } = createBlankQuestionTemplate(type, meta.language);
    let targetSecId = '';

    const matchingSec = paper.sections.find((sec) =>
      sec.questions.some((q) => q.type === type)
    );

    if (matchingSec) {
      targetSecId = matchingSec.id;
      onUpdatePaper((prev) => ({
        ...prev,
        sections: prev.sections.map((sec) =>
          sec.id === matchingSec.id
            ? { ...sec, questions: [...sec.questions, newQ] }
            : sec
        ),
      }));
    } else {
      const nextLetter = String.fromCharCode(65 + paper.sections.length);
      const newSec: QuestionSection = {
        id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: isHi ? `खण्ड ${nextLetter} — ${sectionTitle}` : `Section ${nextLetter} — ${sectionTitle}`,
        instruction: '',
        questions: [newQ],
      };
      targetSecId = newSec.id;
      onUpdatePaper((prev) => ({
        ...prev,
        sections: [...prev.sections, newSec],
      }));
    }

    hapticTap();
    clearSelection();
    onEditQuestion(targetSecId, newQ);
  };

  const jumpToSection = (secId: string) => {
    const targetBlockIdx = flowBlocks.findIndex(
      (b) => (b.kind === 'sec-header' || b.kind === 'ans-sec-header') && b.sec.id === secId
    );
    let pageIdx = 0;
    if (targetBlockIdx >= 0) {
      const foundPage = pages.findIndex((pg) => pg.includes(targetBlockIdx));
      if (foundPage >= 0) pageIdx = foundPage;
    }
    setActivePageIdx(pageIdx);
    setShowSectionJump(false);
    hapticTap();

    requestAnimationFrame(() => {
      const pageEl = pageCardRefs.current[pageIdx];
      const secEl = document.querySelector<HTMLElement>(`[data-sec-anchor="${secId}"]`);
      if (secEl) {
        secEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (pageEl) {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const handleFallbackSwap = (secId: string, qObj: QuestionItem) => {
    if (onSwapFromBank) {
      onSwapFromBank(secId, qObj);
      return;
    }
    const candidate = findSwapCandidateFromBank(questionBank, qObj, paper);
    if (!candidate) {
      onToast(`No other unused ${getShortTypeLabel(qObj.type)} questions in Book Bank`);
      return;
    }
    const prevSnapshot = paper;
    onUpdatePaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === qObj.id ? candidate.replacement : q)),
            }
          : sec
      ),
    }));
    showUndoSnackbar(`Swapped with another ${getShortTypeLabel(qObj.type)} question`, () => {
      hapticTap();
      onChangePaper(prevSnapshot);
    });
  };

  const saveSectionRename = () => {
    if (!renameSectionDraft) return;
    const trimmed = renameSectionDraft.title.trim();
    if (!trimmed) {
      onToast('Section title cannot be empty');
      return;
    }
    updateSectionTitle(renameSectionDraft.secId, trimmed);
    hapticSuccess();
    setRenameSectionDraft(null);
    onToast('Section renamed');
  };

  const updateLayout = (patch: Partial<LayoutSettings>) => {
    onChangePaper({ ...paper, layout: { ...paper.layout, ...patch } });
  };

  const updateMetaField = (field: keyof ExamPaper['meta'], value: string | number) => {
    onChangePaper({ ...paper, meta: { ...paper.meta, [field]: value } });
  };

  const updateSectionTitle = (secId: string, title: string) => {
    onChangePaper({
      ...paper,
      sections: paper.sections.map((s) => (s.id === secId ? { ...s, title } : s)),
    });
  };

  const updateSectionInstruction = (secId: string, instruction: string) => {
    onChangePaper({
      ...paper,
      sections: paper.sections.map((s) => (s.id === secId ? { ...s, instruction } : s)),
    });
  };

  const updateQuestionInline = (
    secId: string,
    qId: string,
    patch: Partial<QuestionItem>
  ) => {
    onChangePaper({
      ...paper,
      sections: paper.sections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)),
            }
          : sec
      ),
    });
  };

  const openWordBankSheet = (sec: QuestionSection) => {
    setSelectedSecId(null);
    setWordBankEditor({
      secId: sec.id,
      secTitle: sec.title,
      rawWords: (sec.wordBank || []).join(', '),
    });
  };

  const saveWordBank = () => {
    if (!wordBankEditor) return;
    const words = wordBankEditor.rawWords
      .split(/[,|\n]/)
      .map((w) => w.trim())
      .filter(Boolean);
    onChangePaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id === wordBankEditor.secId
          ? { ...s, wordBank: words.length > 0 ? words : undefined }
          : s
      ),
    });
    setWordBankEditor(null);
    onToast(words.length > 0 ? `Saved Word Bank (${words.length} words)` : 'Word Bank removed');
  };

  const toggleSectionBreak = (sec: QuestionSection) => {
    const next = !sec.pageBreakBefore;
    onChangePaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id === sec.id ? { ...s, pageBreakBefore: next } : s
      ),
    });
    onToast(
      next
        ? `"${sec.title}" now starts on a new page`
        : `Removed page break before "${sec.title}"`
    );
  };

  const cycleAttemptAny = (sec: QuestionSection) => {
    const maxQ = sec.questions.length;
    if (maxQ <= 1) {
      onToast('Add at least 2 questions to use "Attempt Any"');
      return;
    }
    const current = sec.attemptAny && sec.attemptAny < maxQ ? sec.attemptAny : 0;
    const next = current === 0 ? maxQ - 1 : current > 1 ? current - 1 : 0;
    onChangePaper({
      ...paper,
      sections: paper.sections.map((s) =>
        s.id === sec.id ? { ...s, attemptAny: next > 0 ? next : undefined, attemptCount: next > 0 ? next : undefined } : s
      ),
    });
    onToast(
      next > 0
        ? `Set "${sec.title}" to Attempt Any ${next}`
        : `Set "${sec.title}" to All Compulsory`
    );
  };

  const handleShuffleSet = (code: SetCode) => {
    if (!code) {
      onChangePaper({ ...paper, meta: { ...paper.meta, setCode: '' } });
      onToast('Cleared Set label');
      return;
    }
    const shuffled = generateShuffledSet(paper, code, shuffleMcqOpts);
    onChangePaper(shuffled);
    onToast(`Generated Set ${code} (questions${shuffleMcqOpts ? ' & MCQ options' : ''} shuffled)`);
  };

  const moveQuestion = (secId: string, qId: string, dir: -1 | 1) => {
    const sections = paper.sections.map((sec) => {
      if (sec.id !== secId) return sec;
      const idx = sec.questions.findIndex((q) => q.id === qId);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= sec.questions.length) return sec;
      const qs = [...sec.questions];
      [qs[idx], qs[target]] = [qs[target], qs[idx]];
      return { ...sec, questions: qs };
    });
    onChangePaper({ ...paper, sections });
  };

  const deleteQuestion = (secId: string, qId: string) => {
    const prevPaperSnapshot = paper;
    const sections = paper.sections
      .map((sec) =>
        sec.id === secId
          ? { ...sec, questions: sec.questions.filter((q) => q.id !== qId) }
          : sec
      )
      .filter((sec) => sec.questions.length > 0 || paper.sections.length === 1);
    onChangePaper({ ...paper, sections });
    clearSelection();
    hapticWarn();
    showUndoSnackbar('Question deleted', () => {
      hapticTap();
      onChangePaper(prevPaperSnapshot);
    });
  };

  const handleQuickAddQuestion = () => {
    hapticTap();
    if (paper.sections.length === 0) {
      addSection();
      return;
    }
    const lastSec = paper.sections[paper.sections.length - 1];
    addQuestionToSection(lastSec.id);
  };

  const addQuestionToSection = (secId: string) => {
    const newQ: QuestionItem = {
      id: 'q-' + Date.now(),
      type: 'short',
      text: 'New question — tap to edit text, math, or attach a diagram.',
      marks: 2,
      answer: '',
    };
    const sections = paper.sections.map((sec) =>
      sec.id === secId ? { ...sec, questions: [...sec.questions, newQ] } : sec
    );
    onChangePaper({ ...paper, sections });
    clearSelection();
    onEditQuestion(secId, newQ);
  };

  const addSection = () => {
    const nextLetter = String.fromCharCode(65 + paper.sections.length);
    const newSec: QuestionSection = {
      id: 'sec-' + Date.now(),
      title: `Section ${nextLetter}`,
      instruction: '',
      questions: [
        {
          id: 'q-' + Date.now(),
          type: 'short',
          text: 'Write your question here...',
          marks: 2,
        },
      ],
    };
    onChangePaper({ ...paper, sections: [...paper.sections, newSec] });
    onToast(`Added Section ${nextLetter}`);
  };

  const deleteSection = (secId: string) => {
    if (paper.sections.length <= 1) return;
    const prevPaperSnapshot = paper;
    onChangePaper({
      ...paper,
      sections: paper.sections.filter((s) => s.id !== secId),
    });
    clearSelection();
    hapticWarn();
    showUndoSnackbar('Section deleted', () => {
      hapticTap();
      onChangePaper(prevPaperSnapshot);
    });
  };

  // Smart Target-Page Auto-Fit Solver (1P / 2P Duplex / 4P Booklet)
  const handleAutoFit = async (targetPages: 1 | 2 | 4 = 1) => {
    if (!measureRef.current || isAutoFitting || layout.twoUp) return;
    setIsAutoFitting(true);
    clearSelection();

    const tiers: Partial<LayoutSettings>[] = [
      { fontSize: 8, lineHeight: 1.12, marginMm: 4, compactHeader: true, mcqColumns: 4 },
      { fontSize: 8.5, lineHeight: 1.16, marginMm: 5, compactHeader: true, mcqColumns: 2 },
      { fontSize: 9, lineHeight: 1.2, marginMm: 6, compactHeader: true, mcqColumns: 2 },
      { fontSize: 9.5, lineHeight: 1.24, marginMm: 6, compactHeader: true, mcqColumns: 2 },
      { fontSize: 10, lineHeight: 1.28, marginMm: 7, compactHeader: false, mcqColumns: 2 },
      { fontSize: 10.5, lineHeight: 1.32, marginMm: 8, compactHeader: false, mcqColumns: 2 },
      { fontSize: 11, lineHeight: 1.36, marginMm: 8, compactHeader: false, mcqColumns: 2 },
      { fontSize: 11.5, lineHeight: 1.4, marginMm: 9, compactHeader: false, mcqColumns: 2 },
      { fontSize: 12, lineHeight: 1.44, marginMm: 9, compactHeader: false, mcqColumns: 2 },
      { fontSize: 12.5, lineHeight: 1.48, marginMm: 10, compactHeader: false, mcqColumns: 2 },
      { fontSize: 13, lineHeight: 1.52, marginMm: 10, compactHeader: false, mcqColumns: 2 },
      { fontSize: 13.5, lineHeight: 1.56, marginMm: 10, compactHeader: false, mcqColumns: 2 },
    ];

    const estimatePages = (tier: Partial<LayoutSettings>): number => {
      const root = measureRef.current;
      if (!root) return 99;
      const p1H = root.querySelector<HTMLElement>('[data-m="p1-header"]')?.getBoundingClientRect().height || 0;
      const runH = showRunningHeader
        ? root.querySelector<HTMLElement>('[data-m="run-header"]')?.getBoundingClientRect().height || 0
        : 0;
      const footH = showFooter
        ? root.querySelector<HTMLElement>('[data-m="footer"]')?.getBoundingClientRect().height || 0
        : 0;
      const mMm = tier.marginMm ?? layout.marginMm;
      const outerPad = mMm * 2 * MM_TO_PX;
      const borderPad = layout.showBorder ? 8 * MM_TO_PX + 6 : 0;
      const colMul = layout.columns === 2 ? 1.92 : 1;
      const b1 = Math.max(240, (A4_HEIGHT_PX - outerPad - borderPad - p1H - footH - 18) * colMul);
      const bN = Math.max(240, (A4_HEIGHT_PX - outerPad - borderPad - runH - footH - 18) * colMul);

      let pageCount = 1;
      let used = 0;
      for (let i = 0; i < flowBlocks.length; i++) {
        const blk = flowBlocks[i];
        const h = root.querySelector<HTMLElement>(`[data-mb="${i}"]`)?.getBoundingClientRect().height || 0;
        const budget = pageCount === 1 ? b1 : bN;
        if (blk.kind === 'sec-header' && blk.pageBreakBefore && used > 0) {
          pageCount += 1;
          used = 0;
        }
        if (used > 0 && used + h > budget) {
          pageCount += 1;
          used = 0;
        }
        used += h;
      }
      return pageCount;
    };

    const waitPaint = () => new Promise((r) => setTimeout(r, 65));
    let low = 0;
    let high = tiers.length - 1;
    let best = 0;

    try {
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        onChangePaper({ ...paper, layout: { ...paper.layout, ...tiers[mid] } });
        await waitPaint();
        const cnt = estimatePages(tiers[mid]);
        if (cnt <= targetPages) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      onChangePaper({ ...paper, layout: { ...paper.layout, ...tiers[best] } });
      onToast(`Fitted to ${targetPages}P target (${tiers[best].fontSize}pt)`);
    } finally {
      setIsAutoFitting(false);
    }
  };

  const jumpToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(totalDisplayPages - 1, idx));
    setActivePageIdx(clamped);
    pageCardRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getFileBaseName = () => {
    const setPart = meta.setCode ? `_Set_${meta.setCode}` : '';
    const suffix = layout.showAnswerKey
      ? '_AnswerKey'
      : isWorksheet
      ? '_Worksheet'
      : '';
    return `${meta.className}_${meta.subject}_${meta.examName}${setPart}${suffix}`;
  };

  const collectActivePageNodes = (): HTMLElement[] =>
    pageRefs.current.slice(0, totalDisplayPages).filter((el): el is HTMLDivElement => Boolean(el));

  const handleExportPDF = async () => {
    const nodes = collectActivePageNodes();
    if (nodes.length === 0 || isExporting) return;
    clearSelection();
    setIsExporting(true);
    setExportProgress({ current: 1, total: nodes.length });

    try {
      const res = await exportPagesToPDF(nodes, getFileBaseName(), (cur, tot) => {
        setExportProgress({ current: cur, total: tot });
      });
      hapticSuccess();
      onToast(`PDF saved (${nodes.length}p): ${res.savedPath}`);
    } catch (err: any) {
      onToast(`PDF export failed: ${err?.message || 'Try again'}`);
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleDualExportPDF = async () => {
    if (isExporting) return;
    clearSelection();
    setShowLayoutSheet(false);
    setIsExporting(true);
    const prevKeyState = layout.showAnswerKey;
    const setPart = meta.setCode ? `_Set_${meta.setCode}` : '';
    const baseName = `${meta.className}_${meta.subject}_${meta.examName}${setPart}`;

    try {
      onToast('1/2 Saving Question Paper PDF...');
      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: false } });
      await new Promise((r) => setTimeout(r, 220));
      const paperNodes = collectActivePageNodes();
      await exportPagesToPDF(paperNodes, baseName);

      onToast('2/2 Saving Teacher Answer Key PDF...');
      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: true } });
      await new Promise((r) => setTimeout(r, 220));
      const keyNodes = collectActivePageNodes();
      await exportPagesToPDF(keyNodes, `${baseName}_AnswerKey`);

      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: prevKeyState } });
      hapticSuccess();
      onToast('Saved BOTH Paper & Answer Key PDFs to Downloads!');
    } catch (err: any) {
      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: prevKeyState } });
      onToast(`Dual export failed: ${err?.message || 'Try again'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportProjectorQuiz = async () => {
    setShowLayoutSheet(false);
    try {
      const res = await exportProjectorQuizHTML(paper);
      onToast(`Quiz HTML (${res.count} Qs) saved: ${res.savedPath}`);
    } catch (err: any) {
      onToast(err?.message || 'Could not export quiz HTML.');
    }
  };

  const handleDirectPrint = async () => {
    clearSelection();
    setShowLayoutSheet(false);
    try {
      await triggerPrintPDF(getFileBaseName(), false);
    } catch {
      onToast('Print dialog could not open — use Export PDF instead.');
    }
  };

  const mcqGridClass =
    layout.mcqColumns === 4
      ? 'grid-cols-4'
      : layout.mcqColumns === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  const fontStack =
    layout.fontFamily === 'serif'
      ? "'Noto Sans Devanagari', Georgia, 'Times New Roman', serif"
      : "'Noto Sans Devanagari', 'Inter', Arial, sans-serif";

  const activeSelection = selectedQ
    ? (() => {
        for (const sec of paper.sections) {
          for (let idx = 0; idx < sec.questions.length; idx++) {
            const qItem = sec.questions[idx];
            if (sec.id === selectedQ.secId && qItem.id === selectedQ.qId) {
              return { sec, q: qItem, idx, globalNum: qNumberMap[qItem.id] ?? idx + 1 };
            }
          }
        }
        return null;
      })()
    : null;

  const activeSection = selectedSecId
    ? (() => {
        const idx = paper.sections.findIndex((s) => s.id === selectedSecId);
        return idx >= 0 ? { sec: paper.sections[idx], idx } : null;
      })()
    : null;


  const getFigureProps = (q: QuestionItem, kind: FigureKind): { widthPct: number; align: FigureAlign; offsetX: number } => {
    if (kind === 'diagram') {
      return {
        widthPct: q.diagramWidth || 45,
        align: q.diagramAlign || 'center',
        offsetX: q.diagramOffsetX || 0,
      };
    }
    if (kind === 'svgCode') {
      return {
        widthPct: q.svgWidth || 46,
        align: q.svgAlign || 'center',
        offsetX: q.svgOffsetX || 0,
      };
    }
    if (kind === 'figureBox') {
      return {
        widthPct: q.figureBox?.widthPct || 42,
        align: q.figureBox?.align || 'center',
        offsetX: q.figureBox?.offsetX || 0,
      };
    }
    if (kind === 'mathVisual') {
      const k = q.mathVisual?.kind;
      const defW =
        k === 'numberline' || k === 'bargraph'
          ? 56
          : k === 'science' || k === 'base10'
          ? 48
          : k === 'geometry' || k === 'angle' || k === 'abacus'
          ? 36
          : k === 'fraction' && q.mathVisual?.fractionShape === 'bar'
          ? 44
          : k === 'thermometer'
          ? 18
          : 22;
      return {
        widthPct: q.mathVisual?.widthPct || defW,
        align: q.mathVisual?.align || 'center',
        offsetX: q.mathVisual?.offsetX || 0,
      };
    }
    return {
      widthPct: q.graphGrid?.widthPct || 65,
      align: q.graphGrid?.align || 'center',
      offsetX: q.graphGrid?.offsetX || 0,
    };
  };

  const updateFigureProps = (
    secId: string,
    q: QuestionItem,
    kind: FigureKind,
    patch: { widthPct?: number; align?: FigureAlign; offsetX?: number }
  ) => {
    if (kind === 'diagram') {
      updateQuestionInline(secId, q.id, {
        ...(patch.widthPct !== undefined ? { diagramWidth: patch.widthPct } : {}),
        ...(patch.align !== undefined ? { diagramAlign: patch.align } : {}),
        ...(patch.offsetX !== undefined ? { diagramOffsetX: patch.offsetX } : {}),
      });
    } else if (kind === 'svgCode') {
      updateQuestionInline(secId, q.id, {
        ...(patch.widthPct !== undefined ? { svgWidth: patch.widthPct } : {}),
        ...(patch.align !== undefined ? { svgAlign: patch.align } : {}),
        ...(patch.offsetX !== undefined ? { svgOffsetX: patch.offsetX } : {}),
      });
    } else if (kind === 'figureBox' && q.figureBox) {
      updateQuestionInline(secId, q.id, { figureBox: { ...q.figureBox, ...patch } });
    } else if (kind === 'mathVisual' && q.mathVisual) {
      updateQuestionInline(secId, q.id, { mathVisual: { ...q.mathVisual, ...patch } });
    } else if (kind === 'graphGrid' && q.graphGrid) {
      updateQuestionInline(secId, q.id, { graphGrid: { ...q.graphGrid, ...patch } });
    }
  };

  const removeFigure = (secId: string, qId: string, kind: FigureKind) => {
    hapticWarn();
    if (kind === 'diagram') {
      updateQuestionInline(secId, qId, { diagram: undefined });
    } else if (kind === 'svgCode') {
      updateQuestionInline(secId, qId, { svgCode: undefined });
    } else if (kind === 'figureBox') {
      updateQuestionInline(secId, qId, { figureBox: undefined });
    } else if (kind === 'mathVisual') {
      updateQuestionInline(secId, qId, { mathVisual: undefined });
    } else if (kind === 'graphGrid') {
      updateQuestionInline(secId, qId, { graphGrid: undefined });
    }
    setSelectedFigure(null);
    onToast('Figure removed (tap Undo to restore)');
  };

  const activeStrip = selectedStripQ
    ? (() => {
        const sec = paper.sections.find((s) => s.id === selectedStripQ.secId);
        const q = sec?.questions.find((item) => item.id === selectedStripQ.qId);
        if (!sec || !q || !q.figures || q.figures.length === 0) return null;
        return {
          sec,
          q,
          layout: { ...DEFAULT_FIGURE_LAYOUT, ...(q.figureLayout || {}) },
        };
      })()
    : null;

  const studioQuestion = figureStudioTarget
    ? paper.sections
        .find((s) => s.id === figureStudioTarget.secId)
        ?.questions.find((item) => item.id === figureStudioTarget.qId) || null
    : null;

  const activeFigure = selectedFigure
    ? (() => {
        const sec = paper.sections.find((s) => s.id === selectedFigure.secId);
        const q = sec?.questions.find((item) => item.id === selectedFigure.qId);
        if (!sec || !q) return null;
        return {
          sec,
          q,
          kind: selectedFigure.kind,
          ...getFigureProps(q, selectedFigure.kind),
        };
      })()
    : null;

  const renderSetBadge = () =>
    meta.setCode ? (
      <span className="px-2 py-0.5 border-[1.2pt] border-black font-extrabold uppercase text-[9pt] shrink-0">
        SET - {meta.setCode}
      </span>
    ) : null;

  const renderWritingLines = (count: number) => {
    if (lineStyle === 'fourLine') {
      return (
        <div className="mt-2 mb-1.5 space-y-2.5">
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="w-full">
              <div className="w-full border-t-[0.75pt] border-black" />
              <div className="w-full border-t-[0.65pt] border-dashed border-black mt-[6px]" />
              <div className="w-full border-t-[0.65pt] border-dashed border-black mt-[7px]" />
              <div className="w-full border-t-[0.75pt] border-black mt-[6px]" />
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="mt-1.5 mb-1 space-y-0">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="w-full border-b-[0.75pt] border-black"
            style={{ height: `${Math.max(18, Math.round(layout.fontSize * 2.15))}px` }}
          />
        ))}
      </div>
    );
  };

  const renderGraphSvg = (grid: GraphGrid) => {
    const cell = 18;
    const width = grid.cols * cell;
    const height = grid.rows * cell;
    const midX = Math.floor(grid.cols / 2) * cell;
    const midY = Math.floor(grid.rows / 2) * cell;

    return (
      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block border border-black bg-white"
        >
          {Array.from({ length: grid.cols + 1 }).map((_, c) => (
            <line
              key={`v-${c}`}
              x1={c * cell}
              y1={0}
              x2={c * cell}
              y2={height}
              stroke="#000000"
              strokeWidth={grid.showAxes && c * cell === midX ? 1.5 : 0.45}
              strokeOpacity={grid.showAxes && c * cell === midX ? 1 : 0.45}
            />
          ))}
          {Array.from({ length: grid.rows + 1 }).map((_, r) => (
            <line
              key={`h-${r}`}
              x1={0}
              y1={r * cell}
              x2={width}
              y2={r * cell}
              stroke="#000000"
              strokeWidth={grid.showAxes && r * cell === midY ? 1.5 : 0.45}
              strokeOpacity={grid.showAxes && r * cell === midY ? 1 : 0.45}
            />
          ))}
          {grid.showAxes && (
            <>
              <text x={width - 11} y={midY - 4} fontSize="9" fontWeight="700" fill="#000">
                X
              </text>
              <text x={midX + 4} y={10} fontSize="9" fontWeight="700" fill="#000">
                Y
              </text>
              <text x={midX + 3} y={midY + 11} fontSize="8" fontWeight="700" fill="#000">
                O
              </text>
            </>
          )}
        </svg>
      </div>
    );
  };

  const renderStudentStrip = () => {
    if (!showStudentStrip || layout.showAnswerKey || headerStyle === 'cbse') return null;
    return (
      <div
        className="flex items-center justify-between gap-4 border-t border-black mt-1.5 pt-1.5 font-bold"
        style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
      >
        <div className="flex-1 flex items-end gap-1.5">
          <span className="shrink-0">{isHi ? 'नाम:' : 'Name:'}</span>
          <div className="flex-1 border-b border-black h-[1em]" />
        </div>
        <div className="w-[32%] flex items-end gap-1.5">
          <span className="shrink-0">{isHi ? 'अनुक्रमांक:' : 'Roll No.:'}</span>
          <div className="flex-1 border-b border-black h-[1em]" />
        </div>
      </div>
    );
  };

  const renderHeaderEditBadge = (isStatic: boolean) =>
    isStatic ? null : (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          hapticTap();
          setShowHeaderSheet(true);
        }}
        title="Quick Edit Paper Header"
        className="no-print absolute top-0 right-0 z-20 px-2 py-0.5 rounded-full bg-sky-50/95 hover:bg-sky-100 border border-sky-300 text-sky-800 text-[9.5px] font-extrabold flex items-center gap-1 shadow-sm"
      >
        <PenLine className="w-2.5 h-2.5" /> Edit Header
      </button>
    );

  const renderPage1Header = (isStatic: boolean) => {
    if (headerStyle === 'cbse') {
      return (
        <div className="relative border-b-[1.4pt] border-black pb-2 mb-2.5">
          {renderHeaderEditBadge(isStatic)}
          <div className="flex justify-between items-center text-[8.5pt] font-bold mb-1 gap-2">
            <span>{showStudentStrip ? (isHi ? 'नाम: ________________________' : 'Name: ________________________') : (isHi ? 'अनुक्रमांक: ______________' : 'Roll No.: ______________')}</span>
            {renderSetBadge()}
            <span>
              {showStudentStrip
                ? (isHi ? 'अनुक्रमांक: _________' : 'Roll No.: _________')
                : meta.date
                ? `Date: ${meta.date}`
                : `Session: ${meta.session}`}
            </span>
          </div>
          <div className="flex items-center justify-center gap-3 text-center">
            {meta.logoBase64 && (
              <img src={meta.logoBase64} alt="Logo" className="w-11 h-11 object-contain shrink-0" />
            )}
            <div className="flex-1">
              <div
                contentEditable={!isStatic}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('schoolName', e.currentTarget.textContent || '')}
                className="exam-editable font-extrabold uppercase"
                style={{ fontSize: `${layout.fontSize + 4.5}pt`, lineHeight: 1.15 }}
              >
                {meta.schoolName}
              </div>
              {meta.address && (
                <div style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}>
                  {meta.address}
                </div>
              )}
              <div className="font-bold uppercase mt-0.5" style={{ fontSize: `${layout.fontSize + 1}pt` }}>
                {meta.examName} {layout.showAnswerKey ? '— ANSWER KEY' : ''}
              </div>
            </div>
          </div>
          <div
            className="grid grid-cols-3 border border-black mt-2 font-bold text-center"
            style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
          >
            <div className="border-r border-black py-0.5 px-1">{isHi ? 'कक्षा: ' : 'Class: '}{meta.className}</div>
            <div className="border-r border-black py-0.5 px-1">{isHi ? 'विषय: ' : 'Subject: '}{meta.subject}</div>
            <div className="py-0.5 px-1">
              Time: {meta.time} | M.M.: {meta.maxMarks}
            </div>
          </div>
          {meta.readingTimeNote && !layout.showAnswerKey && (
            <div
              className="mt-1.5 font-bold text-center"
              style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
            >
              {isHi ? READING_TIME_NOTES.hi : READING_TIME_NOTES.en}
            </div>
          )}
          {!layout.compactHeader && meta.instructions.length > 0 && !layout.showAnswerKey && (
            <div className="mt-1 italic" style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}>
              <span className="font-bold not-italic">General Instructions: </span>
              {meta.instructions.join(' • ')}
            </div>
          )}
        </div>
      );
    }

    if (headerStyle === 'compact') {
      return (
        <div className="relative border-b-[1.2pt] border-black pb-1.5 mb-2">
          {renderHeaderEditBadge(isStatic)}
          <div className="flex items-center justify-between gap-2">
            <div className="font-extrabold uppercase" style={{ fontSize: `${layout.fontSize + 2.5}pt` }}>
              {meta.schoolName}
            </div>
            <div className="flex items-center gap-1.5">
              {renderSetBadge()}
              <div className="font-bold uppercase" style={{ fontSize: `${layout.fontSize}pt` }}>
                {meta.examName} ({meta.session}) {layout.showAnswerKey ? '[KEY]' : ''}
              </div>
            </div>
          </div>
          <div
            className="flex items-center justify-between border-t border-black mt-1 pt-0.5 font-bold"
            style={{ fontSize: `${Math.max(8, layout.fontSize - 0.8)}pt` }}
          >
            <span>{isHi ? 'कक्षा: ' : 'Class: '}{meta.className}</span>
            <span>Sub: {meta.subject}</span>
            <span>{isHi ? 'समय: ' : 'Time: '}{meta.time}</span>
            <span>{isHi ? 'पूर्णांक: ' : 'M.M.: '}{meta.maxMarks}</span>
          </div>
          {renderStudentStrip()}
        </div>
      );
    }

    return (
      <div className={`relative border-b-[1.3pt] border-black ${layout.compactHeader ? 'pb-1.5 mb-2' : 'pb-2.5 mb-3'}`}>
        {renderHeaderEditBadge(isStatic)}
        <div className="flex items-center justify-center gap-3 text-center relative">
          {meta.logoBase64 && (
            <img src={meta.logoBase64} alt="Logo" className="w-11 h-11 object-contain shrink-0" />
          )}
          <div className="flex-1">
            <div
              contentEditable={!isStatic}
              suppressContentEditableWarning
              onBlur={(e) => updateMetaField('schoolName', e.currentTarget.textContent || '')}
              className="exam-editable font-extrabold uppercase"
              style={{ fontSize: `${layout.fontSize + 4.5}pt`, lineHeight: 1.15 }}
            >
              {meta.schoolName}
            </div>

            {meta.address && (
              <div
                contentEditable={!isStatic}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('address', e.currentTarget.textContent || '')}
                className="exam-editable"
                style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
              >
                {meta.address}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 mt-0.5 font-bold flex-wrap">
              <span
                contentEditable={!isStatic}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('examName', e.currentTarget.textContent || '')}
                className="exam-editable uppercase"
                style={{ fontSize: `${layout.fontSize + 1}pt` }}
              >
                {meta.examName}
              </span>
              {meta.session && <span style={{ fontSize: `${layout.fontSize}pt` }}>({meta.session})</span>}
              {renderSetBadge()}
              {layout.showAnswerKey && (
                <span className="px-2 py-0.5 border border-black font-extrabold uppercase text-[9pt]">
                  ANSWER KEY
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className="grid grid-cols-3 gap-2 border-t border-black mt-2 pt-1.5 font-bold"
          style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
        >
          <div className="text-left">{isHi ? 'कक्षा: ' : 'Class: '}{meta.className}</div>
          <div className="text-center">{isHi ? 'विषय: ' : 'Subject: '}{meta.subject}</div>
          <div className="text-right">
            M.M.: {meta.maxMarks} | {isHi ? 'समय: ' : 'Time: '}{meta.time}
          </div>
        </div>

        {renderStudentStrip()}

        {meta.readingTimeNote && !layout.showAnswerKey && (
          <div
            className="mt-1.5 font-bold text-center"
            style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
          >
            {isHi ? READING_TIME_NOTES.hi : READING_TIME_NOTES.en}
          </div>
        )}

        {!layout.compactHeader && meta.instructions.length > 0 && !layout.showAnswerKey && (
          <div
            className="mt-1.5 pt-1 border-t border-dashed border-black italic"
            style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}
          >
            <span className="font-bold not-italic">Note: </span>
            {meta.instructions.join(' • ')}
          </div>
        )}
      </div>
    );
  };

  // Compact Monochrome Running Header for Pages 2+
  const renderRunningHeader = () => (
    <div
      className="flex items-center justify-between gap-2 border-b-[1.1pt] border-black pb-1 mb-2 font-bold"
      style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}
    >
      <span className="uppercase truncate">{meta.schoolName}</span>
      <span className="truncate">
        {meta.className} • {meta.subject} ({meta.examName})
        {layout.showAnswerKey ? ' — ANSWER KEY' : ''}
      </span>
      {meta.setCode && <span className="shrink-0">SET - {meta.setCode}</span>}
    </div>
  );

  // Smart Per-Page Footer (Page X of Y, P.T.O. on non-last pages, All The Best on final page only)
  const renderPageFooter = (pageIdx: number, totalPages: number) => {
    const isLast = pageIdx === totalPages - 1;
    const pageLabel = isHi
      ? `पृष्ठ ${pageIdx + 1} / ${totalPages}`
      : `Page ${pageIdx + 1} of ${totalPages}`;
    const leftText = meta.setCode
      ? `${meta.className} • ${meta.subject} (Set ${meta.setCode})`
      : `${meta.className} • ${meta.subject}`;

    return (
      <div
        className="mt-auto pt-1.5 border-t border-black grid grid-cols-3 items-center font-bold shrink-0"
        style={{ fontSize: `${Math.max(8, layout.fontSize - 1.6)}pt` }}
      >
        <div className="text-left truncate">{leftText}</div>
        <div className="text-center">{totalPages > 1 ? pageLabel : ''}</div>
        <div className="text-right">
          {isLast
            ? layout.showAnswerKey
              ? '*** End of Key ***'
              : isHi
              ? '*** शुभकामनाएँ ***'
              : '*** All The Best ***'
            : showPtoFooter
            ? isHi
              ? 'कृ.पृ.उ. (P.T.O.)'
              : 'P.T.O.'
            : ''}
        </div>
      </div>
    );
  };

  // Invigilator & Principal Signature + Marks Obtained Box (final page)
  const renderInvigilatorBox = () => {
    if (!showInvigilatorBox || layout.showAnswerKey) return null;
    return (
      <div
        className="mt-2 mb-1.5 border border-black px-2.5 py-2 shrink-0"
        style={{ fontSize: `${Math.max(8, layout.fontSize - 1.4)}pt` }}
      >
        <div className="grid grid-cols-3 gap-3 items-end font-bold">
          <div>
            <div className="mb-2">{isHi ? 'प्राप्तांक:' : 'Marks Obtained:'}</div>
            <div className="border-b border-black text-right pr-1 pb-0.5">
              / {formatMarksValue(meta.maxMarks)}
            </div>
          </div>
          <div className="text-center">
            <div className="h-5" />
            <div className="border-t border-black pt-0.5">
              {isHi ? 'कक्ष निरीक्षक हस्ताक्षर' : "Invigilator's Sign"}
            </div>
          </div>
          <div className="text-center">
            <div className="h-5" />
            <div className="border-t border-black pt-0.5">
              {isHi ? 'प्रधानाचार्य हस्ताक्षर' : "Principal's Sign"}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderFlowBlock = (blk: FlowBlock, isStatic: boolean) => {
    if (blk.kind === 'ans-sec-header') {
      return (
        <div
          data-sec-anchor={isStatic ? undefined : blk.sec.id}
          className="font-bold uppercase border-b border-black pb-0.5 mb-1 mt-1.5"
        >
          {blk.sec.title}
        </div>
      );
    }

    if (blk.kind === 'ans-item') {
      const { q, globalQNum } = blk;
      return (
        <div className="q-block flex items-start gap-2 pb-1">
          <span className="font-bold shrink-0">{formatQuestionPrefix(qNumberMap[q.id] ?? (globalQNum), paper.meta.language, paper.layout.qPrefixStyle)}</span>
          <div className="flex-1">
            <div>
              {q.answer ? <MathText text={q.answer} /> : <span className="italic">(No answer saved)</span>}
            </div>
            {q.orText && (
              <div className="mt-0.5 pl-2 border-l border-black">
                <span className="font-bold mr-1">{isHi ? 'अथवा:' : 'OR:'}</span>
                {q.orAnswer ? (
                  <MathText text={q.orAnswer} />
                ) : (
                  <span className="italic">(No OR answer saved)</span>
                )}
              </div>
            )}
          </div>
          {layout.showMarksBadge && <span className="font-bold shrink-0">[{formatMarksValue(q.marks)}]</span>}
        </div>
      );
    }

    if (blk.kind === 'sec-header') {
      const { sec } = blk;
      const attemptLim =
        sec.attemptAny && sec.attemptAny > 0
          ? sec.attemptAny
          : sec.attemptCount && sec.attemptCount > 0
          ? sec.attemptCount
          : 0;
      const hasAttemptAny = attemptLim > 0 && attemptLim < sec.questions.length;
      const secMarks = calculateSectionMarks(sec);
      const hasWordBank = Boolean(sec.wordBank && sec.wordBank.length > 0);
      const isSecSelected = !isStatic && selectedSecId === sec.id;

      return (
        <div className="pt-1 pb-1.5" data-sec-anchor={isStatic ? undefined : sec.id}>
          <div
            onClick={(e) => {
              if (isStatic) return;
              e.stopPropagation();
              hapticTap();
              setSelectedQ(null);
              setInlineEditQId(null);
              setSelectedSecId(isSecSelected ? null : sec.id);
            }}
            className={`border-b border-black pb-0.5 mb-1.5 rounded-t transition-colors ${
              !isStatic ? 'cursor-pointer' : ''
            } ${isSecSelected ? 'bg-sky-50 ring-2 ring-sky-500 px-1.5 py-0.5 print:bg-transparent print:ring-0 print:px-0 print:py-0' : ''}`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span
                contentEditable={!isStatic}
                suppressContentEditableWarning
                onClick={(e) => e.stopPropagation()}
                onBlur={(e) => updateSectionTitle(sec.id, e.currentTarget.textContent || '')}
                className="exam-editable font-bold uppercase"
              >
                {sec.title}
              </span>
              {hasAttemptAny && (
                <span
                  className="font-bold italic"
                  style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
                >
                  (
                  {isHi
                    ? `किन्हीं ${attemptLim} प्रश्नों के उत्तर दीजिए`
                    : `Attempt any ${attemptLim}`}
                  {layout.showMarksBadge ? ` — ${secMarks} Marks` : ''})
                </span>
              )}
            </div>
            {sec.instruction && (
              <div
                contentEditable={!isStatic}
                suppressContentEditableWarning
                onClick={(e) => e.stopPropagation()}
                onBlur={(e) => updateSectionInstruction(sec.id, e.currentTarget.textContent || '')}
                className="exam-editable italic"
                style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
              >
                {sec.instruction}
              </div>
            )}
          </div>

          {hasWordBank && (
            <div
              onClick={(e) => {
                if (isStatic) return;
                e.stopPropagation();
                openWordBankSheet(sec);
              }}
              className={`border border-black px-2.5 py-1.5 mb-1 text-center ${
                !isStatic ? 'cursor-pointer hover:bg-slate-50' : ''
              }`}
              style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
            >
              <span className="font-bold uppercase mr-2">
                {isHi ? 'सहायता पेटी:' : 'Help Box:'}
              </span>
              <span className="font-semibold">{sec.wordBank!.join('   |   ')}</span>
            </div>
          )}
        </div>
      );
    }

    if (blk.kind === 'omr-strip') {
      return (
        <div className="my-2 border-[1.2pt] border-black p-2">
          <div
            className="flex items-center justify-between border-b border-black pb-1 mb-1.5 font-bold uppercase"
            style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}
          >
            <span>
              {isHi ? 'OMR उत्तर पत्रक (सही गोले को भरें)' : 'OMR Answer Strip (Darken One Bubble)'}
            </span>
            <span>Roll No.: _____________</span>
          </div>
          <div className="grid grid-cols-4 gap-x-3 gap-y-1.5">
            {omrQuestionNumbers.map((qNum) => (
              <div
                key={qNum}
                className="flex items-center gap-1.5"
                style={{ fontSize: `${Math.max(7.5, layout.fontSize - 2)}pt` }}
              >
                <span className="font-bold w-6 shrink-0">{formatQuestionPrefix(qNumberMap[q.id] ?? (qNum), paper.meta.language, paper.layout.qPrefixStyle)}</span>
                <div className="flex items-center gap-1">
                  {['A', 'B', 'C', 'D'].map((lbl) => (
                    <span
                      key={lbl}
                      className="w-4 h-4 rounded-full border border-black flex items-center justify-center font-bold text-[7pt]"
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (blk.kind === 'blueprint-summary') {
      return (
        <div className="my-2 border-[1.2pt] border-black p-2">
          <div
            className="font-bold uppercase border-b border-black pb-0.5 mb-1.5 flex items-center justify-between"
            style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}
          >
            <span>{isHi ? 'शिक्षक ब्लूप्रिंट सारांश' : 'Teacher Blueprint Summary'}</span>
            <span>Total: {actualMarks} Marks</span>
          </div>
          <table
            className="w-full border-collapse border border-black"
            style={{ fontSize: `${Math.max(7.5, layout.fontSize - 2)}pt` }}
          >
            <thead>
              <tr>
                <th className="border border-black px-1.5 py-0.5 text-left">Section</th>
                <th className="border border-black px-1.5 py-0.5 text-center">Questions</th>
                <th className="border border-black px-1.5 py-0.5 text-left">Types</th>
                <th className="border border-black px-1.5 py-0.5 text-right">Marks</th>
              </tr>
            </thead>
            <tbody>
              {paper.sections.map((sec) => {
                const types = Array.from(
                  new Set(sec.questions.map((q) => q.type.toUpperCase()))
                ).join(', ');
                const attempted =
                  sec.attemptAny && sec.attemptAny > 0 && sec.attemptAny < sec.questions.length
                    ? `${sec.attemptAny}/${sec.questions.length}`
                    : String(sec.questions.length);
                return (
                  <tr key={sec.id}>
                    <td className="border border-black px-1.5 py-0.5 font-semibold">{sec.title}</td>
                    <td className="border border-black px-1.5 py-0.5 text-center">{attempted}</td>
                    <td className="border border-black px-1.5 py-0.5">{types}</td>
                    <td className="border border-black px-1.5 py-0.5 text-right font-bold">
                      {calculateSectionMarks(sec)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }

    // Question block
    const { sec, q, globalQNum } = blk;
    const isSelected = !isStatic && selectedQ?.secId === sec.id && selectedQ?.qId === q.id;
    const isInlineEditing = !isStatic && inlineEditQId === q.id;

    const renderInteractiveFig = (kind: FigureKind, onlyWrapped: boolean) => {
      if (kind === 'diagram' && !q.diagram) return null;
      if (kind === 'figureBox' && !q.figureBox) return null;
      if (kind === 'mathVisual' && !q.mathVisual) return null;
      if (kind === 'graphGrid' && !q.graphGrid) return null;
      if (kind === 'svgCode' && !q.svgCode) return null;

      const props = getFigureProps(q, kind);
      const isWrapped = props.align === 'wrap-left' || props.align === 'wrap-right';
      if (onlyWrapped !== isWrapped) return null;

      const isFigSelected =
        !isStatic &&
        selectedFigure?.secId === sec.id &&
        selectedFigure?.qId === q.id &&
        selectedFigure?.kind === kind;

      return (
        <InteractiveFigure
          key={`fig-${kind}-${q.id}`}
          isStatic={isStatic}
          isSelected={isFigSelected}
          widthPct={props.widthPct}
          align={props.align}
          offsetX={props.offsetX}
          onSelect={() => {
            hapticTap();
            setSelectedQ(null);
            setSelectedSecId(null);
            setInlineEditQId(null);
            setSelectedFigure({ secId: sec.id, qId: q.id, kind });
          }}
          onChangeWidth={(nextW) => updateFigureProps(sec.id, q, kind, { widthPct: nextW })}
        >
          {kind === 'diagram' && q.diagram && (
            <img
              src={q.diagram}
              alt="Question Diagram"
              onLoad={() => recomputePages()}
              className="w-full h-auto block object-contain"
            />
          )}
          {kind === 'figureBox' && q.figureBox && (
            <FigureBoxView box={q.figureBox} fillContainer />
          )}
          {kind === 'mathVisual' && q.mathVisual && (
            <MathVisualSvg visual={q.mathVisual} fillContainer />
          )}
          {kind === 'graphGrid' && q.graphGrid && renderGraphSvg(q.graphGrid)}
          {kind === 'svgCode' && q.svgCode && (
            <div
              className="w-full bg-white"
              dangerouslySetInnerHTML={{ __html: sanitizeMathSvg(q.svgCode) }}
            />
          )}
        </InteractiveFigure>
      );
    };

    const alignClass =
      q.diagramAlign === 'left'
        ? 'justify-start'
        : q.diagramAlign === 'right'
        ? 'justify-end'
        : 'justify-center';
    const hasSubParts = Boolean(q.subParts && q.subParts.length > 0);
    const needsWorksheetLines =
      isWorksheet && (q.type === 'short' || q.type === 'long' || q.type === 'passage');
    const stripFigs = q.figures && q.figures.length > 0 ? q.figures : null;
    const hasUnifiedFigures = Boolean(stripFigs && stripFigs.length > 0);
    const figCfg = { ...DEFAULT_FIGURE_LAYOUT, ...(q.figureLayout || {}) };
    const isSplitLayout =
      hasUnifiedFigures &&
      (figCfg.placement === 'right-split' || figCfg.placement === 'left-split');
    const splitPct = Math.max(22, Math.min(55, figCfg.splitPct || 36));

    const renderFigureStrip = () => {
      if (!stripFigs || stripFigs.length === 0) return null;
      const maxH = figCfg.maxHeightPx || 140;
      const eqH = figCfg.equalHeight !== false;
      const isStripSelected =
        !isStatic &&
        selectedStripQ?.secId === sec.id &&
        selectedStripQ?.qId === q.id;
      const colCount = isSplitLayout
        ? 1
        : Math.min(stripFigs.length, figCfg.columns || Math.min(4, stripFigs.length));
      const gridCls =
        colCount === 4
          ? 'grid grid-cols-4 gap-2 items-end'
          : colCount === 3
          ? 'grid grid-cols-3 gap-2 items-end'
          : colCount === 2
          ? 'grid grid-cols-2 gap-2.5 items-end'
          : isSplitLayout
          ? 'flex flex-col gap-1.5 items-center'
          : 'flex justify-center';

      return (
        <div
          onClick={(e) => {
            if (isStatic) return;
            e.stopPropagation();
            hapticTap();
            setSelectedQ(null);
            setSelectedSecId(null);
            setSelectedFigure(null);
            setInlineEditQId(null);
            setSelectedStripQ({ secId: sec.id, qId: q.id });
          }}
          className={`relative transition-all ${!isStatic ? 'cursor-pointer' : ''} ${
            isStripSelected ? 'ring-2 ring-sky-400 rounded-md bg-sky-50/20 p-1' : ''
          } ${gridCls}`}
        >
          {stripFigs.map((fig) => {
            const singleBelowW =
              !isSplitLayout && stripFigs.length === 1 ? `${fig.widthPct || 48}%` : '100%';
            return (
              <div
                key={fig.id}
                style={{ width: singleBelowW }}
                className={`min-w-0 flex flex-col items-center ${
                  fig.border ? 'border border-black p-1 bg-white' : ''
                }`}
              >
                <div
                  className="w-full flex items-center justify-center overflow-hidden"
                  style={{
                    maxHeight: `${maxH}px`,
                    height: eqH && stripFigs.length > 1 ? `${maxH}px` : 'auto',
                  }}
                >
                  {fig.kind === 'image' && fig.dataUrl && (
                    <img
                      src={fig.dataUrl}
                      alt={fig.caption || 'Figure'}
                      onLoad={() => recomputePages()}
                      style={{ maxHeight: `${maxH}px` }}
                      className="max-w-full max-h-full w-auto h-auto object-contain block"
                    />
                  )}
                  {fig.kind === 'svg' && fig.svgCode && (
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto"
                      style={{ maxHeight: `${maxH}px` }}
                      dangerouslySetInnerHTML={{ __html: sanitizeMathSvg(fig.svgCode) }}
                    />
                  )}
                  {fig.kind === 'mathVisual' && fig.mathVisual && (
                    <div
                      className="w-full flex items-center justify-center [&>div]:w-full [&_svg]:max-h-full [&_svg]:w-auto"
                      style={{ maxHeight: `${maxH}px` }}
                    >
                      <MathVisualSvg visual={fig.mathVisual} fillContainer />
                    </div>
                  )}
                  {fig.kind === 'blankBox' && fig.figureBox && (
                    <div className="w-full">
                      <FigureBoxView box={fig.figureBox} fillContainer />
                    </div>
                  )}
                </div>
                {fig.caption && fig.kind !== 'blankBox' && (
                  <div className="text-[8pt] font-bold text-center mt-0.5 leading-tight">
                    <MathText text={fig.caption} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    };

    const arOptions =
      q.options && q.options.length > 0
        ? q.options
        : isHi
        ? ASSERTION_OPTIONS_HI
        : ASSERTION_OPTIONS_EN;

    return (
      <div
        onClick={(e) => {
          if (isStatic) return;
          e.stopPropagation();
          if (isInlineEditing) return;
          hapticTap();
          setSelectedSecId(null);
          setSelectedFigure(null);
          setQSheetDragY(0);
          setSelectedQ(isSelected ? null : { secId: sec.id, qId: q.id });
        }}
        onDoubleClick={(e) => {
          if (isStatic) return;
          e.stopPropagation();
          hapticTap();
          setSelectedSecId(null);
          setQSheetDragY(0);
          setSelectedQ({ secId: sec.id, qId: q.id });
          setInlineEditQId(q.id);
        }}
        className={`q-block pb-2 rounded transition-all ${!isStatic ? 'cursor-pointer' : ''} ${
          isInlineEditing
            ? 'ring-2 ring-emerald-500 bg-emerald-50/40 px-1.5 py-1 print:ring-0 print:bg-transparent print:px-0 print:py-0'
            : isSelected
            ? 'ring-2 ring-sky-500/80 bg-sky-50/60 px-1.5 py-1 print:ring-0 print:bg-transparent print:px-0 print:py-0'
            : ''
        }`}
      >
        <div className="flex items-start gap-1.5">
          <span className="font-bold shrink-0">{formatQuestionPrefix(qNumberMap[q.id] ?? (globalQNum), paper.meta.language, paper.layout.qPrefixStyle)}</span>
          <div className="flex-1 min-w-0">
            {isInlineEditing ? (
              <div onClick={(e) => e.stopPropagation()} className="space-y-1.5">
                <textarea
                  autoFocus
                  rows={Math.max(2, Math.ceil((q.text || '').length / 65))}
                  value={q.text}
                  onChange={(e) => updateQuestionInline(sec.id, q.id, { text: e.target.value })}
                  className="w-full bg-white border border-emerald-500 rounded px-1.5 py-1 text-black focus:outline-none"
                  style={{ fontSize: `${layout.fontSize}pt` }}
                />

                {q.type === 'assertion' && (
                  <div className="space-y-1 pl-1">
                    <input
                      type="text"
                      value={q.assertionText || ''}
                      onChange={(e) =>
                        updateQuestionInline(sec.id, q.id, { assertionText: e.target.value })
                      }
                      placeholder="Assertion (A)"
                      className="w-full bg-white border border-sky-400 rounded px-1.5 py-0.5"
                    />
                    <input
                      type="text"
                      value={q.reasonText || ''}
                      onChange={(e) =>
                        updateQuestionInline(sec.id, q.id, { reasonText: e.target.value })
                      }
                      placeholder="Reason (R)"
                      className="w-full bg-white border border-sky-400 rounded px-1.5 py-0.5"
                    />
                  </div>
                )}

                {q.type === 'mcq' && q.options && (
                  <div className={`grid ${mcqGridClass} gap-1.5 pl-1`}>
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-1">
                        <span className="font-semibold shrink-0">
                          ({String.fromCharCode(97 + oIdx)})
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...(q.options || [])];
                            nextOpts[oIdx] = e.target.value;
                            updateQuestionInline(sec.id, q.id, { options: nextOpts });
                          }}
                          className="w-full bg-white border border-sky-400 rounded px-1 py-0.5"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {hasSubParts && (
                  <div className="space-y-1 pl-3">
                    {q.subParts!.map((sp, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-1">
                        <span className="font-semibold shrink-0">
                          ({toRoman(sIdx)})
                        </span>
                        <input
                          type="text"
                          value={sp}
                          onChange={(e) => {
                            const nextSubs = [...(q.subParts || [])];
                            nextSubs[sIdx] = e.target.value;
                            updateQuestionInline(sec.id, q.id, { subParts: nextSubs });
                          }}
                          className="w-full bg-white border border-sky-400 rounded px-1 py-0.5"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {q.orText !== undefined && (
                  <div className="space-y-0.5">
                    <div className="text-center font-bold">— {isHi ? 'अथवा' : 'OR'} —</div>
                    <input
                      type="text"
                      value={q.orText}
                      onChange={(e) => updateQuestionInline(sec.id, q.id, { orText: e.target.value })}
                      className="w-full bg-white border border-pink-400 rounded px-1.5 py-0.5"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div
                className={
                  isSplitLayout
                    ? `flex items-start gap-2.5 ${figCfg.placement === 'left-split' ? 'flex-row-reverse' : 'flex-row'}`
                    : ''
                }
              >
                {hasUnifiedFigures && figCfg.placement === 'above' && (
                  <div className="w-full mb-1.5">{renderFigureStrip()}</div>
                )}
                <div className={isSplitLayout ? 'flex-1 min-w-0 flow-root' : 'flow-root'}>
                {renderInteractiveFig('diagram', true)}
                {renderInteractiveFig('mathVisual', true)}
                {renderInteractiveFig('figureBox', true)}
                {renderInteractiveFig('graphGrid', true)}
                {renderInteractiveFig('svgCode', true)}
                {q.text && (
                  <div>
                    <MathText text={q.text} />
                    {q.type === 'tf' && (() => {
                      const tfMode = paper.layout.tfStyle || 'full';
                      if (tfMode === 'none') return null;
                      if (tfMode === 'box') {
                        return (
                          <span
                            className="float-right ml-2 mt-[1pt] w-[13pt] h-[13pt] border-[1.2pt] border-black bg-white inline-block"
                            aria-label="True/False box"
                          />
                        );
                      }
                      if (tfMode === 'tf') {
                        return (
                          <span className="font-bold ml-2">
                            {paper.meta.language === 'hi' ? '[ स / अ ]' : '[ T / F ]'}
                          </span>
                        );
                      }
                      return (
                        <span className="font-bold ml-2">
                          {paper.meta.language === 'hi' ? '[ सत्य / असत्य ]' : '[ True / False ]'}
                        </span>
                      );
                    })()}
                    {isReviewMode && !isStatic && q.bankId && (
                      <span className="no-print inline-flex items-center gap-0.5 ml-1.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[7.5pt] font-extrabold align-middle">
                        ✓ Banked
                      </span>
                    )}
                  </div>
                )}

                {q.type === 'passage' && q.passageText && (
                  <div className="border border-black p-2 my-1.5">
                    {q.passageTitle && (
                      <div className="font-bold underline mb-0.5">{q.passageTitle}</div>
                    )}
                    <div className="text-justify">
                      <MathText text={q.passageText} />
                    </div>
                  </div>
                )}

                {q.type === 'assertion' && (
                  <div className="mt-1 space-y-0.5 pl-1">
                    <div>
                      <span className="font-bold">
                        {isHi ? 'अभिकथन (A): ' : 'Assertion (A): '}
                      </span>
                      <MathText text={q.assertionText || ''} />
                    </div>
                    <div>
                      <span className="font-bold">
                        {isHi ? 'कारण (R): ' : 'Reason (R): '}
                      </span>
                      <MathText text={q.reasonText || ''} />
                    </div>
                    {q.showAssertionOptions !== false && (
                      <div className="grid grid-cols-1 gap-y-0.5 mt-1 pl-1">
                        {arOptions.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-start gap-1">
                            <span className="font-semibold shrink-0">
                              ({String.fromCharCode(97 + oIdx)})
                            </span>
                            <MathText text={opt} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {q.numberGrid && q.numberGrid.items.length > 0 && (
                  <div
                    className="grid gap-1.5 my-2"
                    style={{
                      gridTemplateColumns: `repeat(${q.numberGrid.cols}, minmax(0, 1fr))`,
                    }}
                  >
                    {q.numberGrid.items.map((val, nIdx) => (
                      <div
                        key={nIdx}
                        className="border-[1.1pt] border-black h-8 flex items-center justify-center font-bold"
                      >
                        {val}
                      </div>
                    ))}
                  </div>
                )}

                {renderInteractiveFig('graphGrid', false)}
                {renderInteractiveFig('figureBox', false)}
                {renderInteractiveFig('mathVisual', false)}

                {q.table && (q.table.headers.length > 0 || q.table.rows.length > 0) && (
                  <table className="w-full mt-1.5 mb-1 border-collapse border border-black">
                    <thead>
                      {q.table.spreadsheetMode && (
                        <tr>
                          <th className="border border-black px-1.5 py-0.5 text-center font-bold w-7 bg-neutral-100">
                            #
                          </th>
                          {q.table.headers.map((_, cIdx) => (
                            <th
                              key={cIdx}
                              className="border border-black px-2 py-0.5 text-center font-bold bg-neutral-100"
                            >
                              {String.fromCharCode(65 + cIdx)}
                            </th>
                          ))}
                        </tr>
                      )}
                      {q.table.headers.length > 0 && (
                        <tr>
                          {q.table.spreadsheetMode && (
                            <th className="border border-black px-1.5 py-0.5 text-center font-bold bg-neutral-100">
                              1
                            </th>
                          )}
                          {q.table.headers.map((h, hIdx) => (
                            <th key={hIdx} className="border border-black px-2 py-0.5 text-left font-bold">
                              <MathText text={h} />
                            </th>
                          ))}
                        </tr>
                      )}
                    </thead>
                    <tbody>
                      {q.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {q.table!.spreadsheetMode && (
                            <td className="border border-black px-1.5 py-0.5 text-center font-bold bg-neutral-100">
                              {rIdx + (q.table!.headers.length > 0 ? 2 : 1)}
                            </td>
                          )}
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="border border-black px-2 py-0.5">
                              <MathText text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {q.annotatedDiagram?.dataUrl && (
                    <div className="my-2 flex flex-col items-center">
                      <img
                        src={q.annotatedDiagram.dataUrl}
                        alt={q.annotatedDiagram.caption || 'Diagram'}
                        className="w-[62%] max-w-[260pt] aspect-[4/3] object-contain border-[1pt] border-black bg-white"
                      />
                      {q.annotatedDiagram.caption && (
                        <div className="text-[7.5pt] font-bold italic mt-0.5 text-center">
                          {q.annotatedDiagram.caption}
                        </div>
                      )}
                    </div>
                  )}

                  {q.worksheetSvg && (
                    <div
                      className="my-1.5 w-full"
                      dangerouslySetInnerHTML={{ __html: q.worksheetSvg }}
                    />
                  )}

                  {q.codeBlock && (
                  <pre
                    className="border border-black px-2.5 py-1.5 my-1.5 font-mono whitespace-pre-wrap break-words leading-snug"
                    style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
                  >
                    {q.codeBlock}
                  </pre>
                )}

                {renderInteractiveFig('diagram', false)}
                {renderInteractiveFig('svgCode', false)}

                {q.type === 'mcq' && q.options && q.options.length > 0 && (
                  <div className={`grid ${mcqGridClass} gap-x-3 gap-y-0.5 mt-1 pl-1`}>
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-start gap-1">
                        <span className="font-semibold shrink-0">
                          ({String.fromCharCode(97 + oIdx)})
                        </span>
                        <MathText text={opt} />
                      </div>
                    ))}
                  </div>
                )}

                {(q.proofGiven || q.proofToProve) && (
                  <div className="mt-1 pl-2 border-l-[1.5px] border-black space-y-0.5 text-[0.95em]">
                    {q.proofGiven && (
                      <div>
                        <span className="font-bold">Given: </span>
                        <MathText text={q.proofGiven} />
                      </div>
                    )}
                    {q.proofToProve && (
                      <div>
                        <span className="font-bold">To Prove: </span>
                        <MathText text={q.proofToProve} />
                      </div>
                    )}
                  </div>
                )}

                {hasSubParts && (() => {
                  const subList = q.subParts!;
                  const maxLen = Math.max(...subList.map((s) => s.length));
                  const autoCols = needsWorksheetLines
                    ? 1
                    : q.subPartColumns ||
                      (subList.length >= 3 && maxLen <= 26
                        ? 3
                        : subList.length >= 2 && maxLen <= 44
                        ? 2
                        : 1);
                  const gridCls =
                    autoCols === 3
                      ? 'mt-1 pl-3 grid grid-cols-3 gap-x-3 gap-y-1'
                      : autoCols === 2
                      ? 'mt-1 pl-3 grid grid-cols-2 gap-x-4 gap-y-1'
                      : 'mt-1 pl-3 space-y-1';
                  return (
                    <div className={gridCls}>
                      {subList.map((sp, sIdx) => (
                        <div key={sIdx} className="min-w-0">
                          <div className="flex items-start gap-1">
                            <span className="font-semibold shrink-0">
                              ({toRoman(sIdx)})
                            </span>
                            <MathText text={sp} />
                          </div>
                          {needsWorksheetLines && renderWritingLines(2)}
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {q.type === 'match' && q.matchPairs && q.matchPairs.length > 0 && (
                  <table className="w-full mt-1.5 border-collapse border border-black">
                    <thead>
                      <tr>
                        <th className="border border-black px-2 py-0.5 text-left font-bold w-1/2">
                          Column A
                        </th>
                        <th className="border border-black px-2 py-0.5 text-left font-bold w-1/2">
                          Column B
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.matchPairs.map((pair, pIdx) => (
                        <tr key={pIdx}>
                          <td className="border border-black px-2 py-0.5">
                            <span className="font-semibold mr-1">{pIdx + 1}.</span>
                            <MathText text={pair.left} />
                          </td>
                          <td className="border border-black px-2 py-0.5">
                            <span className="font-semibold mr-1">
                              ({String.fromCharCode(97 + pIdx)})
                            </span>
                            <MathText text={pair.right} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {q.orText && (
                  <div className="mt-1.5">
                    <div className="text-center font-bold tracking-widest my-0.5">
                      — {isHi ? 'अथवा' : 'OR'} —
                    </div>
                    <div>
                      <MathText text={q.orText} />
                    </div>
                    {q.orSubParts && q.orSubParts.length > 0 && (
                      <div className="mt-0.5 pl-3 space-y-0.5">
                        {q.orSubParts.map((sp, sIdx) => (
                          <div key={sIdx} className="flex items-start gap-1">
                            <span className="font-semibold shrink-0">
                              ({toRoman(sIdx)})
                            </span>
                            <MathText text={sp} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {needsWorksheetLines &&
                  !hasSubParts &&
                  q.type !== 'passage' &&
                  renderWritingLines(q.type === 'long' ? longLines : shortLines)}
                </div>
                {hasUnifiedFigures && (isSplitLayout || figCfg.placement === 'below') && (
                  <div
                    className={isSplitLayout ? 'shrink-0' : 'w-full mt-1.5'}
                    style={isSplitLayout ? { width: `${splitPct}%` } : undefined}
                  >
                    {renderFigureStrip()}
                  </div>
                )}
              </div>
            )}
          </div>

          {layout.showMarksBadge &&
            (isInlineEditing ? (
              <input
                type="number"
                step={0.5}
                min={0}
                value={q.marks}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  updateQuestionInline(sec.id, q.id, { marks: Number(e.target.value) || 0 })
                }
                className="w-11 bg-white border border-emerald-500 rounded px-1 py-0.5 text-center font-bold shrink-0"
              />
            ) : (
              <span className="font-bold shrink-0 pl-1">[{formatMarksValue(q.marks)}]</span>
            ))}
        </div>
      </div>
    );
  };

  const renderSingleA4Page = (blockIndices: number[], pageIdx: number, totalPages: number) => (
    <div
      key={`a4-page-${pageIdx}`}
      ref={(el) => {
        pageCardRefs.current[pageIdx] = el;
      }}
      className="flex flex-col items-center gap-1.5 scroll-mt-24"
    >
      {/* Page Badge above each sheet (screen only) */}
      <div className="no-print flex items-center justify-between w-full max-w-[794px] px-2">
        <span className="px-3 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-extrabold tracking-wide">
          Page {pageIdx + 1} of {totalPages}
        </span>
        {pageIdx === 0 && totalPages > 1 && (
          <span className="text-[10px] font-bold text-slate-500">
            1:1 PDF Page Preview
          </span>
        )}
      </div>

      {/* Scaled Wrapper matching exact visual height of 1 A4 sheet */}
      <div
        style={{
          width: `${Math.ceil(A4_WIDTH_PX * effectiveScale)}px`,
          height: `${Math.ceil(A4_HEIGHT_PX * effectiveScale)}px`,
          overflow: 'hidden',
        }}
        className="shadow-2xl rounded-sm bg-white shrink-0"
      >
        <div
          style={{
            width: `${A4_WIDTH_PX}px`,
            height: `${A4_HEIGHT_PX}px`,
            transform: `scale(${effectiveScale})`,
            transformOrigin: 'top left',
          }}
        >
          <div
            ref={(el) => {
              pageRefs.current[pageIdx] = el;
            }}
            className="exam-sheet exam-a4-page box-border"
            style={{
              width: `${A4_WIDTH_PX}px`,
              height: `${A4_HEIGHT_PX}px`,
              padding: `${layout.marginMm}mm`,
              fontFamily: fontStack,
              fontSize: `${layout.fontSize}pt`,
              lineHeight: layout.lineHeight,
            }}
          >
            {layout.twoUp ? (
              <div className="h-full flex flex-col justify-between gap-2">
                {[false, true].map((isDup, copyIdx) => (
                  <React.Fragment key={copyIdx}>
                    {copyIdx === 1 && (
                      <div className="flex items-center gap-2 py-0.5 select-none">
                        <span className="text-[10pt] font-bold">✂</span>
                        <div className="flex-1 border-t border-dashed border-black" />
                        <span className="text-[8pt] uppercase tracking-widest">Cut Here</span>
                        <div className="flex-1 border-t border-dashed border-black" />
                      </div>
                    )}
                    <div
                      className={`relative flex-1 overflow-hidden flex flex-col ${
                        layout.showBorder ? 'border-[1.3pt] border-black p-[3mm]' : ''
                      }`}
                    >
                      {renderPage1Header(isDup)}
                      <div className={layout.columns === 2 ? 'exam-two-col' : ''}>
                        {blockIndices.map((bIdx) => (
                          <React.Fragment key={`${copyIdx}-${flowBlocks[bIdx].key}`}>
                            {renderFlowBlock(flowBlocks[bIdx], isDup)}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <div
                className={`relative w-full h-full overflow-hidden flex flex-col ${
                  layout.showBorder ? 'border-[1.4pt] border-black p-[4mm]' : ''
                }`}
              >
                {/* Centered Diagonal School Watermark on every A4 page */}
                {showWatermark && (
                  <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0">
                    <div
                      className="font-extrabold uppercase tracking-widest text-center whitespace-nowrap"
                      style={{
                        fontSize: '36pt',
                        opacity: 0.06,
                        transform: 'rotate(-32deg)',
                        color: '#000000',
                      }}
                    >
                      {activeWatermarkText}
                    </div>
                  </div>
                )}

                <div className="relative z-10 flex flex-col h-full">
                  {/* Page 1 Full Header OR Page 2+ Running Header */}
                  {pageIdx === 0
                    ? renderPage1Header(false)
                    : showRunningHeader
                    ? renderRunningHeader()
                    : null}

                  {/* Page Body */}
                  <div
                    className={`flex-1 overflow-hidden ${
                      layout.columns === 2 ? 'exam-two-col' : ''
                    }`}
                  >
                    {blockIndices.map((bIdx) => {
                      const blk = flowBlocks[bIdx];
                      if (!blk) return null;
                      return (
                        <React.Fragment key={blk.key}>
                          {renderFlowBlock(blk, false)}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Invigilator & Principal Sign Box on Final Page */}
                  {pageIdx === totalPages - 1 && renderInvigilatorBox()}

                  {/* Smart Per-Page Footer */}
                  {showFooter && renderPageFooter(pageIdx, totalPages)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderRoughWorkPage = (pageIdx: number, totalPages: number) => (
    <div
      key="a4-page-rough"
      ref={(el) => {
        pageCardRefs.current[pageIdx] = el;
      }}
      className="flex flex-col items-center gap-1.5 scroll-mt-24"
    >
      <div className="no-print flex items-center justify-between w-full max-w-[794px] px-2">
        <span className="px-3 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-extrabold tracking-wide">
          Page {pageIdx + 1} of {totalPages} • Rough Work Back Page
        </span>
      </div>

      <div
        style={{
          width: `${Math.ceil(A4_WIDTH_PX * effectiveScale)}px`,
          height: `${Math.ceil(A4_HEIGHT_PX * effectiveScale)}px`,
          overflow: 'hidden',
        }}
        className="shadow-2xl rounded-sm bg-white shrink-0"
      >
        <div
          style={{
            width: `${A4_WIDTH_PX}px`,
            height: `${A4_HEIGHT_PX}px`,
            transform: `scale(${effectiveScale})`,
            transformOrigin: 'top left',
          }}
        >
          <div
            ref={(el) => {
              pageRefs.current[pageIdx] = el;
            }}
            className="exam-sheet exam-a4-page box-border"
            style={{
              width: `${A4_WIDTH_PX}px`,
              height: `${A4_HEIGHT_PX}px`,
              padding: `${layout.marginMm}mm`,
              fontFamily: fontStack,
              fontSize: `${layout.fontSize}pt`,
              lineHeight: layout.lineHeight,
            }}
          >
            <div
              className={`relative w-full h-full overflow-hidden flex flex-col ${
                layout.showBorder ? 'border-[1.4pt] border-black p-[4mm]' : ''
              }`}
            >
              {showWatermark && (
                <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0">
                  <div
                    className="font-extrabold uppercase tracking-widest text-center whitespace-nowrap"
                    style={{
                      fontSize: '36pt',
                      opacity: 0.06,
                      transform: 'rotate(-32deg)',
                      color: '#000000',
                    }}
                  >
                    {meta.schoolName}
                  </div>
                </div>
              )}

              <div className="relative z-10 flex flex-col h-full">
                {showRunningHeader && renderRunningHeader()}
                <div className="text-center font-extrabold uppercase tracking-widest border-b border-dashed border-black pb-1.5 mb-2">
                  {isHi ? 'रफ कार्य / ROUGH WORK' : 'SPACE FOR ROUGH WORK'}
                </div>
                <div className="flex-1 border border-dashed border-black/40 rounded-sm" />
                {showFooter && renderPageFooter(pageIdx, totalPages)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const innerContentWidthPx =
    A4_WIDTH_PX - layout.marginMm * 2 * MM_TO_PX - (layout.showBorder ? 8 * MM_TO_PX + 6 : 0);

  const handleQuickAction = async (action: QuickActionId) => {
    if (action === 'style') setShowPolishSheet(true);
    else if (action === 'multiset') setShowMultiSetModal(true);
    else if (action === 'omr' || action === 'register' || action === 'datesheet') {
      setPrintablesTab(action);
      setShowPrintablesModal(true);
    }
    else if (action === 'projector') setShowProjectorModal(true);
    else if (action === 'notes') setShowHandoutsModal(true);
    else if (action === 'stats') setShowBlueprintStats(true);
    else if (action === 'primary') setShowPrimaryModal(true);
    else if (action === 'diagram') setShowNewDiagramModal(true);
    else if (action === 'admin') setShowAdminHub(true);
    else if (action === 'share') {
      const text = buildPaperShareText(paper);
      const res = await shareViaNativeSheet({
        title: `${paper.meta.schoolName} - ${paper.meta.examName}`,
        text,
      });
      if (res.shared) onToast('Shared paper (' + res.method + ')!');
    }
  };

  return (
    <div className="space-y-3 pb-44" onClick={clearSelection}>
      {/* Hidden 1:1 A4 Off-Screen Measurement Stage */}
      <div
        aria-hidden="true"
        className="no-print"
        style={{
          position: 'fixed',
          left: '-12000px',
          top: 0,
          width: `${A4_WIDTH_PX}px`,
          visibility: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div
          ref={measureRef}
          className="exam-sheet box-border"
          style={{
            width: `${A4_WIDTH_PX}px`,
            padding: `${layout.marginMm}mm`,
            fontFamily: fontStack,
            fontSize: `${layout.fontSize}pt`,
            lineHeight: layout.lineHeight,
          }}
        >
          <div className={layout.showBorder ? 'border-[1.4pt] border-black p-[4mm]' : ''}>
            <div data-m="p1-header">{renderPage1Header(true)}</div>
            <div data-m="run-header">{renderRunningHeader()}</div>
            <div
              style={{
                width:
                  layout.columns === 2
                    ? `${Math.floor((innerContentWidthPx - 18) / 2)}px`
                    : '100%',
              }}
            >
              {flowBlocks.map((blk, i) => (
                <div key={`m-${blk.key}`} data-mb={i}>
                  {renderFlowBlock(blk, true)}
                </div>
              ))}
            </div>
            <div data-m="footer">{renderPageFooter(0, Math.max(2, pages.length))}</div>
          </div>
        </div>
      </div>

      {/* Pinned Collapsible Studio Toolbar + Sticky Page Jumper */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="no-print sticky top-[62px] z-30 space-y-1.5"
      >
        {/* Chapter Review Mode Banner (Single & Multi-Chapter Batch) */}
        {isReviewMode && reviewCtx && (
          <div className="rounded-[24px] bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white p-3 shadow-lg shadow-emerald-900/15 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  {editingChapterTitle ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        value={chapterTitleDraft}
                        onChange={(e) => setChapterTitleDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && chapterTitleDraft.trim()) {
                            onRenameReviewChapter?.(chapterTitleDraft.trim());
                            setEditingChapterTitle(false);
                          }
                        }}
                        className="w-full px-2 py-1 rounded-lg bg-white text-slate-900 text-xs font-extrabold outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (chapterTitleDraft.trim()) {
                            hapticTap();
                            onRenameReviewChapter?.(chapterTitleDraft.trim());
                          }
                          setEditingChapterTitle(false);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-extrabold shrink-0"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        {reviewCtx.chapter}
                      </div>
                      {onRenameReviewChapter && (
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            setChapterTitleDraft(reviewCtx.chapter);
                            setEditingChapterTitle(true);
                          }}
                          title="Rename chapter"
                          className="p-1 rounded-lg bg-white/15 hover:bg-white/25 shrink-0"
                        >
                          <PenLine className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="text-[10px] font-bold text-white/85 truncate">
                    {reviewCtx.className} • {reviewCtx.subject} • {reviewStats.saved}/{reviewStats.total} Banked
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setEditingChapterTitle(false);
                  clearSelection();
                  onExitChapterReview?.();
                }}
                className="btn-bouncy shrink-0 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-extrabold"
              >
                Exit
              </button>
            </div>

            {/* Multi-Chapter Switcher Pills */}
            {reviewQueue && reviewQueue.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {reviewQueue.map((item, idx) => {
                  const active = idx === activeReviewIndex;
                  const allDone = item.totalQs > 0 && item.savedQs === item.totalQs;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setEditingChapterTitle(false);
                        clearSelection();
                        onSelectReviewChapter?.(idx);
                      }}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 max-w-[165px] ${
                        active
                          ? 'bg-white text-emerald-900 shadow-sm'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {allDone && <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />}
                      <span className="truncate">{item.chapter}</span>
                      <span className="opacity-75 shrink-0">({item.totalQs})</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticSuccess();
                  clearSelection();
                  onSaveAllToChapter?.();
                }}
                className={`btn-bouncy ${
                  reviewQueue && reviewQueue.length > 1 ? 'flex-1' : 'w-full'
                } py-2 px-2.5 rounded-xl bg-white text-emerald-800 text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {reviewStats.saved === reviewStats.total && reviewStats.total > 0
                    ? `Update This Ch (${reviewStats.total})`
                    : `Save This Ch (${reviewStats.total})`}
                </span>
              </button>

              {reviewQueue && reviewQueue.length > 1 && onSaveAllBatchChapters && (
                <button
                  type="button"
                  onClick={() => {
                    hapticSuccess();
                    clearSelection();
                    onSaveAllBatchChapters();
                  }}
                  className="btn-bouncy flex-1 py-2 px-2.5 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">Save All {reviewQueue.length} Ch</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="glass-dock rounded-[24px] p-2 space-y-1.5">
          {/* Row 1: Calm Compact Status & Primary Actions */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  if (marksDiff !== 0) setShowMarksHint((v) => !v);
                  else setShowPreflight(true);
                }}
                title={marksDiff !== 0 ? 'Tap for marks mismatch tip' : 'Marks balanced'}
                className={`btn-bouncy shrink-0 px-2 py-1.5 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 border ${
                  marksDiff === 0
                    ? 'bg-emerald-500/15 text-emerald-800 border-emerald-300/70'
                    : 'bg-amber-500/20 text-amber-900 border-amber-300/80'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    marksDiff === 0 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {actualMarks}/{meta.maxMarks}m
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setShowPreflight(true);
                }}
                title="Pre-Flight Check"
                aria-label="Pre-Flight Check"
                className="btn-bouncy relative w-8 h-8 rounded-full glass-pill text-slate-700 flex items-center justify-center shrink-0"
              >
                <ShieldCheck
                  className={`w-3.5 h-3.5 ${
                    preflightIssues.length > 0 ? 'text-rose-500' : 'text-emerald-600'
                  }`}
                />
                {preflightIssues.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center leading-none shadow-sm">
                    {preflightIssues.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={!canUndo}
                onClick={() => {
                  hapticTap();
                  onUndo();
                }}
                title="Undo"
                aria-label="Undo"
                className="btn-bouncy w-8 h-8 rounded-full glass-pill text-slate-700 disabled:opacity-30 flex items-center justify-center shrink-0"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={() => {
                  hapticTap();
                  onRedo();
                }}
                title="Redo"
                aria-label="Redo"
                className="btn-bouncy w-8 h-8 rounded-full glass-pill text-slate-700 disabled:opacity-30 flex items-center justify-center shrink-0"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setShowHeaderSheet(true);
                }}
                title={`${meta.className} • ${meta.subject} • ${meta.examName}`}
                className="btn-bouncy px-2.5 h-8 rounded-full glass-nav-pill text-slate-900 text-[10.5px] font-extrabold flex items-center gap-1 max-w-[110px]"
              >
                <PenLine className="w-3 h-3 text-sky-600 shrink-0" />
                <span className="truncate">{meta.subject}</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  hapticTap();
                  setShowExportHub(true);
                }}
                className="btn-bouncy px-2.5 h-8 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-60 text-white text-[10.5px] font-extrabold shadow-sm shadow-sky-500/25 flex items-center gap-1 shrink-0"
              >
                {isExporting ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                <span>
                  {isExporting && exportProgress
                    ? `${exportProgress.current}/${exportProgress.total}`
                    : isExporting
                    ? '...'
                    : `PDF (${totalDisplayPages}p)`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setCompactToolbar((v) => !v);
                }}
                title={compactToolbar ? 'More Studio options' : 'Hide extra options'}
                aria-label="Toggle Studio options"
                className="btn-bouncy w-8 h-8 rounded-full glass-pill text-slate-700 flex items-center justify-center shrink-0"
              >
                {compactToolbar ? (
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Slim Single-Row Quick-Action Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 px-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowAddSheet(true);
              }}
              className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full glass-nav-pill text-slate-900 font-extrabold flex items-center gap-1"
            >
              <Plus className="w-3 h-3 text-emerald-600" /> Add
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowPolishSheet(true);
              }}
              className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full glass-nav-pill text-slate-900 font-extrabold flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-pink-500" /> Style
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowToolsHub(true);
              }}
              className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full glass-nav-pill text-slate-900 font-extrabold flex items-center gap-1"
            >
              <Wrench className="w-3 h-3 text-sky-600" /> Tools
            </button>

            <span
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/75 border border-white text-[10px] font-bold text-slate-600"
              title={saveState === 'saving' ? 'Saving draft locally...' : 'Draft saved on device'}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  saveState === 'saving' ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                }`}
              />
              {saveState === 'saving' ? 'Saving...' : 'Saved'}
            </span>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                updateLayout({ showAnswerKey: !layout.showAnswerKey });
              }}
              className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full font-extrabold flex items-center gap-1 border ${
                layout.showAnswerKey
                  ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                  : 'glass-pill text-slate-800 border-white/80'
              }`}
            >
              <KeyRound className="w-3 h-3" /> Key
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowReorder(true);
              }}
              className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full glass-pill text-slate-800 font-extrabold flex items-center gap-1"
            >
              <ListOrdered className="w-3 h-3 text-sky-600" /> Order
            </button>

            {paper.sections.length >= 2 && !layout.twoUp && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setShowSectionJump((v) => !v);
                }}
                className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full font-extrabold flex items-center gap-1 border ${
                  showSectionJump
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'glass-pill text-slate-800 border-white/80'
                }`}
              >
                <Layers className="w-3 h-3 text-emerald-600" /> Sections
              </button>
            )}

            {!layout.twoUp && (
              <div className="shrink-0 flex items-center gap-0.5 pl-1 border-l border-slate-300/60">
                <span className="text-[10px] font-extrabold text-slate-500 mr-0.5 flex items-center gap-0.5">
                  {isAutoFitting && <Loader2 className="w-2.5 h-2.5 animate-spin text-sky-500" />}
                  Fit:
                </span>
                {([1, 2, 4] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    disabled={isAutoFitting}
                    onClick={() => handleAutoFit(tp)}
                    className={`btn-bouncy px-2 py-1 rounded-full text-[10px] font-extrabold border ${
                      pages.length === tp
                        ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                        : 'glass-pill text-slate-700 border-white/80'
                    }`}
                  >
                    {tp}P
                  </button>
                ))}
              </div>
            )}

            <div className="shrink-0 flex items-center gap-0.5 pl-1 border-l border-slate-300/60">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => {
                  hapticTap();
                  setZoomMul((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))));
                }}
                className="btn-bouncy w-7 h-7 rounded-full glass-pill text-slate-700 flex items-center justify-center"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Tap to snap back to Fit-to-Width (100%)"
                onClick={() => {
                  hapticTap();
                  setZoomMul(1);
                }}
                className={`btn-bouncy px-1.5 py-1 rounded-full text-[10px] font-extrabold min-w-[40px] text-center ${
                  Math.abs(zoomMul - 1) > 0.01
                    ? 'bg-sky-100 text-sky-800'
                    : 'text-slate-700'
                }`}
              >
                {Math.round(zoomMul * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => {
                  hapticTap();
                  setZoomMul((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))));
                }}
                className="btn-bouncy w-7 h-7 rounded-full glass-pill text-slate-700 flex items-center justify-center"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Plain-English Marks Mismatch Popover Hint */}
          {showMarksHint && marksDiff !== 0 && (
            <div className="rounded-2xl bg-amber-50/95 border border-amber-200 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px] font-bold text-amber-900">
              <span className="leading-snug">
                {Math.abs(marksDiff)}m {marksDiff < 0 ? 'short of' : 'over'} {meta.maxMarks}m
                target — tap any question&apos;s marks or open Style to adjust.
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    hapticSuccess();
                    updateMetaField('maxMarks', actualMarks);
                    setShowMarksHint(false);
                  }}
                  className="btn-bouncy px-2.5 py-1 rounded-xl bg-amber-600 text-white text-[10px] font-extrabold"
                >
                  Sync {actualMarks}m
                </button>
                <button
                  type="button"
                  aria-label="Close marks hint"
                  onClick={() => setShowMarksHint(false)}
                  className="w-6 h-6 rounded-full text-amber-700 flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}

          {/* Optional Expanded Paper Mode Switcher */}
          {!compactToolbar && (
            <div className="pt-1 border-t border-white/50">
              <LiquidSegment
                options={[
                  { id: 'paper', label: `Student Paper (${totalDisplayPages}p)` },
                  {
                    id: 'key',
                    label: 'Answer Key',
                    icon: <KeyRound className="w-3 h-3 text-amber-600 shrink-0" />,
                  },
                ]}
                value={layout.showAnswerKey ? 'key' : 'paper'}
                onChange={(mode) => updateLayout({ showAnswerKey: mode === 'key' })}
                size="sm"
              />
            </div>
          )}
        </div>

        {/* Sticky Page Switcher Bar */}
        {totalDisplayPages > 1 && !layout.twoUp && (
          <div className="glass-pill rounded-full px-2 py-1 flex items-center gap-1.5 shadow-md">
            <button
              type="button"
              disabled={activePageIdx <= 0}
              onClick={() => {
                hapticTap();
                jumpToPage(activePageIdx - 1);
              }}
              aria-label="Previous page"
              className="btn-bouncy w-7 h-7 rounded-full bg-white text-slate-700 disabled:opacity-30 flex items-center justify-center shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex-1 flex items-center gap-1 overflow-x-auto px-0.5">
              {Array.from({ length: totalDisplayPages }).map((_, idx) => {
                const isRough = hasRoughWorkPage && idx === totalDisplayPages - 1;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      jumpToPage(idx);
                    }}
                    className={`btn-bouncy shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold transition-colors ${
                      activePageIdx === idx
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white/85 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {isRough ? `P${idx + 1} Rough` : `P${idx + 1}`}
                  </button>
                );
              })}
            </div>

            <span className="shrink-0 text-[10px] font-extrabold text-slate-500 px-1 whitespace-nowrap">
              {activePageIdx + 1}/{totalDisplayPages}
            </span>

            <button
              type="button"
              disabled={activePageIdx >= totalDisplayPages - 1}
              onClick={() => {
                hapticTap();
                jumpToPage(activePageIdx + 1);
              }}
              aria-label="Next page"
              className="btn-bouncy w-7 h-7 rounded-full bg-white text-slate-700 disabled:opacity-30 flex items-center justify-center shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Stacked Physical A4 Page Cards (1:1 with PDF) with Safe Horizontal Pan & Swipe Paging */}
      <div
        ref={containerRef}
        id="print-root"
        onTouchStart={(e) => {
          if (zoomMul > 1.02 || totalDisplayPages <= 1 || layout.twoUp || e.touches.length !== 1) {
            pageSwipeRef.current = null;
            return;
          }
          pageSwipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const start = pageSwipeRef.current;
          pageSwipeRef.current = null;
          if (!start || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 60 && Math.abs(dy) < 30) {
            const target = dx < 0 ? activePageIdx + 1 : activePageIdx - 1;
            if (target >= 0 && target < totalDisplayPages) {
              hapticTap();
              jumpToPage(target);
            }
          }
        }}
        className="w-full overflow-x-auto py-1"
        style={{
          paddingBottom: 'calc(9rem + env(safe-area-inset-bottom))',
        }}
      >
        <div className="min-w-fit mx-auto flex flex-col items-center gap-5 px-2">
          {paper.sections.reduce((acc, s) => acc + s.questions.length, 0) === 0 ? (
            <div className="no-print liquid-surface rounded-[28px] p-6 max-w-sm w-full text-center space-y-3 my-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
                <FilePlus2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">No Questions in Paper Yet</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Add a blank question or insert a diagram to start composing your monochrome A4 sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  hapticTap();
                  setShowAddSheet(true);
                }}
                className="btn-bouncy px-5 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Add First Question
              </button>
            </div>
          ) : (
            <>
              {pages.map((blockIndices, pIdx) =>
                renderSingleA4Page(blockIndices, pIdx, totalDisplayPages)
              )}
              {hasRoughWorkPage && renderRoughWorkPage(pages.length, totalDisplayPages)}
            </>
          )}

          {!layout.showAnswerKey && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addSection();
              }}
              className="no-print btn-bouncy px-5 py-2.5 rounded-full glass-pill text-sky-700 text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <FilePlus2 className="w-4 h-4" /> Add New Section
            </button>
          )}
        </div>
      </div>

      {/* ===== QUESTION QUICK-ACTION BOTTOM SHEET (Swipe-down to dismiss) ===== */}
      {activeSelection && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed inset-x-3 z-50 flex justify-center pointer-events-none"
          style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div
            onTouchStart={(e) => {
              if (e.touches.length !== 1) return;
              const tgt = e.target as HTMLElement;
              if (tgt.tagName === 'BUTTON' || tgt.tagName === 'INPUT') {
                qSheetTouchStartRef.current = null;
                return;
              }
              qSheetTouchStartRef.current = e.touches[0].clientY;
            }}
            onTouchMove={(e) => {
              if (qSheetTouchStartRef.current === null || e.touches.length !== 1) return;
              const dy = e.touches[0].clientY - qSheetTouchStartRef.current;
              if (dy > 0) setQSheetDragY(dy);
            }}
            onTouchEnd={() => {
              if (qSheetDragY > 70) {
                hapticTap();
                clearSelection();
              } else {
                setQSheetDragY(0);
              }
              qSheetTouchStartRef.current = null;
            }}
            style={{
              transform: qSheetDragY > 0 ? `translateY(${qSheetDragY}px)` : undefined,
              transition: qSheetTouchStartRef.current !== null ? 'none' : 'transform 180ms ease-out',
            }}
            className="w-full max-w-lg glass-dock rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up max-h-[65vh] overflow-y-auto"
          >
            {/* Swipe Handle */}
            <div className="w-10 h-1 rounded-full bg-slate-400/50 mx-auto -mt-0.5 mb-0.5" />

            {/* Top Header Row: Q Badge + Inline Marks Stepper + Move Up/Down + Close */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-extrabold shrink-0">
                  {formatQuestionPrefix(
                    activeSelection.globalNum,
                    paper.meta.language,
                    paper.layout.qPrefixStyle
                  ).replace(/\.$/, '')}
                </span>
                <span className="text-[11px] font-bold text-slate-500 truncate">
                  {getShortTypeLabel(activeSelection.q.type)}
                </span>

                {/* Inline Marks Stepper */}
                <div className="flex items-center bg-white/95 rounded-full border border-slate-200 p-0.5 shadow-xs shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease marks"
                    onClick={() => adjustQuestionMarks(activeSelection.sec.id, activeSelection.q.id, -0.5)}
                    className="btn-bouncy w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="px-1.5 text-[11px] font-extrabold text-emerald-700 min-w-[28px] text-center">
                    {formatMarksValue(activeSelection.q.marks)}m
                  </span>
                  <button
                    type="button"
                    aria-label="Increase marks"
                    onClick={() => adjustQuestionMarks(activeSelection.sec.id, activeSelection.q.id, 0.5)}
                    className="btn-bouncy w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={activeSelection.idx === 0}
                  onClick={() => {
                    hapticTap();
                    moveQuestion(activeSelection.sec.id, activeSelection.q.id, -1);
                  }}
                  className="btn-bouncy w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30 flex items-center justify-center"
                  title="Move Up"
                  aria-label="Move Up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeSelection.idx === activeSelection.sec.questions.length - 1}
                  onClick={() => {
                    hapticTap();
                    moveQuestion(activeSelection.sec.id, activeSelection.q.id, 1);
                  }}
                  className="btn-bouncy w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30 flex items-center justify-center"
                  title="Move Down"
                  aria-label="Move Down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    clearSelection();
                  }}
                  className="btn-bouncy w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
                  title="Close"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Primary Thumb-Friendly Actions: Edit, Swap, Duplicate, Delete */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  clearSelection();
                  onEditQuestion(sId, qObj);
                }}
                className="btn-bouncy py-2.5 rounded-2xl bg-sky-500 text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 shadow-sm"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                disabled={isReviewMode}
                onClick={() => {
                  hapticTap();
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  clearSelection();
                  handleFallbackSwap(sId, qObj);
                }}
                className="btn-bouncy py-2.5 rounded-2xl bg-indigo-500 text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 shadow-sm disabled:opacity-40"
              >
                <Shuffle className="w-4 h-4" />
                <span>Swap</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticSuccess();
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  const cloned: QuestionItem = {
                    ...JSON.parse(JSON.stringify(qObj)),
                    id: `q-clone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  };
                  onUpdatePaper((prev) => ({
                    ...prev,
                    sections: prev.sections.map((s) => {
                      if (s.id !== sId) return s;
                      const idx = s.questions.findIndex((x) => x.id === qObj.id);
                      const nextQs = [...s.questions];
                      nextQs.splice(idx >= 0 ? idx + 1 : nextQs.length, 0, cloned);
                      return { ...s, questions: nextQs };
                    }),
                  }));
                  clearSelection();
                  onToast('Duplicated question right below');
                }}
                className="btn-bouncy py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-800 text-[11px] font-extrabold flex flex-col items-center justify-center gap-1"
              >
                <Copy className="w-4 h-4 text-indigo-600" />
                <span>Duplicate</span>
              </button>

              <button
                type="button"
                onClick={() => deleteQuestion(activeSelection.sec.id, activeSelection.q.id)}
                className="btn-bouncy py-2.5 rounded-2xl bg-rose-500 text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>

            {/* Secondary Row: Type Live + Figure Studio + Save to Bank */}
            <div className="grid grid-cols-3 gap-1.5">
              {inlineEditQId === activeSelection.q.id ? (
                <button
                  type="button"
                  onClick={() => setInlineEditQId(null)}
                  className="btn-bouncy py-2 rounded-xl bg-emerald-600 text-white text-[10.5px] font-extrabold flex items-center justify-center gap-1 shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" /> Done Typing
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setInlineEditQId(activeSelection.q.id);
                  }}
                  className="btn-bouncy py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-extrabold flex items-center justify-center gap-1"
                >
                  <Type className="w-3.5 h-3.5" /> Type Live
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const sId = activeSelection.sec.id;
                  const qId = activeSelection.q.id;
                  clearSelection();
                  setSelectedStripQ(null);
                  setFigureStudioTarget({ secId: sId, qId });
                }}
                className="btn-bouncy py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-[10.5px] font-extrabold flex items-center justify-center gap-1"
              >
                <Columns2 className="w-3.5 h-3.5" /> Figures
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticSuccess();
                  if (isReviewMode && onSaveQuestionToChapter) {
                    onSaveQuestionToChapter(activeSelection.sec.id, activeSelection.q);
                  } else {
                    onSaveToBank(activeSelection.q);
                  }
                  clearSelection();
                }}
                className={`btn-bouncy py-2 rounded-xl text-[10.5px] font-extrabold flex items-center justify-center gap-1 border ${
                  isReviewMode
                    ? activeSelection.q.bankId
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-emerald-500 border-emerald-500 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${
                    isReviewMode
                      ? activeSelection.q.bankId
                        ? 'text-emerald-600'
                        : 'text-white'
                      : 'text-amber-500'
                  }`}
                />
                {isReviewMode
                  ? activeSelection.q.bankId
                    ? 'Update'
                    : 'Save Ch.'
                  : 'Save Bank'}
              </button>
            </div>

            {/* Contextual 1-Tap Action for Match / Fill Questions */}
            {activeSelection.q.type === 'match' &&
              (activeSelection.q.matchPairs?.length || 0) >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    hapticSuccess();
                    handleShuffleSingleMatch(activeSelection.sec.id, activeSelection.q.id);
                  }}
                  className="btn-bouncy w-full py-2 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5 text-amber-600" /> Shuffle Column B (Mix Answers)
                </button>
              )}

            {activeSelection.q.type === 'fill' && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const sId = activeSelection.sec.id;
                  clearSelection();
                  setHelpBoxSectionId(sId);
                }}
                className="btn-bouncy w-full py-2 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                {activeSelection.sec.wordBank && activeSelection.sec.wordBank.length > 0
                  ? 'Edit Section Help Box (Word Bank)'
                  : '+ Add Section Help Box (Word Bank)'}
              </button>
            )}

            {/* Quick Tools Row: Formula, Blank, Annotate Diagram */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const target = {
                    secId: activeSelection.sec.id,
                    q: activeSelection.q,
                    tab: 'formula' as const,
                  };
                  clearSelection();
                  setFormulaTarget(target);
                }}
                className="btn-bouncy py-1.5 px-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-700 text-[10.5px] font-bold text-center"
              >
                Formula
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const target = {
                    secId: activeSelection.sec.id,
                    q: activeSelection.q,
                    tab: 'blank' as const,
                  };
                  clearSelection();
                  setFormulaTarget(target);
                }}
                className="btn-bouncy py-1.5 px-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-700 text-[10.5px] font-bold text-center"
              >
                Make Blank
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  clearSelection();
                  onQuickDiagram(sId, qObj);
                }}
                className="btn-bouncy py-1.5 px-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-700 text-[10.5px] font-bold flex items-center justify-center gap-1"
              >
                <ImageIcon className="w-3 h-3 text-emerald-600" /> Photo Ink
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== FULL-WIDTH THUMB-FRIENDLY SECTION ACTION DOCK ===== */}
      {activeSection && !activeSelection && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed inset-x-3 z-50 flex justify-center pointer-events-none" style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="w-full max-w-lg glass-dock rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {activeSection.sec.title}
                </div>
                <div className="text-[10px] text-slate-500">
                  {activeSection.sec.questions.length} question(s) •{' '}
                  {calculateSectionMarks(activeSection.sec)} marks
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setRenameSectionDraft({
                    secId: activeSection.sec.id,
                    title: activeSection.sec.title,
                  });
                }}
                className="btn-bouncy px-2.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-extrabold flex items-center gap-1"
              >
                <PenLine className="w-3.5 h-3.5" /> Rename
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="btn-bouncy p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => addQuestionToSection(activeSection.sec.id)}
                className="btn-bouncy py-2.5 rounded-2xl bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Add Question
              </button>

              <button
                type="button"
                onClick={() => openWordBankSheet(activeSection.sec)}
                className="btn-bouncy py-2.5 rounded-2xl bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Tag className="w-4 h-4" />
                {activeSection.sec.wordBank?.length ? 'Edit Help Box' : 'Add Help Box'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => cycleAttemptAny(activeSection.sec)}
                className="btn-bouncy py-2 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
              >
                {activeSection.sec.attemptAny
                  ? `Any ${activeSection.sec.attemptAny}`
                  : 'Attempt: All'}
              </button>

              <button
                type="button"
                disabled={activeSection.idx === 0 || layout.twoUp}
                onClick={() => toggleSectionBreak(activeSection.sec)}
                className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border disabled:opacity-35 ${
                  activeSection.sec.pageBreakBefore
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <SplitSquareVertical className="w-3.5 h-3.5" /> Page Break
              </button>

              <button
                type="button"
                disabled={paper.sections.length <= 1}
                onClick={() => deleteSection(activeSection.sec.id)}
                className="btn-bouncy py-2 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-35"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section Word Bank / Help Box Editor */}
      {wordBankEditor && (
        <div
          onClick={() => setWordBankEditor(null)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3 animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-2xl bg-emerald-500 text-white flex items-center justify-center">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Word Bank / Help Box</h3>
                  <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                    {wordBankEditor.secTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWordBankEditor(null)}
                aria-label="Close"
                className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={wordBankEditor.rawWords}
              onChange={(e) =>
                setWordBankEditor({ ...wordBankEditor, rawWords: e.target.value })
              }
              placeholder="Separate words with commas (e.g. chlorophyll, stomata, parasite, nitrogen)"
              className="glass-input w-full rounded-2xl p-3 text-xs font-medium"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWordBankEditor({ ...wordBankEditor, rawWords: '' })}
                className="btn-bouncy px-4 py-3 rounded-2xl bg-rose-50 text-rose-600 font-bold text-xs"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={saveWordBank}
                className="btn-bouncy flex-1 py-3 rounded-2xl bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Save Help Box
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Layout, Sets, OMR, Running Header & Export Controls */}
      {showLayoutSheet && (
        <div
          onClick={() => setShowLayoutSheet(false)}
          className="no-print fixed inset-0 z-[80] bg-slate-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-lg rounded-[30px] p-4 space-y-4 max-h-[86vh] overflow-y-auto animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">A4 Print &amp; Layout</h3>
                <p className="text-[11px] text-slate-500">
                  Sets, OMR Strip, Running Headers &amp; Spacing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLayoutSheet(false)}
                aria-label="Close"
                className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center">
                    <Shuffle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Anti-Cheating Set Generator
                    </div>
                    <div className="text-[10px] text-slate-600">
                      Tap a Set to shuffle questions &amp; sync Answer Key
                    </div>
                  </div>
                </div>
                <label className="flex items-center gap-1 text-[10px] font-bold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleMcqOpts}
                    onChange={(e) => setShuffleMcqOpts(e.target.checked)}
                    className="accent-sky-500"
                  />
                  MCQ Opts
                </label>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {(['', 'A', 'B', 'C', 'D'] as SetCode[]).map((code) => (
                  <button
                    key={code || 'none'}
                    type="button"
                    onClick={() => handleShuffleSet(code)}
                    className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold border ${
                      (meta.setCode || '') === code
                        ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {code ? `Set ${code}` : 'None'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onBatchSaveSets(shuffleMcqOpts);
                  setShowLayoutSheet(false);
                }}
                className="btn-bouncy w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
              >
                Save Set A + Set B to Vault (No Overwrite)
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
                    <PenLine className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">Primary Worksheet Mode</div>
                    <div className="text-[10px] text-slate-600">
                      Name strip + Single or 4-Line handwriting rules
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateLayout({ worksheetMode: !isWorksheet })}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    isWorksheet ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      isWorksheet ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {isWorksheet && (
                <div className="space-y-2.5 pt-2 border-t border-emerald-200/70">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLayout({ worksheetLineStyle: 'single' })}
                      className={`btn-bouncy py-2 rounded-xl text-xs font-bold border ${
                        lineStyle === 'single'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Single Ruled
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayout({ worksheetLineStyle: 'fourLine' })}
                      className={`btn-bouncy py-2 rounded-xl text-xs font-bold border ${
                        lineStyle === 'fourLine'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      4-Line Primary
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>Short Q Lines</span>
                        <span>{shortLines}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={6}
                        step={1}
                        value={shortLines}
                        onChange={(e) =>
                          updateLayout({ worksheetShortLines: Number(e.target.value) })
                        }
                        className="w-full accent-emerald-500"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-700">
                        <span>Long Q Lines</span>
                        <span>{longLines}</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={12}
                        step={1}
                        value={longLines}
                        onChange={(e) =>
                          updateLayout({ worksheetLongLines: Number(e.target.value) })
                        }
                        className="w-full accent-teal-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-pink-50/70 border border-pink-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-pink-500 text-white flex items-center justify-center">
                    <CircleDot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      OMR Bubble Strip (On Paper)
                    </div>
                    <div className="text-[10px] text-slate-600">
                      Adds (A)(B)(C)(D) bubbles for all MCQs
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateLayout({ showOmrStrip: !showOmrStrip })}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    showOmrStrip ? 'bg-pink-500' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      showOmrStrip ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowLayoutSheet(false);
                  setShowOmrModal(true);
                }}
                className="btn-bouncy w-full py-2 rounded-xl bg-pink-500 text-white text-xs font-extrabold"
              >
                Open Standalone 2-Up / 4-Up OMR Sheet PDF
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">
                    Teacher Blueprint Summary Table
                  </div>
                  <div className="text-[10px] text-slate-600">
                    Prints section-wise marks &amp; question-type table
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateLayout({ showBlueprintSummary: !showBlueprintSummary })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  showBlueprintSummary ? 'bg-amber-500' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    showBlueprintSummary ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-100/80 border border-slate-200/90 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center">
                  <FilePlus className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-slate-900">
                    Duplex Rough-Work Back Page
                  </div>
                  <div className="text-[10px] text-slate-600">
                    Appends a Rough Work page if total pages are odd
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateLayout({ appendRoughWorkPage: !appendRoughWorkPage })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  appendRoughWorkPage ? 'bg-slate-900' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    appendRoughWorkPage ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500">Header Template (Page 1)</span>
              <div className="grid grid-cols-3 gap-2">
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
                    onClick={() => updateLayout({ headerStyle: h.id })}
                    className={`btn-bouncy py-2.5 rounded-2xl text-xs font-bold border ${
                      headerStyle === h.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => updateLayout({ twoUp: !layout.twoUp })}
                className={`btn-bouncy py-2.5 px-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
                  layout.twoUp
                    ? 'bg-gradient-to-r from-pink-500 to-amber-500 text-white border-transparent'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" /> 2-Up
              </button>

              <button
                type="button"
                onClick={() => updateLayout({ columns: layout.columns === 1 ? 2 : 1 })}
                className={`btn-bouncy py-2.5 px-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
                  layout.columns === 2
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" /> {layout.columns}-Col
              </button>

              <button
                type="button"
                onClick={() =>
                  updateLayout({ fontFamily: layout.fontFamily === 'sans' ? 'serif' : 'sans' })
                }
                className="btn-bouncy py-2.5 px-2 rounded-2xl text-xs font-bold bg-white text-slate-700 border border-slate-200"
              >
                {layout.fontFamily === 'sans' ? 'Sans' : 'Serif'}
              </button>
            </div>

            <div className="space-y-3 p-3 rounded-2xl bg-white/85 border border-slate-200/70">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Font Size</span>
                  <span>{layout.fontSize} pt</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={13.5}
                  step={0.5}
                  value={layout.fontSize}
                  onChange={(e) => updateLayout({ fontSize: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Line Spacing</span>
                  <span>{layout.lineHeight}</span>
                </div>
                <input
                  type="range"
                  min={1.1}
                  max={1.7}
                  step={0.04}
                  value={layout.lineHeight}
                  onChange={(e) => updateLayout({ lineHeight: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Page Margin</span>
                  <span>{layout.marginMm} mm</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={14}
                  step={1}
                  value={layout.marginMm}
                  onChange={(e) => updateLayout({ marginMm: Number(e.target.value) })}
                  className="w-full accent-pink-500"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500">MCQ Grid</span>
                <div className="flex items-center gap-1.5">
                  {([1, 2, 4] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => updateLayout({ mcqColumns: cols })}
                      className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        layout.mcqColumns === cols
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {cols} Col
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={() => updateLayout({ showBorder: !layout.showBorder })}
                  className={`btn-bouncy py-2 rounded-xl text-[10px] font-bold border ${
                    layout.showBorder
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Border
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ compactHeader: !layout.compactHeader })}
                  className={`btn-bouncy py-2 rounded-xl text-[10px] font-bold border ${
                    layout.compactHeader
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Compact
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ showRunningHeader: !showRunningHeader })}
                  className={`btn-bouncy py-2 rounded-xl text-[10px] font-bold border ${
                    showRunningHeader
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  P2+ Hdr
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ showWatermark: !showWatermark })}
                  className={`btn-bouncy py-2 rounded-xl text-[10px] font-bold border ${
                    showWatermark
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Mark
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ showFooter: !showFooter })}
                  className={`btn-bouncy py-2 rounded-xl text-[10px] font-bold border ${
                    showFooter
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Footer
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-50/80 via-sky-50/80 to-pink-50/80 border border-sky-200/80 space-y-2">
              <div className="text-xs font-extrabold text-slate-900">
                Quick Export Tools (Downloads/)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDualExportPDF}
                  className="btn-bouncy py-2.5 px-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Files className="w-3.5 h-3.5" /> Paper + Key PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportProjectorQuiz}
                  className="btn-bouncy py-2.5 px-2 rounded-xl bg-gradient-to-r from-pink-500 to-amber-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Presentation className="w-3.5 h-3.5" /> Projector Quiz
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDirectPrint}
                className="btn-bouncy px-4 py-3.5 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
              <button
                type="button"
                onClick={() => setShowLayoutSheet(false)}
                className="btn-bouncy flex-1 py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== FULL-WIDTH MS WORD-STYLE FIGURE DOCK ===== */}
      {activeFigure && (
        <FigureDock
          kind={activeFigure.kind}
          widthPct={activeFigure.widthPct}
          align={activeFigure.align}
          offsetX={activeFigure.offsetX}
          onChangeWidth={(w) =>
            updateFigureProps(activeFigure.sec.id, activeFigure.q, activeFigure.kind, { widthPct: w })
          }
          onChangeAlign={(a) =>
            updateFigureProps(activeFigure.sec.id, activeFigure.q, activeFigure.kind, { align: a })
          }
          onChangeOffsetX={(x) =>
            updateFigureProps(activeFigure.sec.id, activeFigure.q, activeFigure.kind, { offsetX: x })
          }
          onEdit={() => {
            const sId = activeFigure.sec.id;
            const qObj = activeFigure.q;
            const k = activeFigure.kind;
            setSelectedFigure(null);
            if (k === 'diagram') {
              onQuickDiagram(sId, qObj);
            } else {
              onEditQuestion(sId, qObj);
            }
          }}
          onOpenStudio={() => {
            const sId = activeFigure.sec.id;
            const qId = activeFigure.q.id;
            setSelectedFigure(null);
            setSelectedStripQ(null);
            setFigureStudioTarget({ secId: sId, qId });
          }}
          onRemove={() => removeFigure(activeFigure.sec.id, activeFigure.q.id, activeFigure.kind)}
          onClose={() => setSelectedFigure(null)}
        />
      )}

      {activeStrip && !activeSelection && !activeFigure && (
        <FigureStripDock
          figureCount={activeStrip.q.figures?.length || 0}
          layout={activeStrip.layout}
          onChangeLayout={(patch) =>
            updateQuestionInline(activeStrip.sec.id, activeStrip.q.id, {
              figureLayout: { ...activeStrip.layout, ...patch },
            })
          }
          onOpenStudio={() => {
            const sId = activeStrip.sec.id;
            const qId = activeStrip.q.id;
            setSelectedStripQ(null);
            setFigureStudioTarget({ secId: sId, qId });
          }}
          onRemoveAll={() => {
            hapticWarn();
            updateQuestionInline(activeStrip.sec.id, activeStrip.q.id, {
              figures: undefined,
              figureLayout: undefined,
            });
            setSelectedStripQ(null);
            onToast('Figures cleared (tap Undo to restore)');
          }}
          onClose={() => setSelectedStripQ(null)}
        />
      )}

      <PreflightModal
        isOpen={showPreflight}
        issues={preflightIssues}
        canFixAll={canAutoFixPreflight}
        onFixAll={() => {
          const prevSnapshot = paper;
          const res = autoFixPaperForPrint(paper);
          if (res.totalFixes === 0) {
            onToast('No auto-fixable issues found');
            return;
          }
          onChangePaper(res.paper);
          hapticSuccess();
          const summary = res.changes.length > 0 ? res.changes.join(', ') : `${res.totalFixes} fix(es)`;
          showUndoSnackbar(`Fixed: ${summary}`, () => {
            hapticTap();
            onChangePaper(prevSnapshot);
          });
        }}
        onClose={() => setShowPreflight(false)}
        onSyncMarks={() => {
          updateMetaField('maxMarks', actualMarks);
          onToast(`Synced Max Marks to ${actualMarks}`);
        }}
        onEditQuestion={onEditQuestion}
        onExportAnyway={handleExportPDF}
      />

      <OmrSheetModal
        isOpen={showOmrModal}
        meta={meta}
        onClose={() => setShowOmrModal(false)}
        onToast={onToast}
      />

      <ExamPrintablesModal
        isOpen={showPrintablesModal}
        paper={paper}
        initialTab={printablesTab}
        onClose={() => setShowPrintablesModal(false)}
        onToast={onToast}
      />

      <ProjectorQuizModal
        isOpen={showProjectorModal}
        paper={paper}
        onClose={() => setShowProjectorModal(false)}
      />

      <HandoutsModal
        isOpen={showHandoutsModal}
        paper={paper}
        onClose={() => setShowHandoutsModal(false)}
        onToast={onToast}
      />

      <BlueprintStatsModal
        isOpen={showBlueprintStats}
        paper={paper}
        questionBank={questionBank}
        onClose={() => setShowBlueprintStats(false)}
      />

      <DiagramAnnotatorModal
        isOpen={Boolean(diagramTarget) || showNewDiagramModal}
        initialDataUrl={diagramTarget?.dataUrl}
        initialCaption={diagramTarget?.caption}
        onClose={() => {
          setDiagramTarget(null);
          setShowNewDiagramModal(false);
        }}
        onSaveDiagram={(dataUrl, caption) => {
          if (diagramTarget) {
            onUpdatePaper((prev) => ({
              ...prev,
              sections: prev.sections.map((sec) =>
                sec.id === diagramTarget.secId
                  ? {
                      ...sec,
                      questions: sec.questions.map((q) =>
                        q.id === diagramTarget.qId
                          ? { ...q, annotatedDiagram: { dataUrl, caption } }
                          : q
                      ),
                    }
                  : sec
              ),
            }));
            onToast('Attached 4:3 diagram to question!');
          } else {
            const newQ: QuestionItem = {
              id: `q-diag-${Date.now()}`,
              type: 'short',
              text: caption || 'Observe the given diagram carefully and label the marked parts:',
              marks: 3,
              annotatedDiagram: { dataUrl, caption },
            };
            onUpdatePaper((prev) => {
              if (prev.sections.length === 0) {
                return {
                  ...prev,
                  sections: [
                    {
                      id: `sec-${Date.now()}`,
                      title: 'Diagram Based Questions',
                      questions: [newQ],
                    },
                  ],
                };
              }
              const lastIdx = prev.sections.length - 1;
              return {
                ...prev,
                sections: prev.sections.map((sec, idx) =>
                  idx === lastIdx ? { ...sec, questions: [...sec.questions, newQ] } : sec
                ),
              };
            });
            onToast('Inserted new 4:3 diagram question!');
          }
        }}
        onToast={onToast}
      />

      <FormulaAndBlankModal
        isOpen={Boolean(formulaTarget)}
        question={formulaTarget?.q || null}
        sectionId={formulaTarget?.secId || null}
        initialTab={formulaTarget?.tab || 'formula'}
        onClose={() => setFormulaTarget(null)}
        onSaveQuestion={(secId, qId, patch) => {
          onUpdatePaper((prev) => ({
            ...prev,
            sections: prev.sections.map((sec) =>
              sec.id === secId
                ? {
                    ...sec,
                    questions: sec.questions.map((q) =>
                      q.id === qId ? { ...q, ...patch } : q
                    ),
                  }
                : sec
            ),
          }));
        }}
        onAppendWordBank={(secId, words) => {
          onUpdatePaper((prev) => ({
            ...prev,
            sections: prev.sections.map((sec) => {
              if (sec.id !== secId) return sec;
              const existing = Array.isArray(sec.wordBank) ? sec.wordBank : [];
              const merged = Array.from(new Set([...existing, ...words]));
              return { ...sec, wordBank: merged };
            }),
          }));
        }}
        onToast={onToast}
      />

      {/* v8.0 Draggable & Collapsible Liquid Glass Quick-Adjust Bar */}
      {!activeSelection && !activeFigure && !activeStrip && !isReviewMode && (
        <StudioQuickDock
          fontSize={layout.fontSize || 11}
          columns={layout.columns === 2 ? 2 : 1}
          onChangeFontSize={(next) => updateLayout({ fontSize: next })}
          onToggleColumns={() => updateLayout({ columns: layout.columns === 2 ? 1 : 2 })}
          onOpenReorder={() => setShowReorder(true)}
          onOpenAllLayout={() => setShowLayoutSheet(true)}
          onOpenQuickFind={() => setShowQuickFind(true)}
        />
      )}

      <ExportHubSheet
        isOpen={showExportHub}
        paperTitle={`${paper.meta.className} • ${paper.meta.subject} (${paper.meta.examName})`}
        twoUpMode={Boolean(paper.layout.twoUpMode)}
        onClose={() => setShowExportHub(false)}
        onToggleTwoUp={(v) =>
          onUpdatePaper((prev) => ({
            ...prev,
            layout: { ...prev.layout, twoUpMode: v },
          }))
        }
        onExportPdf={() => {
          window.print();
        }}
        onSharePaper={async () => {
          const text = buildPaperShareText(paper);
          const res = await shareViaNativeSheet({
            title: `${paper.meta.schoolName} - ${paper.meta.examName}`,
            text,
          });
          if (res.shared) onToast('Shared paper (' + res.method + ')!');
        }}
        onOpenMultiSet={() => setShowMultiSetModal(true)}
        onOpenHandouts={() => setShowHandoutsModal(true)}
      />

      <QuickFindModal
        isOpen={showQuickFind}
        onClose={() => setShowQuickFind(false)}
        onSelectAction={handleQuickAction}
      />

      {/* Frosted-Glass Floating PDF Export Progress Overlay */}
      {isExporting && exportProgress && (
        <div className="no-print fixed inset-x-4 top-20 z-[95] flex justify-center pointer-events-none animate-toast-drop">
          <div className="w-full max-w-sm glass-sheet rounded-2xl p-3.5 shadow-2xl border border-white/90 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                <span className="truncate">
                  Rendering Page {exportProgress.current} of {exportProgress.total}...
                </span>
              </div>
              <span className="shrink-0 text-[11px] text-emerald-700 font-extrabold">
                {Math.round((exportProgress.current / Math.max(1, exportProgress.total)) * 100)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-300 ease-out"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(8, (exportProgress.current / Math.max(1, exportProgress.total)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Quick Section Jump Popover / Sheet */}
      {showSectionJump && (
        <div
          onClick={() => setShowSectionJump(false)}
          className="no-print fixed inset-0 z-[82] bg-slate-900/30 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3 animate-sheet-up max-h-[75vh] flex flex-col"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto shrink-0" />
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-2xl bg-emerald-500 text-white flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Jump to Section</h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Tap to scroll directly or rename a section
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionJump(false)}
                aria-label="Close"
                className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 overflow-y-auto pr-0.5">
              {paper.sections.map((sec, idx) => {
                const secMarks = calculateSectionMarks(sec);
                const typesSummary = Array.from(
                  new Set(sec.questions.map((q) => getShortTypeLabel(q.type)))
                ).join(', ');
                const blkIdx = flowBlocks.findIndex(
                  (b) => (b.kind === 'sec-header' || b.kind === 'ans-sec-header') && b.sec.id === sec.id
                );
                const startPage = blkIdx >= 0 ? Math.max(0, pages.findIndex((pg) => pg.includes(blkIdx))) : 0;
                return (
                  <div
                    key={sec.id}
                    className="flex items-center gap-1.5 bg-white/85 border border-slate-200/80 rounded-2xl p-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToSection(sec.id)}
                      className="btn-bouncy flex-1 text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {sec.title || `Section ${String.fromCharCode(65 + idx)}`}
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 truncate">
                          {typesSummary ? `${typesSummary} • ` : ''}
                          {formatSectionBreakdownChip(sec)}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">
                        P{startPage + 1}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Rename ${sec.title}`}
                      onClick={() => {
                        hapticTap();
                        setShowSectionJump(false);
                        setRenameSectionDraft({ secId: sec.id, title: sec.title });
                      }}
                      className="btn-bouncy w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0"
                      title="Rename section"
                    >
                      <PenLine className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Inline Section Rename Modal */}
      {renameSectionDraft && (
        <div
          onClick={() => setRenameSectionDraft(null)}
          className="no-print fixed inset-0 z-[90] bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet w-full max-w-sm rounded-[28px] p-4 space-y-3 animate-sheet-up"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-2xl bg-sky-500 text-white flex items-center justify-center">
                  <PenLine className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">Rename Section</h3>
              </div>
              <button
                type="button"
                onClick={() => setRenameSectionDraft(null)}
                aria-label="Close"
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={renameSectionDraft.title}
              onChange={(e) =>
                setRenameSectionDraft({ ...renameSectionDraft, title: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveSectionRename();
              }}
              placeholder="e.g. Section A — Multiple Choice Questions"
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-bold text-slate-900"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRenameSectionDraft(null)}
                className="btn-bouncy px-4 py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSectionRename}
                className="btn-bouncy flex-1 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Save Title
              </button>
            </div>
          </div>
        </div>
      )}

      <StudioAddSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        onAddDiagram={() => setShowNewDiagramModal(true)}
        onAddPrimaryActivity={() => setShowPrimaryModal(true)}
        onQuickAddTemplate={handleQuickAddTemplate}
        onAddBlankQuestion={() => {
          const newQ: QuestionItem = {
            id: `q-new-${Date.now()}`,
            type: 'short',
            text: 'Write your new question here...',
            marks: 2,
          };
          onUpdatePaper((prev) => {
            if (prev.sections.length === 0) {
              return {
                ...prev,
                sections: [
                  {
                    id: `sec-${Date.now()}`,
                    title: 'Short Answer Questions',
                    questions: [newQ],
                  },
                ],
              };
            }
            const lastIdx = prev.sections.length - 1;
            return {
              ...prev,
              sections: prev.sections.map((sec, idx) =>
                idx === lastIdx ? { ...sec, questions: [...sec.questions, newQ] } : sec
              ),
            };
          });
          onToast('Added new question — tap it on the A4 sheet to edit!');
        }}
      />

      <ToolsHubSheet
        isOpen={showToolsHub}
        onClose={() => setShowToolsHub(false)}
        onOpenMultiSet={() => setShowMultiSetModal(true)}
        onQuickSharePaper={async () => {
          const text = buildPaperShareText(paper);
          const res = await shareViaNativeSheet({
            title: `${paper.meta.schoolName} - ${paper.meta.examName}`,
            text,
          });
          if (res.shared) onToast('Shared paper (' + res.method + ')!');
        }}
        onOpenHandouts={() => setShowHandoutsModal(true)}
        onOpenProjectorQuiz={() => setShowProjectorModal(true)}
        onOpenOmr={() => {
          setPrintablesTab('omr');
          setShowPrintablesModal(true);
        }}
        onOpenRegister={() => {
          setPrintablesTab('register');
          setShowPrintablesModal(true);
        }}
        onOpenDateSheet={() => {
          setPrintablesTab('datesheet');
          setShowPrintablesModal(true);
        }}
        onOpenBlueprintStats={() => setShowBlueprintStats(true)}
        onOpenAdminHub={() => setShowAdminHub(true)}
        onShuffleQuestions={() => {
          const prevSnapshot = paper;
          const next = shuffleQuestionsInSections(paper);
          onChangePaper(next);
          hapticSuccess();
          showUndoSnackbar('Shuffled question order in all sections', () => {
            hapticTap();
            onChangePaper(prevSnapshot);
          });
        }}
        onShuffleMcqOptions={() => {
          const prevSnapshot = paper;
          const { paper: next, shuffledCount } = shuffleAllMcqOptionsWithKeySync(paper);
          if (shuffledCount === 0) {
            onToast('No MCQ questions with 2+ options to shuffle');
            return;
          }
          onChangePaper(next);
          hapticSuccess();
          showUndoSnackbar(`Shuffled ${shuffledCount} MCQ option set(s) & synced Key`, () => {
            hapticTap();
            onChangePaper(prevSnapshot);
          });
        }}
        onCloneRetest={onCloneRetest ? () => onCloneRetest(paper) : undefined}
      />

      <SchoolAdminHubModal
        isOpen={showAdminHub}
        paper={paper}
        onClose={() => setShowAdminHub(false)}
        onApplyClonedPaper={(cloned, msg) => {
          onUpdatePaper(() => cloned);
          onToast(msg);
        }}
        onToast={onToast}
      />

      <PrimaryWorksheetModal
        isOpen={showPrimaryModal}
        onClose={() => setShowPrimaryModal(false)}
        onInsertQuestion={(newQ) => {
          onUpdatePaper((prev) => {
            if (prev.sections.length === 0) {
              return {
                ...prev,
                sections: [
                  {
                    id: `sec-${Date.now()}`,
                    title: 'Worksheet Activity',
                    questions: [newQ],
                  },
                ],
              };
            }
            const lastIdx = prev.sections.length - 1;
            return {
              ...prev,
              sections: prev.sections.map((sec, idx) =>
                idx === lastIdx ? { ...sec, questions: [...sec.questions, newQ] } : sec
              ),
            };
          });
        }}
        onToast={onToast}
      />

      <ReorderSheetModal
        isOpen={showReorder}
        paper={paper}
        onClose={() => setShowReorder(false)}
        onChangePaper={onChangePaper}
      />
    

      {/* v7.0 Dynamic Print & Polish Styles (Font Pack, Fit-to-Page, Watermark, 2-Up Mode) */}
      <style id="altum-v70-print-style">{(() => {
        const fp = paper.layout.fontPack || 'classic';
        const fontCss =
          fp === 'modern'
            ? "'Inter', system-ui, -apple-system, sans-serif"
            : fp === 'primary'
            ? "'Nunito', 'Comic Sans MS', 'Trebuchet MS', sans-serif"
            : fp === 'devanagari'
            ? "'Noto Sans Devanagari', 'Mangal', 'Kohinoor Devanagari', sans-serif"
            : "'Times New Roman', Georgia, serif";
        const scale = paper.layout.fitScale || 1;
        const wm = (paper.layout.watermarkText || '').replace(/"/g, '').trim();
        const wmCss = wm
          ? `.a4-page { position: relative !important; overflow: hidden; }
             .a4-page::before {
               content: "${wm}";
               position: absolute;
               inset: 0;
               display: flex;
               align-items: center;
               justify-content: center;
               font-size: 38pt;
               font-weight: 900;
               letter-spacing: 0.14em;
               color: rgba(0, 0, 0, 0.055);
               transform: rotate(-34deg);
               pointer-events: none;
               z-index: 0;
               text-align: center;
               white-space: nowrap;
             }
             .a4-page > * { position: relative; z-index: 1; }`
          : '';
        const fitCss =
          scale < 0.99
            ? `.a4-page { font-size: calc(100% * ${scale}) !important; line-height: ${Math.max(1.12, 1.32 * scale)} !important; }`
            : '';
        const twoUpCss = paper.layout.twoUpMode
          ? `@media print {
               @page { size: A4 landscape; margin: 5mm; }
               .a4-page {
                 width: 142mm !important;
                 min-height: 196mm !important;
                 float: left;
                 border-right: 1pt dashed #444 !important;
                 padding-right: 6mm !important;
                 box-sizing: border-box !important;
                 zoom: 0.68;
               }
             }`
          : '';
        return `.a4-page { font-family: ${fontCss} !important; } ${fitCss} ${wmCss} ${twoUpCss}`;
      })()}</style>

      <HelpBoxModal
        section={activeHelpBoxSection}
        onClose={() => setHelpBoxSectionId(null)}
        onSaveWordBank={handleSaveSectionWordBank}
      />

      <PrintPolishSheet
        isOpen={showPolishSheet}
        layout={paper.layout}
        sections={paper.sections}
        schoolName={paper.meta.schoolName}
        hasFillSections={hasFillSections}
        hasMatchQuestions={hasMatchQuestions}
        onClose={() => setShowPolishSheet(false)}
        onUpdateLayout={(patch) =>
          onUpdatePaper((prev) => ({
            ...prev,
            layout: { ...prev.layout, ...patch },
          }))
        }
        onAutoFillHelpBoxes={handleAutoFillHelpBoxes}
        onShuffleAllMatches={handleShuffleAllMatches}
        onSetSectionMarks={handleSetSectionMarks}
        onUpdateSection={(sectionId, patch) =>
          onUpdatePaper((prev) => ({
            ...prev,
            sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)),
          }))
        }
        onOpenMultiSet={() => {
          setShowPolishSheet(false);
          setShowMultiSetModal(true);
        }}
        onOpenPrintables={() => {
          setShowPolishSheet(false);
          setShowPrintablesModal(true);
        }}
        onOpenProjectorQuiz={() => {
          setShowPolishSheet(false);
          setShowProjectorModal(true);
        }}
        onOpenHandouts={() => {
          setShowPolishSheet(false);
          setShowHandoutsModal(true);
        }}
        onOpenBlueprintStats={() => {
          setShowPolishSheet(false);
          setShowBlueprintStats(true);
        }}
        onOpenPrimaryTools={() => {
          setShowPolishSheet(false);
          setShowPrimaryModal(true);
        }}
        onOpenDiagramStudio={() => {
          setShowPolishSheet(false);
          setShowNewDiagramModal(true);
        }}
        onOpenAdminHub={() => {
          setShowPolishSheet(false);
          setShowAdminHub(true);
        }}
        onQuickSharePaper={async () => {
          setShowPolishSheet(false);
          const text = buildPaperShareText(paper);
          const res = await shareViaNativeSheet({
            title: `${paper.meta.schoolName} - ${paper.meta.examName}`,
            text,
          });
          if (res.shared) onToast('Shared paper (' + res.method + ')!');
        }}
      />

      <FigureStudioSheet
        isOpen={Boolean(figureStudioTarget && studioQuestion)}
        question={studioQuestion}
        onClose={() => setFigureStudioTarget(null)}
        onApply={(patch) => {
          if (!figureStudioTarget) return;
          updateQuestionInline(figureStudioTarget.secId, figureStudioTarget.qId, patch);
          onToast('Figures & placement updated!');
        }}
      />

      <QuickHeaderSheet
        isOpen={showHeaderSheet}
        meta={paper.meta}
        layout={paper.layout}
        onClose={() => setShowHeaderSheet(false)}
        onApply={(metaPatch, layoutPatch) => {
          onChangePaper({
            ...paper,
            updatedAt: Date.now(),
            meta: { ...paper.meta, ...metaPatch },
            layout: layoutPatch ? { ...paper.layout, ...layoutPatch } : paper.layout,
          });
          onToast(`Header updated: ${metaPatch.className || paper.meta.className} • ${metaPatch.subject || paper.meta.subject}`);
        }}
      />

      <MultiSetModal
        isOpen={showMultiSetModal}
        paper={paper}
        onClose={() => setShowMultiSetModal(false)}
        onLoadSetIntoStudio={(setPaper, label) => {
          onUpdatePaper(() => setPaper);
          onToast('' + label + ' ready — tap Export to save or print PDF.');
        }}
        onToast={onToast}
      />
    </div>
  );
};
