import React, { useState } from 'react';
import { AlertCircle, ClipboardPaste, FileJson, Sparkles, Wand2, X } from 'lucide-react';
import { parseAIResponseToPaper } from '../lib/jsonParser';
import { readFromClipboard } from '../lib/storage';
import { ExamPaper, LayoutSettings, PaperMeta } from '../lib/types';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  meta: PaperMeta;
  layout: LayoutSettings;
  onImportSuccess: (paper: ExamPaper) => void;
  onLoadDemo: () => void;
  onToast: (msg: string) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  meta,
  layout,
  onImportSuccess,
  onLoadDemo,
  onToast,
}) => {
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePasteFromClipboard = async () => {
    setError(null);
    const clip = await readFromClipboard();
    if (!clip) {
      setError('Clipboard is empty or blocked. Long-press inside the box below and tap Paste.');
      return;
    }
    setRawText(clip);
    onToast('Pasted from clipboard!');
  };

  const handleBuildPaper = () => {
    setError(null);
    const result = parseAIResponseToPaper(rawText, meta, layout);
    if (result.error || !result.paper) {
      setError(result.error || 'Invalid JSON format.');
      return;
    }
    onImportSuccess(result.paper);
    onToast(
      `Imported ${result.stats?.questions} questions (${result.stats?.totalMarks} marks)!`
    );
    setRawText('');
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-slate-900/30 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] p-4 space-y-3 max-h-[90vh] flex flex-col animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white flex items-center justify-center shadow-sm">
              <FileJson className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Import AI JSON</h3>
              <p className="text-[11px] text-slate-500">Auto-cleans chat text, fences &amp; LaTeX</p>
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

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePasteFromClipboard}
            className="btn-bouncy flex-1 py-2.5 rounded-2xl bg-sky-500/12 text-sky-700 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <ClipboardPaste className="w-4 h-4" />
            1-Tap Paste
          </button>
          <button
            type="button"
            onClick={() => {
              onLoadDemo();
              onClose();
            }}
            className="btn-bouncy px-3.5 py-2.5 rounded-2xl bg-emerald-500/12 text-emerald-700 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Demo Paper
          </button>
        </div>

        <textarea
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            if (error) setError(null);
          }}
          placeholder='Paste the entire reply from Gemini, ChatGPT, or Claude here...'
          className="glass-input w-full flex-1 min-h-[200px] rounded-2xl p-3 text-xs font-mono text-slate-700 resize-none"
        />

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleBuildPaper}
          className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-sky-500 to-blue-500 text-white font-extrabold text-sm shadow-lg shadow-sky-200 flex items-center justify-center gap-2"
        >
          <Wand2 className="w-4 h-4" />
          Build Monochrome A4 Paper
        </button>
      </div>
    </div>
  );
};
