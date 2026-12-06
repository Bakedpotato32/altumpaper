import React, { useState } from 'react';
import {
  BookMarked,
  CheckSquare,
  Printer,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import {
  generateMarkingSchemeHtml,
  generateStudyNotesHtml,
} from '../lib/handoutsEngine';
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

  // Study Notes options
  const [notesSubtitle, setNotesSubtitle] = useState('Chapter Revision & Important Q&A');
  const [notesShowAnswers, setNotesShowAnswers] = useState(true);
  const [notesTheme, setNotesTheme] = useState<'vibrant' | 'ocean' | 'sunset'>('vibrant');

  // Marking Scheme options
  const [rubricSteps, setRubricSteps] = useState(true);
  const [rubricNotesCol, setRubricNotesCol] = useState(true);

  if (!isOpen) return null;

  const buildNotesHtml = () =>
    generateStudyNotesHtml(paper, {
      showAnswers: notesShowAnswers,
      subtitle: notesSubtitle,
      accentTheme: notesTheme,
    });

  const buildRubricHtml = () =>
    generateMarkingSchemeHtml(paper, {
      showStepBreakdown: rubricSteps,
      includeTeacherNotesCol: rubricNotesCol,
    });

  const handlePrint = () => {
    hapticSuccess();
    const html = tab === 'notes' ? buildNotesHtml() : buildRubricHtml();
    if (!printHtmlDocument(html)) onToast('Could not open print dialog.');
  };

  const handleShare = async () => {
    hapticTap();
    const isNotes = tab === 'notes';
    const html = isNotes ? buildNotesHtml() : buildRubricHtml();
    const prefix = isNotes ? 'StudyNotes' : 'MarkingScheme';
    const res = await shareViaNativeSheet({
      title: `${isNotes ? 'Study Notes' : 'Marking Scheme'} - ${paper.meta.className} ${paper.meta.subject}`,
      text: `${paper.meta.schoolName} • ${paper.meta.className} ${paper.meta.subject}`,
      filename: `${prefix}_${paper.meta.className}_${paper.meta.subject}.html`.replace(/\s+/g, '_'),
      content: html,
      mimeType: 'text/html',
    });
    if (res.shared) onToast(`Shared (${res.method})!`);
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[85] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
      >
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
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
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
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
              <Sparkles className="w-3.5 h-3.5" /> Colorful Notes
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

        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {tab === 'notes' ? (
            <>
              <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-sky-50 to-pink-50 border border-sky-200/80 text-xs font-bold text-slate-700">
                Exports a colorful, glassmorphic student revision handout—separate from your
                strictly monochrome exam paper.
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                  Handout Subtitle
                </label>
                <input
                  type="text"
                  value={notesSubtitle}
                  onChange={(e) => setNotesSubtitle(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">Color Palette</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'vibrant', label: 'Altum Mix', cls: 'from-emerald-500 via-sky-500 to-pink-500' },
                      { id: 'ocean', label: 'Ocean Mint', cls: 'from-sky-500 to-teal-500' },
                      { id: 'sunset', label: 'Berry Gold', cls: 'from-pink-500 to-amber-500' },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setNotesTheme(th.id);
                      }}
                      className={`btn-bouncy p-2 rounded-2xl border text-center space-y-1.5 ${
                        notesTheme === th.id
                          ? 'border-slate-900 ring-2 ring-slate-900/20 bg-white'
                          : 'border-slate-200 bg-white/70'
                      }`}
                    >
                      <div className={`h-3 rounded-full bg-gradient-to-r ${th.cls}`} />
                      <div className="text-[10.5px] font-extrabold text-slate-800">{th.label}</div>
                    </button>
                  ))}
                </div>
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
                    Turn OFF to print as a colorful student practice worksheet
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
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-start gap-2">
                <BookMarked className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <span>
                  Generates a crisp monochrome Teacher&apos;s Marking Scheme with step-wise value
                  points so you can grade answer scripts faster.
                </span>
              </div>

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

        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="btn-bouncy py-3 rounded-2xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4 text-sky-500" /> Share File
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {tab === 'notes' ? 'Print / PDF Notes' : 'Print Rubric'}
          </button>
        </div>
      </div>
    </div>
  );
};
