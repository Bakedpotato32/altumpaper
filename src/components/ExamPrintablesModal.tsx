import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CircleDot,
  ClipboardList,
  Plus,
  Printer,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';
import {
  buildDateSheetWhatsAppText,
  generateAttendanceRegisterHtml,
  generateDateSheetHtml,
  generateOmrSheetHtml,
  printHtmlDocument,
  shareViaNativeSheet,
} from '../lib/printablesEngine';
import type { DateSheetConfig, DateSheetRow } from '../lib/printablesEngine';
import type { ExamPaper } from '../lib/types';

interface ExamPrintablesModalProps {
  isOpen: boolean;
  paper: ExamPaper;
  initialTab?: 'omr' | 'register' | 'datesheet';
  onClose: () => void;
  onToast: (msg: string) => void;
}

type PrintableTab = 'omr' | 'register' | 'datesheet';

const CLASS_GROUP_PRESETS: { label: string; cols: string[] }[] = [
  { label: 'Primary (1–5)', cols: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { label: 'Middle (6–8)', cols: ['Class 6', 'Class 7', 'Class 8'] },
  { label: 'Senior (9–12)', cols: ['Class 9', 'Class 10', 'Class 11', 'Class 12'] },
  { label: 'LKG–UKG', cols: ['LKG', 'UKG'] },
];

export const ExamPrintablesModal: React.FC<ExamPrintablesModalProps> = ({
  isOpen,
  paper,
  initialTab = 'omr',
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<PrintableTab>('omr');

  // Auto-count MCQs in current paper
  const detectedMcqCount = useMemo(
    () =>
      paper.sections.reduce(
        (sum, sec) => sum + sec.questions.filter((q) => q.type === 'mcq').length,
        0
      ),
    [paper.sections]
  );

  // Tab 1: OMR State
  const [omrCount, setOmrCount] = useState<number>(detectedMcqCount > 0 ? detectedMcqCount : 20);
  const [omrOptionCount, setOmrOptionCount] = useState<4 | 5>(4);
  const [omrRollGrid, setOmrRollGrid] = useState(true);

  // Tab 2: Attendance Register State
  const [regRows, setRegRows] = useState<number>(35);
  const [regRoomNo, setRegRoomNo] = useState('Room 01');
  const [regDate, setRegDate] = useState(() => new Date().toLocaleDateString('en-IN'));
  const [regMarksCol, setRegMarksCol] = useState(true);

  // Tab 3: Date Sheet State
  const [dsExamTitle, setDsExamTitle] = useState(paper.meta.examName || 'Half-Yearly Examination');
  const [dsShiftTime, setDsShiftTime] = useState('09:00 AM to 12:00 PM');
  const [dsColumns, setDsColumns] = useState<string[]>(['Class 6', 'Class 7', 'Class 8']);
  const [dsRows, setDsRows] = useState<DateSheetRow[]>([
    { id: 'd1', date: '15 Dec 2026', day: 'Tue', subjects: ['Science', 'Maths', 'English'] },
    { id: 'd2', date: '17 Dec 2026', day: 'Thu', subjects: ['Maths', 'Science', 'Hindi'] },
    { id: 'd3', date: '19 Dec 2026', day: 'Sat', subjects: ['English', 'SST', 'Science'] },
  ]);
  const [dsNotes, setDsNotes] = useState(
    'Students must report 15 minutes before exam time.\nBring your own geometry box & blue/black pens. Admit card is mandatory.'
  );

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setOmrCount(detectedMcqCount > 0 ? detectedMcqCount : 20);
      setDsExamTitle(paper.meta.examName || 'Half-Yearly Examination');
    }
  }, [isOpen, initialTab, detectedMcqCount, paper.meta.examName]);

  if (!isOpen) return null;

  const dateSheetConfig: DateSheetConfig = {
    schoolName: paper.meta.schoolName,
    address: paper.meta.address || '',
    examTitle: dsExamTitle,
    shiftTime: dsShiftTime,
    classColumns: dsColumns,
    rows: dsRows,
    notes: dsNotes,
  };

  const handlePrintOmr = () => {
    hapticSuccess();
    const html = generateOmrSheetHtml(paper, {
      questionCount: omrCount,
      optionCount: omrOptionCount,
      showRollGrid: omrRollGrid,
    });
    if (!printHtmlDocument(html)) onToast('Could not open print dialog.');
  };

  const handleShareOmr = async () => {
    hapticTap();
    const html = generateOmrSheetHtml(paper, {
      questionCount: omrCount,
      optionCount: omrOptionCount,
      showRollGrid: omrRollGrid,
    });
    const res = await shareViaNativeSheet({
      title: `OMR Sheet - ${paper.meta.className} ${paper.meta.subject}`,
      text: `OMR Sheet (${omrCount} Qs) for ${paper.meta.schoolName} - ${paper.meta.examName}`,
      filename: `OMR_${paper.meta.className}_${paper.meta.subject}.html`.replace(/\s+/g, '_'),
      content: html,
      mimeType: 'text/html',
    });
    if (res.shared) onToast(`OMR Sheet shared (${res.method})!`);
  };

  const handlePrintRegister = () => {
    hapticSuccess();
    const html = generateAttendanceRegisterHtml(paper, {
      rowCount: regRows,
      roomNo: regRoomNo,
      examDate: regDate,
      includeMarksCol: regMarksCol,
    });
    if (!printHtmlDocument(html)) onToast('Could not open print dialog.');
  };

  const handleShareRegister = async () => {
    hapticTap();
    const html = generateAttendanceRegisterHtml(paper, {
      rowCount: regRows,
      roomNo: regRoomNo,
      examDate: regDate,
      includeMarksCol: regMarksCol,
    });
    const res = await shareViaNativeSheet({
      title: `Attendance Register - ${paper.meta.className} ${paper.meta.subject}`,
      text: `Exam Attendance Register (${regRows} rows) for ${paper.meta.schoolName}`,
      filename: `Register_${paper.meta.className}_${paper.meta.subject}.html`.replace(/\s+/g, '_'),
      content: html,
      mimeType: 'text/html',
    });
    if (res.shared) onToast(`Attendance Register shared (${res.method})!`);
  };

  const handlePrintDateSheet = () => {
    hapticSuccess();
    const html = generateDateSheetHtml(dateSheetConfig);
    if (!printHtmlDocument(html)) onToast('Could not open print dialog.');
  };

  const handleShareDateSheetWhatsApp = async () => {
    hapticTap();
    const text = buildDateSheetWhatsAppText(dateSheetConfig);
    const res = await shareViaNativeSheet({
      title: `${dsExamTitle} Date Sheet`,
      text,
    });
    if (res.shared) onToast('Date Sheet ready to share!');
  };

  const applyClassGroup = (cols: string[]) => {
    hapticTap();
    setDsColumns(cols);
    setDsRows((prev) =>
      prev.map((r) => ({
        ...r,
        subjects: cols.map((_, idx) => r.subjects[idx] || ''),
      }))
    );
  };

  const addDateSheetRow = () => {
    hapticTap();
    setDsRows((prev) => [
      ...prev,
      {
        id: `d-${Date.now()}`,
        date: '21 Dec 2026',
        day: 'Mon',
        subjects: dsColumns.map(() => ''),
      },
    ]);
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
                Exam Room Printables &amp; Share
              </h3>
              <p className="text-[11px] font-bold text-slate-500 truncate">
                {paper.meta.schoolName} • {paper.meta.className} {paper.meta.subject}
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
                setTab('omr');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all ${
                tab === 'omr' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5" /> OMR Sheet
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('register');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all ${
                tab === 'register' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" /> Register
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTab('datesheet');
              }}
              className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all ${
                tab === 'datesheet' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Date Sheet
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {tab === 'omr' && (
            <>
              <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs font-bold text-emerald-900">
                {detectedMcqCount > 0
                  ? `Auto-detected ${detectedMcqCount} MCQ(s) in your current paper. Adjust count below if needed.`
                  : 'No MCQs in current paper yet — choose any bubble count below to print a standalone OMR sheet.'}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">
                  Number of OMR Questions (5–100)
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  {[10, 20, 30, 40, 50, 60].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setOmrCount(n);
                      }}
                      className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                        omrCount === n
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {n} Qs
                    </button>
                  ))}
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={omrCount}
                    onChange={(e) => setOmrCount(Math.max(5, Math.min(100, Number(e.target.value) || 10)))}
                    className="glass-input w-20 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setOmrOptionCount(omrOptionCount === 4 ? 5 : 4);
                  }}
                  className="btn-bouncy p-3 rounded-2xl bg-white border border-slate-200 text-left"
                >
                  <div className="text-xs font-extrabold text-slate-900">
                    Bubbles: {omrOptionCount === 4 ? '(A) (B) (C) (D)' : '(A) to (E)'}
                  </div>
                  <div className="text-[10px] text-slate-500">Tap to switch 4 / 5 options</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setOmrRollGrid(!omrRollGrid);
                  }}
                  className={`btn-bouncy p-3 rounded-2xl border text-left ${
                    omrRollGrid
                      ? 'bg-sky-50 border-sky-300 text-sky-950'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <div className="text-xs font-extrabold">Roll No. Grid: {omrRollGrid ? 'ON' : 'OFF'}</div>
                  <div className="text-[10px] opacity-75">6-digit 0–9 bubble grid</div>
                </button>
              </div>
            </>
          )}

          {tab === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">Room No.</label>
                  <input
                    type="text"
                    value={regRoomNo}
                    onChange={(e) => setRegRoomNo(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">Exam Date</label>
                  <input
                    type="text"
                    value={regDate}
                    onChange={(e) => setRegDate(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">Student Rows per Page</label>
                <div className="grid grid-cols-3 gap-2">
                  {[25, 35, 45].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setRegRows(r);
                      }}
                      className={`btn-bouncy py-2 rounded-xl text-xs font-extrabold border ${
                        regRows === r
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {r} Students
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setRegMarksCol(!regMarksCol);
                }}
                className={`btn-bouncy w-full p-3 rounded-2xl border flex items-center justify-between text-left ${
                  regMarksCol
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Include Marks Column</div>
                  <div className="text-[10.5px] opacity-75">
                    Adds a &quot;Marks&quot; column next to Student Signature for entry
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    regMarksCol ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {regMarksCol ? 'ON' : 'OFF'}
                </span>
              </button>
            </>
          )}

          {tab === 'datesheet' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">Exam Title</label>
                  <input
                    type="text"
                    value={dsExamTitle}
                    onChange={(e) => setDsExamTitle(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-500 ml-1">Exam Timing</label>
                  <input
                    type="text"
                    value={dsShiftTime}
                    onChange={(e) => setDsShiftTime(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold mt-0.5"
                  />
                </div>
              </div>

              {/* Class Group Presets */}
              <div className="space-y-1">
                <span className="text-[11px] font-extrabold text-slate-500 ml-1">Class Columns</span>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {CLASS_GROUP_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyClassGroup(p.cols)}
                      className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                        dsColumns.join(',') === p.cols.join(',')
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editable Exam Days */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-700">
                    Exam Dates ({dsRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={addDateSheetRow}
                    className="btn-bouncy px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-extrabold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Day
                  </button>
                </div>

                {dsRows.map((row) => (
                  <div
                    key={row.id}
                    className="p-2.5 rounded-2xl bg-white border border-slate-200/80 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={row.date}
                        onChange={(e) =>
                          setDsRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, date: e.target.value } : r))
                          )
                        }
                        placeholder="Date"
                        className="glass-input flex-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold"
                      />
                      <input
                        type="text"
                        value={row.day}
                        onChange={(e) =>
                          setDsRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, day: e.target.value } : r))
                          )
                        }
                        placeholder="Day"
                        className="glass-input w-16 rounded-xl px-2 py-1.5 text-xs font-bold text-center"
                      />
                      {dsRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDsRows((prev) => prev.filter((r) => r.id !== row.id))
                          }
                          className="p-1.5 rounded-xl bg-rose-50 text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {dsColumns.map((cls, cIdx) => (
                        <div key={cls}>
                          <div className="text-[9.5px] font-bold text-slate-400 ml-1">{cls}</div>
                          <input
                            type="text"
                            value={row.subjects[cIdx] || ''}
                            onChange={(e) =>
                              setDsRows((prev) =>
                                prev.map((r) => {
                                  if (r.id !== row.id) return r;
                                  const nextSubjs = [...r.subjects];
                                  nextSubjs[cIdx] = e.target.value;
                                  return { ...r, subjects: nextSubjs };
                                })
                              )
                            }
                            placeholder="Subject"
                            className="glass-input w-full rounded-xl px-2 py-1 text-[11px] font-bold"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-500 ml-1">
                  Instructions (one per line)
                </label>
                <textarea
                  rows={2}
                  value={dsNotes}
                  onChange={(e) => setDsNotes(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-semibold mt-0.5"
                />
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 grid grid-cols-2 gap-2">
          {tab === 'omr' && (
            <>
              <button
                type="button"
                onClick={handleShareOmr}
                className="btn-bouncy py-3 rounded-2xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4 text-sky-500" /> Share OMR
              </button>
              <button
                type="button"
                onClick={handlePrintOmr}
                className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print / PDF OMR
              </button>
            </>
          )}

          {tab === 'register' && (
            <>
              <button
                type="button"
                onClick={handleShareRegister}
                className="btn-bouncy py-3 rounded-2xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4 text-sky-500" /> Share Sheet
              </button>
              <button
                type="button"
                onClick={handlePrintRegister}
                className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Register
              </button>
            </>
          )}

          {tab === 'datesheet' && (
            <>
              <button
                type="button"
                onClick={handleShareDateSheetWhatsApp}
                className="btn-bouncy py-3 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4 text-emerald-600" /> WhatsApp Text
              </button>
              <button
                type="button"
                onClick={handlePrintDateSheet}
                className="btn-bouncy py-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Date Sheet
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
