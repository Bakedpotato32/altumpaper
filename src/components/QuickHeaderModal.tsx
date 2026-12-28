import React, { useEffect, useState } from 'react';
import { Building2, Check, Clock, FileText, Sparkles, X } from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import { handleModalFocusScroll } from '../lib/keyboard';
import {
  DEFAULT_SCHOOLS,
  EXAM_PRESETS,
  INSTRUCTION_PRESETS,
} from '../lib/presets';
import { loadSchools, rememberCustomSubject } from '../lib/storage';
import type { Language, LayoutSettings, PaperMeta, SchoolPreset } from '../lib/types';
import { LiquidSheet } from './LiquidSheet';
import { SubjectPicker } from './SubjectPicker';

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

const TIME_CHIPS = ['45 Min', '1 Hr', '1 Hr 30 Min', '2 Hrs', '3 Hrs', '3 Hrs 15 Min'];

export function isOnPaperWritingClass(className: string): boolean {
  const norm = (className || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return (
    norm === 'lkg' ||
    norm === 'ukg' ||
    norm === 'nursery' ||
    norm === 'class1' ||
    norm === '1' ||
    norm === '1st' ||
    norm === 'class1st' ||
    norm === 'class2' ||
    norm === '2' ||
    norm === '2nd' ||
    norm === 'class2nd'
  );
}

export interface QuickHeaderModalProps {
  isOpen: boolean;
  meta: PaperMeta;
  layout?: LayoutSettings;
  schools?: SchoolPreset[];
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onApply: (metaPatch: Partial<PaperMeta>, layoutPatch?: Partial<LayoutSettings>) => void;
}

export const QuickHeaderModal: React.FC<QuickHeaderModalProps> = ({
  isOpen,
  meta,
  layout,
  schools: schoolsProp,
  title = 'Quick Paper Header',
  subtitle = 'Switch School, Class, Subject & Exam on the fly',
  onClose,
  onApply,
}) => {
  const [schools, setSchools] = useState<SchoolPreset[]>(DEFAULT_SCHOOLS);
  const [schoolName, setSchoolName] = useState(meta.schoolName);
  const [address, setAddress] = useState(meta.address || '');
  const [tagline, setTagline] = useState(meta.tagline || '');
  const [logoBase64, setLogoBase64] = useState<string | undefined>(meta.logoBase64);
  const [language, setLanguage] = useState<Language>(meta.language || 'en');
  const [className, setClassName] = useState(meta.className || 'Class 7');
  const [subject, setSubject] = useState(meta.subject || 'Science');
  const [examName, setExamName] = useState(meta.examName || 'Unit Test - 1');
  const [session, setSession] = useState(meta.session || '2026-27');
  const [date, setDate] = useState(meta.date || '');
  const [maxMarks, setMaxMarks] = useState<string>(String(meta.maxMarks ?? 20));
  const [time, setTime] = useState(meta.time || '1 Hr');
  const [readingTimeNote, setReadingTimeNote] = useState(Boolean(meta.readingTimeNote));
  const [worksheetMode, setWorksheetMode] = useState(Boolean(layout?.worksheetMode));
  const [classTouched, setClassTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const saved = schoolsProp && schoolsProp.length > 0 ? schoolsProp : loadSchools();
    setSchools(saved.length > 0 ? saved : DEFAULT_SCHOOLS);
    setSchoolName(meta.schoolName);
    setAddress(meta.address || '');
    setTagline(meta.tagline || '');
    setLogoBase64(meta.logoBase64);
    setLanguage(meta.language || 'en');
    setClassName(meta.className || 'Class 7');
    setSubject(meta.subject || 'Science');
    setExamName(meta.examName || 'Unit Test - 1');
    setSession(meta.session || '2026-27');
    setDate(meta.date || '');
    setMaxMarks(String(meta.maxMarks ?? 20));
    setTime(meta.time || '1 Hr');
    setReadingTimeNote(Boolean(meta.readingTimeNote));
    setWorksheetMode(Boolean(layout?.worksheetMode));
    setClassTouched(false);
  }, [isOpen, meta, layout?.worksheetMode, schoolsProp]);

  if (!isOpen) return null;

  const handleSelectSchool = (sch: SchoolPreset) => {
    hapticTap();
    setSchoolName(sch.name);
    setAddress(sch.address || '');
    setTagline(sch.tagline || '');
    setLogoBase64(sch.logoBase64);
    if (sch.defaultLanguage) {
      setLanguage(sch.defaultLanguage);
    }
  };

  const handleClassChange = (nextClass: string) => {
    setClassName(nextClass);
    setClassTouched(true);
    setWorksheetMode(isOnPaperWritingClass(nextClass));
  };

  const handleSave = () => {
    hapticSuccess();
    const cleanSub = subject.trim() || meta.subject || 'Science';
    const cleanClass = className.trim() || meta.className || 'Class 7';
    rememberCustomSubject(cleanSub);

    const parsedMarks = Number(maxMarks);
    const metaPatch: Partial<PaperMeta> = {
      schoolName: schoolName.trim() || meta.schoolName,
      address: address.trim(),
      tagline: tagline.trim(),
      logoBase64,
      language,
      className: cleanClass,
      subject: cleanSub,
      examName: examName.trim() || meta.examName,
      session: session.trim() || meta.session,
      date: date.trim(),
      maxMarks: Number.isFinite(parsedMarks) && parsedMarks > 0 ? parsedMarks : meta.maxMarks,
      time: time.trim() || meta.time,
      readingTimeNote,
    };

    if (language !== meta.language) {
      metaPatch.instructions =
        language === 'hi' ? [...INSTRUCTION_PRESETS.hi] : [...INSTRUCTION_PRESETS.en];
    }

    const layoutPatch: Partial<LayoutSettings> | undefined =
      layout && (classTouched || worksheetMode !== Boolean(layout.worksheetMode))
        ? {
            worksheetMode,
            showStudentStrip: worksheetMode ? true : layout.showStudentStrip,
          }
        : undefined;

    onApply(metaPatch, layoutPatch);
    onClose();
  };

  const juniorClass = isOnPaperWritingClass(className);

  return (
    <LiquidSheet
      onClose={onClose}
      zIndexClass="z-[90]"
      backdropClass="bg-slate-900/40"
      maxWidthClass="max-w-lg"
      panelClass="rounded-[30px] flex flex-col max-h-[90vh] overflow-hidden"
    >
      {/* Top Handle & Title */}
      <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">{title}</h3>
              <p className="text-[11px] font-bold text-slate-500 truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-bouncy w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Fields */}
      <div
        onFocusCapture={handleModalFocusScroll}
        className="p-4 space-y-3 overflow-y-auto overscroll-contain flex-1"
      >
        {/* 1-Tap School Profile Switcher */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1 ml-1">
            <Building2 className="w-3 h-3" /> School Profile &amp; Medium
          </label>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {schools.map((sch) => {
              const active = sch.name === schoolName;
              return (
                <button
                  key={sch.id}
                  type="button"
                  onClick={() => handleSelectSchool(sch)}
                  className={`btn-bouncy shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold border max-w-[220px] flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {sch.logoBase64 && (
                    <img
                      src={sch.logoBase64}
                      alt=""
                      className="w-3.5 h-3.5 rounded-full object-contain bg-white shrink-0"
                    />
                  )}
                  <span className="truncate">{sch.name}</span>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="School Name"
              className="col-span-2 glass-input rounded-2xl px-3 py-2 text-xs font-extrabold"
            />
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-2xl">
              {(['en', 'hi'] as Language[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setLanguage(lng);
                  }}
                  className={`rounded-xl text-[11px] font-extrabold transition-all ${
                    language === lng
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {lng === 'en' ? 'EN' : 'हिन्दी'}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="School Address / City (Optional)"
            className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-semibold"
          />
        </div>

        {/* Class Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <label className="text-[11px] font-extrabold text-slate-500">Class</label>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                juniorClass
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {juniorClass ? 'LKG–2: On-Paper Lines' : 'Class 3+: Answer Sheet'}
            </span>
          </div>
          <input
            type="text"
            value={className}
            onChange={(e) => handleClassChange(e.target.value)}
            placeholder="e.g. Class 3, LKG, Class 10"
            className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-extrabold"
          />
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {CLASS_CHIPS.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => {
                  hapticTap();
                  handleClassChange(cls);
                }}
                className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  className === cls
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        {/* Subject Picker (Custom Free-Text Memory + Chips) */}
        <SubjectPicker value={subject} onChange={setSubject} compact />

        {/* Exam Name */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-extrabold text-slate-500 ml-1">Exam Title</label>
          <input
            type="text"
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
            placeholder="e.g. Unit Test - 2, Annual Examination"
            className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-extrabold"
          />
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {EXAM_PRESETS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  hapticTap();
                  setExamName(ex);
                }}
                className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                  examName === ex
                    ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Marks, Time, Session, Date */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-extrabold text-slate-500 ml-1">Max Marks</label>
            <input
              type="number"
              value={maxMarks}
              onChange={(e) => setMaxMarks(e.target.value)}
              className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-extrabold mt-0.5"
            />
          </div>
          <div>
            <label className="text-[11px] font-extrabold text-slate-500 ml-1">Time</label>
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-extrabold mt-0.5"
            />
          </div>
          <div>
            <label className="text-[11px] font-extrabold text-slate-500 ml-1">Session</label>
            <input
              type="text"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              placeholder="2026-27"
              className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-bold mt-0.5"
            />
          </div>
          <div>
            <label className="text-[11px] font-extrabold text-slate-500 ml-1">Date (Optional)</label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="e.g. 12 Dec 2026"
              className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-bold mt-0.5"
            />
          </div>
        </div>

        {/* Quick Time Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {TIME_CHIPS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                hapticTap();
                setTime(t);
              }}
              className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                time === t
                  ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Compact Toggles */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setReadingTimeNote((v) => !v);
            }}
            className={`btn-bouncy px-3 py-2.5 rounded-2xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${
              readingTimeNote
                ? 'bg-sky-50 border-sky-300 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> 15m Reading Note
          </button>

          {layout && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setWorksheetMode((v) => !v);
              }}
              className={`btn-bouncy px-3 py-2.5 rounded-2xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${
                worksheetMode
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> On-Paper Lines
            </button>
          )}
        </div>
      </div>

      {/* Sticky Apply Footer */}
      <div
        className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0"
        style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={handleSave}
          className="btn-bouncy w-full py-3 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
        >
          <Check className="w-4 h-4 text-emerald-400" /> Apply Header Details
        </button>
      </div>
    </LiquidSheet>
  );
};
