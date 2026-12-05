import React, { useEffect, useState } from 'react';
import { Plus, Shuffle, Sparkles, Trash2, X } from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { buildFillWordBankFromSection, shuffleArray } from '../lib/paperHelpers';
import type { QuestionSection } from '../lib/types';

interface HelpBoxModalProps {
  section: QuestionSection | null;
  onClose: () => void;
  onSaveWordBank: (sectionId: string, words: string[] | undefined) => void;
}

export const HelpBoxModal: React.FC<HelpBoxModalProps> = ({
  section,
  onClose,
  onSaveWordBank,
}) => {
  const [words, setWords] = useState<string[]>([]);
  const [newWord, setNewWord] = useState('');

  useEffect(() => {
    if (section) {
      setWords(Array.isArray(section.wordBank) ? [...section.wordBank] : []);
      setNewWord('');
    }
  }, [section]);

  if (!section) return null;

  const handleAddWords = () => {
    const parts = newWord
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    hapticTap();
    setWords((prev) => [...prev, ...parts]);
    setNewWord('');
  };

  const handleAutoExtract = () => {
    const extracted = buildFillWordBankFromSection(section);
    if (extracted.length === 0) return;
    hapticSuccess();
    setWords(extracted);
  };

  const handleShuffle = () => {
    if (words.length < 2) return;
    hapticTap();
    setWords((prev) => shuffleArray(prev));
  };

  const handleSave = () => {
    hapticSuccess();
    onSaveWordBank(section.id, words.length > 0 ? words : undefined);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[30px] p-4 space-y-3.5 animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900 truncate">
              Fill-in-the-Blanks Help Box
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              {section.title}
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

        {/* 1-Tap Auto-Generate & Shuffle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleAutoExtract}
            className="btn-bouncy py-2.5 px-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> Auto from Answers
          </button>
          <button
            type="button"
            disabled={words.length < 2}
            onClick={handleShuffle}
            className="btn-bouncy py-2.5 px-3 rounded-2xl bg-sky-50 border border-sky-200 disabled:opacity-40 text-sky-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5 text-sky-600" /> Shuffle Words
          </button>
        </div>

        {/* Add Word / Distractor */}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddWords();
              }
            }}
            placeholder="Add word or distractor (comma-separated)..."
            className="glass-input flex-1 rounded-2xl px-3 py-2 text-xs font-bold"
          />
          <button
            type="button"
            onClick={handleAddWords}
            className="btn-bouncy px-3.5 py-2 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>

        {/* Word Chips */}
        <div className="min-h-[64px] max-h-40 overflow-y-auto p-2.5 rounded-2xl bg-white/85 border border-slate-200/80 flex flex-wrap gap-1.5 content-start">
          {words.length === 0 ? (
            <span className="text-[11px] font-semibold text-slate-400 m-auto">
              No Help Box words yet — tap &quot;Auto from Answers&quot; or add words above.
            </span>
          ) : (
            words.map((w, idx) => (
              <span
                key={`${w}-${idx}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-bold"
              >
                {w}
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setWords((prev) => prev.filter((_, i) => i !== idx));
                  }}
                  className="text-white/70 hover:text-white ml-0.5"
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 pt-1">
          {words.length > 0 && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onSaveWordBank(section.id, undefined);
                onClose();
              }}
              className="btn-bouncy px-3.5 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-extrabold flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md"
          >
            Save Help Box ({words.length} Words)
          </button>
        </div>
      </div>
    </div>
  );
};
