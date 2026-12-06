import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  KeyRound,
  Layers,
  Printer,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import {
  buildMasterAnswerKeyRows,
  generateExamSets,
} from '../lib/multiSetEngine';
import type { SetCode } from '../lib/multiSetEngine';
import type { ExamPaper } from '../lib/types';

interface MultiSetModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  onClose: () => void;
  onLoadSetIntoStudio: (setPaper: ExamPaper, setLabel: string) => void;
  onToast: (msg: string) => void;
}

const SET_PRESETS: { label: string; codes: SetCode[] }[] = [
  { label: '2 Sets (A, B)', codes: ['A', 'B'] },
  { label: '3 Sets (A, B, C)', codes: ['A', 'B', 'C'] },
  { label: '4 Sets (A–D)', codes: ['A', 'B', 'C', 'D'] },
];

export const MultiSetModal: React.FC<MultiSetModalProps> = ({
  isOpen,
  paper,
  onClose,
  onLoadSetIntoStudio,
  onToast,
}) => {
  const [setCodes, setSetCodes] = useState<SetCode[]>(['A', 'B', 'C']);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleMcqOptions, setShuffleMcqOptions] = useState(true);
  const [shuffleMatchB, setShuffleMatchB] = useState(true);
  const [generatedSets, setGeneratedSets] = useState<ExamPaper[]>([]);
  const [showMasterKey, setShowMasterKey] = useState(false);

  const masterRows = useMemo(
    () => buildMasterAnswerKeyRows(generatedSets),
    [generatedSets]
  );

  if (!isOpen) return null;

  const handleGenerate = () => {
    const sets = generateExamSets(paper, {
      setCodes,
      shuffleQuestions,
      shuffleMcqOptions,
      shuffleMatchB,
    });
    hapticSuccess();
    setGeneratedSets(sets);
    setShowMasterKey(false);
    onToast(`Generated ${sets.length} anti-cheating sets (${setCodes.join(', ')})!`);
  };

  const handleCopyMasterKey = async () => {
    if (generatedSets.length === 0) return;
    const headers = generatedSets.map((s) => s.meta.setCode || 'SET');
    const lines = [
      `${paper.meta.schoolName} — MASTER ANSWER KEY`,
      `${paper.meta.examName} | ${paper.meta.className} | ${paper.meta.subject}`,
      `Q# | ${headers.join(' | ')}`,
      ...masterRows.map(
        (r) => `Q${r.qNumber} | ${headers.map((h) => r.answersBySet[h] || '—').join(' | ')}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      hapticSuccess();
      onToast('Master Answer Key copied to clipboard!');
    } catch {
      onToast('Could not copy to clipboard');
    }
  };

  const handlePrintMasterKey = () => {
    if (generatedSets.length === 0) return;
    hapticTap();
    const headers = generatedSets.map((s) => s.meta.setCode || 'SET');
    const win = window.open('', '_blank');
    if (!win) {
      onToast('Popup blocked — use Copy Key instead.');
      return;
    }
    const rowsHtml = masterRows
      .map(
        (r) =>
          `<tr><td style="font-weight:700;text-align:center;">Q${r.qNumber}</td>${headers
            .map((h) => `<td>${String(r.answersBySet[h] || '—').replace(/</g, '&lt;')}</td>`)
            .join('')}</tr>`
      )
      .join('');

    win.document.write(`<!doctype html><html><head><title>Master Answer Key</title>
      <style>
        body { font-family: Georgia, serif; padding: 18px; color: #000; }
        h2, p { margin: 2px 0; text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11pt; }
        th, td { border: 1px solid #000; padding: 5px 8px; text-align: left; }
        th { background: #f2f2f2; text-align: center; }
      </style></head><body>
      <h2>${paper.meta.schoolName} — MASTER ANSWER KEY</h2>
      <p><b>${paper.meta.examName}</b> | ${paper.meta.className} | ${paper.meta.subject} | Max Marks: ${paper.meta.maxMarks}</p>
      <table><thead><tr><th style="width:52px;">Q.No</th>${headers
        .map((h) => `<th>${h}</th>`)
        .join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
      <script>window.onload = () => window.print();</script>
      </body></html>`);
    win.document.close();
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
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  Anti-Cheating Multi-Set Builder
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  Generate shuffled Set A / B / C / D + Master Answer Key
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
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* Number of Sets */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-700">How many sets?</label>
            <div className="grid grid-cols-3 gap-1.5">
              {SET_PRESETS.map((p) => {
                const active = p.codes.length === setCodes.length;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setSetCodes(p.codes);
                    }}
                    className={`btn-bouncy py-2 px-2 rounded-2xl text-[11px] font-extrabold border ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shuffle Rules */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShuffleQuestions(!shuffleQuestions);
              }}
              className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border ${
                shuffleQuestions
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Shuffle Q Order: {shuffleQuestions ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShuffleMcqOptions(!shuffleMcqOptions);
              }}
              className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border ${
                shuffleMcqOptions
                  ? 'bg-sky-50 border-sky-300 text-sky-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Shuffle MCQs: {shuffleMcqOptions ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShuffleMatchB(!shuffleMatchB);
              }}
              className={`btn-bouncy py-2 px-2.5 rounded-xl text-[11px] font-extrabold border ${
                shuffleMatchB
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Shuffle Match B: {shuffleMatchB ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="btn-bouncy w-full py-3 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Shuffle className="w-4 h-4" />
            {generatedSets.length > 0 ? 'Re-Shuffle All Sets' : `Generate ${setCodes.length} Sets Now`}
          </button>

          {/* Generated Sets List */}
          {generatedSets.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">
                  Ready Sets (Tap any set to open in A4 Studio &amp; Export PDF)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {generatedSets.map((setPaper, idx) => {
                  const label = setPaper.meta.setCode || `SET - ${setCodes[idx]}`;
                  return (
                    <button
                      key={setPaper.id}
                      type="button"
                      onClick={() => {
                        hapticSuccess();
                        onLoadSetIntoStudio(setPaper, label);
                        onClose();
                      }}
                      className="btn-bouncy p-3 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 text-left space-y-1 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                          {label}
                        </span>
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      </div>
                      <div className="text-[11px] font-bold text-slate-600">
                        {idx === 0 ? 'Original baseline order' : 'Shuffled Qs & Options'}
                      </div>
                      <div className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Open in A4 Studio
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Combined Master Answer Key Toggle */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setShowMasterKey(!showMasterKey);
                    }}
                    className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                    Master Answer Key ({masterRows.length} Qs)
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyMasterKey}
                      className="btn-bouncy px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[10.5px] font-extrabold text-slate-700 flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintMasterKey}
                      className="btn-bouncy px-2.5 py-1 rounded-xl bg-slate-900 text-[10.5px] font-extrabold text-white flex items-center gap-1"
                    >
                      <Printer className="w-3 h-3" /> Print Key
                    </button>
                  </div>
                </div>

                {showMasterKey && (
                  <div className="max-h-48 overflow-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-[10px] border-collapse">
                      <thead className="bg-slate-100 sticky top-0">
                        <tr>
                          <th className="p-1.5 border-b border-slate-200 text-left font-extrabold">
                            Q#
                          </th>
                          {generatedSets.map((s, i) => (
                            <th
                              key={s.id}
                              className="p-1.5 border-b border-slate-200 text-left font-extrabold"
                            >
                              {s.meta.setCode || `SET ${i + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {masterRows.map((row) => (
                          <tr key={row.qNumber} className="border-b border-slate-100">
                            <td className="p-1.5 font-extrabold text-slate-700">Q{row.qNumber}</td>
                            {generatedSets.map((s, i) => {
                              const key = s.meta.setCode || `SET - ${String.fromCharCode(65 + i)}`;
                              return (
                                <td
                                  key={s.id}
                                  className="p-1.5 text-slate-600 max-w-[100px] truncate"
                                >
                                  {row.answersBySet[key]}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200/70 bg-white/85 shrink-0 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-5 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Done
          </button>
        </div>
      </div>
    </div>
  );
};
