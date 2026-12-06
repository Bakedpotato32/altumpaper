import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  HardDrive,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  QUICK_SCHOOL_PROFILES,
  clonePaperForSchool,
  formatBytesShort,
  loadExamSeasonTracker,
  measureStorageHealth,
  optimizeAllStoredDiagrams,
  saveExamSeasonTracker,
} from '../lib/adminToolsEngine';
import type {
  ChecklistStatus,
  ExamSeasonTracker,
  StorageBreakdown,
} from '../lib/adminToolsEngine';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import type { ExamPaper, Language } from '../lib/types';

interface SchoolAdminHubModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  onClose: () => void;
  onApplyClonedPaper: (cloned: ExamPaper, toastMsg: string) => void;
  onToast: (msg: string) => void;
}

type AdminTab = 'clone' | 'checklist' | 'storage';

const STATUS_META: Record<
  ChecklistStatus,
  { label: string; badgeClass: string; next: ChecklistStatus }
> = {
  draft: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    next: 'ready',
  },
  ready: {
    label: 'Ready',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
    next: 'printed',
  },
  printed: {
    label: 'Printed ✓',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    next: 'draft',
  },
};

const QUICK_CLASSES = [
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 5',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 12',
];

export const SchoolAdminHubModal: React.FC<SchoolAdminHubModalProps> = ({
  isOpen,
  paper,
  onClose,
  onApplyClonedPaper,
  onToast,
}) => {
  const [tab, setTab] = useState<AdminTab>('clone');

  // Tab 1: Switch School & Clone
  const [targetSchool, setTargetSchool] = useState(paper.meta.schoolName);
  const [targetAddress, setTargetAddress] = useState(paper.meta.address || '');
  const [targetLang, setTargetLang] = useState<Language>(paper.meta.language || 'en');
  const [targetExamName, setTargetExamName] = useState(paper.meta.examName || '');
  const [resetSetCode, setResetSetCode] = useState(true);

  // Tab 2: Exam Season Checklist
  const [tracker, setTracker] = useState<ExamSeasonTracker>(() => loadExamSeasonTracker());
  const [newClass, setNewClass] = useState(paper.meta.className || 'Class 7');
  const [newSubject, setNewSubject] = useState(paper.meta.subject || 'Science');

  // Tab 3: Vault Storage Health
  const [storage, setStorage] = useState<StorageBreakdown>(() => measureStorageHealth());
  const [optimizing, setOptimizing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTargetSchool(paper.meta.schoolName);
      setTargetAddress(paper.meta.address || '');
      setTargetLang(paper.meta.language || 'en');
      setTargetExamName(paper.meta.examName || '');
      setNewClass(paper.meta.className || 'Class 7');
      setNewSubject(paper.meta.subject || 'Science');
      setStorage(measureStorageHealth());
    }
  }, [isOpen, paper.meta]);

  const checklistProgress = useMemo(() => {
    const total = tracker.items.length;
    const printed = tracker.items.filter((i) => i.status === 'printed').length;
    const ready = tracker.items.filter((i) => i.status === 'ready').length;
    const pct = total > 0 ? Math.round((printed / total) * 100) : 0;
    return { total, printed, ready, pct };
  }, [tracker.items]);

  if (!isOpen) return null;

  const updateTracker = (next: ExamSeasonTracker) => {
    setTracker(next);
    saveExamSeasonTracker(next);
  };

  const handleCloneNow = () => {
    const cloned = clonePaperForSchool(paper, {
      schoolName: targetSchool,
      address: targetAddress,
      language: targetLang,
      examName: targetExamName,
      resetSetCode,
    });
    hapticSuccess();
    onApplyClonedPaper(
      cloned,
      `Cloned paper for ${cloned.meta.schoolName} (${cloned.meta.language.toUpperCase()})!`
    );
    onClose();
  };

  const handleAddChecklistItem = () => {
    if (!newClass.trim() || !newSubject.trim()) return;
    hapticTap();
    updateTracker({
      ...tracker,
      items: [
        {
          id: `chk-${Date.now()}`,
          className: newClass.trim(),
          subject: newSubject.trim(),
          status: 'draft',
        },
        ...tracker.items,
      ],
    });
  };

  const handleAddCurrentPaperToChecklist = () => {
    const exists = tracker.items.some(
      (i) =>
        i.className.toLowerCase() === paper.meta.className.toLowerCase() &&
        i.subject.toLowerCase() === paper.meta.subject.toLowerCase()
    );
    if (exists) {
      onToast(`${paper.meta.className} ${paper.meta.subject} is already in your checklist!`);
      return;
    }
    hapticSuccess();
    updateTracker({
      ...tracker,
      items: [
        {
          id: `chk-${Date.now()}`,
          className: paper.meta.className,
          subject: paper.meta.subject,
          status: 'ready',
        },
        ...tracker.items,
      ],
    });
    onToast(`Added ${paper.meta.className} ${paper.meta.subject} as Ready!`);
  };

  const handleOptimizeDiagrams = async () => {
    setOptimizing(true);
    hapticTap();
    try {
      const res = await optimizeAllStoredDiagrams();
      setStorage(measureStorageHealth());
      hapticSuccess();
      if (res.optimizedCount > 0) {
        onToast(
          `Optimized ${res.optimizedCount} diagram(s) & freed ${formatBytesShort(res.bytesSaved)}!`
        );
      } else {
        onToast('All stored diagrams are already compact!');
      }
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[85] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[92vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 truncate">
                School Admin &amp; Vault Health
              </h3>
              <p className="text-[11px] font-bold text-slate-500 truncate">
                Clone Schools • Exam Checklist • Storage Optimizer
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 bg-slate-100/90 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('clone');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 ${
                tab === 'clone' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Switch School
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('checklist');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 ${
                tab === 'checklist' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Checklist
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setStorage(measureStorageHealth());
                setTab('storage');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 ${
                tab === 'storage' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" /> Storage
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {tab === 'clone' && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">
                  1-Tap School Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_SCHOOL_PROFILES.map((prof) => {
                    const active = targetSchool.toLowerCase() === prof.schoolName.toLowerCase();
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setTargetSchool(prof.schoolName);
                          setTargetAddress(prof.address);
                          setTargetLang(prof.language);
                        }}
                        className={`btn-bouncy p-3 rounded-2xl border text-left space-y-0.5 ${
                          active
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="text-xs font-extrabold truncate">{prof.schoolName}</div>
                        <div className="text-[10px] font-bold opacity-75">{prof.badge}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                    Target School Name
                  </label>
                  <input
                    type="text"
                    value={targetSchool}
                    onChange={(e) => setTargetSchool(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-extrabold mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                    School Address / Subtitle
                  </label>
                  <input
                    type="text"
                    value={targetAddress}
                    onChange={(e) => setTargetAddress(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                    Exam Title
                  </label>
                  <input
                    type="text"
                    value={targetExamName}
                    onChange={(e) => setTargetExamName(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
              </div>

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
                    onClick={() => {
                      hapticTap();
                      setTargetLang(l.id);
                    }}
                    className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold border ${
                      targetLang === l.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setResetSetCode(!resetSetCode);
                }}
                className={`btn-bouncy w-full p-2.5 rounded-2xl border flex items-center justify-between text-left ${
                  resetSetCode
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span className="text-xs font-extrabold">Clear Set Code (A/B/C) on Clone</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    resetSetCode ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {resetSetCode ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          )}

          {tab === 'checklist' && (
            <>
              {/* Term Name & Progress Bar */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <input
                  type="text"
                  value={tracker.termName}
                  onChange={(e) => updateTracker({ ...tracker, termName: e.target.value })}
                  className="glass-input w-full rounded-xl px-3 py-1.5 text-xs font-extrabold text-slate-900"
                />
                <div className="flex items-center justify-between text-[11px] font-extrabold">
                  <span className="text-emerald-700">
                    Printed: {checklistProgress.printed}/{checklistProgress.total}
                  </span>
                  <span className="text-sky-700">
                    Ready: {checklistProgress.ready} • {checklistProgress.pct}% Done
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all"
                    style={{ width: `${checklistProgress.pct}%` }}
                  />
                </div>
              </div>

              {/* Add Item Row */}
              <div className="space-y-1.5">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newClass}
                    onChange={(e) => setNewClass(e.target.value)}
                    placeholder="Class"
                    className="glass-input w-24 rounded-xl px-2.5 py-2 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="Subject"
                    className="glass-input flex-1 rounded-xl px-2.5 py-2 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklistItem}
                    className="btn-bouncy px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex gap-1 overflow-x-auto pb-0.5 flex-1">
                    {QUICK_CLASSES.slice(0, 6).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewClass(c)}
                        className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCurrentPaperToChecklist}
                    className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold"
                  >
                    + Current Paper
                  </button>
                </div>
              </div>

              {/* Checklist Cards */}
              <div className="space-y-1.5">
                {tracker.items.map((item) => {
                  const meta = STATUS_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {item.className} • {item.subject}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          Tap status pill to advance
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            updateTracker({
                              ...tracker,
                              items: tracker.items.map((x) =>
                                x.id === item.id ? { ...x, status: meta.next } : x
                              ),
                            });
                          }}
                          className={`btn-bouncy px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            updateTracker({
                              ...tracker,
                              items: tracker.items.filter((x) => x.id !== item.id),
                            });
                          }}
                          className="p-1.5 rounded-xl bg-rose-50 text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'storage' && (
            <>
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Offline Vault &amp; Bank Storage
                    </div>
                    <div className="text-[11px] font-bold text-slate-500">
                      {formatBytesShort(storage.totalBytes)} used of ~5.0 MB ({storage.usedPct}%)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setStorage(measureStorageHealth());
                    }}
                    className="btn-bouncy p-2 rounded-xl bg-slate-100 text-slate-600"
                    title="Refresh"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      storage.usedPct > 80
                        ? 'bg-rose-500'
                        : storage.usedPct > 55
                        ? 'bg-amber-500'
                        : 'bg-gradient-to-r from-emerald-500 to-sky-500'
                    }`}
                    style={{ width: `${Math.max(3, storage.usedPct)}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
                    <div className="text-sm font-extrabold text-slate-900">{storage.keyCount}</div>
                    <div className="text-[10px] font-bold text-slate-500">Storage Buckets</div>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                    <div className="text-sm font-extrabold text-emerald-800">
                      {storage.diagramCount}
                    </div>
                    <div className="text-[10px] font-bold text-emerald-700">Embedded Diagrams</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={optimizing}
                onClick={handleOptimizeDiagrams}
                className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {optimizing
                  ? 'Compressing Diagrams to Crisp B&W...'
                  : '1-Tap Optimize All Diagrams (Save Space)'}
              </button>

              {storage.topKeys.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold text-slate-500 ml-1">
                    Largest Storage Buckets
                  </div>
                  {storage.topKeys.map((item) => (
                    <div
                      key={item.key}
                      className="px-3 py-2 rounded-xl bg-white/90 border border-slate-200/80 flex items-center justify-between text-[11px] font-bold"
                    >
                      <span className="text-slate-700 truncate max-w-[220px]">{item.key}</span>
                      <span className="text-sky-700 font-extrabold shrink-0">
                        {formatBytesShort(item.bytes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            Close
          </button>
          {tab === 'clone' ? (
            <button
              type="button"
              onClick={handleCloneNow}
              className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
            >
              <Copy className="w-4 h-4" /> Switch School &amp; Clone Paper
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy flex-1 py-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" /> Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
