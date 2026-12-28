import React from 'react';
import { ArrowDown, ArrowUp, Check, ListOrdered, Trash2, X } from 'lucide-react';
import { formatSectionBreakdownChip } from '../lib/paperHelpers';
import { ExamPaper } from '../lib/types';

interface ReorderSheetModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  onClose: () => void;
  onChangePaper: (paper: ExamPaper) => void;
}

export const ReorderSheetModal: React.FC<ReorderSheetModalProps> = ({
  isOpen,
  paper,
  onClose,
  onChangePaper,
}) => {
  if (!isOpen) return null;

  const moveWithinSection = (secId: string, idx: number, dir: -1 | 1) => {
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

  const moveAcrossSection = (fromSecId: string, qId: string, toSecId: string) => {
    if (fromSecId === toSecId) return;
    let movedQ: any = null;
    const stripped = paper.sections.map((sec) => {
      if (sec.id !== fromSecId) return sec;
      const found = sec.questions.find((q) => q.id === qId);
      if (found) movedQ = found;
      return { ...sec, questions: sec.questions.filter((q) => q.id !== qId) };
    });
    if (!movedQ) return;
    const updated = stripped
      .map((sec) =>
        sec.id === toSecId ? { ...sec, questions: [...sec.questions, movedQ] } : sec
      )
      .filter((sec) => sec.questions.length > 0 || stripped.length === 1);
    onChangePaper({ ...paper, sections: updated });
  };

  const updateQuestionMarks = (secId: string, qId: string, marks: number) => {
    const sections = paper.sections.map((sec) =>
      sec.id === secId
        ? {
            ...sec,
            questions: sec.questions.map((q) =>
              q.id === qId ? { ...q, marks: Math.max(0, marks) } : q
            ),
          }
        : sec
    );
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
  };

  let qNum = 0;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[30px] p-4 space-y-3 max-h-[88vh] flex flex-col animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow-sm">
              <ListOrdered className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Quick Reorder &amp; Marks</h3>
              <p className="text-[11px] text-slate-500">
                Move questions across sections or bulk-edit marks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
          {paper.sections.map((sec) => (
            <div
              key={sec.id}
              className="rounded-2xl bg-white/85 border border-slate-200/80 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="text-[11px] font-extrabold uppercase text-sky-700 truncate">
                  {sec.title}
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                  {formatSectionBreakdownChip(sec)}
                </span>
              </div>

              <div className="space-y-1.5">
                {sec.questions.map((q, idx) => {
                  qNum += 1;
                  return (
                    <div
                      key={q.id}
                      className="p-2 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-800 line-clamp-2 flex-1">
                          <span className="font-extrabold text-slate-900 mr-1">Q{qNum}.</span>
                          {q.text || q.assertionText || q.passageTitle || '(Question)'}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            step={0.5}
                            min={0}
                            value={q.marks}
                            onChange={(e) =>
                              updateQuestionMarks(sec.id, q.id, Number(e.target.value) || 0)
                            }
                            className="glass-input w-12 rounded-lg px-1 py-0.5 text-[11px] font-extrabold text-center text-emerald-700"
                          />
                          <span className="text-[10px] text-slate-400">m</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        {paper.sections.length > 1 ? (
                          <select
                            value={sec.id}
                            onChange={(e) => moveAcrossSection(sec.id, q.id, e.target.value)}
                            className="glass-input rounded-lg px-2 py-1 text-[10px] font-bold text-slate-600 max-w-[165px]"
                          >
                            {paper.sections.map((targetSec) => (
                              <option key={targetSec.id} value={targetSec.id}>
                                → {targetSec.title}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[10px] uppercase font-bold text-slate-400 px-1">
                            {q.type}
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveWithinSection(sec.id, idx, -1)}
                            className="btn-bouncy p-1 rounded-lg bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sec.questions.length - 1}
                            onClick={() => moveWithinSection(sec.id, idx, 1)}
                            className="btn-bouncy p-1 rounded-lg bg-white border border-slate-200 text-slate-700 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteQuestion(sec.id, q.id)}
                            className="btn-bouncy p-1 rounded-lg bg-rose-50 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-bouncy w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4" /> Done
        </button>
      </div>
    </div>
  );
};
