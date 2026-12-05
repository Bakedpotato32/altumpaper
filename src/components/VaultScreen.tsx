import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { hapticTap, hapticWarn } from '../lib/haptics';
import { calculatePaperMarks } from '../lib/storage';
import type { BankQuestion, ExamPaper } from '../lib/types';

interface VaultScreenProps {
  papers: ExamPaper[];
  questionBank: BankQuestion[];
  currentPaperId: string;
  onOpenPaper: (paper: ExamPaper) => void;
  onDuplicatePaper: (paper: ExamPaper) => void;
  onDeletePaper: (id: string) => void;
  onCreateNew: () => void;
  onInsertBankQuestion?: (entry: BankQuestion) => void;
  onDeleteBankQuestion?: (id: string) => void;
  onBackupVault: () => void;
  onRestoreVault: (rawJson: string) => void;
  onOpenBookBank?: () => void;
}

export const VaultScreen: React.FC<VaultScreenProps> = ({
  papers,
  questionBank,
  currentPaperId,
  onOpenPaper,
  onDuplicatePaper,
  onDeletePaper,
  onCreateNew,
  onBackupVault,
  onRestoreVault,
  onOpenBookBank,
}) => {
  const [schoolFilter, setSchoolFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const schoolList = useMemo(
    () => Array.from(new Set(papers.map((p) => p.meta.schoolName).filter(Boolean))),
    [papers]
  );

  const classList = useMemo(
    () =>
      Array.from(
        new Set(
          papers
            .filter((p) => schoolFilter === 'ALL' || p.meta.schoolName === schoolFilter)
            .map((p) => p.meta.className)
            .filter(Boolean)
        )
      ),
    [papers, schoolFilter]
  );

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return papers.filter((p) => {
      if (schoolFilter !== 'ALL' && p.meta.schoolName !== schoolFilter) return false;
      if (classFilter !== 'ALL' && p.meta.className !== classFilter) return false;
      if (q) {
        const hay = `${p.meta.schoolName} ${p.meta.className} ${p.meta.subject} ${p.meta.examName} ${p.meta.setCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [papers, schoolFilter, classFilter, searchQuery]);

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onRestoreVault(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 pb-32">
      {/* Top Vault Header & Backup Controls */}
      <section className="liquid-surface rounded-[28px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-md shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">Exam Vault</h2>
              <p className="text-[11px] font-bold text-slate-500">
                {papers.length} Saved Paper{papers.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onCreateNew();
            }}
            className="btn-bouncy shrink-0 px-3.5 py-2 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> New Paper
          </button>
        </div>

        {/* Full Offline Backup & Restore */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onBackupVault();
            }}
            className="btn-bouncy py-2.5 px-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Backup All
          </button>

          <label className="btn-bouncy cursor-pointer py-2.5 px-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold flex items-center justify-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-sky-500" /> Restore JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Search + School & Class Filter Chips */}
      {papers.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, class, exam, or set..."
              className="glass-input w-full rounded-2xl pl-9 pr-3.5 py-2.5 text-xs font-semibold"
            />
          </div>

          {schoolList.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setSchoolFilter('ALL');
                  setClassFilter('ALL');
                }}
                className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                  schoolFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'glass-pill text-slate-600 border-white'
                }`}
              >
                All Schools
              </button>
              {schoolList.map((sch) => (
                <button
                  key={sch}
                  type="button"
                  onClick={() => {
                    setSchoolFilter(sch);
                    setClassFilter('ALL');
                  }}
                  className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${
                    schoolFilter === sch
                      ? 'bg-sky-500 text-white border-sky-500'
                      : 'glass-pill text-slate-600 border-white'
                  }`}
                >
                  {sch}
                </button>
              ))}
            </div>
          )}

          {classList.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setClassFilter('ALL')}
                className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[10.5px] font-bold border ${
                  classFilter === 'ALL'
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                All Classes
              </button>
              {classList.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`btn-bouncy shrink-0 px-3 py-1 rounded-full text-[10.5px] font-bold border ${
                    classFilter === cls
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saved Papers List */}
      {filteredPapers.length === 0 ? (
        <div className="liquid-surface rounded-[26px] p-6 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-xs font-extrabold text-slate-600">
            {papers.length === 0 ? 'No saved exam papers yet' : 'No papers match your filter'}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredPapers.map((p) => {
            const isActive = p.id === currentPaperId;
            const totalQs = p.sections.reduce((acc, s) => acc + s.questions.length, 0);
            const marks = calculatePaperMarks(p);
            const dateStr = new Date(p.updatedAt).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
            });

            return (
              <div
                key={p.id}
                onClick={() => {
                  hapticTap();
                  onOpenPaper(p);
                }}
                className={`btn-bouncy cursor-pointer rounded-[24px] p-3.5 border transition-all space-y-2.5 ${
                  isActive
                    ? 'bg-sky-50/90 border-sky-400 ring-2 ring-sky-400/30 shadow-md'
                    : 'liquid-surface border-white/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 text-[10px] font-extrabold">
                        {p.meta.className}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-800 text-[10px] font-extrabold">
                        {p.meta.examName}
                      </span>
                      {p.meta.setCode && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                          Set {p.meta.setCode}
                        </span>
                      )}
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500 text-white text-[10px] font-extrabold">
                          Open
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {p.meta.subject} — {marks} Marks ({totalQs} Qs)
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 truncate">
                      {p.meta.schoolName} • {dateStr}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      hapticTap();
                      onDuplicatePaper(p);
                    }}
                    className="btn-bouncy px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-500" /> Duplicate
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      hapticWarn();
                      onDeletePaper(p.id);
                    }}
                    className="btn-bouncy p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-500"
                    title="Delete Paper"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Link to Dedicated Book Bank Tab */}
      {onOpenBookBank && (
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenBookBank();
          }}
          className="btn-bouncy w-full p-3.5 rounded-[24px] bg-gradient-to-r from-emerald-500/12 via-teal-500/12 to-sky-500/12 border border-white flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">
                Offline Book Bank ({questionBank.length} Qs)
              </div>
              <div className="text-[10.5px] font-semibold text-slate-600 truncate">
                Manage digitized chapters &amp; auto-generate papers
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
        </button>
      )}
    </div>
  );
};
