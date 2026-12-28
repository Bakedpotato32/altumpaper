import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck, Wand2, Wrench, X } from 'lucide-react';
import { PreflightIssue } from '../lib/preflight';
import { QuestionItem } from '../lib/types';

interface PreflightModalProps {
  isOpen: boolean;
  issues: PreflightIssue[];
  canFixAll?: boolean;
  onFixAll?: () => void;
  onClose: () => void;
  onSyncMarks: () => void;
  onEditQuestion: (sectionId: string, question: QuestionItem) => void;
  onExportAnyway: () => void;
}

export const PreflightModal: React.FC<PreflightModalProps> = ({
  isOpen,
  issues,
  canFixAll = false,
  onFixAll,
  onClose,
  onSyncMarks,
  onEditQuestion,
  onExportAnyway,
}) => {
  if (!isOpen) return null;

  const errorCount = issues.filter((i) => i.severity === 'error').length;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[30px] p-4 space-y-3.5 max-h-[85vh] overflow-y-auto animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl text-white flex items-center justify-center shadow-sm ${
                issues.length === 0
                  ? 'bg-emerald-500'
                  : errorCount > 0
                  ? 'bg-rose-500'
                  : 'bg-amber-500'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Pre-Flight Paper Check</h3>
              <p className="text-[11px] text-slate-500">
                {issues.length === 0
                  ? 'Zero issues found — ready to print!'
                  : `${issues.length} item(s) flagged before export`}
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

        {issues.length === 0 ? (
          <div className="p-6 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-center space-y-1.5">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <div className="text-sm font-extrabold text-emerald-900">All Checks Passed!</div>
            <p className="text-xs text-emerald-700">
              Total marks match, no blank or duplicate questions, all MCQs have 4 options, and every answer key entry is filled.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className={`p-3 rounded-2xl border flex items-start justify-between gap-2 ${
                  issue.severity === 'error'
                    ? 'bg-rose-50/85 border-rose-200'
                    : 'bg-amber-50/85 border-amber-200'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      issue.severity === 'error' ? 'text-rose-500' : 'text-amber-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900">{issue.title}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5 break-words">
                      {issue.detail}
                    </div>
                  </div>
                </div>

                {issue.actionType === 'syncMarks' && (
                  <button
                    type="button"
                    onClick={() => {
                      onSyncMarks();
                    }}
                    className="btn-bouncy shrink-0 px-2.5 py-1.5 rounded-xl bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Wrench className="w-3 h-3" /> Sync
                  </button>
                )}

                {issue.actionType === 'editQuestion' && issue.sectionId && issue.question && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditQuestion(issue.sectionId!, issue.question!);
                    }}
                    className="btn-bouncy shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold"
                  >
                    Fix
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {canFixAll && onFixAll && (
          <button
            type="button"
            onClick={onFixAll}
            className="btn-bouncy w-full py-2.5 px-4 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
          >
            <Wand2 className="w-4 h-4 text-emerald-400" />
            <span>Fix All Issues</span>
          </button>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-slate-100 text-slate-700 font-bold text-xs"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onExportAnyway();
            }}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-xs shadow-md"
          >
            {issues.length === 0 ? 'Export A4 PDF Now' : 'Export PDF Anyway'}
          </button>
        </div>
      </div>
    </div>
  );
};
