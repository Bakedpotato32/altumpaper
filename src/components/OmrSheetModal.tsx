import React, { useRef, useState } from 'react';
import { CircleDot, Download, Loader2, Scissors, X } from 'lucide-react';
import { exportSheetToPDF } from '../lib/pdfExport';
import { PaperMeta } from '../lib/types';

interface OmrSheetModalProps {
  isOpen: boolean;
  meta: PaperMeta;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const OmrSheetModal: React.FC<OmrSheetModalProps> = ({
  isOpen,
  meta,
  onClose,
  onToast,
}) => {
  const [packMode, setPackMode] = useState<'2up' | '4up'>('2up');
  const [qCount, setQCount] = useState<10 | 20 | 30>(20);
  const [exporting, setExporting] = useState(false);
  const omrSheetRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen) return null;

  const isHi = meta.language === 'hi';
  const copies = packMode === '4up' ? 4 : 2;
  const colsPerCard = qCount === 30 ? 3 : 2;
  const rowsPerCol = Math.ceil(qCount / colsPerCard);

  const handleExportOmr = async () => {
    if (!omrSheetRef.current || exporting) return;
    setExporting(true);
    onToast('Generating OMR Sheet PDF...');
    try {
      const name = `${meta.className}_${meta.subject}_OMR_${qCount}Q_${packMode}`;
      const res = await exportSheetToPDF(omrSheetRef.current, name);
      onToast(`OMR PDF saved: ${res.savedPath}`);
    } catch (err: any) {
      onToast(`OMR export failed: ${err?.message || 'Try again'}`);
    } finally {
      setExporting(false);
    }
  };

