import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Wrench } from 'lucide-react';
import { JsonDiagnostic } from '../lib/jsonHealer';
async function copyTextSafe(text: string): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fallback for Android WebView
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}
import { hapticSuccess } from '../lib/haptics';

interface JsonErrorCardProps {
  error: string;
  diagnostic?: JsonDiagnostic;
  onToast?: (msg: string) => void;
}

export const JsonErrorCard: React.FC<JsonErrorCardProps> = ({
  error,
  diagnostic,
  onToast,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyFixPrompt = async () => {
    if (!diagnostic?.aiFixPrompt) return;
    hapticSuccess();
    await copyTextSafe(diagnostic.aiFixPrompt);
    setCopied(true);
    onToast?.('Copied AI Fix Prompt! Paste it back to Gemini/ChatGPT.');
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="rounded-2xl bg-rose-50/95 border border-rose-200/90 p-3 space-y-2.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-extrabold text-rose-900 leading-snug">
              {error}
            </div>
            {diagnostic && (
              <div className="text-[10.5px] font-semibold text-rose-700/90 mt-0.5">
                Line {diagnostic.line}, Col {diagnostic.column} • {diagnostic.message}
              </div>
            )}
          </div>
        </div>
      </div>

      {diagnostic && diagnostic.snippetLines.length > 0 && (
        <div className="rounded-xl bg-slate-900 text-slate-200 p-2.5 font-mono text-[10.5px] overflow-x-auto leading-relaxed">
          {diagnostic.snippetLines.map((ln) => (
            <div
              key={ln.lineNo}
              className={
                ln.isError
                  ? 'bg-rose-500/25 text-rose-200 -mx-2.5 px-2.5 py-0.5 border-l-2 border-rose-400'
                  : 'opacity-75'
              }
            >
              <span className="inline-block w-8 text-slate-500 select-none text-right pr-2">
                {ln.lineNo}
              </span>
              <span className="whitespace-pre">{ln.text || ' '}</span>
              {ln.isError && ln.caretCol && (
                <div className="text-rose-400 font-extrabold whitespace-pre">
                  {' '.repeat(8 + Math.max(0, Math.min(ln.caretCol - 1, 60)))}^ HERE
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {diagnostic?.aiFixPrompt && (
        <button
          type="button"
          onClick={handleCopyFixPrompt}
          className="btn-bouncy w-full py-2 px-3 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              Copied Fix Prompt — Paste to AI!
            </>
          ) : (
            <>
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              Copy Fix Prompt for AI
              <Copy className="w-3 h-3 opacity-70 ml-0.5" />
            </>
          )}
        </button>
      )}
    </div>
  );
};
