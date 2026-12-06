import React, { useMemo } from 'react';
import { Check, CheckCircle2, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  findDuplicateGroupsInBank,
  mergeDuplicateGroupInBank,
} from '../lib/chapterBank';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import type { BankQuestion } from '../lib/types';

interface DuplicateCleanerModalProps {
  isOpen: boolean;
  questionBank: BankQuestion[];
  onClose: () => void;
  onReplaceBank: (nextBank: BankQuestion[], msg: string) => void;
}

export const DuplicateCleanerModal: React.FC<DuplicateCleanerModalProps> = ({
  isOpen,
  questionBank,
  onClose,
  onReplaceBank,
}) => {
  const groups = useMemo(
    () => findDuplicateGroupsInBank(questionBank),
    [questionBank]
  );

  const totalExtra = useMemo(
    () => groups.reduce((sum, g) => sum + (g.items.length - 1), 0),
    [groups]
  );

  if (!isOpen) return null;

  const handleKeepOne = (keepId: string, allIds: string[]) => {
    hapticSuccess();
    const removeIds = allIds.filter((id) => id !== keepId);
    const next = mergeDuplicateGroupInBank(questionBank, keepId, removeIds);
    onReplaceBank(next, `Merged ${removeIds.length} duplicate(s) & kept best version!`);
  };

  const handleAutoCleanAll = () => {
    if (groups.length === 0) return;
    hapticSuccess();
    let current = questionBank;
    let removedTotal = 0;

    groups.forEach((grp) => {
      // Pick the richest entry: starred > has answer > longest text
      const sorted = [...grp.items].sort((a, b) => {
        const scoreA =
          (a.starred ? 10 : 0) +
          (a.question.answer?.trim() ? 5 : 0) +
          (a.question.diagram || a.question.mathVisual ? 4 : 0) +
          (a.question.text?.length || 0) * 0.01;
        const scoreB =
          (b.starred ? 10 : 0) +
          (b.question.answer?.trim() ? 5 : 0) +
          (b.question.diagram || b.question.mathVisual ? 4 : 0) +
          (b.question.text?.length || 0) * 0.01;
        return scoreB - scoreA;
      });
      const keepId = sorted[0].id;
      const removeIds = sorted.slice(1).map((x) => x.id);
      removedTotal += removeIds.length;
      current = mergeDuplicateGroupInBank(current, keepId, removeIds);
    });

    onReplaceBank(current, `Cleaned ${removedTotal} duplicate question(s) across ${groups.length} group(s)!`);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[85] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
      >
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 truncate">
                Smart Duplicate Cleaner
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                {groups.length > 0
                  ? `Found ${totalExtra} duplicate copy(ies) in ${groups.length} group(s)`
                  : 'Your Book Bank is spotless — zero duplicates found'}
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
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {groups.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="text-sm font-extrabold text-slate-900">All Clean!</div>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                No near-identical or repeated questions were found across your digitized books.
              </p>
            </div>
          ) : (
            groups.map((grp) => {
              const allIds = grp.items.map((x) => x.id);
              return (
                <div
                  key={grp.key}
                  className="p-3 rounded-2xl bg-white/95 border border-slate-200/90 space-y-2 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-extrabold text-slate-700 truncate">
                      {grp.className} • {grp.subject}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0">
                      {grp.items.length} copies • {grp.similarity}% match
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {grp.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="text-[10px] font-extrabold text-sky-700 truncate">
                              {item.chapter || 'General'}
                            </span>
                            {item.starred && (
                              <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
                            )}
                            {item.question.answer?.trim() && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                                Has Ans
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              hapticTap();
                              handleKeepOne(item.id, allIds);
                            }}
                            className="btn-bouncy shrink-0 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-extrabold flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Keep This
                          </button>
                        </div>
                        <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                          {item.question.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            Close
          </button>
          {groups.length > 0 && (
            <button
              type="button"
              onClick={handleAutoCleanAll}
              className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> Auto-Merge All ({totalExtra} Duplicates)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
