import React, { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { MatchPair, QuestionItem, QuestionType } from '../lib/types';
import { MathText } from './MathText';

interface QuestionEditorModalProps {
  question: QuestionItem | null;
  onClose: () => void;
  onSave: (updated: QuestionItem) => void;
  onOpenDiagramStudio: (current: QuestionItem) => void;
}

const TYPES: { id: QuestionType; label: string }[] = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' },
  { id: 'fill', label: 'Fill Blank' },
  { id: 'tf', label: 'True/False' },
  { id: 'match', label: 'Match' },
];

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  question,
  onClose,
  onSave,
  onOpenDiagramStudio,
}) => {
  const [draft, setDraft] = useState<QuestionItem | null>(question);

  useEffect(() => {
    setDraft(question ? JSON.parse(JSON.stringify(question)) : null);
  }, [question]);

  if (!draft) return null;

  const setType = (type: QuestionType) => {
    const next = { ...draft, type };
    if (type === 'mcq' && (!next.options || next.options.length === 0)) {
      next.options = ['Option 1', 'Option 2', 'Option 3', 'Option 4'];
    }
    if (type === 'match' && (!next.matchPairs || next.matchPairs.length === 0)) {
      next.matchPairs = [
        { left: 'Item 1', right: 'Match 1' },
        { left: 'Item 2', right: 'Match 2' },
      ];
    }
    setDraft(next);
  };

  const updateOption = (idx: number, val: string) => {
    const opts = [...(draft.options || [])];
    opts[idx] = val;
    setDraft({ ...draft, options: opts });
  };

  const updateSubPart = (idx: number, val: string) => {
    const subs = [...(draft.subParts || [])];
    subs[idx] = val;
    setDraft({ ...draft, subParts: subs });
  };

  const updateMatchPair = (idx: number, patch: Partial<MatchPair>) => {
    const pairs = [...(draft.matchPairs || [])];
    pairs[idx] = { ...pairs[idx], ...patch };
    setDraft({ ...draft, matchPairs: pairs });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-3">
      <div className="glass-card w-full max-w-lg rounded-3xl p-4 space-y-3 max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-800">Edit Question</h3>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-white/80 border border-slate-200 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type & Marks */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex gap-1 overflow-x-auto pb-0.5">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={`btn-bouncy shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                  draft.type === t.id
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-white/80 text-slate-600 border-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="w-20 shrink-0">
            <input
              type="number"
              step={0.5}
              min={0}
              value={draft.marks}
              onChange={(e) => setDraft({ ...draft, marks: Number(e.target.value) || 0 })}
              className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold text-center text-emerald-700"
              placeholder="Marks"
            />
          </div>
        </div>

        {/* Question Text + Live Math Preview */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-500">
            Question Text (use $...$ for Math, e.g. $\frac&#123;1&#125;&#123;2&#125;$)
          </label>
          <textarea
            rows={3}
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            className="glass-input w-full rounded-2xl p-3 text-xs font-medium text-slate-800"
          />
          {draft.text.includes('$') && (
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-black">
              <span className="text-[10px] font-bold text-sky-600 block mb-0.5">Math Preview:</span>
              <MathText text={draft.text} />
            </div>
          )}
        </div>

        {/* Diagram Attachment */}
        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/80 border border-slate-200/80">
          <div className="flex items-center gap-2.5">
            {draft.diagram ? (
              <img
                src={draft.diagram}
                alt="Diagram"
                className="w-12 h-12 object-contain rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ImageIcon className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-slate-700">
                {draft.diagram ? 'B&W Diagram Attached' : 'Add Textbook Diagram'}
              </div>
              <div className="text-[10px] text-slate-500">
                {draft.diagram
                  ? `Width ${draft.diagramWidth || 45}% • ${draft.diagramAlign || 'center'}`
                  : 'Crop & auto-clean book photo to B&W'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenDiagramStudio(draft)}
            className="btn-bouncy px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold"
          >
            {draft.diagram ? 'Edit' : 'Add'}
          </button>
        </div>

        {/* MCQ Options */}
        {draft.type === 'mcq' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-600">MCQ Options</label>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, options: [...(draft.options || []), ''] })
                }
                className="text-[11px] font-bold text-sky-600 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Option
              </button>
            </div>
            {(draft.options || []).map((opt, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-400 w-5">
                  ({String.fromCharCode(97 + idx)})
                </span>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => updateOption(idx, e.target.value)}
                  className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      options: (draft.options || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Match Pairs */}
        {draft.type === 'match' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-600">Match Columns (A ↔ B)</label>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    matchPairs: [...(draft.matchPairs || []), { left: '', right: '' }],
                  })
                }
                className="text-[11px] font-bold text-sky-600 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Row
              </button>
            </div>
            {(draft.matchPairs || []).map((pair, idx) => (
              <div key={idx} className="grid grid-cols-11 gap-1.5 items-center">
                <input
                  type="text"
                  value={pair.left}
                  onChange={(e) => updateMatchPair(idx, { left: e.target.value })}
                  placeholder="Column A"
                  className="col-span-5 glass-input rounded-xl px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={pair.right}
                  onChange={(e) => updateMatchPair(idx, { right: e.target.value })}
                  placeholder="Column B"
                  className="col-span-5 glass-input rounded-xl px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      matchPairs: (draft.matchPairs || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Sub-Parts */}
        {draft.type !== 'mcq' && draft.type !== 'match' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-600">Sub-Parts (Optional)</label>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, subParts: [...(draft.subParts || []), ''] })
                }
                className="text-[11px] font-bold text-sky-600 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Sub-Part
              </button>
            </div>
            {(draft.subParts || []).map((sp, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={sp}
                  onChange={(e) => updateSubPart(idx, e.target.value)}
                  className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      subParts: (draft.subParts || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Answer Key Field */}
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-slate-500">
            Teacher Answer Key (Hidden on Student Paper)
          </label>
          <input
            type="text"
            value={draft.answer || ''}
            onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
            placeholder="Correct answer or marking hint..."
            className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            onSave(draft);
            onClose();
          }}
          className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4" /> Save Changes
        </button>
      </div>
    </div>
  );
};
