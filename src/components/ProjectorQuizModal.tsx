import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Timer,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { formatMarksValue } from '../lib/paperHelpers';
import type { ExamPaper, QuestionItem } from '../lib/types';
import { MathText } from './MathText';

interface ProjectorQuizModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  onClose: () => void;
}

interface SlideItem {
  qNumber: number;
  sectionTitle: string;
  wordBank?: string[];
  question: QuestionItem;
}

const TIMER_PRESETS = [0, 15, 30, 60];

export const ProjectorQuizModal: React.FC<ProjectorQuizModalProps> = ({
  isOpen,
  paper,
  onClose,
}) => {
  const slides: SlideItem[] = useMemo(() => {
    const list: SlideItem[] = [];
    let num = 1;
    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        list.push({
          qNumber: num++,
          sectionTitle: sec.title,
          wordBank: sec.wordBank,
          question: q,
        });
      });
    });
    return list;
  }, [paper.sections]);

  const [index, setIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [darkTheme, setDarkTheme] = useState(false);
  const [fontScale, setFontScale] = useState(1.15);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Classroom countdown timer
  const [timerDuration, setTimerDuration] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setShowAnswer(false);
      setTimerRunning(false);
      setSecondsLeft(timerDuration);
    }
  }, [isOpen, timerDuration]);

  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) {
      if (timerRunning && secondsLeft === 0) {
        setTimerRunning(false);
        hapticSuccess();
      }
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, secondsLeft]);

  if (!isOpen || slides.length === 0) return null;

  const current = slides[Math.min(index, slides.length - 1)];
  const q = current.question;

  const goToSlide = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= slides.length) return;
    hapticTap();
    setIndex(nextIdx);
    setShowAnswer(false);
    if (timerDuration > 0) {
      setSecondsLeft(timerDuration);
      setTimerRunning(true);
    }
  };

  const toggleFullscreen = async () => {
    hapticTap();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore if WebView disallows Fullscreen API
    }
  };

  const cycleTimer = () => {
    hapticTap();
    const curIdx = TIMER_PRESETS.indexOf(timerDuration);
    const nextDur = TIMER_PRESETS[(curIdx + 1) % TIMER_PRESETS.length];
    setTimerDuration(nextDur);
    setSecondsLeft(nextDur);
    setTimerRunning(nextDur > 0);
  };

  // Detect correct MCQ option index when Answer is revealed
  const correctMcqIdx = (() => {
    if (!showAnswer || q.type !== 'mcq' || !q.answer || !q.options?.length) return -1;
    const m = q.answer.trim().match(/^\(?([a-fA-F])\)?/);
    if (m) return m[1].toLowerCase().charCodeAt(0) - 97;
    const lower = q.answer.trim().toLowerCase();
    return q.options.findIndex((o) => o.trim().toLowerCase() === lower);
  })();

  const bgClass = darkTheme
    ? 'bg-slate-950 text-white'
    : 'bg-gradient-to-br from-emerald-50 via-sky-50 to-pink-50 text-slate-900';
  const cardClass = darkTheme
    ? 'bg-slate-900/95 border-slate-700/80 text-white'
    : 'bg-white/95 border-white text-slate-900 shadow-xl shadow-sky-900/5';

  return (
    <div className={`no-print fixed inset-0 z-[95] flex flex-col ${bgClass}`}>
      {/* Top Projector Bar */}
      <div
        className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
          darkTheme ? 'border-slate-800 bg-slate-900/80' : 'border-white/80 bg-white/75 backdrop-blur-md'
        }`}
      >
        <div className="min-w-0">
          <div className="text-xs font-extrabold truncate">
            {paper.meta.className} • {paper.meta.subject} — {current.sectionTitle}
          </div>
          <div className={`text-[10.5px] font-bold ${darkTheme ? 'text-slate-400' : 'text-slate-500'}`}>
            Slide {index + 1} of {slides.length} • {formatMarksValue(q.marks)} Marks
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={cycleTimer}
            className={`btn-bouncy px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 border ${
              timerDuration > 0
                ? secondsLeft <= 5 && timerRunning
                  ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                  : 'bg-amber-500 text-white border-amber-500'
                : darkTheme
                ? 'bg-slate-800 text-slate-200 border-slate-700'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            {timerDuration > 0 ? `${secondsLeft}s` : 'Timer'}
          </button>

          {timerDuration > 0 && (
            <>
              <button
                type="button"
                onClick={() => setTimerRunning(!timerRunning)}
                className="btn-bouncy p-1.5 rounded-xl bg-slate-800 text-white"
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSecondsLeft(timerDuration);
                  setTimerRunning(true);
                }}
                className="btn-bouncy p-1.5 rounded-xl bg-slate-800 text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.15).toFixed(2))))}
            className={`btn-bouncy p-1.5 rounded-xl border ${
              darkTheme ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}
            title="Decrease font"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFontScale((s) => Math.min(1.9, Number((s + 0.15).toFixed(2))))}
            className={`btn-bouncy p-1.5 rounded-xl border ${
              darkTheme ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}
            title="Increase font"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setDarkTheme(!darkTheme);
            }}
            className={`btn-bouncy p-1.5 rounded-xl border ${
              darkTheme ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-white border-slate-200 text-slate-700'
            }`}
            title="Toggle Light / Dark Projector Theme"
          >
            {darkTheme ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`btn-bouncy p-1.5 rounded-xl border hidden sm:flex ${
              darkTheme ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
              onClose();
            }}
            className="btn-bouncy p-1.5 rounded-xl bg-rose-500 text-white"
            title="Exit Projector Mode"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex items-center justify-center">
        <div
          className={`w-full max-w-4xl rounded-[32px] border p-5 sm:p-8 space-y-5 transition-all ${cardClass}`}
          style={{ fontSize: `${fontScale}rem` }}
        >
          {/* Question Badge Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-sm font-extrabold">
              Question {current.qNumber}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                darkTheme ? 'bg-slate-800 text-sky-300' : 'bg-sky-50 text-sky-700 border border-sky-200'
              }`}
            >
              {q.type} • {formatMarksValue(q.marks)} Marks
            </span>
          </div>

          {/* Help Box for Fill-ups */}
          {current.wordBank && current.wordBank.length > 0 && q.type === 'fill' && (
            <div
              className={`p-3 rounded-2xl border flex flex-wrap gap-2 items-center ${
                darkTheme ? 'bg-slate-800/80 border-slate-700' : 'bg-emerald-50/70 border-emerald-200'
              }`}
            >
              <span className="text-xs font-extrabold uppercase opacity-75">Help Box:</span>
              {current.wordBank.map((w, i) => (
                <span
                  key={i}
                  className="px-2.5 py-0.5 rounded-full bg-white text-emerald-900 border border-emerald-300 text-sm font-bold"
                >
                  {w}
                </span>
              ))}
            </div>
          )}

          {/* Passage */}
          {q.type === 'passage' && q.passageText && (
            <div
              className={`p-4 rounded-2xl border text-[0.88em] leading-relaxed ${
                darkTheme ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              {q.passageTitle && <div className="font-extrabold mb-1">{q.passageTitle}</div>}
              <MathText text={q.passageText} />
            </div>
          )}

          {/* Question Text */}
          <div className="font-extrabold leading-snug text-[1.2em]">
            <MathText text={q.text} />
          </div>

          {/* Assertion / Reason */}
          {q.type === 'assertion' && (q.assertionText || q.reasonText) && (
            <div
              className={`p-4 rounded-2xl border space-y-2 text-[0.95em] ${
                darkTheme ? 'bg-slate-800/70 border-slate-700' : 'bg-sky-50/70 border-sky-200'
              }`}
            >
              <div>
                <b>Assertion (A):</b> <MathText text={q.assertionText || ''} />
              </div>
              <div>
                <b>Reason (R):</b> <MathText text={q.reasonText || ''} />
              </div>
            </div>
          )}

          {/* MCQ Options */}
          {q.type === 'mcq' && q.options && q.options.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {q.options.map((opt, idx) => {
                const isRight = showAnswer && idx === correctMcqIdx;
                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl border-2 font-bold flex items-center gap-3 transition-all ${
                      isRight
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow-lg scale-[1.01]'
                        : darkTheme
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0 ${
                        isRight ? 'bg-white text-emerald-700' : 'bg-slate-900 text-white'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug">
                      <MathText text={opt} />
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Match Pairs */}
          {q.type === 'match' && q.matchPairs && q.matchPairs.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase opacity-70">Column A</div>
                {q.matchPairs.map((p, i) => (
                  <div
                    key={i}
                    className={`p-2.5 rounded-xl border font-bold ${
                      darkTheme ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    {i + 1}. <MathText text={p.left} />
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase opacity-70">Column B</div>
                {q.matchPairs.map((p, i) => (
                  <div
                    key={i}
                    className={`p-2.5 rounded-xl border font-bold ${
                      darkTheme ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    ({String.fromCharCode(97 + i)}) <MathText text={p.right} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sub-parts */}
          {q.subParts && q.subParts.length > 0 && (
            <ol className="list-decimal pl-6 space-y-1.5 font-semibold text-[0.95em]">
              {q.subParts.map((sp, i) => (
                <li key={i}>
                  <MathText text={sp} />
                </li>
              ))}
            </ol>
          )}

          {/* Code block */}
          {q.codeBlock && (
            <pre className="p-4 rounded-2xl bg-slate-950 text-emerald-300 text-sm overflow-x-auto border border-slate-700">
              {q.codeBlock}
            </pre>
          )}

          {/* Revealed Answer Card */}
          {showAnswer && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg space-y-1 animate-sheet-up">
              <div className="text-xs font-extrabold uppercase tracking-wider text-white/85">
                Correct Answer
              </div>
              <div className="font-extrabold text-[1.05em] leading-snug">
                <MathText text={q.answer || 'No answer saved for this question yet.'} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Projector Navigation Dock */}
      <div
        className={`p-3 border-t shrink-0 flex items-center justify-between gap-2 ${
          darkTheme ? 'border-slate-800 bg-slate-900/90' : 'border-white/80 bg-white/85 backdrop-blur-md'
        }`}
      >
        <button
          type="button"
          disabled={index === 0}
          onClick={() => goToSlide(index - 1)}
          className={`btn-bouncy px-4 py-3 rounded-2xl font-extrabold text-xs disabled:opacity-35 flex items-center gap-1 border ${
            darkTheme ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>

        <button
          type="button"
          onClick={() => {
            hapticSuccess();
            setShowAnswer(!showAnswer);
          }}
          className={`btn-bouncy flex-1 max-w-xs py-3 rounded-2xl font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5 ${
            showAnswer
              ? 'bg-slate-800 text-white'
              : 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white'
          }`}
        >
          {showAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showAnswer ? 'Hide Answer' : 'Reveal Answer'}
        </button>

        <button
          type="button"
          disabled={index >= slides.length - 1}
          onClick={() => goToSlide(index + 1)}
          className="btn-bouncy px-4 py-3 rounded-2xl bg-slate-900 disabled:opacity-35 text-white font-extrabold text-xs flex items-center gap-1"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
