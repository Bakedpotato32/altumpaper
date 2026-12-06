import React, { useMemo, useState } from 'react';
import { Check, Plus, Shapes, X } from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import type { QuestionItem } from '../lib/types';

interface PrimaryWorksheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertQuestion: (question: QuestionItem) => void;
  onToast: (msg: string) => void;
}

type PrimaryGenTab = 'eng4' | 'hin2' | 'count' | 'odd';

function escXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildEnglish4LineSvg(lineCount: number, traceText: string): string {
  const rowH = 38;
  const h = lineCount * rowH + 8;
  const rows = Array.from({ length: lineCount }, (_, idx) => {
    const y = idx * rowH + 6;
    const sample =
      idx === 0 && traceText.trim()
        ? `<text x="8" y="${y + 21}" font-family="Georgia, serif" font-size="14" fill="#666" font-style="italic">${escXml(traceText.trim())}</text>`
        : '';
    return `<g>
      <line x1="0" y1="${y}" x2="540" y2="${y}" stroke="#000" stroke-width="0.9" />
      <line x1="0" y1="${y + 9}" x2="540" y2="${y + 9}" stroke="#000" stroke-width="0.6" stroke-dasharray="3 3" />
      <line x1="0" y1="${y + 20}" x2="540" y2="${y + 20}" stroke="#000" stroke-width="0.6" stroke-dasharray="3 3" />
      <line x1="0" y1="${y + 29}" x2="540" y2="${y + 29}" stroke="#000" stroke-width="0.9" />
      ${sample}
    </g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 ${h}" width="100%">${rows}</svg>`;
}

function buildHindi2LineSvg(lineCount: number, traceText: string): string {
  const rowH = 34;
  const h = lineCount * rowH + 8;
  const rows = Array.from({ length: lineCount }, (_, idx) => {
    const y = idx * rowH + 6;
    const sample =
      idx === 0 && traceText.trim()
        ? `<text x="8" y="${y + 18}" font-family="sans-serif" font-size="14" fill="#555">${escXml(traceText.trim())}</text>`
        : '';
    return `<g>
      <line x1="0" y1="${y}" x2="540" y2="${y}" stroke="#000" stroke-width="1" />
      <line x1="0" y1="${y + 22}" x2="540" y2="${y + 22}" stroke="#000" stroke-width="0.9" />
      ${sample}
    </g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 ${h}" width="100%">${rows}</svg>`;
}

function renderShapeSvg(shape: string, cx: number, cy: number): string {
  if (shape === 'circle') {
    return `<circle cx="${cx}" cy="${cy}" r="8" fill="#fff" stroke="#000" stroke-width="1.4" />`;
  }
  if (shape === 'square') {
    return `<rect x="${cx - 7.5}" y="${cy - 7.5}" width="15" height="15" fill="#fff" stroke="#000" stroke-width="1.4" />`;
  }
  if (shape === 'triangle') {
    return `<polygon points="${cx},${cy - 8.5} ${cx - 8.5},${cy + 7.5} ${cx + 8.5},${cy + 7.5}" fill="#fff" stroke="#000" stroke-width="1.4" />`;
  }
  // star
  return `<polygon points="${cx},${cy - 9} ${cx + 2.6},${cy - 2.6} ${cx + 9},${cy - 2.6} ${cx + 3.8},${cy + 1.6} ${cx + 5.8},${cy + 8.2} ${cx},${cy + 4.2} ${cx - 5.8},${cy + 8.2} ${cx - 3.8},${cy + 1.6} ${cx - 9},${cy - 2.6} ${cx - 2.6},${cy - 2.6}" fill="#fff" stroke="#000" stroke-width="1.2" />`;
}

function buildCountAndWriteSvg(counts: number[], shape: string): string {
  const rowH = 34;
  const h = counts.length * rowH + 6;
  const rows = counts
    .map((cnt, rIdx) => {
      const y = rIdx * rowH + 4;
      const safeCount = Math.max(1, Math.min(12, cnt));
      const icons = Array.from({ length: safeCount }, (_, i) =>
        renderShapeSvg(shape, 28 + i * 26, y + 15)
      ).join('');
      return `<g>
        <rect x="2" y="${y}" width="450" height="28" rx="4" fill="#fff" stroke="#000" stroke-width="1" />
        <text x="8" y="${y + 18}" font-family="Arial" font-size="10" font-weight="bold">(${String.fromCharCode(97 + rIdx)})</text>
        ${icons}
        <text x="462" y="${y + 19}" font-family="Arial" font-size="14" font-weight="bold">=</text>
        <rect x="480" y="${y}" width="54" height="28" rx="4" fill="#fff" stroke="#000" stroke-width="1.4" />
      </g>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 ${h}" width="100%">${rows}</svg>`;
}

function buildOddOneOutSvg(lines: string[]): string {
  const rowH = 32;
  const h = lines.length * rowH + 6;
  const rows = lines
    .map((line, rIdx) => {
      const y = rIdx * rowH + 4;
      const items = line
        .split(/[,|]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);
      const colW = 122;
      const boxes = items
        .map(
          (word, cIdx) => `<g>
          <rect x="${26 + cIdx * (colW + 6)}" y="${y}" width="${colW}" height="24" rx="12" fill="#fff" stroke="#000" stroke-width="1" />
          <text x="${26 + cIdx * (colW + 6) + colW / 2}" y="${y + 16}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold">${escXml(word)}</text>
        </g>`
        )
        .join('');
      return `<g>
        <text x="4" y="${y + 16}" font-family="Arial" font-size="10" font-weight="bold">(${String.fromCharCode(97 + rIdx)})</text>
        ${boxes}
      </g>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 ${h}" width="100%">${rows}</svg>`;
}

export const PrimaryWorksheetModal: React.FC<PrimaryWorksheetModalProps> = ({
  isOpen,
  onClose,
  onInsertQuestion,
  onToast,
}) => {
  const [tab, setTab] = useState<PrimaryGenTab>('eng4');
  const [marks, setMarks] = useState(4);

  // 4-Line English / 2-Line Hindi
  const [lineCount, setLineCount] = useState(3);
  const [traceText, setTraceText] = useState('The sun rises in the east.');
  const [hindiTrace, setHindiTrace] = useState('सदा सत्य बोलो।');

  // Count & Write
  const [shape, setShape] = useState<'star' | 'circle' | 'triangle' | 'square'>('star');
  const [countsInput, setCountsInput] = useState('4, 7, 3, 6');

  // Odd One Out
  const [oddRowsInput, setOddRowsInput] = useState(
    'Apple, Mango, Car, Banana\nDog, Cat, Cow, Chair\nRed, Blue, Pencil, Green'
  );

  const previewSvg = useMemo(() => {
    if (tab === 'eng4') return buildEnglish4LineSvg(lineCount, traceText);
    if (tab === 'hin2') return buildHindi2LineSvg(lineCount, hindiTrace);
    if (tab === 'count') {
      const nums = countsInput
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      return buildCountAndWriteSvg(nums.length > 0 ? nums : [3, 5, 4], shape);
    }
    const lines = oddRowsInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return buildOddOneOutSvg(lines.length > 0 ? lines : ['Apple, Mango, Car, Banana']);
  }, [tab, lineCount, traceText, hindiTrace, countsInput, shape, oddRowsInput]);

  if (!isOpen) return null;

  const handleInsert = () => {
    hapticSuccess();
    let text = '';
    let answer = '';

    if (tab === 'eng4') {
      text = 'Write the given sentence neatly in the 4-line space below:';
      answer = traceText.trim();
    } else if (tab === 'hin2') {
      text = 'नीचे दी गई पंक्तियों में सुंदर सुलेख लिखिए:';
      answer = hindiTrace.trim();
    } else if (tab === 'count') {
      const nums = countsInput
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      text = 'Count the shapes and write the correct number in the box:';
      answer = nums.map((n, i) => `(${String.fromCharCode(97 + i)}) ${n}`).join(', ');
    } else {
      text = 'Circle the odd one out in each row:';
    }

    const q: QuestionItem = {
      id: `q-prim-${Date.now()}`,
      type: 'short',
      text,
      marks,
      answer,
      worksheetSvg: previewSvg,
    };

    onInsertQuestion(q);
    onToast('Added Primary Worksheet question to A4 paper!');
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
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-500 to-pink-500 text-white flex items-center justify-center shrink-0">
                <Shapes className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  Primary Worksheet Tools (LKG–Class 2)
                </h3>
                <p className="text-[11px] font-bold text-slate-500 truncate">
                  Crisp monochrome on-paper activities
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1 bg-slate-100/90 p-1 rounded-2xl">
            {(
              [
                { id: 'eng4', label: '4-Line Eng' },
                { id: 'hin2', label: '2-Line Hin' },
                { id: 'count', label: 'Count Box' },
                { id: 'odd', label: 'Odd One' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  setTab(t.id);
                }}
                className={`py-1.5 rounded-xl text-[10.5px] font-extrabold ${
                  tab === t.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {(tab === 'eng4' || tab === 'hin2') && (
            <>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 ml-1">
                  Sample Sentence to Copy (Optional)
                </label>
                <input
                  type="text"
                  value={tab === 'eng4' ? traceText : hindiTrace}
                  onChange={(e) =>
                    tab === 'eng4' ? setTraceText(e.target.value) : setHindiTrace(e.target.value)
                  }
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-700">Number of Writing Lines</span>
                <div className="flex gap-1">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setLineCount(n);
                      }}
                      className={`w-8 h-8 rounded-xl text-xs font-extrabold border ${
                        lineCount === n
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'count' && (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                {(['star', 'circle', 'triangle', 'square'] as const).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setShape(sh);
                    }}
                    className={`btn-bouncy py-2 rounded-xl text-[11px] font-extrabold capitalize border ${
                      shape === sh
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {sh}s
                  </button>
                ))}
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 ml-1">
                  Counts per row (comma-separated, 1–12)
                </label>
                <input
                  type="text"
                  value={countsInput}
                  onChange={(e) => setCountsInput(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                />
              </div>
            </>
          )}

          {tab === 'odd' && (
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 ml-1">
                Rows (4 comma-separated words per line)
              </label>
              <textarea
                rows={4}
                value={oddRowsInput}
                onChange={(e) => setOddRowsInput(e.target.value)}
                className="glass-input w-full rounded-2xl p-2.5 text-xs font-bold mt-0.5"
              />
            </div>
          )}

          {/* Live Monochrome Print Preview */}
          <div className="p-3 rounded-2xl bg-white border-2 border-slate-900 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase text-slate-400">
              Live Monochrome A4 Preview
            </div>
            <div dangerouslySetInnerHTML={{ __html: previewSvg }} />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700">Question Marks</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMarks(m)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border ${
                    marks === m
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-pink-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Insert into Question Paper
          </button>
        </div>
      </div>
    </div>
  );
};
