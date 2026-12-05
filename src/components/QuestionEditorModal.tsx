import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  GitBranch,
  Grid3X3,
  Hash,
  Image as ImageIcon,
  Plus,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { ASSERTION_OPTIONS_EN, ASSERTION_OPTIONS_HI } from '../lib/presets';
import { DataTable, MatchPair, QuestionItem, QuestionType } from '../lib/types';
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
  const [showOrBox, setShowOrBox] = useState(false);
  const [showTableBox, setShowTableBox] = useState(false);
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [showNumberGrid, setShowNumberGrid] = useState(false);
  const [numberGridText, setNumberGridText] = useState('');
  const [showGraphGrid, setShowGraphGrid] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (question) {
      const cloned: QuestionItem = JSON.parse(JSON.stringify(question));
      setDraft(cloned);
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
    } else {
      setDraft(null);
      setShowOrBox(false);
      setShowTableBox(false);
      setShowCodeBox(false);
      setShowNumberGrid(false);
      setShowGraphGrid(false);
    }
  }, [question]);

  if (!draft) return null;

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

  // Inline Data Table helpers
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

  // Number Grid helpers
  const parseNumberItems = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => {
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

  // Graph Grid helpers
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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[30px] p-4 space-y-3 max-h-[90vh] overflow-y-auto animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Edit Question</h3>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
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
                    : 'bg-white text-slate-600 border-slate-200'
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
              className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-extrabold text-center text-emerald-700"
              placeholder="Marks"
            />
          </div>
        </div>

        {/* Quick Math & Exam Symbol Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {QUICK_SYMBOLS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => insertSymbol(s.insert)}
                className="btn-bouncy shrink-0 px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-800 text-[11px] font-bold"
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
            className="glass-input w-full rounded-2xl p-3 text-xs font-medium text-slate-800"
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
          <div className="space-y-2 p-3 rounded-2xl bg-sky-50/70 border border-sky-200/70">
            <div>
              <label className="text-[11px] font-bold text-slate-700">Assertion (A)</label>
              <textarea
                rows={2}
                value={draft.assertionText || ''}
                onChange={(e) => setDraft({ ...draft, assertionText: e.target.value })}
                placeholder="Write Assertion (A) statement..."
                className="glass-input w-full rounded-xl p-2.5 text-xs mt-0.5"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700">Reason (R)</label>
              <textarea
                rows={2}
                value={draft.reasonText || ''}
                onChange={(e) => setDraft({ ...draft, reasonText: e.target.value })}
                placeholder="Write Reason (R) statement..."
                className="glass-input w-full rounded-xl p-2.5 text-xs mt-0.5"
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
                  className="btn-bouncy px-2 py-1 rounded-lg bg-white border border-sky-200 text-[10px] font-bold text-sky-700"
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
                  className="btn-bouncy px-2 py-1 rounded-lg bg-white border border-pink-200 text-[10px] font-bold text-pink-700"
                >
                  Fill हिन्दी
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Passage / Case Study Fields */}
        {draft.type === 'passage' && (
          <div className="space-y-2 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
            <div>
              <label className="text-[11px] font-bold text-slate-700">Box Title (Optional)</label>
              <input
                type="text"
                value={draft.passageTitle || ''}
                onChange={(e) => setDraft({ ...draft, passageTitle: e.target.value })}
                placeholder="e.g. Case Study / Unseen Passage / गद्यांश"
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold mt-0.5"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700">Passage / Case Text</label>
              <textarea
                rows={4}
                value={draft.passageText || ''}
                onChange={(e) => setDraft({ ...draft, passageText: e.target.value })}
                placeholder="Paste the reading passage, poem, or case study paragraph here..."
                className="glass-input w-full rounded-xl p-2.5 text-xs mt-0.5"
              />
            </div>
          </div>
        )}

        {/* Diagram Attachment */}
        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/85 border border-slate-200/80">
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
              <div className="text-xs font-bold text-slate-800">
                {draft.diagram ? 'B&W Diagram Attached' : 'Add Textbook Diagram'}
              </div>
              <div className="text-[10px] text-slate-500">
                {draft.diagram
                  ? `Width ${draft.diagramWidth || 45}% • ${draft.diagramAlign || 'center'}`
                  : 'Crop & auto-clean book photo to pure B&W'}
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

        {/* Missing-Number / Counting Grid (Primary LKG–Class 3) */}
        <div className="rounded-2xl bg-amber-50/60 border border-amber-200/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hash className="w-4 h-4 text-amber-600" />
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Number / Missing-Number Grid
                </div>
                <div className="text-[10px] text-slate-500">
                  Use _ for blank boxes (e.g. 11, _, 13, _, 15)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleNumberGrid}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
                className="glass-input w-full rounded-xl px-2.5 py-2 text-xs font-bold"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">Boxes per Row</span>
                <div className="flex gap-1">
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
                      className={`btn-bouncy px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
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

        {/* Mini Maths Graph / Rough-Work Grid */}
        <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Grid3X3 className="w-4 h-4 text-emerald-600" />
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Maths Graph / Rough Grid
                </div>
                <div className="text-[10px] text-slate-500">
                  Adds a monochrome square grid below this question
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleGraphGrid}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
                  className={`btn-bouncy px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                    draft.graphGrid.rows === 6
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Small (6×12)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      graphGrid: { ...draft.graphGrid!, rows: 10, cols: 16 },
                    })
                  }
                  className={`btn-bouncy px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                    draft.graphGrid.rows === 10
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Large (10×16)
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.graphGrid.showAxes)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      graphGrid: { ...draft.graphGrid!, showAxes: e.target.checked },
                    })
                  }
                  className="accent-emerald-500 w-3.5 h-3.5"
                />
                X / Y Axes
              </label>
            </div>
          )}
        </div>

        {/* Inline Data Table Builder */}
        <div className="rounded-2xl bg-sky-50/60 border border-sky-200/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-sky-600" />
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Inline Data Table / Calc Grid
                </div>
                <div className="text-[10px] text-slate-500">
                  Frequency tables, comparisons, or IT 402 spreadsheets
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={initOrToggleTable}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.table.spreadsheetMode)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        table: { ...draft.table!, spreadsheetMode: e.target.checked },
                      })
                    }
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Calc Mode (A, B, C &amp; 1, 2, 3)
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={removeTableColumn}
                    disabled={draft.table.headers.length <= 2}
                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 disabled:opacity-40"
                  >
                    - Col
                  </button>
                  <button
                    type="button"
                    onClick={addTableColumn}
                    disabled={draft.table.headers.length >= 6}
                    className="px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-[10px] font-bold text-sky-700 disabled:opacity-40"
                  >
                    + Col
                  </button>
                  <button
                    type="button"
                    onClick={addTableRow}
                    className="px-2 py-0.5 rounded-lg bg-sky-500 text-[10px] font-bold text-white"
                  >
                    + Row
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto space-y-1.5 pb-1">
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${draft.table.headers.length}, minmax(70px, 1fr)) 24px`,
                  }}
                >
                  {draft.table.headers.map((h, ci) => (
                    <input
                      key={ci}
                      type="text"
                      value={h}
                      onChange={(e) => updateTableHeader(ci, e.target.value)}
                      placeholder={`Col ${ci + 1}`}
                      className="glass-input rounded-lg px-2 py-1 text-[11px] font-extrabold bg-slate-100/90"
                    />
                  ))}
                  <div />
                </div>

                {draft.table.rows.map((row, ri) => (
                  <div
                    key={ri}
                    className="grid gap-1 items-center"
                    style={{
                      gridTemplateColumns: `repeat(${draft.table!.headers.length}, minmax(70px, 1fr)) 24px`,
                    }}
                  >
                    {draft.table!.headers.map((_, ci) => (
                      <input
                        key={ci}
                        type="text"
                        value={row[ci] ?? ''}
                        onChange={(e) => updateTableCell(ri, ci, e.target.value)}
                        placeholder="..."
                        className="glass-input rounded-lg px-2 py-1 text-[11px]"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => removeTableRow(ri)}
                      disabled={draft.table!.rows.length <= 1}
                      className="flex justify-center text-slate-400 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Monospace Code / Formula Box */}
        <div className="rounded-2xl bg-slate-100/80 border border-slate-200/80 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-slate-700" />
              <div>
                <div className="text-xs font-extrabold text-slate-800">
                  Code / SQL / Formula Box
                </div>
                <div className="text-[10px] text-slate-500">
                  Crisp monospace block for SQL, HTML, or Calc formulas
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
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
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
              className="glass-input w-full rounded-xl p-2.5 text-[11px] font-mono text-slate-800"
            />
          )}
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
        {draft.type !== 'mcq' && draft.type !== 'match' && draft.type !== 'assertion' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-600">
                {draft.type === 'passage' ? 'Questions Based on Passage' : 'Sub-Parts (Optional)'}
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, subParts: [...(draft.subParts || []), ''] })
                }
                className="text-[11px] font-bold text-sky-600 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Question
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

        {/* Internal Choice (OR / अथवा) */}
        {draft.type !== 'passage' && (
          <div className="rounded-2xl bg-pink-50/60 border border-pink-200/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-pink-600" />
                <div>
                  <div className="text-xs font-extrabold text-slate-800">
                    Internal Choice (OR / अथवा)
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Shares the same [{draft.marks}] marks — never double-counted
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
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  showOrBox
                    ? 'bg-pink-500 text-white'
                    : 'bg-white text-pink-600 border border-pink-200'
                }`}
              >
                {showOrBox ? 'Remove' : '+ Add OR'}
              </button>
            </div>

            {showOrBox && (
              <div className="space-y-2 pt-1">
                <textarea
                  rows={2}
                  value={draft.orText || ''}
                  onChange={(e) => setDraft({ ...draft, orText: e.target.value })}
                  placeholder="Write the alternate OR / अथवा question here..."
                  className="glass-input w-full rounded-xl p-2.5 text-xs"
                />
                <input
                  type="text"
                  value={draft.orAnswer || ''}
                  onChange={(e) => setDraft({ ...draft, orAnswer: e.target.value })}
                  placeholder="Optional Answer Key for OR question..."
                  className="glass-input w-full rounded-xl px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>
        )}

        {/* Answer Key Field */}
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-slate-500">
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
            onSave({
              ...draft,
              orText: showOrBox && draft.orText?.trim() ? draft.orText.trim() : undefined,
              orAnswer: showOrBox && draft.orAnswer?.trim() ? draft.orAnswer.trim() : undefined,
              table: showTableBox ? draft.table : undefined,
              codeBlock:
                showCodeBox && draft.codeBlock?.trim() ? draft.codeBlock.trim() : undefined,
              numberGrid: showNumberGrid ? draft.numberGrid : undefined,
              graphGrid: showGraphGrid ? draft.graphGrid : undefined,
            });
            onClose();
          }}
          className="btn-bouncy w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4" /> Save Question
        </button>
      </div>
    </div>
  );
};
