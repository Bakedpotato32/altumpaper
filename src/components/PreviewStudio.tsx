import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  CheckCircle2,
  CircleDot,
  Columns2,
  Download,
  Edit3,
  FilePlus2,
  FileSpreadsheet,
  Image as ImageIcon,
  KeyRound,
  ListOrdered,
  Loader2,
  Maximize2,
  PenLine,
  Plus,
  Files,
  Presentation,
  Printer,
  Sparkles,
  Redo2,
  Scissors,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  SplitSquareVertical,
  Tag,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { exportSheetToPDF } from '../lib/pdfExport';
import { exportProjectorQuizHTML } from '../lib/quizExport';
import { runPreflightCheck } from '../lib/preflight';
import { ASSERTION_OPTIONS_EN, ASSERTION_OPTIONS_HI, READING_TIME_NOTES } from '../lib/presets';
import { generateShuffledSet } from '../lib/shuffler';
import { calculatePaperMarks, calculateSectionMarks, triggerPrintPDF } from '../lib/storage';
import {
  ExamPaper,
  GraphGrid,
  HeaderStyle,
  LayoutSettings,
  QuestionItem,
  QuestionSection,
  SetCode,
  WorksheetLineStyle,
} from '../lib/types';
import { MathText } from './MathText';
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
  onBatchSaveSets: (shuffleOptions: boolean) => void;
  onToast: (msg: string) => void;
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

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
  onBatchSaveSets,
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
  const [inlineEditQId, setInlineEditQId] = useState<string | null>(null);

  const [shuffleMcqOpts, setShuffleMcqOpts] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isAutoFitting, setIsAutoFitting] = useState(false);
  const [fitScale, setFitScale] = useState(0.45);
  const [zoomMul, setZoomMul] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [sheetHeight, setSheetHeight] = useState(A4_HEIGHT_PX);

  const actualMarks = calculatePaperMarks(paper);
  const marksDiff = actualMarks - paper.meta.maxMarks;
  const { layout, meta } = paper;
  const isHi = meta.language === 'hi';
  const headerStyle: HeaderStyle = layout.headerStyle || 'classic';
  const isWorksheet = Boolean(layout.worksheetMode);
  const lineStyle: WorksheetLineStyle = layout.worksheetLineStyle || 'single';
  const showOmrStrip = Boolean(layout.showOmrStrip);
  const showBlueprintSummary = Boolean(layout.showBlueprintSummary);
  const showWatermark = Boolean(layout.showWatermark);
  const showFooter = layout.showFooter !== false;
  const shortLines = layout.worksheetShortLines ?? 3;
  const longLines = layout.worksheetLongLines ?? 6;
  const effectiveScale = Math.min(1.4, fitScale * zoomMul);
  const hasManualBreak = paper.sections.some((s) => s.pageBreakBefore);
  const overflowsPage1 = !layout.twoUp && (sheetHeight > A4_HEIGHT_PX + 10 || hasManualBreak);
  const preflightIssues = runPreflightCheck(paper);

  // Hide main bottom navigation whenever any sheet OR question/section action dock is open
  useEffect(() => {
    onSheetToggle?.(
      showLayoutSheet ||
        Boolean(wordBankEditor) ||
        showPreflight ||
        showReorder ||
        showOmrModal ||
        Boolean(selectedQ) ||
        Boolean(selectedSecId)
    );
  }, [
    showLayoutSheet,
    wordBankEditor,
    showPreflight,
    showReorder,
    showOmrModal,
    selectedQ,
    selectedSecId,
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

  useEffect(() => {
    if (!sheetRef.current) return;
    const obs = new ResizeObserver(() => {
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.scrollHeight || A4_HEIGHT_PX);
      }
    });
    obs.observe(sheetRef.current);
    return () => obs.disconnect();
  }, [paper]);

  const clearSelection = () => {
    setSelectedQ(null);
    setSelectedSecId(null);
    setInlineEditQId(null);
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
        ? `"${sec.title}" will start on a new PDF page`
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
        s.id === sec.id ? { ...s, attemptAny: next > 0 ? next : undefined } : s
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
    const sections = paper.sections
      .map((sec) =>
        sec.id === secId
          ? { ...sec, questions: sec.questions.filter((q) => q.id !== qId) }
          : sec
      )
      .filter((sec) => sec.questions.length > 0 || paper.sections.length === 1);
    onChangePaper({ ...paper, sections });
    clearSelection();
    onToast('Question deleted (tap Undo to restore)');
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
    onChangePaper({
      ...paper,
      sections: paper.sections.filter((s) => s.id !== secId),
    });
    clearSelection();
    onToast('Section removed (tap Undo to restore)');
  };

  const handleAutoFit = async () => {
    if (!sheetRef.current || isAutoFitting || layout.twoUp) return;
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

    const waitPaint = () => new Promise((r) => setTimeout(r, 45));
    let low = 0;
    let high = tiers.length - 1;
    let best = 0;

    try {
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        onChangePaper({ ...paper, layout: { ...paper.layout, ...tiers[mid] } });
        await waitPaint();
        const h = sheetRef.current?.scrollHeight || A4_HEIGHT_PX;
        if (h <= A4_HEIGHT_PX + 4) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      onChangePaper({ ...paper, layout: { ...paper.layout, ...tiers[best] } });
      onToast(`Auto-Fit applied: ${tiers[best].fontSize}pt (maximized for 1 A4 page)`);
    } finally {
      setIsAutoFitting(false);
    }
  };

  const handleDualExportPDF = async () => {
    if (!sheetRef.current || isExporting) return;
    clearSelection();
    setShowLayoutSheet(false);
    setIsExporting(true);
    const prevKeyState = layout.showAnswerKey;
    const setPart = meta.setCode ? `_Set_${meta.setCode}` : '';
    const baseName = `${meta.className}_${meta.subject}_${meta.examName}${setPart}`;

    try {
      onToast('1/2 Saving Question Paper PDF...');
      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: false } });
      await new Promise((r) => setTimeout(r, 120));
      await exportSheetToPDF(sheetRef.current, baseName);

      onToast('2/2 Saving Teacher Answer Key PDF...');
      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: true } });
      await new Promise((r) => setTimeout(r, 120));
      await exportSheetToPDF(sheetRef.current, `${baseName}_AnswerKey`);

      onChangePaper({ ...paper, layout: { ...paper.layout, showAnswerKey: prevKeyState } });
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

  const getFileBaseName = () => {
    const setPart = meta.setCode ? `_Set_${meta.setCode}` : '';
    const suffix = layout.showAnswerKey
      ? '_AnswerKey'
      : isWorksheet
      ? '_Worksheet'
      : '';
    return `${meta.className}_${meta.subject}_${meta.examName}${setPart}${suffix}`;
  };

  const handleExportPDF = async () => {
    if (!sheetRef.current || isExporting) return;
    clearSelection();
    setIsExporting(true);
    onToast('Generating A4 PDF file...');

    try {
      const res = await exportSheetToPDF(sheetRef.current, getFileBaseName());
      onToast(`PDF saved: ${res.savedPath}`);
    } catch (err: any) {
      onToast(`PDF export failed: ${err?.message || 'Try again'}`);
    } finally {
      setIsExporting(false);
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

  // Resolve selected Question (with its global Q#)
  const activeSelection = selectedQ
    ? (() => {
        let gNum = 0;
        for (const sec of paper.sections) {
          for (let idx = 0; idx < sec.questions.length; idx++) {
            gNum += 1;
            if (sec.id === selectedQ.secId && sec.questions[idx].id === selectedQ.qId) {
              return { sec, q: sec.questions[idx], idx, globalNum: gNum };
            }
          }
        }
        return null;
      })()
    : null;

  // Resolve selected Section
  const activeSection = selectedSecId
    ? (() => {
        const idx = paper.sections.findIndex((s) => s.id === selectedSecId);
        return idx >= 0 ? { sec: paper.sections[idx], idx } : null;
      })()
    : null;

  const omrQuestionNumbers: number[] = [];
  if (showOmrStrip) {
    let qCounter = 0;
    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        qCounter += 1;
        if (q.type === 'mcq' || q.type === 'assertion') {
          omrQuestionNumbers.push(qCounter);
        }
      });
    });
  }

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
      <div className="my-2 flex justify-center">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="max-w-full border border-black bg-white"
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
    if (!isWorksheet || layout.showAnswerKey || headerStyle === 'cbse') return null;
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

  const renderHeader = (isDuplicate: boolean) => {
    if (headerStyle === 'cbse') {
      return (
        <div className="border-b-[1.4pt] border-black pb-2 mb-2.5">
          <div className="flex justify-between items-center text-[8.5pt] font-bold mb-1 gap-2">
            <span>{isWorksheet ? 'Name: ________________________' : 'Roll No.: ______________'}</span>
            {renderSetBadge()}
            <span>
              {isWorksheet
                ? 'Roll No.: _________'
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
                contentEditable={!isDuplicate}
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
            <div className="border-r border-black py-0.5 px-1">Class: {meta.className}</div>
            <div className="border-r border-black py-0.5 px-1">Subject: {meta.subject}</div>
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
            <div className="mt-1.5 italic" style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}>
              {meta.readingTimeNote && !layout.showAnswerKey && (
            <div
              className="mt-1.5 font-bold text-center"
              style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
            >
              {isHi ? READING_TIME_NOTES.hi : READING_TIME_NOTES.en}
            </div>
          )}
              <span className="font-bold not-italic">General Instructions: </span>
              {meta.instructions.join(' • ')}
            </div>
          )}
        </div>
      );
    }

    if (headerStyle === 'compact') {
      return (
        <div className="border-b-[1.2pt] border-black pb-1.5 mb-2">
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
            <span>Class: {meta.className}</span>
            <span>Sub: {meta.subject}</span>
            <span>Time: {meta.time}</span>
            <span>M.M.: {meta.maxMarks}</span>
          </div>
          {renderStudentStrip()}
        </div>
      );
    }

    return (
      <div className={`border-b-[1.3pt] border-black ${layout.compactHeader ? 'pb-1.5 mb-2' : 'pb-2.5 mb-3'}`}>
        <div className="flex items-center justify-center gap-3 text-center relative">
          {meta.logoBase64 && (
            <img src={meta.logoBase64} alt="Logo" className="w-11 h-11 object-contain shrink-0" />
          )}
          <div className="flex-1">
            <div
              contentEditable={!isDuplicate}
              suppressContentEditableWarning
              onBlur={(e) => updateMetaField('schoolName', e.currentTarget.textContent || '')}
              className="exam-editable font-extrabold uppercase"
              style={{ fontSize: `${layout.fontSize + 4.5}pt`, lineHeight: 1.15 }}
            >
              {meta.schoolName}
            </div>

            {meta.address && (
              <div
                contentEditable={!isDuplicate}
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
                contentEditable={!isDuplicate}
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
          <div className="text-left">Class: {meta.className}</div>
          <div className="text-center">Subject: {meta.subject}</div>
          <div className="text-right">
            M.M.: {meta.maxMarks} | Time: {meta.time}
          </div>
        </div>

        {renderStudentStrip()}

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

  const renderPaperCopy = (isDuplicate: boolean) => {
    let globalQNum = 0;

    return (
      <div
        style={{
          fontFamily: fontStack,
          fontSize: `${layout.fontSize}pt`,
          lineHeight: layout.lineHeight,
        }}
        className={`relative w-full overflow-hidden ${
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

        <div className="relative z-10">
          {renderHeader(isDuplicate)}

          {layout.showAnswerKey ? (
            <div className={layout.columns === 2 ? 'exam-two-col' : 'space-y-2'}>
              {paper.sections.map((sec) => (
                <div key={sec.id} className="mb-2.5">
                  <div className="font-bold uppercase border-b border-black pb-0.5 mb-1">
                    {sec.title}
                  </div>
                  <div className="space-y-1">
                    {sec.questions.map((q) => {
                      globalQNum += 1;
                      return (
                        <div key={q.id} className="q-block flex items-start gap-2">
                          <span className="font-bold shrink-0">Q{globalQNum}.</span>
                          <div className="flex-1">
                            <div>
                              {q.answer ? (
                                <MathText text={q.answer} />
                              ) : (
                                <span className="italic">(No answer saved)</span>
                              )}
                            </div>
                            {q.orText && (
                              <div className="mt-0.5 pl-2 border-l border-black">
                                <span className="font-bold mr-1">
                                  {isHi ? 'अथवा:' : 'OR:'}
                                </span>
                                {q.orAnswer ? (
                                  <MathText text={q.orAnswer} />
                                ) : (
                                  <span className="italic">(No OR answer saved)</span>
                                )}
                              </div>
                            )}
                          </div>
                          {layout.showMarksBadge && (
                            <span className="font-bold shrink-0">[{q.marks}]</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={layout.columns === 2 ? 'exam-two-col' : 'space-y-3'}>
              {paper.sections.map((sec, secIdx) => {
                const hasAttemptAny =
                  Boolean(sec.attemptAny) &&
                  sec.attemptAny! > 0 &&
                  sec.attemptAny! < sec.questions.length;
                const secMarks = calculateSectionMarks(sec);
                const hasWordBank = Boolean(sec.wordBank && sec.wordBank.length > 0);
                const isSecSelected = !isDuplicate && selectedSecId === sec.id;

                return (
                  <div
                    key={sec.id}
                    data-page-break={sec.pageBreakBefore && secIdx > 0 ? 'true' : undefined}
                    className={`mb-2.5 ${sec.pageBreakBefore && secIdx > 0 ? 'break-before-page' : ''}`}
                  >
                    {!isDuplicate && sec.pageBreakBefore && secIdx > 0 && (
                      <div className="no-print flex items-center gap-2 my-2">
                        <div className="flex-1 border-t-2 border-dashed border-sky-500" />
                        <span className="px-2 py-0.5 rounded-full bg-sky-500 text-white text-[8pt] font-bold">
                          Starts on Next Page in PDF
                        </span>
                        <div className="flex-1 border-t-2 border-dashed border-sky-500" />
                      </div>
                    )}

                    {/* Clean Section Header — Tap to open full-width Section Action Dock */}
                    <div
                      onClick={(e) => {
                        if (isDuplicate) return;
                        e.stopPropagation();
                        setSelectedQ(null);
                        setInlineEditQId(null);
                        setSelectedSecId(isSecSelected ? null : sec.id);
                      }}
                      className={`border-b border-black pb-0.5 mb-1.5 rounded-t transition-colors ${
                        !isDuplicate ? 'cursor-pointer' : ''
                      } ${isSecSelected ? 'bg-sky-50 ring-2 ring-sky-500 px-1.5 py-0.5' : ''}`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          contentEditable={!isDuplicate}
                          suppressContentEditableWarning
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) =>
                            updateSectionTitle(sec.id, e.currentTarget.textContent || '')
                          }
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
                              ? `किन्हीं ${sec.attemptAny} प्रश्नों के उत्तर दीजिए`
                              : `Attempt any ${sec.attemptAny}`}
                            {layout.showMarksBadge ? ` — ${secMarks} Marks` : ''})
                          </span>
                        )}
                      </div>
                      {sec.instruction && (
                        <div
                          contentEditable={!isDuplicate}
                          suppressContentEditableWarning
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) =>
                            updateSectionInstruction(sec.id, e.currentTarget.textContent || '')
                          }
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
                          if (isDuplicate) return;
                          e.stopPropagation();
                          openWordBankSheet(sec);
                        }}
                        className={`border border-black px-2.5 py-1.5 mb-2 text-center ${
                          !isDuplicate ? 'cursor-pointer hover:bg-slate-50' : ''
                        }`}
                        style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
                      >
                        <span className="font-bold uppercase mr-2">
                          {isHi ? 'संकेत बॉक्स:' : 'Help Box:'}
                        </span>
                        <span className="font-semibold">
                          {sec.wordBank!.join('   |   ')}
                        </span>
                      </div>
                    )}

                    <div className="space-y-2">
                      {sec.questions.map((q) => {
                        globalQNum += 1;
                        const isSelected =
                          !isDuplicate &&
                          selectedQ?.secId === sec.id &&
                          selectedQ?.qId === q.id;
                        const isInlineEditing = !isDuplicate && inlineEditQId === q.id;
                        const alignClass =
                          q.diagramAlign === 'left'
                            ? 'justify-start'
                            : q.diagramAlign === 'right'
                            ? 'justify-end'
                            : 'justify-center';
                        const hasSubParts = Boolean(q.subParts && q.subParts.length > 0);
                        const needsWorksheetLines =
                          isWorksheet &&
                          (q.type === 'short' || q.type === 'long' || q.type === 'passage');
                        const arOptions =
                          q.options && q.options.length > 0
                            ? q.options
                            : isHi
                            ? ASSERTION_OPTIONS_HI
                            : ASSERTION_OPTIONS_EN;

                        return (
                          <div
                            key={q.id}
                            onClick={(e) => {
                              if (isDuplicate) return;
                              e.stopPropagation();
                              if (isInlineEditing) return;
                              setSelectedSecId(null);
                              setSelectedQ(isSelected ? null : { secId: sec.id, qId: q.id });
                            }}
                            onDoubleClick={(e) => {
                              if (isDuplicate) return;
                              e.stopPropagation();
                              setSelectedSecId(null);
                              setSelectedQ({ secId: sec.id, qId: q.id });
                              setInlineEditQId(q.id);
                            }}
                            className={`q-block rounded transition-all ${
                              !isDuplicate ? 'cursor-pointer' : ''
                            } ${
                              isInlineEditing
                                ? 'ring-2 ring-emerald-500 bg-emerald-50/40 px-1.5 py-1'
                                : isSelected
                                ? 'ring-2 ring-sky-500 bg-sky-50/70 px-1.5 py-1'
                                : ''
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              <span className="font-bold shrink-0">Q{globalQNum}.</span>
                              <div className="flex-1 min-w-0">
                                {isInlineEditing ? (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="space-y-1.5"
                                  >
                                    <textarea
                                      autoFocus
                                      rows={Math.max(2, Math.ceil((q.text || '').length / 65))}
                                      value={q.text}
                                      onChange={(e) =>
                                        updateQuestionInline(sec.id, q.id, {
                                          text: e.target.value,
                                        })
                                      }
                                      className="w-full bg-white border border-emerald-500 rounded px-1.5 py-1 text-black focus:outline-none"
                                      style={{ fontSize: `${layout.fontSize}pt` }}
                                    />

                                    {q.type === 'assertion' && (
                                      <div className="space-y-1 pl-1">
                                        <input
                                          type="text"
                                          value={q.assertionText || ''}
                                          onChange={(e) =>
                                            updateQuestionInline(sec.id, q.id, {
                                              assertionText: e.target.value,
                                            })
                                          }
                                          placeholder="Assertion (A)"
                                          className="w-full bg-white border border-sky-400 rounded px-1.5 py-0.5"
                                        />
                                        <input
                                          type="text"
                                          value={q.reasonText || ''}
                                          onChange={(e) =>
                                            updateQuestionInline(sec.id, q.id, {
                                              reasonText: e.target.value,
                                            })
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
                                                updateQuestionInline(sec.id, q.id, {
                                                  options: nextOpts,
                                                });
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
                                              ({String.fromCharCode(105 + sIdx)})
                                            </span>
                                            <input
                                              type="text"
                                              value={sp}
                                              onChange={(e) => {
                                                const nextSubs = [...(q.subParts || [])];
                                                nextSubs[sIdx] = e.target.value;
                                                updateQuestionInline(sec.id, q.id, {
                                                  subParts: nextSubs,
                                                });
                                              }}
                                              className="w-full bg-white border border-sky-400 rounded px-1 py-0.5"
                                            />
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {q.orText !== undefined && (
                                      <div className="space-y-0.5">
                                        <div className="text-center font-bold">
                                          — {isHi ? 'अथवा' : 'OR'} —
                                        </div>
                                        <input
                                          type="text"
                                          value={q.orText}
                                          onChange={(e) =>
                                            updateQuestionInline(sec.id, q.id, {
                                              orText: e.target.value,
                                            })
                                          }
                                          className="w-full bg-white border border-pink-400 rounded px-1.5 py-0.5"
                                        />
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <>
                                    {q.text && (
                                      <div>
                                        <MathText text={q.text} />
                                        {q.type === 'tf' && (
                                          <span className="font-bold ml-2">[ True / False ]</span>
                                        )}
                                      </div>
                                    )}

                                    {q.type === 'passage' && q.passageText && (
                                      <div className="border border-black p-2 my-1.5">
                                        {q.passageTitle && (
                                          <div className="font-bold underline mb-0.5">
                                            {q.passageTitle}
                                          </div>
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

                                    {q.graphGrid && renderGraphSvg(q.graphGrid)}

                                    {q.figureBox && <FigureBoxView box={q.figureBox} />}

                                    {q.mathVisual && <MathVisualSvg visual={q.mathVisual} />}

                                    {q.table &&
                                      (q.table.headers.length > 0 || q.table.rows.length > 0) && (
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
                                                  <th
                                                    key={hIdx}
                                                    className="border border-black px-2 py-0.5 text-left font-bold"
                                                  >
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
                                                  <td
                                                    key={cIdx}
                                                    className="border border-black px-2 py-0.5"
                                                  >
                                                    <MathText text={cell} />
                                                  </td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      )}

                                    {q.codeBlock && (
                                      <pre
                                        className="border border-black px-2.5 py-1.5 my-1.5 font-mono whitespace-pre-wrap break-words leading-snug"
                                        style={{ fontSize: `${Math.max(8, layout.fontSize - 1)}pt` }}
                                      >
                                        {q.codeBlock}
                                      </pre>
                                    )}

                                    {q.diagram && (
                                      <div className={`flex ${alignClass} my-1.5`}>
                                        <img
                                          src={q.diagram}
                                          alt="Question Diagram"
                                          style={{ width: `${q.diagramWidth || 45}%` }}
                                          className="max-w-full object-contain"
                                        />
                                      </div>
                                    )}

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

                                    {hasSubParts && (
                                      <div className="mt-1 pl-3 space-y-1">
                                        {q.subParts!.map((sp, sIdx) => (
                                          <div key={sIdx}>
                                            <div className="flex items-start gap-1">
                                              <span className="font-semibold shrink-0">
                                                ({String.fromCharCode(105 + sIdx)})
                                              </span>
                                              <MathText text={sp} />
                                            </div>
                                            {needsWorksheetLines && renderWritingLines(2)}
                                          </div>
                                        ))}
                                      </div>
                                    )}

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
                                                  ({String.fromCharCode(105 + sIdx)})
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
                                  </>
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
                                      updateQuestionInline(sec.id, q.id, {
                                        marks: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="w-11 bg-white border border-emerald-500 rounded px-1 py-0.5 text-center font-bold shrink-0"
                                  />
                                ) : (
                                  <span className="font-bold shrink-0 pl-1">[{q.marks}]</span>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {!isDuplicate && (
                <div className="no-print pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      addSection();
                    }}
                    className="px-3.5 py-1.5 rounded-full border border-dashed border-sky-400 text-sky-700 text-[10pt] font-bold flex items-center gap-1"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" /> Add Section
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Compact Monochrome OMR Bubble Strip */}
          {showOmrStrip && !layout.showAnswerKey && omrQuestionNumbers.length > 0 && (
            <div className="mt-3 border-[1.2pt] border-black p-2">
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
                    <span className="font-bold w-6 shrink-0">Q{qNum}.</span>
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
          )}

          {/* Teacher Blueprint Summary Table */}
          {showBlueprintSummary && (
            <div className="mt-3 border-[1.2pt] border-black p-2">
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
                        <td className="border border-black px-1.5 py-0.5 font-semibold">
                          {sec.title}
                        </td>
                        <td className="border border-black px-1.5 py-0.5 text-center">
                          {attempted}
                        </td>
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
          )}

          {/* Monochrome Exam Footer */}
          {showFooter && !layout.showAnswerKey && (
            <div
              className="mt-3 pt-1.5 border-t border-black flex items-center justify-between font-bold"
              style={{ fontSize: `${Math.max(8, layout.fontSize - 1.5)}pt` }}
            >
              <span className="opacity-75">
                {meta.setCode ? `Set ${meta.setCode}` : ''}
              </span>
              <span className="tracking-wider">
                {isHi ? '*** शुभकामनाएँ ***' : '*** All The Best ***'}
              </span>
              <span>{overflowsPage1 ? 'P.T.O.' : ''}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 pb-44" onClick={clearSelection}>
      {/* Clean 2-Row Studio Toolbar (Zero Clutter, Large Tap Targets) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="no-print liquid-surface rounded-[26px] p-3 space-y-2.5"
      >
        {/* Row 1: Status + History + Primary Export PDF */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => marksDiff !== 0 && updateMetaField('maxMarks', actualMarks)}
              className={`btn-bouncy px-2.5 py-2 rounded-2xl text-xs font-extrabold flex items-center gap-1 border ${
                marksDiff === 0
                  ? 'bg-emerald-500/12 text-emerald-700 border-emerald-200'
                  : 'bg-amber-500/15 text-amber-800 border-amber-300'
              }`}
            >
              {marksDiff === 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              )}
              {actualMarks}/{meta.maxMarks}m
            </button>

            <button
              type="button"
              onClick={() => setShowPreflight(true)}
              title="Pre-Flight Check"
              className={`btn-bouncy p-2 rounded-2xl border ${
                preflightIssues.length === 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-amber-50 border-amber-300 text-amber-600'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo"
              className="btn-bouncy p-2 rounded-2xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo"
              className="btn-bouncy p-2 rounded-2xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportPDF}
            className="btn-bouncy px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-60 text-white text-xs font-extrabold shadow-md shadow-sky-200 flex items-center gap-1.5"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {isExporting ? 'Saving...' : 'Export PDF'}
          </button>
        </div>

        {/* Row 2: 4 Equal-Width Studio Tools (Zero Scrolling) */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !isWorksheet;
              updateLayout({ worksheetMode: next });
              onToast(next ? 'Worksheet Lines ON' : 'Worksheet Lines OFF');
            }}
            className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
              isWorksheet
                ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" /> Lines
          </button>

          <button
            type="button"
            onClick={() => updateLayout({ showAnswerKey: !layout.showAnswerKey })}
            className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
              layout.showAnswerKey
                ? 'bg-gradient-to-r from-amber-500 to-pink-500 text-white border-transparent shadow-sm'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" /> Key
          </button>

          <button
            type="button"
            onClick={() => setShowReorder(true)}
            className="btn-bouncy py-2 rounded-2xl bg-white text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1"
          >
            <ListOrdered className="w-3.5 h-3.5 text-sky-500" /> Order
          </button>

          <button
            type="button"
            onClick={() => setShowLayoutSheet(true)}
            className="btn-bouncy py-2 rounded-2xl bg-white text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-pink-500" /> Layout
          </button>
        </div>

        {/* Slim Zoom & Auto-Fit Row */}
        <div className="flex items-center justify-between pt-0.5 px-0.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0">
            {!layout.twoUp ? (
              <button
                type="button"
                disabled={isAutoFitting}
                onClick={handleAutoFit}
                className={`btn-bouncy px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1 ${
                  sheetHeight > A4_HEIGHT_PX + 10
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'bg-sky-500/12 text-sky-700 border border-sky-200'
                }`}
              >
                {isAutoFitting ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : sheetHeight > A4_HEIGHT_PX + 10 ? (
                  <Maximize2 className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {isAutoFitting
                  ? 'Fitting...'
                  : sheetHeight > A4_HEIGHT_PX + 10
                  ? 'Fix Spill (1P)'
                  : 'Max-Font Fit'}
              </button>
            ) : (
              <span className="truncate">2-Up Half-Page Mode Active</span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setZoomMul((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMul(1)}
              className="px-1.5 font-bold text-slate-700 text-xs"
            >
              {Math.round(zoomMul * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoomMul((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Scaled A4 Sheet Container */}
      <div
        ref={containerRef}
        className="w-full overflow-x-auto flex justify-center"
        style={{ height: `${Math.ceil(sheetHeight * effectiveScale) + 20}px` }}
      >
        <div
          id="print-root"
          className="relative"
          style={{
            width: `${A4_WIDTH_PX}px`,
            transform: `scale(${effectiveScale})`,
            transformOrigin: 'top center',
          }}
        >
          {sheetHeight > A4_HEIGHT_PX + 10 && !layout.twoUp && (
            <div
              className="no-print absolute left-0 right-0 z-20 pointer-events-none flex items-center"
              style={{ top: `${A4_HEIGHT_PX}px` }}
            >
              <div className="flex-1 border-t-2 border-dashed border-rose-500" />
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                PAGE 1 ENDS HERE (297mm)
              </span>
              <div className="flex-1 border-t-2 border-dashed border-rose-500" />
            </div>
          )}

          <div
            ref={sheetRef}
            className="exam-sheet shadow-2xl rounded-sm"
            style={{
              width: '210mm',
              minHeight: '297mm',
              padding: `${layout.marginMm}mm`,
            }}
          >
            {layout.twoUp ? (
              <div className="flex flex-col justify-between min-h-[280mm] gap-3">
                <div>{renderPaperCopy(false)}</div>

                <div className="flex items-center gap-2 py-1 select-none">
                  <span className="text-[10pt] font-bold">✂</span>
                  <div className="flex-1 border-t border-dashed border-black" />
                  <span className="text-[8pt] uppercase tracking-widest">Cut Here</span>
                  <div className="flex-1 border-t border-dashed border-black" />
                </div>

                <div>{renderPaperCopy(true)}</div>
              </div>
            ) : (
              renderPaperCopy(false)
            )}
          </div>
        </div>
      </div>

      {/* ===== FULL-WIDTH THUMB-FRIENDLY QUESTION ACTION DOCK (Zero Scrolling, Centered) ===== */}
      {activeSelection && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none"
        >
          <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
            {/* Header row: Q info + Up/Down + Close */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-extrabold shrink-0">
                  Q{activeSelection.globalNum}
                </span>
                <span className="text-xs font-bold text-slate-600 truncate">
                  {activeSelection.q.type.toUpperCase()} • {activeSelection.q.marks}m
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={activeSelection.idx === 0}
                  onClick={() => moveQuestion(activeSelection.sec.id, activeSelection.q.id, -1)}
                  className="btn-bouncy p-2 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
                  title="Move Up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeSelection.idx === activeSelection.sec.questions.length - 1}
                  onClick={() => moveQuestion(activeSelection.sec.id, activeSelection.q.id, 1)}
                  className="btn-bouncy p-2 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
                  title="Move Down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="btn-bouncy p-2 rounded-xl bg-slate-100 text-slate-600"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Row 1: Primary Actions (3 big equal buttons) */}
            <div className="grid grid-cols-3 gap-2">
              {inlineEditQId === activeSelection.q.id ? (
                <button
                  type="button"
                  onClick={() => setInlineEditQId(null)}
                  className="btn-bouncy py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" /> Done
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setInlineEditQId(activeSelection.q.id)}
                  className="btn-bouncy py-2.5 rounded-2xl bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Type className="w-4 h-4" /> Type Live
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  clearSelection();
                  onEditQuestion(sId, qObj);
                }}
                className="btn-bouncy py-2.5 rounded-2xl bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Edit3 className="w-4 h-4" /> Full Edit
              </button>

              <button
                type="button"
                onClick={() => deleteQuestion(activeSelection.sec.id, activeSelection.q.id)}
                className="btn-bouncy py-2.5 rounded-2xl bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>

            {/* Row 2: Secondary Actions (2 big equal buttons) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const sId = activeSelection.sec.id;
                  const qObj = activeSelection.q;
                  clearSelection();
                  onQuickDiagram(sId, qObj);
                }}
                className="btn-bouncy py-2 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-4 h-4 text-emerald-600" /> B&amp;W Diagram
              </button>

              <button
                type="button"
                onClick={() => {
                  onSaveToBank(activeSelection.q);
                  clearSelection();
                }}
                className="btn-bouncy py-2 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Bookmark className="w-4 h-4 text-amber-500" /> Save to Q-Bank
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== FULL-WIDTH THUMB-FRIENDLY SECTION ACTION DOCK ===== */}
      {activeSection && !activeSelection && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none"
        >
          <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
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
          className="no-print fixed inset-0 z-[60] bg-slate-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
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
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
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

      {/* Layout, Sets, OMR, Blueprint Summary & Worksheet Controls */}
      {showLayoutSheet && (
        <div
          onClick={() => setShowLayoutSheet(false)}
          className="no-print fixed inset-0 z-[60] bg-slate-900/30 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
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
                  Sets, OMR Strip, 4-Line Primary Rules &amp; Spacing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLayoutSheet(false)}
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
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

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500">Header Template</span>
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

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateLayout({ showBorder: !layout.showBorder })}
                  className={`btn-bouncy py-2 rounded-xl text-[11px] font-bold border ${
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
                  className={`btn-bouncy py-2 rounded-xl text-[11px] font-bold border ${
                    layout.compactHeader
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Compact
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ showWatermark: !showWatermark })}
                  className={`btn-bouncy py-2 rounded-xl text-[11px] font-bold border ${
                    showWatermark
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Watermark
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ showFooter: !showFooter })}
                  className={`btn-bouncy py-2 rounded-xl text-[11px] font-bold border ${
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

      <PreflightModal
        isOpen={showPreflight}
        issues={preflightIssues}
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

      <ReorderSheetModal
        isOpen={showReorder}
        paper={paper}
        onClose={() => setShowReorder(false)}
        onChangePaper={onChangePaper}
      />
    </div>
  );
};