  const renderSingleOmrCard = (copyIdx: number) => {
    const compact = packMode === '4up';
    const bubbleSize = compact ? 'w-3.5 h-3.5 text-[6pt]' : 'w-4 h-4 text-[7pt]';

    return (
      <div
        key={copyIdx}
        className={`border-[1.3pt] border-black bg-white flex flex-col justify-between ${
          compact ? 'p-2.5' : 'p-4'
        }`}
        style={{
          fontFamily: "'Noto Sans Devanagari', 'Inter', Arial, sans-serif",
          color: '#000000',
        }}
      >
        <div>
          {/* School & OMR Header */}
          <div className="text-center border-b-[1.1pt] border-black pb-1 mb-1.5">
            <div
              className="font-extrabold uppercase leading-tight"
              style={{ fontSize: compact ? '9.5pt' : '12pt' }}
            >
              {meta.schoolName}
            </div>
            <div
              className="font-bold uppercase"
              style={{ fontSize: compact ? '7.5pt' : '9pt' }}
            >
              {isHi
                ? `OMR उत्तर पत्रक — ${meta.examName} (${meta.session})`
                : `OMR ANSWER SHEET — ${meta.examName} (${meta.session})`}
            </div>
          </div>

          {/* Student Info Strip */}
          <div
            className="grid grid-cols-2 gap-x-3 gap-y-1 border-b border-black pb-1.5 mb-2 font-bold"
            style={{ fontSize: compact ? '7pt' : '8.5pt' }}
          >
            <div>{isHi ? 'नाम:' : 'Name:'} _______________________</div>
            <div>{isHi ? 'अनुक्रमांक:' : 'Roll No.:'} ______________</div>
            <div>
              {isHi ? 'कक्षा:' : 'Class:'} {meta.className}
            </div>
            <div>
              {isHi ? 'विषय:' : 'Subject:'} {meta.subject}
            </div>
          </div>

          {/* Set Code Bubbles + Instructions */}
          <div
            className="flex items-center justify-between border-b border-dashed border-black pb-1 mb-2 font-bold"
            style={{ fontSize: compact ? '6.5pt' : '8pt' }}
          >
            <span>
              {isHi ? 'केवल एक सही गोले को पूर्णतः काला करें ●' : 'Darken only ONE circle completely ●'}
            </span>
            <div className="flex items-center gap-1">
              <span>SET:</span>
              {['A', 'B', 'C', 'D'].map((s) => (
                <span
                  key={s}
                  className={`${bubbleSize} rounded-full border border-black inline-flex items-center justify-center font-bold`}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* MCQ Bubbles Matrix */}
          <div
            className="grid gap-x-4"
            style={{
              gridTemplateColumns: `repeat(${colsPerCard}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: colsPerCard }).map((_, colIdx) => (
              <div key={colIdx} className="space-y-1">
                {Array.from({ length: rowsPerCol }).map((__, rowIdx) => {
                  const qNum = colIdx * rowsPerCol + rowIdx + 1;
                  if (qNum > qCount) return null;
                  return (
                    <div
                      key={qNum}
                      className="flex items-center justify-between border-b border-black/15 pb-0.5"
                      style={{ fontSize: compact ? '7pt' : '8.5pt' }}
                    >
                      <span className="font-bold w-6 shrink-0">
                        {String(qNum).padStart(2, '0')}.
                      </span>
                      <div className="flex items-center gap-1.5">
                        {['A', 'B', 'C', 'D'].map((opt) => (
                          <span
                            key={opt}
                            className={`${bubbleSize} rounded-full border border-black inline-flex items-center justify-center font-bold`}
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Signatures & Score Box */}
        <div
          className="mt-2 pt-1.5 border-t border-black flex items-center justify-between font-bold"
          style={{ fontSize: compact ? '6.5pt' : '8pt' }}
        >
          <span>{isHi ? 'छात्र हस्ताक्षर' : "Student's Sign"}</span>
          <span>{isHi ? 'प्राप्तांक:' : 'Marks:'} ____ / {qCount}</span>
          <span>{isHi ? 'कक्ष निरीक्षक' : "Invigilator's Sign"}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[30px] flex flex-col max-h-[92vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2.5">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-pink-500 text-white flex items-center justify-center shadow-sm">
                <CircleDot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Standalone OMR Sheet Studio
                </h3>
                <p className="text-[11px] text-slate-500">
                  UP Board / School MCQ OMR • 2-Up or 4-Up A4 PDF
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-2 gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => setPackMode('2up')}
                className={`btn-bouncy py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ${
                  packMode === '2up' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" /> 2-Up
              </button>
              <button
                type="button"
                onClick={() => setPackMode('4up')}
                className={`btn-bouncy py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 ${
                  packMode === '4up' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" /> 4-Up
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
              {([10, 20, 30] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQCount(cnt)}
                  className={`btn-bouncy py-1.5 rounded-xl text-xs font-extrabold ${
                    qCount === cnt ? 'bg-pink-500 text-white shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {cnt}Q
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Scaled A4 Preview */}
        <div className="p-3 overflow-auto flex-1 flex justify-center bg-slate-100/70">
          <div
            style={{
              width: '320px',
              height: '452px',
              overflow: 'hidden',
              position: 'relative',
            }}
            className="shadow-xl rounded-sm bg-white shrink-0"
          >
            <div
              style={{
                width: '794px',
                height: '1123px',
                transform: 'scale(0.403)',
                transformOrigin: 'top left',
              }}
            >
              <div
                ref={omrSheetRef}
                className="bg-white box-border"
                style={{
                  width: '794px',
                  height: '1123px',
                  padding: '22px',
                }}
              >
                {packMode === '2up' ? (
                  <div className="h-full flex flex-col justify-between gap-2">
                    <div className="flex-1 flex flex-col justify-center">
                      {renderSingleOmrCard(0)}
                    </div>
                    <div className="flex items-center gap-2 py-0.5 text-black">
                      <span className="text-[11pt] font-bold">✂</span>
                      <div className="flex-1 border-t border-dashed border-black" />
                      <span className="text-[8pt] uppercase tracking-widest font-bold">
                        Cut Here
                      </span>
                      <div className="flex-1 border-t border-dashed border-black" />
                    </div>
                    <div className="flex-1 flex flex-col justify-center">
                      {renderSingleOmrCard(1)}
                    </div>
                  </div>
                ) : (
                  <div className="h-full grid grid-cols-2 grid-rows-2 gap-4">
                    {Array.from({ length: copies }).map((_, idx) =>
                      renderSingleOmrCard(idx)
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Export Button */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/80 shrink-0">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportOmr}
            className="btn-bouncy w-full py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 disabled:opacity-60 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {exporting
              ? 'Saving OMR PDF...'
              : `Export ${packMode.toUpperCase()} OMR PDF to Downloads`}
          </button>
        </div>
      </div>
    </div>
  );
};
