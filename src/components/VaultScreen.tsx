import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { calculatePaperMarks } from '../lib/storage';
import { BankQuestion, ExamPaper } from '../lib/types';
import { MathText } from './MathText';

interface VaultScreenProps {
  papers: ExamPaper[];
  questionBank: BankQuestion[];
  currentPaperId: string;
  onOpenPaper: (paper: ExamPaper) => void;
  onDuplicatePaper: (paper: ExamPaper) => void;
  onDeletePaper: (id: string) => void;
  onCreateNew: () => void;
  onInsertBankQuestion: (entry: BankQuestion) => void;
  onDeleteBankQuestion: (bankId: string) => void;
  onBackupVault: () => void;
  onRestoreVault: (rawJson: string) => void;
}

export const VaultScreen: React.FC<VaultScreenProps> = ({
  papers,
  questionBank,
  currentPaperId,
  onOpenPaper,
  onDuplicatePaper,
  onDeletePaper,
  onCreateNew,
  onInsertBankQuestion,
  onDeleteBankQuestion,
  onBackupVault,
  onRestoreVault,
}) => {
  const [subTab, setSubTab] = useState<'papers' | 'bank'>('papers');
  const [query, setQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onRestoreVault(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const bankSubjects = useMemo(() => {
    const set = new Set<string>();
    questionBank.forEach((b) => {
      if (b.subject.trim()) set.add(b.subject.trim());
    });
    return ['All', ...Array.from(set)];
  }, [questionBank]);

  const filteredPapers = papers.filter((p) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      p.meta.schoolName.toLowerCase().includes(q) ||
      p.meta.subject.toLowerCase().includes(q) ||
      p.meta.className.toLowerCase().includes(q) ||
      p.meta.examName.toLowerCase().includes(q)
    );
  });

  const filteredBank = questionBank.filter((b) => {
    if (selectedSubject !== 'All' && b.subject.trim() !== selectedSubject) {
      return false;
    }
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      b.subject.toLowerCase().includes(q) ||
      b.className.toLowerCase().includes(q) ||
      b.question.text.toLowerCase().includes(q) ||
      b.question.type.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 pb-28 animate-pop-in" onClick={() => setConfirmDeleteId(null)}>
      {/* Header + Backup/Restore Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="liquid-surface rounded-[28px] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white flex items-center justify-center shadow-sm">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Vault &amp; Q-Bank</h2>
              <p className="text-[11px] text-slate-500">
                {papers.length} paper(s) • {questionBank.length} banked Q(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateNew}
            className="btn-bouncy px-3.5 py-2.5 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Paper
          </button>
        </div>

        {/* 1-Tap Backup & Restore Bar */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onBackupVault}
            className="btn-bouncy py-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-200/70 text-emerald-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Backup to Downloads
          </button>

          <label className="btn-bouncy cursor-pointer py-2.5 rounded-2xl bg-sky-500/12 border border-sky-200/70 text-sky-800 text-xs font-extrabold flex items-center justify-center gap-1.5">
            <Upload className="w-4 h-4" /> Restore Backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </div>

        {/* Segmented Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100/90">
          <button
            type="button"
            onClick={() => setSubTab('papers')}
            className={`btn-bouncy py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
              subTab === 'papers' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            <FileText className="w-4 h-4" /> Papers ({papers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bank')}
            className={`btn-bouncy py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
              subTab === 'bank' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            <Bookmark className="w-4 h-4" /> Q-Bank ({questionBank.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              subTab === 'papers'
                ? 'Search class, subject, school, or exam...'
                : 'Search banked questions...'
            }
            className="glass-input w-full rounded-2xl pl-10 pr-3.5 py-2.5 text-xs font-medium"
          />
        </div>

        {/* Subject Filter Chips in Q-Bank */}
        {subTab === 'bank' && bankSubjects.length > 2 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {bankSubjects.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSelectedSubject(subj)}
                className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  selectedSubject === subj
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Saved Papers List */}
      {subTab === 'papers' ? (
        filteredPapers.length === 0 ? (
          <div className="liquid-surface rounded-[28px] p-8 text-center space-y-2">
            <FileText className="w-10 h-10 text-sky-400 mx-auto" />
            <div className="text-sm font-extrabold text-slate-800">No saved papers yet</div>
            <p className="text-xs text-slate-500">
              Every paper you import or edit automatically saves here for offline reprinting.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPapers.map((p) => {
              const isCurrent = p.id === currentPaperId;
              const isConfirming = confirmDeleteId === p.id;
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
                  className={`btn-bouncy liquid-surface rounded-[26px] p-4 cursor-pointer transition-all space-y-2.5 ${
                    isCurrent ? 'ring-2 ring-sky-400/80' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-500/15 text-sky-700">
                          {p.meta.className}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700">
                          {p.meta.subject}
                        </span>
                        {p.meta.setCode && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-900 text-white">
                            Set {p.meta.setCode}
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800">
                          {totalMarks}m • {qCount}Q
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 truncate mt-1.5">
                        {p.meta.examName} — {p.meta.schoolName}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Session {p.meta.session} • Updated {dateStr}
                      </p>
                    </div>
                  </div>

                  {/* Clean Thumb-Friendly Footer Row */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60"
                  >
                    <button
                      type="button"
                      onClick={() => onDuplicatePaper(p)}
                      className="btn-bouncy px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Duplicate
                    </button>

                    {isConfirming ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePaper(p.id);
                          setConfirmDeleteId(null);
                        }}
                        className="btn-bouncy px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Tap to Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="btn-bouncy px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : /* Offline Question Bank List */
      filteredBank.length === 0 ? (
        <div className="liquid-surface rounded-[28px] p-8 text-center space-y-2">
          <Bookmark className="w-10 h-10 text-amber-400 mx-auto" />
          <div className="text-sm font-extrabold text-slate-800">Question Bank is empty</div>
          <p className="text-xs text-slate-500">
            Tap any question in A4 Studio and hit &quot;Save to Q-Bank&quot; to reuse it anytime.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBank.map((entry) => {
            const isConfirming = confirmDeleteId === entry.bankId;
            return (
              <div
                key={entry.bankId}
                onClick={(e) => e.stopPropagation()}
                className="liquid-surface rounded-[24px] p-4 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-500/15 text-sky-700">
                    {entry.className}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700">
                    {entry.subject}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-500/15 text-pink-700 uppercase">
                    {entry.question.type} • {entry.question.marks}m
                  </span>
                </div>

                <div className="text-xs font-semibold text-slate-800 leading-relaxed">
                  <MathText
                    text={
                      entry.question.text ||
                      entry.question.assertionText ||
                      entry.question.passageTitle ||
                      '(Question)'
                    }
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={() => onInsertBankQuestion(entry)}
                    className="btn-bouncy px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Insert into Paper
                  </button>

                  {isConfirming ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBankQuestion(entry.bankId);
                        setConfirmDeleteId(null);
                      }}
                      className="btn-bouncy px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-extrabold"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.bankId)}
                      className="btn-bouncy p-2 rounded-xl bg-rose-50 text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
