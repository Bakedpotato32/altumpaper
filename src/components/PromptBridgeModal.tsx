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
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-3">
      <div className="glass-card w-full max-w-lg rounded-3xl p-4 space-y-3 max-h-[88vh] flex flex-col animate-slide-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-sky-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">AI Prompt Ready</h3>
              <p className="text-[11px] text-slate-500">Copy → Attach Photos in AI → Paste JSON back</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-white/80 border border-slate-200 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200/70 p-2">
            <div className="text-[10px] font-extrabold text-emerald-700">STEP 1</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Copy this prompt</div>
          </div>
          <div className="rounded-2xl bg-sky-50/90 border border-sky-200/70 p-2">
            <div className="text-[10px] font-extrabold text-sky-700">STEP 2</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Send + Photos in AI</div>
          </div>
          <div className="rounded-2xl bg-pink-50/90 border border-pink-200/70 p-2">
            <div className="text-[10px] font-extrabold text-pink-700">STEP 3</div>
            <div className="text-[10px] text-slate-600 mt-0.5">Copy &amp; Paste JSON</div>
          </div>
        </div>

        <textarea
          readOnly
          value={promptText}
          className="glass-input w-full flex-1 min-h-[210px] rounded-2xl p-3 text-[11px] font-mono text-slate-700 leading-relaxed resize-none"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-bouncy flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-bold text-xs shadow-md shadow-sky-200 flex items-center justify-center gap-1.5"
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
            className="btn-bouncy px-4 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-bold text-xs shadow-md shadow-pink-200 flex items-center justify-center gap-1"
          >
            Paste JSON <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
