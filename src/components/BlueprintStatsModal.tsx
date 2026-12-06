import React, { useMemo } from 'react';
import { BarChart3, BookOpen, CheckCircle2, Star, X } from 'lucide-react';
import { formatMarksValue } from '../lib/paperHelpers';
import type { BankQuestion, DifficultyLevel, ExamPaper } from '../lib/types';

interface BlueprintStatsModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  questionBank?: BankQuestion[];
  onClose: () => void;
}

const OBJECTIVE_TYPES = new Set(['mcq', 'fill', 'tf', 'match', 'assertion']);

export const BlueprintStatsModal: React.FC<BlueprintStatsModalProps> = ({
  isOpen,
  paper,
  questionBank = [],
  onClose,
}) => {
  const stats = useMemo(() => {
    const bankById = new Map<string, BankQuestion>();
    questionBank.forEach((b) => bankById.set(b.id, b));

    let totalQs = 0;
    let totalMarks = 0;
    let objMarks = 0;
    let subjMarks = 0;
    let starredCount = 0;
    let answeredCount = 0;

    const chapterMap = new Map<string, { marks: number; count: number }>();
    const diffCounts: Record<DifficultyLevel | 'untagged', number> = {
      easy: 0,
      medium: 0,
      hard: 0,
      untagged: 0,
    };

    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        const m = Number(q.marks) || 0;
        totalQs += 1;
        totalMarks += m;
        if (q.answer?.trim()) answeredCount += 1;

        if (OBJECTIVE_TYPES.has(q.type)) {
          objMarks += m;
        } else {
          subjMarks += m;
        }

        const bankItem = q.bankId ? bankById.get(q.bankId) : undefined;
        if (bankItem?.starred) starredCount += 1;
        const diff = bankItem?.difficulty || 'untagged';
        diffCounts[diff] += 1;

        const chLabel = bankItem?.chapter || sec.title || 'General';
        const prev = chapterMap.get(chLabel) || { marks: 0, count: 0 };
        chapterMap.set(chLabel, { marks: prev.marks + m, count: prev.count + 1 });
      });
    });

    const chapters = Array.from(chapterMap.entries())
      .map(([name, info]) => ({
        name,
        marks: info.marks,
        count: info.count,
        pct: totalMarks > 0 ? Math.round((info.marks / totalMarks) * 100) : 0,
      }))
      .sort((a, b) => b.marks - a.marks);

    const objPct = totalMarks > 0 ? Math.round((objMarks / totalMarks) * 100) : 0;
    const subjPct = totalMarks > 0 ? 100 - objPct : 0;

    return {
      totalQs,
      totalMarks,
      objMarks,
      subjMarks,
      objPct,
      subjPct,
      starredCount,
      answeredCount,
      chapters,
      diffCounts,
    };
  }, [paper.sections, questionBank]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[85] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] flex flex-col max-h-[88vh] overflow-hidden animate-sheet-up"
      >
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  Blueprint &amp; Chapter Weightage
                </h3>
                <p className="text-[11px] font-bold text-slate-500 truncate">
                  {paper.meta.className} • {paper.meta.subject} • {paper.meta.examName}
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

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {/* Top KPI Row */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-base font-extrabold text-emerald-800">
                {formatMarksValue(stats.totalMarks)} / {paper.meta.maxMarks}
              </div>
              <div className="text-[10px] font-bold text-emerald-700">Total Marks</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-center">
              <div className="text-base font-extrabold text-sky-800">
                {stats.answeredCount}/{stats.totalQs}
              </div>
              <div className="text-[10px] font-bold text-sky-700">Answer Key</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
              <div className="text-base font-extrabold text-amber-800 flex items-center justify-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                {stats.starredCount}
              </div>
              <div className="text-[10px] font-bold text-amber-700">★ Important</div>
            </div>
          </div>

          {/* Objective vs Subjective Ratio */}
          <div className="p-3 rounded-2xl bg-white/90 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="text-sky-700">
                Objective: {formatMarksValue(stats.objMarks)}m ({stats.objPct}%)
              </span>
              <span className="text-pink-600">
                Subjective: {formatMarksValue(stats.subjMarks)}m ({stats.subjPct}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-pink-100 overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
                style={{ width: `${stats.objPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-pink-500 to-amber-500 transition-all"
                style={{ width: `${stats.subjPct}%` }}
              />
            </div>
          </div>

          {/* Chapter / Section Weightage Breakdown */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> Chapter / Section Marks Weightage
            </div>
            <div className="space-y-2">
              {stats.chapters.map((ch) => (
                <div
                  key={ch.name}
                  className="p-2.5 rounded-2xl bg-white/90 border border-slate-200/80 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                    <span className="text-slate-800 truncate">{ch.name}</span>
                    <span className="shrink-0 text-emerald-700">
                      {formatMarksValue(ch.marks)}m ({ch.pct}%) • {ch.count} Qs
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500"
                      style={{ width: `${Math.max(4, ch.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Difficulty Mix Breakdown */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">Difficulty Breakdown</div>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-sm font-extrabold text-emerald-700">{stats.diffCounts.easy}</div>
                <div className="text-[9.5px] font-bold text-emerald-800">Easy</div>
              </div>
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-sm font-extrabold text-amber-700">{stats.diffCounts.medium}</div>
                <div className="text-[9.5px] font-bold text-amber-800">Medium</div>
              </div>
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-sm font-extrabold text-rose-700">{stats.diffCounts.hard}</div>
                <div className="text-[9.5px] font-bold text-rose-800">Hard</div>
              </div>
              <div className="p-2 rounded-xl bg-white border border-slate-200">
                <div className="text-sm font-extrabold text-slate-600">{stats.diffCounts.untagged}</div>
                <div className="text-[9.5px] font-bold text-slate-500">Untagged</div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 border-t border-slate-200/70 bg-white/85 shrink-0 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-5 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" /> Got It
          </button>
        </div>
      </div>
    </div>
  );
};
