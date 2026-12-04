import React, { useState } from 'react';
import { Copy, FileText, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { calculatePaperMarks } from '../lib/storage';
import { ExamPaper } from '../lib/types';

interface VaultScreenProps {
  papers: ExamPaper[];
  currentPaperId: string;
  onOpenPaper: (paper: ExamPaper) => void;
  onDuplicatePaper: (paper: ExamPaper) => void;
  onDeletePaper: (id: string) => void;
  onCreateNew: () => void;
}

export const VaultScreen: React.FC<VaultScreenProps> = ({
  papers,
  currentPaperId,
  onOpenPaper,
  onDuplicatePaper,
  onDeletePaper,
  onCreateNew,
}) => {
  const [query, setQuery] = useState('');

  const filtered = papers.filter((p) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      p.meta.schoolName.toLowerCase().includes(q) ||
      p.meta.subject.toLowerCase().includes(q) ||
      p.meta.className.toLowerCase().includes(q) ||
      p.meta.examName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 pb-28 animate-pop-in">
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white flex items-center justify-center shadow-sm">
              <FolderOpen className="w-4 h-4"/>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Offline Paper Vault</h2>
              <p className="text-[11px] text-slate-500">{papers.length} saved exam paper(s)</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateNew}
            className="btn-bouncy px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold flex items-center gap-1 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5"/> New Paper
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"/>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by class, subject, school, or exam..."
            className="glass-input w-full rounded-2xl pl-9 pr-3.5 py-2.5 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-2">
          <FileText className="w-10 h-10 text-sky-400 mx-auto"/>
          <div className="text-sm font-bold text-slate-700">No saved papers yet</div>
          <p className="text-xs text-slate-500">
            Every paper you import or edit automatically saves here for offline reprinting.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((p) => {
            const isCurrent = p.id === currentPaperId;
            const totalMarks = calculatePaperMarks(p);
            const qCount = p.sections.reduce((s, sec) => s + sec.questions.length, 0);
            const dateStr = new Date(p.updatedAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
            });

            return (
              <div
                key={p.id}
                onClick={() => onOpenPaper(p)}
                className={`btn-bouncy glass-card rounded-3xl p-3.5 cursor-pointer border transition-all ${
                  isCurrent ? 'border-sky-400 ring-2 ring-sky-200/70' : 'border-white/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700">
                        {p.meta.className}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                        {p.meta.subject}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        {totalMarks}m • {qCount}Q
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-800 truncate mt-1">
                      {p.meta.examName} — {p.meta.schoolName}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Session {p.meta.session} • Updated {dateStr}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicatePaper(p);
                      }}
                      title="Duplicate paper"
                      className="btn-bouncy p-2 rounded-xl bg-white/80 border border-slate-200 text-slate-600"
                    >
                      <Copy className="w-3.5 h-3.5"/>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePaper(p.id);
                      }}
                      title="Delete paper"
                      className="btn-bouncy p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5"/>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
