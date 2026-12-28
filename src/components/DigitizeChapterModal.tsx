import { SubjectPicker } from './SubjectPicker';
import React, { useEffect, useMemo, useState } from 'react';
import { JsonErrorCard } from './JsonErrorCard';
import { JsonDiagnostic } from '../lib/jsonHealer';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardPaste,
  Copy,
  Eye,
  Layers,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildChapterDigitizePrompt,
  buildMultiChapterDigitizePrompt,
  parseMultiChapterJsonToReviewPapers,
} from '../lib/chapterBank';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { handleModalFocusScroll } from '../lib/keyboard';
import type {
  ChapterReviewContext,
  ExamPaper,
  Language,
  LayoutSettings,
  PaperMeta,
} from '../lib/types';

interface DigitizeChapterModalProps {
  isOpen: boolean;
  defaultMeta: PaperMeta;
  defaultLayout: LayoutSettings;
  prefillContext?: Partial<ChapterReviewContext> | null;
  onClose: () => void;
  onStartChapterReview: (reviewPaper: ExamPaper, questionCount: number) => void;
  onStartMultiChapterReview?: (reviewPapers: ExamPaper[], totalCount: number) => void;
  onToast: (msg: string) => void;
}

const CLASS_CHIPS = [
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];


const CHAPTER_QUICK = ['Ch 1', 'Ch 2', 'Ch 3', 'Ch 4', 'Ch 5', 'Ch 6', 'Ch 7', 'Ch 8', 'Ch 9', 'Ch 10'];

