import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Code2,
  Frame,
  GitBranch,
  Grid3X3,
  Hash,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Minus,
  Plus,
  Table2,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { ASSERTION_OPTIONS_EN, ASSERTION_OPTIONS_HI } from '../lib/presets';
import { DataTable, MatchPair, QuestionItem, QuestionType } from '../lib/types';
import { MathText } from './MathText';
import { FigureBoxView, MathVisualSvg } from './MathVisualSvg';

interface QuestionEditorModalProps {
  question: QuestionItem | null;
  onClose: () => void;
  onSave: (updated: QuestionItem) => void;
  onOpenDiagramStudio: (current: QuestionItem) => void;
}

type EditorTab = 'content' | 'extras' | 'answer';

const ROMAN_NUMS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const toRoman = (i: number) => ROMAN_NUMS[i] || String(i + 1);

const TYPES: { id: QuestionType; label: string }[] = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' },
  { id: 'fill', label: 'Fill Blank' },
  { id: 'tf', label: 'True/False' },
  { id: 'match', label: 'Match' },
  { id: 'assertion', label: 'A–R' },
  { id: 'passage', label: 'Passage' },
];

const QUICK_SYMBOLS = [
  { label: 'Frac', insert: '$\\frac{a}{b}$' },
  { label: '√', insert: '$\\sqrt{x}$' },
  { label: 'x²', insert: '$x^2$' },
  { label: '×', insert: '×' },
  { label: '÷', insert: '÷' },
  { label: '±', insert: '±' },
  { label: '°', insert: '°' },
  { label: '→', insert: '→' },
  { label: 'π', insert: 'π' },
  { label: 'Δ', insert: 'Δ' },
  { label: '∠', insert: '∠' },
  { label: '₹', insert: '₹' },
  { label: 'Blank', insert: ' _______ ' },
];

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  question,
  onClose,
  onSave,
  onOpenDiagramStudio,
}) => {
  const [draft, setDraft] = useState<QuestionItem | null>(question);
  const [activeTab, setActiveTab] = useState<EditorTab>('content');
  const [showOrBox, setShowOrBox] = useState(false);
  const [showTableBox, setShowTableBox] = useState(false);
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [showNumberGrid, setShowNumberGrid] = useState(false);
  const [numberGridText, setNumberGridText] = useState('');
  const [showGraphGrid, setShowGraphGrid] = useState(false);
  const [showFigureBox, setShowFigureBox] = useState(false);
  const [showMathVisual, setShowMathVisual] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (question) {
      const cloned: QuestionItem = JSON.parse(JSON.stringify(question));
      setDraft(cloned);
      setActiveTab('content');
      setShowOrBox(Boolean(cloned.orText));
      setShowTableBox(Boolean(cloned.table));
      setShowCodeBox(Boolean(cloned.codeBlock));
      setShowNumberGrid(Boolean(cloned.numberGrid));
      setNumberGridText(
        cloned.numberGrid
          ? cloned.numberGrid.items.map((x) => (x === '' ? '_' : x)).join(', ')
          : '11, _, 13, _, 15, 16, _, 18'
      );
      setShowGraphGrid(Boolean(cloned.graphGrid));
      setShowFigureBox(Boolean(cloned.figureBox));
      setShowMathVisual(Boolean(cloned.mathVisual));
    } else {
      setDraft(null);
      setShowOrBox(false);
      setShowTableBox(false);
      setShowCodeBox(false);
      setShowNumberGrid(false);
      setShowGraphGrid(false);
      setShowFigureBox(false);
      setShowMathVisual(false);
    }
  }, [question]);

  if (!draft) return null;

  const extrasCount =
    (draft.diagram ? 1 : 0) +
    (showTableBox ? 1 : 0) +
    (showCodeBox ? 1 : 0) +
    (showNumberGrid ? 1 : 0) +
    (showGraphGrid ? 1 : 0) +
    (showFigureBox ? 1 : 0) +
    (showMathVisual ? 1 : 0) +
    (showOrBox ? 1 : 0);

  const insertSymbol = (sym: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft({ ...draft, text: draft.text + sym });
      return;
    }
    const start = el.selectionStart ?? draft.text.length;
    const end = el.selectionEnd ?? draft.text.length;
    const nextText = draft.text.slice(0, start) + sym + draft.text.slice(end);
    setDraft({ ...draft, text: nextText });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + sym.length, start + sym.length);
    }, 10);
  };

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
    if (type === 'assertion') {
      if (!next.text) next.text = 'Choose the correct option for the following statements:';
      if (!next.assertionText) next.assertionText = '';
      if (!next.reasonText) next.reasonText = '';
      if (typeof next.showAssertionOptions !== 'boolean') next.showAssertionOptions = true;
    }
    if (type === 'passage') {
      if (!next.text) next.text = 'Read the passage carefully and answer the questions below:';
      if (!next.passageTitle) next.passageTitle = 'Unseen Passage / Case Study';
      if (!next.passageText) next.passageText = '';
      if (!next.subParts || next.subParts.length === 0) {
        next.subParts = ['Question 1 based on the passage?', 'Question 2 based on the passage?'];
      }
    }
    setDraft(next);
  };

  const adjustMarks = (delta: number) => {
    const next = Math.max(0, Number((draft.marks + delta).toFixed(1)));
    setDraft({ ...draft, marks: next });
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

  const initOrToggleTable = () => {
    if (showTableBox) {
      setShowTableBox(false);
      setDraft({ ...draft, table: undefined });
    } else {
      const defaultTable: DataTable = draft.table || {
        headers: ['Item', 'Value 1', 'Value 2'],
        rows: [
          ['Row 1', '10', '20'],
          ['Row 2', '15', '25'],
        ],
        spreadsheetMode: false,
      };
      setShowTableBox(true);
      setDraft({ ...draft, table: defaultTable });
    }
  };

  const updateTableHeader = (colIdx: number, val: string) => {
    if (!draft.table) return;
    const headers = [...draft.table.headers];
    headers[colIdx] = val;
    setDraft({ ...draft, table: { ...draft.table, headers } });
  };

  const updateTableCell = (rowIdx: number, colIdx: number, val: string) => {
    if (!draft.table) return;
    const rows = draft.table.rows.map((r, ri) =>
      ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? val : c)) : r
    );
    setDraft({ ...draft, table: { ...draft.table, rows } });
  };

  const addTableColumn = () => {
    if (!draft.table || draft.table.headers.length >= 6) return;
    const headers = [...draft.table.headers, `Col ${draft.table.headers.length + 1}`];
    const rows = draft.table.rows.map((r) => [...r, '']);
    setDraft({ ...draft, table: { ...draft.table, headers, rows } });
  };

  const removeTableColumn = () => {
    if (!draft.table || draft.table.headers.length <= 2) return;
    const headers = draft.table.headers.slice(0, -1);
    const rows = draft.table.rows.map((r) => r.slice(0, -1));
    setDraft({ ...draft, table: { ...draft.table, headers, rows } });
  };

  const addTableRow = () => {
    if (!draft.table) return;
    const newRow = Array(draft.table.headers.length).fill('');
    setDraft({ ...draft, table: { ...draft.table, rows: [...draft.table.rows, newRow] } });
  };

  const removeTableRow = (rowIdx: number) => {
    if (!draft.table || draft.table.rows.length <= 1) return;
    setDraft({
      ...draft,
      table: {
        ...draft.table,
        rows: draft.table.rows.filter((_, i) => i !== rowIdx),
      },
    });
  };

  const parseNumberItems = (raw: string): string[] =>
    raw.split(',').map((s) => {
      const t = s.trim();
      return t === '_' || t === '__' || t === '?' ? '' : t;
    });

  const toggleNumberGrid = () => {
    if (showNumberGrid) {
      setShowNumberGrid(false);
      setDraft({ ...draft, numberGrid: undefined });
    } else {
      const items = parseNumberItems(numberGridText);
      setShowNumberGrid(true);
      setDraft({
        ...draft,
        numberGrid: { items: items.length > 0 ? items : ['11', '', '13', '', '15'], cols: 8 },
      });
    }
  };

  const toggleGraphGrid = () => {
    if (showGraphGrid) {
      setShowGraphGrid(false);
      setDraft({ ...draft, graphGrid: undefined });
    } else {
      setShowGraphGrid(true);
      setDraft({
        ...draft,
        graphGrid: draft.graphGrid || { rows: 6, cols: 12, showAxes: false },
      });
    }
  };


  const toggleFigureBox = () => {
    if (showFigureBox) {
      setShowFigureBox(false);
      setDraft({ ...draft, figureBox: undefined });
    } else {
      setShowFigureBox(true);
      setDraft({
        ...draft,
        figureBox: draft.figureBox || { caption: 'Fig. 1', widthPct: 42 },
      });
    }
  };

  const toggleMathVisual = () => {
    if (showMathVisual) {
      setShowMathVisual(false);
      setDraft({ ...draft, mathVisual: undefined });
    } else {
      setShowMathVisual(true);
      setDraft({
        ...draft,
        mathVisual: draft.mathVisual || {
          kind: 'clock',
          hours: 3,
          minutes: 45,
          hundreds: 2,
          tens: 4,
          ones: 3,
          fractionShape: 'circle',
          totalParts: 8,
          shadedParts: 3,
        },
      });
    }
  };

  const handleSave = () => {
    onSave({
      ...draft,
      orText: showOrBox && draft.orText?.trim() ? draft.orText.trim() : undefined,
      orAnswer: showOrBox && draft.orAnswer?.trim() ? draft.orAnswer.trim() : undefined,
      table: showTableBox ? draft.table : undefined,
      codeBlock: showCodeBox && draft.codeBlock?.trim() ? draft.codeBlock.trim() : undefined,
      numberGrid: showNumberGrid ? draft.numberGrid : undefined,
      graphGrid: showGraphGrid ? draft.graphGrid : undefined,
      figureBox: showFigureBox ? draft.figureBox : undefined,
      mathVisual: showMathVisual ? draft.mathVisual : undefined,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[30px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
      >
        {/* Fixed Top Header + 3-Tab Switcher */}
        <div className="p-4 pb-3 space-y-3 border-b border-slate-200/70 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Edit Question</h3>
              <p className="text-[11px] text-slate-500">
                {draft.type.toUpperCase()} • {draft.marks} mark(s)
              </p>
            </div>

            {/* Marks Thumb Stepper */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center bg-white rounded-2xl border border-slate-200 p-0.5">
                <button
                  type="button"
                  onClick={() => adjustMarks(-0.5)}
                  className="btn-bouncy w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  step={0.5}
                  min={0}
                  value={draft.marks}
                  onChange={(e) => setDraft({ ...draft, marks: Number(e.target.value) || 0 })}
                  className="w-11 text-center text-xs font-extrabold text-emerald-700 bg-transparent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => adjustMarks(0.5)}
                  className="btn-bouncy w-7 h-7 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3-Tab Bar */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100/90">
            <button
              type="button"
              onClick={() => setActiveTab('content')}
              className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                activeTab === 'content' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Type className="w-3.5 h-3.5" /> Content
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('extras')}
              className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                activeTab === 'extras' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Extras{extrasCount > 0 ? ` (${extrasCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('answer')}
              className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                activeTab === 'answer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Answer{draft.answer?.trim() ? ' ✓' : ''}
            </button>
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {activeTab === 'content' && (
            <>
              {/* Zero-Scroll 4x2 Question Type Grid */}
              <div className="grid grid-cols-4 gap-1.5">
                {TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    className={`btn-bouncy py-2 rounded-xl text-[11px] font-bold border ${
                      draft.type === t.id
                        ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Quick Math & Exam Symbol Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {QUICK_SYMBOLS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => insertSymbol(s.insert)}
                      className="btn-bouncy shrink-0 px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-800 text-xs font-bold"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <textarea
                  ref={textareaRef}
                  rows={draft.type === 'assertion' || draft.type === 'passage' ? 2 : 3}
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                  placeholder="Write question text (use $...$ for Math formulas)..."
                  className="glass-input w-full rounded-2xl p-3 text-sm font-medium text-slate-800"
                />

                {draft.text.includes('$') && (
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-black">
                    <span className="text-[10px] font-bold text-sky-600 block mb-0.5">
                      Live Math Preview:
                    </span>
                    <MathText text={draft.text} />
                  </div>
                )}
              </div>

              {/* Assertion–Reason Fields */}
              {draft.type === 'assertion' && (
                <div className="space-y-2.5 p-3 rounded-2xl bg-sky-50/70 border border-sky-200/70">
                  <div>
                    <label className="text-xs font-bold text-slate-700">Assertion (A)</label>
                    <textarea
                      rows={2}
                      value={draft.assertionText || ''}
                      onChange={(e) => setDraft({ ...draft, assertionText: e.target.value })}
                      placeholder="Write Assertion (A) statement..."
                      className="glass-input w-full rounded-xl p-2.5 text-xs mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">Reason (R)</label>
                    <textarea
                      rows={2}
                      value={draft.reasonText || ''}
                      onChange={(e) => setDraft({ ...draft, reasonText: e.target.value })}
                      placeholder="Write Reason (R) statement..."
                      className="glass-input w-full rounded-xl p-2.5 text-xs mt-1"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showAssertionOptions !== false}
                        onChange={(e) =>
                          setDraft({ ...draft, showAssertionOptions: e.target.checked })
                        }
                        className="accent-sky-500 w-4 h-4"
                      />
                      Show 4 CBSE Options
                    </label>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            showAssertionOptions: true,
                            options: [...ASSERTION_OPTIONS_EN],
                          })
                        }
                        className="btn-bouncy px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-[11px] font-bold text-sky-700"
                      >
                        Fill EN
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            showAssertionOptions: true,
                            options: [...ASSERTION_OPTIONS_HI],
                          })
                        }
                        className="btn-bouncy px-2.5 py-1 rounded-lg bg-white border border-pink-200 text-[11px] font-bold text-pink-700"
                      >
                        Fill हिन्दी
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Passage / Case Study Fields */}
              {draft.type === 'passage' && (
                <div className="space-y-2.5 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                  <div>
                    <label className="text-xs font-bold text-slate-700">Box Title (Optional)</label>
                    <input
                      type="text"
                      value={draft.passageTitle || ''}
                      onChange={(e) => setDraft({ ...draft, passageTitle: e.target.value })}
                      placeholder="e.g. Case Study / Unseen Passage / गद्यांश"
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs font-semibold mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">Passage / Case Text</label>
                    <textarea
                      rows={4}
                      value={draft.passageText || ''}
                      onChange={(e) => setDraft({ ...draft, passageText: e.target.value })}
                      placeholder="Paste the reading passage, poem, or case study paragraph here..."
                      className="glass-input w-full rounded-xl p-2.5 text-xs mt-1"
                    />
                  </div>
                </div>
              )}

              {/* MCQ Options */}
              {draft.type === 'mcq' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">MCQ Options</label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, options: [...(draft.options || []), ''] })
                      }
                      className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Option
                    </button>
                  </div>
                  {(draft.options || []).map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-400 w-6 text-center">
                        ({String.fromCharCode(97 + idx)})
                      </span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateOption(idx, e.target.value)}
                        className="glass-input flex-1 rounded-xl px-3 py-2 text-xs font-medium"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            options: (draft.options || []).filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2 rounded-xl bg-rose-50 text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Match Pairs */}
              {draft.type === 'match' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Match Columns (A ↔ B)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          matchPairs: [...(draft.matchPairs || []), { left: '', right: '' }],
                        })
                      }
                      className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Row
                    </button>
                  </div>
                  {(draft.matchPairs || []).map((pair, idx) => (
                    <div key={idx} className="grid grid-cols-11 gap-1.5 items-center">
                      <input
                        type="text"
                        value={pair.left}
                        onChange={(e) => updateMatchPair(idx, { left: e.target.value })}
                        placeholder="Column A"
                        className="col-span-5 glass-input rounded-xl px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={pair.right}
                        onChange={(e) => updateMatchPair(idx, { right: e.target.value })}
                        placeholder="Column B"
                        className="col-span-5 glass-input rounded-xl px-2.5 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            matchPairs: (draft.matchPairs || []).filter((_, i) => i !== idx),
                          })
                        }
                        className="col-span-1 flex justify-center text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Sub-Parts */}
              {draft.type !== 'mcq' && draft.type !== 'match' && draft.type !== 'assertion' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      {draft.type === 'passage' ? 'Questions on Passage' : 'Sub-Parts (Optional)'}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, subParts: [...(draft.subParts || []), ''] })
                      }
                      className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Sub-Part
                    </button>
                  </div>
                  {(draft.subParts || []).map((sp, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400 w-6 text-center">
                        ({toRoman(idx)})
                      </span>
                      <input
                        type="text"
                        value={sp}
                        onChange={(e) => updateSubPart(idx, e.target.value)}
                        className="glass-input flex-1 rounded-xl px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            subParts: (draft.subParts || []).filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2 rounded-xl bg-rose-50 text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'extras' && (
            <>
              {/* B&W Diagram Attachment */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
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
                    <div className="text-xs font-extrabold text-slate-800">
                      {draft.diagram ? 'B&W Diagram Attached' : 'Textbook Diagram'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {draft.diagram
                        ? `Width ${draft.diagramWidth || 45}% • ${draft.diagramAlign || 'center'}`
                        : 'Crop & auto-clean book photo to B&W'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDiagramStudio(draft)}
                  className="btn-bouncy px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold"
                >
                  {draft.diagram ? 'Edit' : '+ Add'}
                </button>
              </div>

              {/* Internal Choice (OR / अथवा) */}
              {draft.type !== 'passage' && (
                <div className="rounded-2xl bg-pink-50/70 border border-pink-200/80 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-pink-600" />
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">
                          Internal Choice (OR / अथवा)
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Shares [{draft.marks}] marks — never double-counted
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showOrBox;
                        setShowOrBox(next);
                        if (!next) {
                          setDraft({ ...draft, orText: undefined, orAnswer: undefined });
                        }
                      }}
                      className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                        showOrBox
                          ? 'bg-pink-500 text-white'
                          : 'bg-white text-pink-600 border border-pink-200'
                      }`}
                    >
                      {showOrBox ? 'Remove' : '+ Add OR'}
                    </button>
                  </div>

                  {showOrBox && (
                    <textarea
                      rows={2}
                      value={draft.orText || ''}
                      onChange={(e) => setDraft({ ...draft, orText: e.target.value })}
                      placeholder="Write the alternate OR / अथवा question here..."
                      className="glass-input w-full rounded-xl p-2.5 text-xs"
                    />
                  )}
                </div>
              )}

              {/* Inline Data Table / Calc Grid */}
              <div className="rounded-2xl bg-sky-50/70 border border-sky-200/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Table2 className="w-4 h-4 text-sky-600" />
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        Data Table / Calc Grid
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Maths tables or Class 10 IT Calc sheets
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={initOrToggleTable}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showTableBox
                        ? 'bg-sky-500 text-white'
                        : 'bg-white text-sky-600 border border-sky-200'
                    }`}
                  >
                    {showTableBox ? 'Remove' : '+ Add Table'}
                  </button>
                </div>

                {showTableBox && draft.table && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.table.spreadsheetMode)}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              table: { ...draft.table!, spreadsheetMode: e.target.checked },
                            })
                          }
                          className="accent-sky-500 w-4 h-4"
                        />
                        Calc Mode (A, B, C)
                      </label>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={removeTableColumn}
                          disabled={draft.table.headers.length <= 2}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600 disabled:opacity-40"
                        >
                          - Col
                        </button>
                        <button
                          type="button"
                          onClick={addTableColumn}
                          disabled={draft.table.headers.length >= 6}
                          className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-[11px] font-bold text-sky-700 disabled:opacity-40"
                        >
                          + Col
                        </button>
                        <button
                          type="button"
                          onClick={addTableRow}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 text-[11px] font-bold text-white"
                        >
                          + Row
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto space-y-1.5 pb-1">
                      <div
                        className="grid gap-1"
                        style={{
                          gridTemplateColumns: `repeat(${draft.table.headers.length}, minmax(72px, 1fr)) 28px`,
                        }}
                      >
                        {draft.table.headers.map((h, ci) => (
                          <input
                            key={ci}
                            type="text"
                            value={h}
                            onChange={(e) => updateTableHeader(ci, e.target.value)}
                            placeholder={`Col ${ci + 1}`}
                            className="glass-input rounded-lg px-2 py-1.5 text-xs font-extrabold bg-slate-100/90"
                          />
                        ))}
                        <div />
                      </div>

                      {draft.table.rows.map((row, ri) => (
                        <div
                          key={ri}
                          className="grid gap-1 items-center"
                          style={{
                            gridTemplateColumns: `repeat(${draft.table!.headers.length}, minmax(72px, 1fr)) 28px`,
                          }}
                        >
                          {draft.table!.headers.map((_, ci) => (
                            <input
                              key={ci}
                              type="text"
                              value={row[ci] ?? ''}
                              onChange={(e) => updateTableCell(ri, ci, e.target.value)}
                              placeholder="..."
                              className="glass-input rounded-lg px-2 py-1.5 text-xs"
                            />
                          ))}
                          <button
                            type="button"
                            onClick={() => removeTableRow(ri)}
                            disabled={draft.table!.rows.length <= 1}
                            className="flex justify-center text-rose-500 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Code / SQL / Formula Box */}
              <div className="rounded-2xl bg-slate-100/90 border border-slate-200/80 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-slate-700" />
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        Code / SQL / Formula Box
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Monospace block for SQL, HTML, or Calc
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showCodeBox;
                      setShowCodeBox(next);
                      if (!next) setDraft({ ...draft, codeBlock: undefined });
                    }}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showCodeBox
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {showCodeBox ? 'Remove' : '+ Add Code'}
                  </button>
                </div>

                {showCodeBox && (
                  <textarea
                    rows={3}
                    value={draft.codeBlock || ''}
                    onChange={(e) => setDraft({ ...draft, codeBlock: e.target.value })}
                    placeholder="e.g. SELECT Name, Marks FROM Students WHERE Marks > 80;"
                    className="glass-input w-full rounded-xl p-2.5 text-xs font-mono text-slate-800"
                  />
                )}
              </div>

              {/* Missing-Number / Counting Grid */}
              <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-amber-600" />
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        Missing-Number Grid
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Use _ for blank boxes (Primary classes)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleNumberGrid}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showNumberGrid
                        ? 'bg-amber-500 text-white'
                        : 'bg-white text-amber-700 border border-amber-200'
                    }`}
                  >
                    {showNumberGrid ? 'Remove' : '+ Add Grid'}
                  </button>
                </div>

                {showNumberGrid && draft.numberGrid && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={numberGridText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNumberGridText(val);
                        setDraft({
                          ...draft,
                          numberGrid: {
                            ...draft.numberGrid!,
                            items: parseNumberItems(val),
                          },
                        });
                      }}
                      placeholder="11, _, 13, _, 15, 16, _, 18"
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-600">Boxes per Row</span>
                      <div className="flex gap-1.5">
                        {[5, 6, 8, 10].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                numberGrid: { ...draft.numberGrid!, cols: c },
                              })
                            }
                            className={`btn-bouncy px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              draft.numberGrid!.cols === c
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white text-slate-600 border-slate-200'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 4:3 Blank Figure Placeholder Box */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                      <Frame className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        4:3 Figure Placeholder Box
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Blank 4:3 monochrome frame for geometry / drawing
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleFigureBox}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showFigureBox
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {showFigureBox ? 'Remove' : '+ Add 4:3'}
                  </button>
                </div>

                {showFigureBox && draft.figureBox && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={draft.figureBox.caption || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          figureBox: { ...draft.figureBox!, caption: e.target.value },
                        })
                      }
                      placeholder="Caption (e.g. Fig. 1 / चित्र 1)"
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
                    />
                    <div>
                      <div className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Box Width</span>
                        <span>{draft.figureBox.widthPct || 42}%</span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={75}
                        value={draft.figureBox.widthPct || 42}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            figureBox: { ...draft.figureBox!, widthPct: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-slate-900"
                      />
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                      <FigureBoxView box={draft.figureBox} />
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Maths SVG Generator (Clock / Abacus / Fraction) */}
              <div className="rounded-2xl bg-sky-50/70 border border-sky-200/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        Primary SVG Visuals
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Analog Clock, Abacus Rods, or Shaded Fractions
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleMathVisual}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showMathVisual
                        ? 'bg-sky-500 text-white'
                        : 'bg-white text-sky-700 border border-sky-200'
                    }`}
                  >
                    {showMathVisual ? 'Remove' : '+ Add Visual'}
                  </button>
                </div>

                {showMathVisual && draft.mathVisual && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'clock', label: 'Clock' },
                          { id: 'abacus', label: 'Abacus' },
                          { id: 'fraction', label: 'Fraction' },
                        ] as const
                      ).map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              mathVisual: { ...draft.mathVisual!, kind: k.id },
                            })
                          }
                          className={`btn-bouncy py-1.5 rounded-xl text-xs font-bold border ${
                            draft.mathVisual!.kind === k.id
                              ? 'bg-sky-500 text-white border-sky-500'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>

                    {draft.mathVisual.kind === 'clock' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[11px] font-bold text-slate-700">
                            <span>Hour</span>
                            <span>{draft.mathVisual.hours ?? 3}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={12}
                            value={draft.mathVisual.hours ?? 3}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                mathVisual: { ...draft.mathVisual!, hours: Number(e.target.value) },
                              })
                            }
                            className="w-full accent-sky-500"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] font-bold text-slate-700">
                            <span>Minute</span>
                            <span>{String(draft.mathVisual.minutes ?? 45).padStart(2, '0')}</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={55}
                            step={5}
                            value={draft.mathVisual.minutes ?? 45}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                mathVisual: {
                                  ...draft.mathVisual!,
                                  minutes: Number(e.target.value),
                                },
                              })
                            }
                            className="w-full accent-emerald-500"
                          />
                        </div>
                      </div>
                    )}

                    {draft.mathVisual.kind === 'abacus' && (
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { key: 'hundreds', label: 'H' },
                            { key: 'tens', label: 'T' },
                            { key: 'ones', label: 'O' },
                          ] as const
                        ).map((rod) => (
                          <div key={rod.key} className="bg-white rounded-xl p-2 border border-slate-200 text-center">
                            <div className="text-[11px] font-extrabold text-slate-600">
                              {rod.label}: {draft.mathVisual![rod.key] ?? 0}
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={9}
                              value={draft.mathVisual![rod.key] ?? 0}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  mathVisual: {
                                    ...draft.mathVisual!,
                                    [rod.key]: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full accent-sky-500 mt-1"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {draft.mathVisual.kind === 'fraction' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['circle', 'bar'] as const).map((sh) => (
                            <button
                              key={sh}
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  mathVisual: { ...draft.mathVisual!, fractionShape: sh },
                                })
                              }
                              className={`btn-bouncy py-1.5 rounded-xl text-xs font-bold capitalize border ${
                                (draft.mathVisual!.fractionShape || 'circle') === sh
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {sh}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-700">
                              <span>Total Parts</span>
                              <span>{draft.mathVisual.totalParts ?? 8}</span>
                            </div>
                            <input
                              type="range"
                              min={2}
                              max={12}
                              value={draft.mathVisual.totalParts ?? 8}
                              onChange={(e) => {
                                const total = Number(e.target.value);
                                setDraft({
                                  ...draft,
                                  mathVisual: {
                                    ...draft.mathVisual!,
                                    totalParts: total,
                                    shadedParts: Math.min(total, draft.mathVisual!.shadedParts ?? 3),
                                  },
                                });
                              }}
                              className="w-full accent-sky-500"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] font-bold text-slate-700">
                              <span>Shaded</span>
                              <span>{draft.mathVisual.shadedParts ?? 3}</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={draft.mathVisual.totalParts ?? 8}
                              value={draft.mathVisual.shadedParts ?? 3}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  mathVisual: {
                                    ...draft.mathVisual!,
                                    shadedParts: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full accent-emerald-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="p-2 rounded-xl bg-white border border-slate-200">
                      <MathVisualSvg visual={draft.mathVisual} />
                    </div>
                  </div>
                )}
              </div>

              {/* Mini Maths Graph Grid */}
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Grid3X3 className="w-4 h-4 text-emerald-600" />
                    <div>
                      <div className="text-xs font-extrabold text-slate-800">
                        Maths Graph / Rough Grid
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Square grid below this question
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleGraphGrid}
                    className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
                      showGraphGrid
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {showGraphGrid ? 'Remove' : '+ Add Graph'}
                  </button>
                </div>

                {showGraphGrid && draft.graphGrid && (
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            graphGrid: { ...draft.graphGrid!, rows: 6, cols: 12 },
                          })
                        }
                        className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          draft.graphGrid.rows === 6
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Small
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            graphGrid: { ...draft.graphGrid!, rows: 10, cols: 16 },
                          })
                        }
                        className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          draft.graphGrid.rows === 10
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Large
                      </button>
                    </div>

                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.graphGrid.showAxes)}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            graphGrid: { ...draft.graphGrid!, showAxes: e.target.checked },
                          })
                        }
                        className="accent-emerald-500 w-4 h-4"
                      />
                      X / Y Axes
                    </label>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'answer' && (
            <div className="space-y-3.5">
              {/* 1-Tap Quick Answer Picker for MCQs & True/False */}
              {draft.type === 'mcq' && draft.options && draft.options.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-600">
                    1-Tap Correct Option:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {draft.options.map((opt, idx) => {
                      const label = `(${String.fromCharCode(97 + idx)}) ${opt}`;
                      const selected = draft.answer === label;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setDraft({ ...draft, answer: label })}
                          className={`btn-bouncy p-2.5 rounded-2xl text-left text-xs font-bold border truncate ${
                            selected
                              ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {draft.type === 'tf' && (
                <div className="grid grid-cols-2 gap-2">
                  {['True', 'False'].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDraft({ ...draft, answer: val })}
                      className={`btn-bouncy py-2.5 rounded-2xl text-xs font-extrabold border ${
                        draft.answer === val
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Teacher Answer Key (Hidden on Student Paper)
                </label>
                <textarea
                  rows={4}
                  value={draft.answer || ''}
                  onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
                  placeholder="Write the correct answer or marking steps..."
                  className="glass-input w-full rounded-2xl p-3 text-xs font-medium"
                />
              </div>

              {showOrBox && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-pink-700">
                    Answer Key for OR / अथवा Question
                  </label>
                  <textarea
                    rows={3}
                    value={draft.orAnswer || ''}
                    onChange={(e) => setDraft({ ...draft, orAnswer: e.target.value })}
                    placeholder="Write the answer for the alternate OR question..."
                    className="glass-input w-full rounded-2xl p-3 text-xs font-medium"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Save Button */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/75 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="btn-bouncy w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Save Question
          </button>
        </div>
      </div>
    </div>
  );
};
