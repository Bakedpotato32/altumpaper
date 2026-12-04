import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Sparkles, X } from 'lucide-react';
import { copyToClipboard } from '../lib/storage';

interface PromptBridgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  promptText: string;
  onProceedToImport: () => void;
  onToast: (msg: string) => void;
}

export const PromptBridgeModal: React.FC<PromptBridgeModalProps> = ({
  isOpen,
  onClose,
  promptText,
  onProceedToImport,
  onToast,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await copyToClipboard(promptText);
    if (ok) {
      setCopied(true);
      onToast('Prompt copied! Open Gemini, ChatGPT, or Claude & attach photos.');
      setTimeout(() => setCopied(false), 2500);
    } else {
      onToast('Could not copy automatically — select text manually.');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-slate-900/30 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] p-4 space-y-3 max-h-[88vh] flex flex-col animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">AI Prompt Ready</h3>
              <p className="text-[11px] text-slate-500">Copy → Attach Photos in AI → Paste JSON back</p>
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

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-2xl bg-emerald-500/10 p-2">
            <div className="text-[10px] font-extrabold text-emerald-700">1. COPY</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Tap Copy below</div>
          </div>
          <div className="rounded-2xl bg-sky-500/10 p-2">
            <div className="text-[10px] font-extrabold text-sky-700">2. SEND</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Attach photos in AI</div>
          </div>
          <div className="rounded-2xl bg-pink-500/10 p-2">
            <div className="text-[10px] font-extrabold text-pink-700">3. PASTE</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Bring JSON back</div>
          </div>
        </div>

        <textarea
          readOnly
          value={promptText}
          className="glass-input w-full flex-1 min-h-[200px] rounded-2xl p-3 text-[11px] font-mono text-slate-700 leading-relaxed resize-none"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-bouncy flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-xs shadow-lg shadow-sky-200 flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Prompt'}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onProceedToImport();
            }}
            className="btn-bouncy px-4 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-extrabold text-xs shadow-lg shadow-pink-200 flex items-center justify-center gap-1"
          >
            Paste JSON <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