export const DigitizeChapterModal: React.FC<DigitizeChapterModalProps> = ({
  isOpen,
  defaultMeta,
  defaultLayout,
  prefillContext,
  onClose,
  onStartChapterReview,
  onStartMultiChapterReview,
  onToast,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [digitizeMode, setDigitizeMode] = useState<'single' | 'multi'>('multi');
  const [className, setClassName] = useState(defaultMeta.className || 'Class 7');
  const [subject, setSubject] = useState(defaultMeta.subject || 'Science');
  const [chapter, setChapter] = useState('Ch 1: ');
  const [chapterHints, setChapterHints] = useState('');
  const [language, setLanguage] = useState<Language>(defaultMeta.language || 'en');
  const [verbatim, setVerbatim] = useState(true);
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [extraNotes, setExtraNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const [rawJson, setRawJson] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseDiagnostic, setParseDiagnostic] = useState<JsonDiagnostic | undefined>(undefined);

  useEffect(() => {
    if (isOpen) {
      setClassName(prefillContext?.className || defaultMeta.className || 'Class 7');
      setSubject(prefillContext?.subject || defaultMeta.subject || 'Science');
      setLanguage(prefillContext?.language || defaultMeta.language || 'en');
      if (prefillContext?.chapter) {
        setChapter(prefillContext.chapter);
      }
      setParseError(null);
      setCopied(false);
    }
  }, [isOpen, prefillContext, defaultMeta.className, defaultMeta.subject, defaultMeta.language]);

  const ctx: ChapterReviewContext = useMemo(
    () => ({
      className: className.trim() || 'Class 7',
      subject: subject.trim() || 'Science',
      chapter: chapter.trim() || 'Chapter 1',
      language,
    }),
    [className, subject, chapter, language]
  );

  const promptText = useMemo(() => {
    if (digitizeMode === 'multi') {
      return buildMultiChapterDigitizePrompt({
        className: ctx.className,
        subject: ctx.subject,
        language: ctx.language,
        chapterHints,
        verbatim,
        includeAnswers,
        extraNotes,
      });
    }
    return buildChapterDigitizePrompt(ctx, { verbatim, includeAnswers, extraNotes });
  }, [digitizeMode, ctx, chapterHints, verbatim, includeAnswers, extraNotes]);

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    hapticSuccess();
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      onToast(
        digitizeMode === 'multi'
          ? 'Multi-Chapter Prompt copied! Attach 3–5 chapters of exercise photos (+ Index photo if handy).'
          : 'Chapter Digitizer Prompt copied! Attach book exercise photos in AI.'
      );
    } catch {
      onToast('Copy failed — select and copy manually.');
    }
  };

  const handlePasteClipboard = async () => {
    hapticTap();
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        setRawJson(txt);
        setParseError(null);
      } else {
        onToast('Clipboard is empty');
      }
    } catch {
      onToast('Long-press inside the box to paste JSON');
    }
  };

  const handleOpenA4Review = () => {
    const res = parseMultiChapterJsonToReviewPapers(rawJson, ctx, defaultMeta, defaultLayout);
    if (res.error || !res.papers || res.papers.length === 0) {
      setParseError(res.error || 'Could not parse JSON.');
      setParseDiagnostic(res.diagnostic);
      return;
    }
    hapticSuccess();
    setParseError(null);
    setParseDiagnostic(undefined);
    setRawJson('');
    setStep(1);

    if (res.papers.length > 1 && onStartMultiChapterReview) {
      onStartMultiChapterReview(res.papers, res.totalQuestions || 0);
    } else {
      onStartChapterReview(res.papers[0], res.totalQuestions || 0);
    }
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[90vh] overflow-hidden animate-sheet-up"
      >
        {/* Modal Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  Digitize Book Exercises
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  Save exercises once → build offline papers forever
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

          {/* 2-Step Segmented Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                step === 1 ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              1. Copy AI Prompt
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                step === 2 ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              2. Paste JSON → A4
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div
          onFocusCapture={handleModalFocusScroll}
          className="p-4 space-y-3 overflow-y-auto overscroll-contain flex-1"
        >
          {step === 1 ? (
            <>
              {/* Single vs Multi-Chapter Batch Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setDigitizeMode('multi');
                    setCopied(false);
                  }}
                  className={`btn-bouncy p-2.5 rounded-2xl border text-left flex items-center gap-2 ${
                    digitizeMode === 'multi'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold truncate">Multi-Chapter</div>
                    <div className="text-[9.5px] opacity-75">3–5 Ch at once</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setDigitizeMode('single');
                    setCopied(false);
                  }}
                  className={`btn-bouncy p-2.5 rounded-2xl border text-left flex items-center gap-2 ${
                    digitizeMode === 'single'
                      ? 'bg-sky-50 border-sky-400 text-sky-950 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold truncate">Single Chapter</div>
                    <div className="text-[9.5px] opacity-75">1 Ch at a time</div>
                  </div>
                </button>
              </div>

              {/* Class */}
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Class</label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs font-bold mt-0.5"
                />
                <div className="flex gap-1.5 overflow-x-auto mt-1.5 pb-0.5">
                  {CLASS_CHIPS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setClassName(c)}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        className === c
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject */}
              <SubjectPicker value={subject} onChange={setSubject} compact />

              {/* Chapter Input (Single vs Multi-Chapter Optional Hints) */}
              {digitizeMode === 'single' ? (
                <div>
                  <label className="text-xs font-bold text-slate-500 ml-1">Chapter Name</label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder="e.g. Ch 1: Nutrition in Plants"
                    className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-extrabold text-slate-900 mt-0.5"
                  />
                  <div className="flex gap-1.5 overflow-x-auto mt-1.5 pb-0.5">
                    {CHAPTER_QUICK.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          const rest = chapter.includes(':')
                            ? chapter.split(':').slice(1).join(':')
                            : '';
                          setChapter(`${ch}:${rest || ' '}`);
                        }}
                        className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-slate-600 border border-slate-200"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 ml-1">
                    Chapter Titles (Optional — leave blank to auto-detect)
                  </label>
                  <textarea
                    rows={3}
                    value={chapterHints}
                    onChange={(e) => setChapterHints(e.target.value)}
                    placeholder={'Optional — one per line, e.g.\nCh 1: Nutrition in Plants\nCh 2: Nutrition in Animals\n(Or leave blank & attach a photo of the Contents/Index page)'}
                    className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs font-semibold leading-relaxed"
                  />
                </div>
              )}

              {/* Language */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिन्दी' },
                    { id: 'bilingual', label: 'Bilingual' },
                  ] as { id: Language; label: string }[]
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLanguage(l.id)}
                    className={`btn-bouncy py-2 rounded-xl text-xs font-bold border ${
                      language === l.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              {/* Verbatim & Answers Toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVerbatim(!verbatim)}
                  className={`btn-bouncy p-2.5 rounded-2xl border text-left flex items-center gap-2 ${
                    verbatim
                      ? 'bg-sky-50 border-sky-300 text-sky-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Lock className="w-4 h-4 shrink-0 text-sky-600" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold truncate">Verbatim Book</div>
                    <div className="text-[9.5px] opacity-75">{verbatim ? 'ON' : 'OFF'}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIncludeAnswers(!includeAnswers)}
                  className={`btn-bouncy p-2.5 rounded-2xl border text-left flex items-center gap-2 ${
                    includeAnswers
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold truncate">Answer Key</div>
                    <div className="text-[9.5px] opacity-75">{includeAnswers ? 'ON' : 'OFF'}</div>
                  </div>
                </button>
              </div>

              <input
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder="Optional note (e.g. skip activity questions)"
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs"
              />
            </>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-sky-50/80 border border-sky-200/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    {ctx.className} • {ctx.subject}
                  </div>
                  <div className="text-[11px] font-bold text-sky-700 truncate">
                    {digitizeMode === 'multi' ? 'Auto-detects Single or Multi-Chapter JSON' : ctx.chapter}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="btn-bouncy shrink-0 px-2.5 py-1 rounded-xl bg-white border border-sky-200 text-[11px] font-extrabold text-sky-700"
                >
                  Change
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700">
                  Paste AI JSON (1 or Multiple Chapters)
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                    {rawJson.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawJson('');
                          setParseError(null);
                          setParseDiagnostic(undefined);
                          onToast('Cleared JSON');
                        }}
                        className="btn-bouncy whitespace-nowrap px-2.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-extrabold"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handlePasteClipboard}
                      className="btn-bouncy whitespace-nowrap px-3 py-1.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center gap-1 shadow-sm"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      Paste
                    </button>
                  </div>
              </div>

              <textarea
                rows={9}
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  setParseError(null);
                }}
                placeholder='Paste the JSON returned by Gemini / ChatGPT here...'
                className="glass-input w-full rounded-2xl p-3 text-xs font-mono leading-relaxed"
              />

              {parseError && <JsonErrorCard error={parseError} diagnostic={parseDiagnostic} onToast={onToast} />}
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div
          className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          {step === 1 ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="btn-bouncy flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied
                  ? 'Prompt Copied!'
                  : digitizeMode === 'multi'
                  ? 'Copy Multi-Ch Prompt'
                  : 'Copy Chapter Prompt'}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-bouncy px-4 py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center gap-1"
              >
                Paste JSON <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-bouncy px-4 py-3.5 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                disabled={!rawJson.trim()}
                onClick={handleOpenA4Review}
                className="btn-bouncy flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 disabled:opacity-40 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5"
              >
                <Eye className="w-4 h-4" /> Open in A4 Review Studio
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
