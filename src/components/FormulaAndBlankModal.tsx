import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sigma, Sparkles, Wand2, X } from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import type { QuestionItem } from '../lib/types';
import { MathText } from './MathText';

interface FormulaAndBlankModalProps {
  isOpen: boolean;
  question: QuestionItem | null;
  sectionId: string | null;
  initialTab?: 'formula' | 'blank';
  onClose: () => void;
  onSaveQuestion: (sectionId: string, questionId: string, patch: Partial<QuestionItem>) => void;
  onAppendWordBank?: (sectionId: string, words: string[]) => void;
  onToast: (msg: string) => void;
}

const FORMULA_GROUPS: Record<string, { label: string; insert: string }[]> = {
  Chem: [
    { label: 'H₂O', insert: '$H_2O$' },
    { label: 'CO₂', insert: '$CO_2$' },
    { label: 'O₂', insert: '$O_2$' },
    { label: 'H₂SO₄', insert: '$H_2SO_4$' },
    { label: 'HCl', insert: '$HCl$' },
    { label: 'NaOH', insert: '$NaOH$' },
    { label: 'C₆H₁₂O₆', insert: '$C_6H_{12}O_6$' },
    { label: '→', insert: '$\\rightarrow$' },
    { label: '⇌', insert: '$\\rightleftharpoons$' },
    { label: 'Δ Heat', insert: '$\\xrightarrow{\\Delta}$' },
    { label: '↑ Gas', insert: '$\\uparrow$' },
    { label: '↓ Ppt', insert: '$\\downarrow$' },
  ],
  Physics: [
    { label: 'Ω', insert: '$\\Omega$' },
    { label: '°C', insert: '°C' },
    { label: 'λ', insert: '$\\lambda$' },
    { label: 'μ', insert: '$\\mu$' },
    { label: '×10⁸', insert: '$\\times 10^8$' },
    { label: 'm/s²', insert: '$m/s^2$' },
    { label: 'V=IR', insert: '$V = IR$' },
    { label: 'F=ma', insert: '$F = ma$' },
    { label: '1/f', insert: '$\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$' },
  ],
  Maths: [
    { label: 'a/b', insert: '$\\frac{a}{b}$' },
    { label: '√x', insert: '$\\sqrt{x}$' },
    { label: 'x²', insert: '$x^2$' },
    { label: 'π', insert: '$\\pi$' },
    { label: 'θ', insert: '$\\theta$' },
    { label: '∠', insert: '$\\angle$' },
    { label: '△', insert: '$\\triangle$' },
    { label: '≤', insert: '$\\le$' },
    { label: '≥', insert: '$\\ge$' },
    { label: '≠', insert: '$\\neq$' },
    { label: '±', insert: '$\\pm$' },
    { label: '°', insert: '$^\\circ$' },
  ],
  'IT 402': [
    { label: '=SUM()', insert: '=SUM(A1:A5)' },
    { label: '=AVERAGE()', insert: '=AVERAGE(A1:A5)' },
    { label: '=MAX()', insert: '=MAX(A1:A5)' },
    { label: '=MIN()', insert: '=MIN(A1:A5)' },
    { label: '=IF()', insert: '=IF(A1>=33, "Pass", "Fail")' },
    { label: 'SELECT', insert: 'SELECT * FROM Students WHERE ' },
    { label: 'INSERT', insert: 'INSERT INTO Students VALUES ();' },
    { label: 'UPDATE', insert: 'UPDATE Students SET  WHERE ;' },
  ],
};

