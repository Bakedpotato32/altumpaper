import React, { useState } from 'react';
import {
  CheckSquare,
  Download,
  Loader2,
  Palette,
  Printer,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { useBackHandler } from '../hooks/useBackHandler';
import { useSheetSwipeDismiss } from '../hooks/useSheetSwipeDismiss';
import {
  generateMarkingSchemeHtml,
  generateStudyNotesHtml,
} from '../lib/handoutsEngine';
import { exportHtmlToPDF } from '../lib/pdfExport';
import { printHtmlDocument, shareViaNativeSheet } from '../lib/printablesEngine';
import type { ExamPaper } from '../lib/types';

interface HandoutsModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const HandoutsModal: React.FC<HandoutsModalProps> = ({
  isOpen,
  paper,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<'notes' | 'rubric'>('notes');
  const [colorMode, setColorMode] = useState<'colorful' | 'monochrome'>('colorful');
  const [notesTheme, setNotesTheme] = useState<'vibrant' | 'ocean' | 'sunset'>('vibrant');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Study Notes options
  const [notesSubtitle, setNotesSubtitle] = useState('Chapter Revision & Important Q&A');
  const [notesShowAnswers, setNotesShowAnswers] = useState(true);

  // Marking Scheme options
  const [rubricSteps, setRubricSteps] = useState(true);
  const [rubricNotesCol, setRubricNotesCol] = useState(true);

  const swipe = useSheetSwipeDismiss({
    onDismiss: onClose,
    threshold: 80,
  });

  useBackHandler(isOpen, onClose);

  if (!isOpen) return null;

  const buildNotesHtml = () =>
    generateStudyNotesHtml(paper, {
      showAnswers: notesShowAnswers,
      subtitle: notesSubtitle,
      accentTheme: colorMode === 'monochrome' ? 'monochrome' : notesTheme,
    });

  const buildRubricHtml = () =>
    generateMarkingSchemeHtml(paper, {
      showStepBreakdown: rubricSteps,
      includeTeacherNotesCol: rubricNotesCol,
      colorMode,
      accentTheme: notesTheme,
    });

  const getCurrentHtml = () => (tab === 'notes' ? buildNotesHtml() : buildRubricHtml());

  const getBaseFilename = () => {
    const prefix = tab === 'notes' ? 'StudyNotes' : 'MarkingScheme';
    const styleTag = colorMode === 'monochrome' ? 'BW' : 'Color';
    return `${prefix}_${styleTag}_${paper.meta.className}_${paper.meta.subject}`.replace(/s+/g, '_');
  };

  const handleSavePdf = async () => {
    if (isExportingPdf) return;
    hapticSuccess();
    setIsExportingPdf(true);
    try {
      const res = await exportHtmlToPDF(getCurrentHtml(), getBaseFilename());
      onToast(`Saved PDF: ${res.savedPath}`);
    } catch (err) {
      console.error(err);
      onToast('Could not generate PDF. Try Print instead.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    hapticSuccess();
    if (!printHtmlDocument(getCurrentHtml())) onToast('Could not open print dialog.');
  };

  const handleShare = async () => {
    hapticTap();
    const isNotes = tab === 'notes';
    const res = await shareViaNativeSheet({
      title: `${isNotes ? 'Study Notes' : 'Marking Scheme'} - ${paper.meta.className} ${paper.meta.subject}`,
      text: `${paper.meta.schoolName} • ${paper.meta.className} ${paper.meta.subject}`,
      filename: `${getBaseFilename()}.html`,
      content: getCurrentHtml(),
      mimeType: 'text/html',
    });
    if (res.shared) onToast(`Shared (${res.method})!`);
  };

  return (
    <div
      onClick={onClose}
      style={{
        ...swipe.backdropStyle,
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
      className="no-print fixed inset-0 z-[85] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4 animate-backdrop-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={swipe.sheetStyle}
        className={`glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden ${
          swipe.dragY === 0 && !swipe.isClosing ? 'animate-sheet-up' : ''
        }`}
      >
        <div
          {...swipe.handleProps}
          className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5 touch-none select-none"
        >
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 truncate">
                Study Notes &amp; Marking Scheme
              </h3>
              <p className="text-[11px] font-bold text-slate-500 truncate">
                {paper.meta.className} • {paper.meta.subject}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('notes');
              }}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                tab === 'notes' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Study Notes
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('rubric');
              }}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                tab === 'rubric' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" /> Marking Scheme
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {/* Colorful vs Monochrome Selector (works for BOTH Notes & Rubric) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-slate-500 ml-1 flex items-center gap-1">
              <Palette className="w-3.5 h-3.5" /> Print &amp; PDF Style
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setColorMode('colorful');
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                  colorMode === 'colorful'
                    ? 'bg-gradient-to-r from-emerald-500 via-sky-500 to-pink-500 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                ✨ Colorful
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setColorMode('monochrome');
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                  colorMode === 'monochrome'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                🖨️ Monochrome (B&amp;W)
              </button>
            </div>
          </div>

          {colorMode === 'colorful' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                Color Palette
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'vibrant',
                      label: 'Altum Mix',
                      grad: 'from-emerald-500 via-sky-500 to-pink-500',
                    },
                    {
                      id: 'ocean',
                      label: 'Ocean Mint',
                      grad: 'from-sky-600 to-teal-500',
                    },
                    {
                      id: 'sunset',
                      label: 'Berry Gold',
                      grad: 'from-pink-500 to-amber-500',
                    },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setNotesTheme(p.id);
                    }}
                    className={`btn-bouncy p-2 rounded-2xl border text-center space-y-1.5 ${
                      notesTheme === p.id
                        ? 'border-slate-900 bg-white shadow-sm'
                        : 'border-slate-200 bg-white/70'
                    }`}
                  >
                    <div className={`h-2.5 rounded-full bg-gradient-to-r ${p.grad}`} />
                    <div className="text-[11px] font-extrabold text-slate-800">{p.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'notes' ? (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                  Handout Subtitle
                </label>
                <input
                  type="text"
                  value={notesSubtitle}
                  onChange={(e) => setNotesSubtitle(e.target.value)}
                  className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-xs font-extrabold text-slate-800"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setNotesShowAnswers(!notesShowAnswers);
                }}
                className={`btn-bouncy w-full p-3 rounded-2xl border flex items-center justify-between text-left ${
                  notesShowAnswers
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Include Solved Answers</div>
                  <div className="text-[10.5px] opacity-75">
                    Turn OFF to export as a student practice worksheet
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    notesShowAnswers ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {notesShowAnswers ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setRubricSteps(!rubricSteps);
                }}
                className={`btn-bouncy w-full p-3 rounded-2xl border flex items-center justify-between text-left ${
                  rubricSteps
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Auto Step-Marks Breakdown</div>
                  <div className="text-[10.5px] opacity-75">
                    Splits multi-mark answers into bulleted value points with [marks]
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    rubricSteps ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {rubricSteps ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setRubricNotesCol(!rubricNotesCol);
                }}
                className={`btn-bouncy w-full p-3 rounded-2xl border flex items-center justify-between text-left ${
                  rubricNotesCol
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Examiner Note Column</div>
                  <div className="text-[10.5px] opacity-75">
                    Adds a blank margin column for teacher remarks during copy checking
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    rubricNotesCol ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {rubricNotesCol ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Footer Actions: Direct Save PDF + Print + Share */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 space-y-2">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleSavePdf}
            className="btn-bouncy w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Generating PDF...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Save {tab === 'notes' ? 'Study Notes' : 'Marking Scheme'} PDF (
                {colorMode === 'monochrome' ? 'B&W' : 'Color'})
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="btn-bouncy py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="btn-bouncy py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5 text-sky-500" /> Share File
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
