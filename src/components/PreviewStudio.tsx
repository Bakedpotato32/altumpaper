import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Columns2,
  Edit3,
  FilePlus2,
  Image as ImageIcon,
  KeyRound,
  Plus,
  Printer,
  Scissors,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { calculatePaperMarks, triggerPrintPDF } from '../lib/storage';
import { ExamPaper, LayoutSettings, QuestionItem, QuestionSection } from '../lib/types';
import { MathText } from './MathText';

interface PreviewStudioProps {
  paper: ExamPaper;
  onChangePaper: (paper: ExamPaper) => void;
  onEditQuestion: (sectionId: string, question: QuestionItem) => void;
  onQuickDiagram: (sectionId: string, question: QuestionItem) => void;
  onToast: (msg: string) => void;
}

const A4_WIDTH_PX = 794; // 210mm at 96dpi

export const PreviewStudio: React.FC<PreviewStudioProps> = ({
  paper,
  onChangePaper,
  onEditQuestion,
  onQuickDiagram,
  onToast,
}) => {
  const [showControls, setShowControls] = useState(false);
  const [scale, setScale] = useState(0.45);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [sheetHeight, setSheetHeight] = useState(1123);

  const actualMarks = calculatePaperMarks(paper);
  const marksDiff = actualMarks - paper.meta.maxMarks;
  const { layout, meta } = paper;

  // Auto-fit A4 preview cleanly to phone screen width
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const avail = containerRef.current.clientWidth - 8;
      setScale(Math.min(1, Math.max(0.32, avail / A4_WIDTH_PX)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Keep wrapper height matched to scaled A4 height so scrolling feels native
  useEffect(() => {
    if (!sheetRef.current) return;
    const obs = new ResizeObserver(() => {
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.scrollHeight || 1123);
      }
    });
    obs.observe(sheetRef.current);
    return () => obs.disconnect();
  }, [paper]);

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

  const moveQuestion = (secId: string, idx: number, dir: -1 | 1) => {
    const sections = paper.sections.map((sec) => {
      if (sec.id !== secId) return sec;
      const target = idx + dir;
      if (target < 0 || target >= sec.questions.length) return sec;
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
    onToast('Question removed');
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
  };

  const handlePrint = async () => {
    const suffix = layout.showAnswerKey ? '_AnswerKey' : '';
    const jobName = `${meta.className}_${meta.subject}_${meta.examName}${suffix}`;
    try {
      await triggerPrintPDF(jobName, false);
    } catch {
      onToast('Print dialog could not open — check device print service.');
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

  const renderPaperCopy = (isDuplicate: boolean) => {
    let globalQNum = 0;

    return (
      <div
        style={{
          fontFamily: fontStack,
          fontSize: `${layout.fontSize}pt`,
          lineHeight: layout.lineHeight,
        }}
        className={`w-full ${layout.showBorder ? 'border-[1.4pt] border-black p-[4mm]' : ''}`}
      >
        {/* Header Block */}
        <div
          className={`border-b-[1.3pt] border-black ${
            layout.compactHeader ? 'pb-1.5 mb-2' : 'pb-2.5 mb-3'
          }`}
        >
          <div className="flex items-center justify-center gap-3 text-center">
            {meta.logoBase64 && (
              <img
                src={meta.logoBase64}
                alt="Logo"
                className="w-11 h-11 object-contain shrink-0"
              />
            )}
            <div className="flex-1">
              <div
                contentEditable={!isDuplicate}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('schoolName', e.currentTarget.textContent || '')}
                className="exam-editable font-extrabold tracking-wide uppercase"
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

              <div className="flex items-center justify-center gap-2 mt-0.5 font-bold">
                <span
                  contentEditable={!isDuplicate}
                  suppressContentEditableWarning
                  onBlur={(e) => updateMetaField('examName', e.currentTarget.textContent || '')}
                  className="exam-editable uppercase"
                  style={{ fontSize: `${layout.fontSize + 1}pt` }}
                >
                  {meta.examName}
                </span>
                {meta.session && (
                  <span style={{ fontSize: `${layout.fontSize}pt` }}>
                    ({meta.session})
                  </span>
                )}
                {layout.showAnswerKey && (
                  <span className="px-2 py-0.5 border border-black font-extrabold uppercase text-[9pt]">
                    ANSWER KEY
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Metadata Strip */}
          <div
            className="grid grid-cols-3 gap-2 border-t border-black mt-2 pt-1.5 font-bold"
            style={{ fontSize: `${Math.max(8.5, layout.fontSize - 0.5)}pt` }}
          >
            <div className="text-left">
              Class:{' '}
              <span
                contentEditable={!isDuplicate}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('className', e.currentTarget.textContent || '')}
                className="exam-editable font-semibold"
              >
                {meta.className}
              </span>
            </div>
            <div className="text-center">
              Subject:{' '}
              <span
                contentEditable={!isDuplicate}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('subject', e.currentTarget.textContent || '')}
                className="exam-editable font-semibold"
              >
                {meta.subject}
              </span>
            </div>
            <div className="text-right">
              M.M.:{' '}
              <span className="font-bold">{meta.maxMarks}</span>
              {' | '}Time:{' '}
              <span
                contentEditable={!isDuplicate}
                suppressContentEditableWarning
                onBlur={(e) => updateMetaField('time', e.currentTarget.textContent || '')}
                className="exam-editable font-semibold"
              >
                {meta.time}
              </span>
            </div>
          </div>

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

        {/* Questions or Answer Key Body */}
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
                          {q.answer ? (
                            <MathText text={q.answer} />
                          ) : (
                            <span className="italic">(No answer saved — tap question in Paper View to add)</span>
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
            {paper.sections.map((sec) => (
              <div key={sec.id} className="mb-2.5">
                {/* Section Header */}
                <div className="flex items-center justify-between border-b border-black pb-0.5 mb-1.5">
                  <div>
                    <div
                      contentEditable={!isDuplicate}
                      suppressContentEditableWarning
                      onBlur={(e) => updateSectionTitle(sec.id, e.currentTarget.textContent || '')}
                      className="exam-editable font-bold uppercase"
                    >
                      {sec.title}
                    </div>
                    {sec.instruction && (
                      <div
                        contentEditable={!isDuplicate}
                        suppressContentEditableWarning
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

                  {!isDuplicate && (
                    <div className="no-print flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => addQuestionToSection(sec.id)}
                        className="px-2 py-0.5 rounded bg-sky-100 text-sky-700 text-[9pt] font-bold flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> Q
                      </button>
                      {paper.sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteSection(sec.id)}
                          className="p-1 rounded bg-rose-100 text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Questions List */}
                <div className="space-y-2">
                  {sec.questions.map((q, qIdx) => {
                    globalQNum += 1;
                    const alignClass =
                      q.diagramAlign === 'left'
                        ? 'justify-start'
                        : q.diagramAlign === 'right'
                        ? 'justify-end'
                        : 'justify-center';

                    return (
                      <div key={q.id} className="q-block group relative">
                        <div className="flex items-start gap-1.5">
                          <span className="font-bold shrink-0">Q{globalQNum}.</span>
                          <div
                            onClick={() => !isDuplicate && onEditQuestion(sec.id, q)}
                            className={`flex-1 min-w-0 ${!isDuplicate ? 'cursor-pointer hover:bg-sky-50/70 rounded px-0.5 transition-colors' : ''}`}
                          >
                            <div>
                              <MathText text={q.text} />
                              {q.type === 'tf' && (
                                <span className="font-bold ml-2">[ True / False ]</span>
                              )}
                            </div>

                            {/* Attached B&W Diagram */}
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

                            {/* MCQ Options */}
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

                            {/* Sub-parts */}
                            {q.subParts && q.subParts.length > 0 && (
                              <div className="mt-1 pl-3 space-y-0.5">
                                {q.subParts.map((sp, sIdx) => (
                                  <div key={sIdx} className="flex items-start gap-1">
                                    <span className="font-semibold shrink-0">
                                      ({String.fromCharCode(105 + sIdx)})
                                    </span>
                                    <MathText text={sp} />
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Match the Following Table */}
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
                          </div>

                          {/* Marks Badge */}
                          {layout.showMarksBadge && (
                            <span className="font-bold shrink-0 pl-1">[{q.marks}]</span>
                          )}
                        </div>

                        {/* Quick Floating Edit Bar (Hidden when printing) */}
                        {!isDuplicate && (
                          <div className="no-print flex items-center justify-end gap-1 mt-1 opacity-85">
                            <button
                              type="button"
                              onClick={() => onEditQuestion(sec.id, q)}
                              className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[8.5pt] font-bold flex items-center gap-0.5"
                            >
                              <Edit3 className="w-2.5 h-2.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickDiagram(sec.id, q)}
                              className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[8.5pt] font-bold flex items-center gap-0.5"
                            >
                              <ImageIcon className="w-2.5 h-2.5" /> {q.diagram ? 'Img' : '+Img'}
                            </button>
                            <button
                              type="button"
                              onClick={() => moveQuestion(sec.id, qIdx, -1)}
                              disabled={qIdx === 0}
                              className="p-0.5 rounded bg-slate-100 text-slate-600 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveQuestion(sec.id, qIdx, 1)}
                              disabled={qIdx === sec.questions.length - 1}
                              className="p-0.5 rounded bg-slate-100 text-slate-600 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteQuestion(sec.id, q.id)}
                              className="p-0.5 rounded bg-rose-100 text-rose-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {!isDuplicate && (
              <div className="no-print pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={addSection}
                  className="px-3 py-1 rounded-full border border-dashed border-sky-400 text-sky-700 text-[9.5pt] font-bold flex items-center gap-1"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> Add Section
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 pb-28">
      {/* Studio Top Bar (Hidden when printing) */}
      <div className="no-print glass-card rounded-3xl p-3 space-y-2.5 animate-pop-in">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {/* Live Marks Counter */}
          <button
            type="button"
            onClick={() =>
              marksDiff !== 0 && updateMetaField('maxMarks', actualMarks)
            }
            className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 border ${
              marksDiff === 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
          >
            {marksDiff === 0 ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            )}
            Marks: {actualMarks} / {meta.maxMarks}
            {marksDiff !== 0 && (
              <span className="text-[10px] underline ml-0.5">Sync</span>
            )}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateLayout({ showAnswerKey: !layout.showAnswerKey })}
              className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 border ${
                layout.showAnswerKey
                  ? 'bg-gradient-to-r from-amber-500 to-pink-500 text-white border-transparent shadow-sm'
                  : 'bg-white/85 text-slate-700 border-slate-200'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {layout.showAnswerKey ? 'Answer Key' : 'Key'}
            </button>

            <button
              type="button"
              onClick={() => setShowControls(!showControls)}
              className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 border ${
                showControls
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'bg-white/85 text-slate-700 border-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Layout
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="btn-bouncy px-3.5 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md shadow-sky-200 flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Collapsible Zero-Whitespace Layout Controls */}
        {showControls && (
          <div className="pt-2.5 border-t border-slate-200/70 space-y-3 animate-slide-up">
            {/* Quick Mode Pills */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => updateLayout({ twoUp: !layout.twoUp })}
                className={`btn-bouncy py-2 px-2 rounded-2xl text-[11px] font-bold flex items-center justify-center gap-1 border ${
                  layout.twoUp
                    ? 'bg-gradient-to-r from-pink-500 to-amber-500 text-white border-transparent shadow-sm'
                    : 'bg-white/85 text-slate-700 border-slate-200'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" /> 2-Up Half-Page
              </button>

              <button
                type="button"
                onClick={() => updateLayout({ columns: layout.columns === 1 ? 2 : 1 })}
                className={`btn-bouncy py-2 px-2 rounded-2xl text-[11px] font-bold flex items-center justify-center gap-1 border ${
                  layout.columns === 2
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-white/85 text-slate-700 border-slate-200'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" /> {layout.columns}-Column
              </button>

              <button
                type="button"
                onClick={() =>
                  updateLayout({ fontFamily: layout.fontFamily === 'sans' ? 'serif' : 'sans' })
                }
                className="btn-bouncy py-2 px-2 rounded-2xl text-[11px] font-bold bg-white/85 text-slate-700 border border-slate-200"
              >
                Font: {layout.fontFamily === 'sans' ? 'Clean' : 'Serif'}
              </button>
            </div>

            {/* Sliders */}
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <div className="flex justify-between text-[10px] font-bold text-slate-600">
                  <span>Size</span>
                  <span>{layout.fontSize}pt</span>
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
                <div className="flex justify-between text-[10px] font-bold text-slate-600">
                  <span>Spacing</span>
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
                <div className="flex justify-between text-[10px] font-bold text-slate-600">
                  <span>Margin</span>
                  <span>{layout.marginMm}mm</span>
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

            {/* MCQ Packing + Toggles */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-500 mr-1">MCQ Grid:</span>
                {([1, 2, 4] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => updateLayout({ mcqColumns: cols })}
                    className={`btn-bouncy px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
                      layout.mcqColumns === cols
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {cols} Col
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateLayout({ showBorder: !layout.showBorder })}
                  className={`btn-bouncy px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
                    layout.showBorder
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Border
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ compactHeader: !layout.compactHeader })}
                  className={`btn-bouncy px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
                    layout.compactHeader
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Compact
                </button>
              </div>
            </div>
          </div>
        )}

        <p className="text-[10px] text-slate-500 text-center">
          Tip: Tap any school header to type directly, or tap any question to edit math &amp; B&amp;W diagrams.
        </p>
      </div>

      {/* Responsive Scaled A4 Sheet Container */}
      <div
        ref={containerRef}
        className="w-full flex justify-center overflow-hidden"
        style={{ height: `${Math.ceil(sheetHeight * scale) + 16}px` }}
      >
        <div
          id="print-root"
          style={{
            width: `${A4_WIDTH_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
          }}
        >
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
    </div>
  );
};