export const FormulaAndBlankModal: React.FC<FormulaAndBlankModalProps> = ({
  isOpen,
  question,
  sectionId,
  initialTab = 'formula',
  onClose,
  onSaveQuestion,
  onAppendWordBank,
  onToast,
}) => {
  const [tab, setTab] = useState<'formula' | 'blank'>(initialTab);
  const [group, setGroup] = useState<string>('Chem');
  const [targetField, setTargetField] = useState<'text' | 'answer'>('text');
  const [textDraft, setTextDraft] = useState('');
  const [ansDraft, setAnsDraft] = useState('');

  // Blank-Maker state
  const [blankIndices, setBlankIndices] = useState<number[]>([]);
  const [addToHelpBox, setAddToHelpBox] = useState(true);

  useEffect(() => {
    if (isOpen && question) {
      setTab(initialTab);
      setTextDraft(question.text || '');
      setAnsDraft(question.answer || '');
      setBlankIndices([]);
      setAddToHelpBox(true);
    }
  }, [isOpen, question, initialTab]);

  const words = useMemo(() => {
    return textDraft.split(/\s+/).filter(Boolean);
  }, [textDraft]);

  const blankResult = useMemo(() => {
    if (blankIndices.length === 0) {
      return { sentence: textDraft, answers: [] as string[] };
    }
    const sorted = [...blankIndices].sort((a, b) => a - b);
    const extracted: string[] = [];
    const nextWords = words.map((w, idx) => {
      if (!sorted.includes(idx)) return w;
      const punctMatch = w.match(/^([^a-zA-Z0-9\u0900-\u097f]*)(.*?)([.,;:?!]*)$/);
      const prefix = punctMatch?.[1] || '';
      const core = punctMatch?.[2] || w;
      const suffix = punctMatch?.[3] || '';
      if (core) extracted.push(core);
      return `${prefix}__________${suffix}`;
    });
    return {
      sentence: nextWords.join(' '),
      answers: extracted,
    };
  }, [words, blankIndices, textDraft]);

  if (!isOpen || !question || !sectionId) return null;

  const insertToken = (snippet: string) => {
    hapticTap();
    if (targetField === 'text') {
      setTextDraft((prev) => (prev ? `${prev} ${snippet}` : snippet));
    } else {
      setAnsDraft((prev) => (prev ? `${prev} ${snippet}` : snippet));
    }
  };

  const handleSaveFormula = () => {
    hapticSuccess();
    onSaveQuestion(sectionId, question.id, {
      text: textDraft.trim(),
      answer: ansDraft.trim(),
    });
    onToast('Saved formula & question edits!');
    onClose();
  };

  const handleApplyBlankMaker = () => {
    if (blankResult.answers.length === 0) {
      onToast('Tap at least 1 word to blank out.');
      return;
    }
    hapticSuccess();
    onSaveQuestion(sectionId, question.id, {
      type: 'fill',
      text: blankResult.sentence,
      answer: blankResult.answers.join(', '),
      options: undefined,
    });
    if (addToHelpBox && onAppendWordBank) {
      onAppendWordBank(sectionId, blankResult.answers);
    }
    onToast(
      `Converted to Fill-in-the-Blank (${blankResult.answers.length} blank${
        blankResult.answers.length === 1 ? '' : 's'
      })!`
    );
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[90] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[92vh] overflow-hidden animate-sheet-up"
      >
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-slate-900 truncate">
              Formula Bar &amp; 1-Tap Blank-Maker
            </h3>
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
                setTab('formula');
              }}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                tab === 'formula' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sigma className="w-3.5 h-3.5" /> Quick-Formula Bar
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('blank');
              }}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                tab === 'blank' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" /> 1-Tap Blank-Maker
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {tab === 'formula' ? (
            <>
              {/* Subject Formula Tabs */}
              <div className="grid grid-cols-4 gap-1">
                {Object.keys(FORMULA_GROUPS).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setGroup(g);
                    }}
                    className={`btn-bouncy py-1.5 rounded-xl text-[11px] font-extrabold border ${
                      group === g
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              {/* Formula Chips */}
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                {FORMULA_GROUPS[group].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => insertToken(chip.insert)}
                    className="btn-bouncy px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold shadow-xs hover:border-emerald-400"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Question Text Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-extrabold text-slate-600">
                    Question Text {targetField === 'text' && <span className="text-emerald-600">(Inserting here)</span>}
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={textDraft}
                  onFocus={() => setTargetField('text')}
                  onChange={(e) => setTextDraft(e.target.value)}
                  className="glass-input w-full rounded-2xl p-2.5 text-xs font-semibold"
                />
              </div>

              {/* Answer Input */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-600">
                  Answer Key {targetField === 'answer' && <span className="text-emerald-600">(Inserting here)</span>}
                </label>
                <textarea
                  rows={2}
                  value={ansDraft}
                  onFocus={() => setTargetField('answer')}
                  onChange={(e) => setAnsDraft(e.target.value)}
                  className="glass-input w-full rounded-2xl p-2.5 text-xs font-semibold"
                />
              </div>

              {/* Live MathText Preview */}
              <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-slate-400">
                  Live Print Preview
                </div>
                <div className="text-xs font-semibold text-slate-900 leading-relaxed">
                  <MathText text={textDraft} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                Tap any word(s) below to replace them with a blank line (________). They will
                automatically become the Answer &amp; Help Box words!
              </div>

              {/* Tappable Word Pills */}
              <div className="p-3 rounded-2xl bg-white border border-slate-200 flex flex-wrap gap-1.5">
                {words.map((w, idx) => {
                  const isBlanked = blankIndices.includes(idx);
                  return (
                    <button
                      key={`${w}-${idx}`}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setBlankIndices((prev) =>
                          prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                        );
                      }}
                      className={`btn-bouncy px-2.5 py-1 rounded-xl text-xs font-bold border transition-all ${
                        isBlanked
                          ? 'bg-pink-500 text-white border-pink-500 line-through shadow-sm'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>

              {/* Live Converted Preview */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                  Resulting Fill-in-the-Blank Question
                </div>
                <p className="text-xs font-bold text-slate-900 leading-relaxed">
                  {blankResult.sentence}
                </p>
                {blankResult.answers.length > 0 && (
                  <div className="text-[11px] font-extrabold text-emerald-700">
                    Auto Answer: {blankResult.answers.join(', ')}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setAddToHelpBox(!addToHelpBox);
                }}
                className={`btn-bouncy w-full p-2.5 rounded-2xl border flex items-center justify-between text-left ${
                  addToHelpBox
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span className="text-xs font-extrabold">
                  Also add blanked words to Section Help Box
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    addToHelpBox ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {addToHelpBox ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          )}
        </div>

        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            Cancel
          </button>
          {tab === 'formula' ? (
            <button
              type="button"
              onClick={handleSaveFormula}
              className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" /> Save Changes
            </button>
          ) : (
            <button
              type="button"
              disabled={blankResult.answers.length === 0}
              onClick={handleApplyBlankMaker}
              className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 disabled:opacity-40 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> Convert to Fill-in-the-Blank
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
