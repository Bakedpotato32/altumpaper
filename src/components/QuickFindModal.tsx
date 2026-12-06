import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  Building2,
  Calendar,
  CircleDot,
  ClipboardCheck,
  ClipboardList,
  HardDrive,
  Layers,
  MonitorPlay,
  Pencil,
  Search,
  Shapes,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import { SettingGroup, SettingRow } from './ui/HumanPrimitives';
import type { AccentTint } from './ui/HumanPrimitives';

export type QuickActionId =
  | 'style'
  | 'multiset'
  | 'omr'
  | 'register'
  | 'datesheet'
  | 'share'
  | 'projector'
  | 'notes'
  | 'stats'
  | 'primary'
  | 'diagram'
  | 'admin';

interface QuickFindModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (action: QuickActionId) => void;
}

interface QuickActionItem {
  id: QuickActionId;
  title: string;
  subtitle: string;
  keywords: string;
  tint: AccentTint;
  icon: React.ReactNode;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'style',
    title: 'Paper Style & T/F Boxes',
    subtitle: 'T/F boxes, fonts, squeeze to fit, 2-up print, numbering',
    keywords: 'style polish tf true false box font squeeze fit 2up watermark footer numbering mcq marks',
    tint: 'emerald',
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'multiset',
    title: 'Anti-Cheating Sets (A / B / C / D)',
    subtitle: 'Shuffle questions, MCQ options & Master Answer Key',
    keywords: 'set a b c d shuffle cheat multi master answer key',
    tint: 'pink',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    id: 'share',
    title: '1-Tap Share Paper',
    subtitle: 'Send to WhatsApp or Print Shop',
    keywords: 'share whatsapp send print shop export',
    tint: 'sky',
    icon: <Share2 className="w-4 h-4" />,
  },
  {
    id: 'omr',
    title: 'Printable OMR Bubble Sheet',
    subtitle: 'Auto-matched (A)(B)(C)(D) sheet with Roll No. grid',
    keywords: 'omr bubble mcq sheet print',
    tint: 'emerald',
    icon: <CircleDot className="w-4 h-4" />,
  },
  {
    id: 'register',
    title: 'Exam Attendance & Marks Register',
    subtitle: '35-row invigilator sheet with Sign & Marks columns',
    keywords: 'attendance register invigilator roll sheet room',
    tint: 'sky',
    icon: <ClipboardList className="w-4 h-4" />,
  },
  {
    id: 'datesheet',
    title: 'Exam Date Sheet / Timetable',
    subtitle: 'Print school timetable or share on WhatsApp',
    keywords: 'date sheet timetable schedule exam dates',
    tint: 'amber',
    icon: <Calendar className="w-4 h-4" />,
  },
  {
    id: 'projector',
    title: 'Classroom Projector Quiz Mode',
    subtitle: 'Fullscreen slides with countdown timer & answer reveal',
    keywords: 'projector quiz slide classroom coaching timer',
    tint: 'emerald',
    icon: <MonitorPlay className="w-4 h-4" />,
  },
  {
    id: 'notes',
    title: 'Colorful Study Notes & Marking Scheme',
    subtitle: 'Student revision PDF & teacher step-rubric',
    keywords: 'notes study handout colorful marking scheme rubric',
    tint: 'pink',
    icon: <BookMarked className="w-4 h-4" />,
  },
  {
    id: 'diagram',
    title: '4:3 Monochrome Diagram Lab',
    subtitle: 'Sketch diagrams or whiteout textbook labels & stamp A, B, C',
    keywords: 'diagram sketch draw label whiteout figure photo',
    tint: 'emerald',
    icon: <Pencil className="w-4 h-4" />,
  },
  {
    id: 'primary',
    title: 'Primary Worksheet Tools (LKG–Class 2)',
    subtitle: '4-line English, 2-line Hindi, Count & Odd One Out',
    keywords: 'primary lkg ukg class 1 2 worksheet 4 line hindi count odd',
    tint: 'amber',
    icon: <Shapes className="w-4 h-4" />,
  },
  {
    id: 'stats',
    title: 'Marks & Chapter Check',
    subtitle: 'Chapter weightage, Objective vs. Subjective ratio',
    keywords: 'blueprint stats weightage chapter marks check ratio',
    tint: 'sky',
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: 'admin',
    title: 'School Admin & Vault Storage',
    subtitle: 'Switch School & Clone, Exam Checklist, Optimize Diagrams',
    keywords: 'school clone winners sant kabir checklist storage vault optimize',
    tint: 'slate',
    icon: <Building2 className="w-4 h-4" />,
  },
];

export const QuickFindModal: React.FC<QuickFindModalProps> = ({
  isOpen,
  onClose,
  onSelectAction,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) setQuery('');
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ACTIONS;
    return QUICK_ACTIONS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[92] bg-slate-900/35 backdrop-blur-md flex items-start sm:items-center justify-center p-3 pt-10 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[28px] flex flex-col max-h-[82vh] overflow-hidden animate-sheet-up"
      >
        {/* Search Input Header */}
        <div className="p-3.5 border-b border-slate-200/70 flex items-center gap-2 shrink-0 bg-white/80">
          <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find any tool (e.g. OMR, Set A, T/F box, Date Sheet)..."
            className="flex-1 bg-transparent text-sm font-bold text-slate-900 placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="p-3 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Sparkles className="w-6 h-6 text-slate-300 mx-auto" />
              <div className="text-xs font-extrabold text-slate-600">No matching tool</div>
              <p className="text-[11px] text-slate-400">
                Try searching &quot;OMR&quot;, &quot;Set&quot;, &quot;Notes&quot;, or &quot;Diagram&quot;.
              </p>
            </div>
          ) : (
            <SettingGroup title={query.trim() ? 'Matching Tools' : 'Jump Straight To'}>
              {filtered.map((item) => (
                <SettingRow
                  key={item.id}
                  icon={item.icon}
                  tint={item.tint}
                  title={item.title}
                  subtitle={item.subtitle}
                  showChevron
                  onClick={() => {
                    hapticTap();
                    onClose();
                    onSelectAction(item.id);
                  }}
                />
              ))}
            </SettingGroup>
          )}
        </div>
      </div>
    </div>
  );
};
