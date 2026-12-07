import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crop,
  Image as ImageIcon,
  Plus,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap, hapticWarn } from '../lib/haptics';
import {
  collectUnifiedFigures,
  getEffectiveFigureLayout,
  makeFigureId,
  SVG_STARTER_TEMPLATES,
} from '../lib/figureHelpers';
import { sanitizeMathSvg } from '../lib/svgSanitizer';
import type {
  FigureLayoutConfig,
  FigurePlacement,
  MathVisual,
  QuestionFigure,
  QuestionItem,
} from '../lib/types';
import { FigureBoxView, MathVisualSvg } from './MathVisualSvg';

type StudioTab = 'shapes' | 'photo' | 'svg' | 'box';
type InkMode = 'ink' | 'clean' | 'gray';

const GEO_SHAPES: { id: NonNullable<MathVisual['geoShape']>; label: string }[] = [
  { id: 'triangle', label: 'Triangle' },
  { id: 'right-triangle', label: 'Right Δ' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'square', label: 'Square' },
  { id: 'circle', label: 'Circle' },
  { id: 'chord', label: 'Chord' },
  { id: 'parallel', label: 'Parallel ||' },
  { id: 'trapezium', label: 'Trapezium' },
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'cone', label: 'Cone' },
  { id: 'cuboid', label: 'Cuboid' },
  { id: 'coordinate', label: 'XY Plane' },
];

const PLACEMENT_OPTIONS: { id: FigurePlacement; label: string; hint: string }[] = [
  { id: 'right-split', label: 'Q Left | Fig Right', hint: 'Senior Board' },
  { id: 'left-split', label: 'Fig Left | Q Right', hint: 'Identify' },
  { id: 'below', label: 'Below (Row)', hint: 'Side-by-side' },
  { id: 'above', label: 'Above (Row)', hint: 'Case study' },
];

interface FigureStudioSheetProps {
  isOpen: boolean;
  question: QuestionItem | null;
  initialTab?: StudioTab;
  onClose: () => void;
  onApply: (patch: Partial<QuestionItem>) => void;
}

export const FigureStudioSheet: React.FC<FigureStudioSheetProps> = ({
  isOpen,
  question,
  initialTab = 'shapes',
  onClose,
  onApply,
}) => {
  const [figures, setFigures] = useState<QuestionFigure[]>([]);
  const [layoutCfg, setLayoutCfg] = useState<FigureLayoutConfig>({
    placement: 'right-split',
    splitPct: 36,
    columns: 2,
    equalHeight: true,
    maxHeightPx: 140,
  });
  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [tab, setTab] = useState<StudioTab>(initialTab);

  // Builder draft states
  const [draftCaption, setDraftCaption] = useState('');
  const [draftBorder, setDraftBorder] = useState(false);

  // Tab 1: NCERT Parametric Shape draft
  const [geoShape, setGeoShape] = useState<NonNullable<MathVisual['geoShape']>>('triangle');
  const [geoVertices, setGeoVertices] = useState('A,B,C,D');
  const [geoL1, setGeoL1] = useState('5 cm');
  const [geoL2, setGeoL2] = useState('4 cm');
  const [geoL3, setGeoL3] = useState('');

  // Tab 2: Photo -> Pure B&W Ink draft
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [photoOut, setPhotoOut] = useState<string | null>(null);
  const [inkMode, setInkMode] = useState<InkMode>('ink');
  const [threshold, setThreshold] = useState(180);
  const [contrast, setContrast] = useState(165);
  const [rotation, setRotation] = useState(0);
  const [cropT, setCropT] = useState(0);
  const [cropB, setCropB] = useState(0);
  const [cropL, setCropL] = useState(0);
  const [cropR, setCropR] = useState(0);

  // Tab 3: Vector SVG draft
  const [svgDraft, setSvgDraft] = useState(SVG_STARTER_TEMPLATES[0].svg);

  // Tab 4: 4:3 Blank Box draft
  const [boxCaption, setBoxCaption] = useState('Fig. 1');

  useEffect(() => {
    if (!isOpen || !question) return;
    const collected = collectUnifiedFigures(question);
    setFigures(collected);
    const effLayout = getEffectiveFigureLayout(question);
    setLayoutCfg(effLayout);
    setActiveIdx(collected.length > 0 ? 0 : -1);
    setTab(initialTab);
    setDraftCaption(collected.length === 0 ? '' : `(${['i', 'ii', 'iii', 'iv'][collected.length] || collected.length + 1})`);
    setDraftBorder(false);
    setPhotoSrc(null);
    setPhotoOut(null);
    setRotation(0);
    setCropT(0);
    setCropB(0);
    setCropL(0);
    setCropR(0);
  }, [isOpen, question, initialTab]);

  // Process uploaded textbook photo into crisp monochrome B&W ink
  useEffect(() => {
    if (!photoSrc) {
      setPhotoOut(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const rotC = document.createElement('canvas');
      const swap = rotation === 90 || rotation === 270;
      rotC.width = swap ? img.height : img.width;
      rotC.height = swap ? img.width : img.height;
      const rCtx = rotC.getContext('2d');
      if (!rCtx) return;
      rCtx.fillStyle = '#ffffff';
      rCtx.fillRect(0, 0, rotC.width, rotC.height);
      rCtx.translate(rotC.width / 2, rotC.height / 2);
      rCtx.rotate((rotation * Math.PI) / 180);
      rCtx.drawImage(img, -img.width / 2, -img.height / 2);

      const sx = Math.round((cropL / 100) * rotC.width);
      const sy = Math.round((cropT / 100) * rotC.height);
      const sw = Math.max(20, Math.round(rotC.width * (1 - (cropL + cropR) / 100)));
      const sh = Math.max(20, Math.round(rotC.height * (1 - (cropT + cropB) / 100)));

      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const outC = document.createElement('canvas');
      outC.width = Math.max(16, Math.round(sw * scale));
      outC.height = Math.max(16, Math.round(sh * scale));
      const oCtx = outC.getContext('2d');
      if (!oCtx) return;
      oCtx.fillStyle = '#ffffff';
      oCtx.fillRect(0, 0, outC.width, outC.height);
      oCtx.drawImage(rotC, sx, sy, sw, sh, 0, 0, outC.width, outC.height);

      const imgData = oCtx.getImageData(0, 0, outC.width, outC.height);
      const d = imgData.data;
      const cFactor = contrast / 100;
      for (let i = 0; i < d.length; i += 4) {
        let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        lum = (lum - 128) * cFactor + 128;
        lum = Math.max(0, Math.min(255, lum));
        if (inkMode === 'ink') {
          if (lum > threshold) lum = 255;
          else if (lum < threshold - 28) lum = 0;
          else lum = ((lum - (threshold - 28)) / 28) * 255;
        } else if (inkMode === 'clean') {
          if (lum > threshold + 15) lum = 255;
        }
        d[i] = d[i + 1] = d[i + 2] = lum;
        d[i + 3] = 255;
      }
      oCtx.putImageData(imgData, 0, 0);
      setPhotoOut(outC.toDataURL('image/png'));
    };
    img.src = photoSrc;
    return () => {
      cancelled = true;
    };
  }, [photoSrc, inkMode, threshold, contrast, rotation, cropT, cropB, cropL, cropR]);

  if (!isOpen || !question) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoSrc(String(reader.result));
      setRotation(0);
      setCropT(0);
      setCropB(0);
      setCropL(0);
      setCropR(0);
    };
    reader.readAsDataURL(file);
  };

  const addFigureFromCurrentTab = () => {
    let nextFig: QuestionFigure | null = null;
    if (tab === 'shapes') {
      nextFig = {
        id: makeFigureId(),
        kind: 'mathVisual',
        caption: draftCaption.trim(),
        border: draftBorder,
        widthPct: 44,
        mathVisual: {
          kind: 'geometry',
          geoShape,
          geoVertices,
          geoLabel1: geoL1,
          geoLabel2: geoL2,
          geoLabel3: geoL3,
        },
      };
    } else if (tab === 'photo') {
      if (!photoOut) return;
      nextFig = {
        id: makeFigureId(),
        kind: 'image',
        caption: draftCaption.trim(),
        border: draftBorder,
        widthPct: 46,
        dataUrl: photoOut,
      };
    } else if (tab === 'svg') {
      const clean = sanitizeMathSvg(svgDraft);
      if (!clean) return;
      nextFig = {
        id: makeFigureId(),
        kind: 'svg',
        caption: draftCaption.trim(),
        border: draftBorder,
        widthPct: 46,
        svgCode: clean,
      };
    } else if (tab === 'box') {
      nextFig = {
        id: makeFigureId(),
        kind: 'blankBox',
        caption: draftCaption.trim() || boxCaption.trim() || 'Fig.',
        border: false,
        widthPct: 42,
        figureBox: { caption: draftCaption.trim() || boxCaption.trim() || 'Fig.', widthPct: 42 },
      };
    }

    if (!nextFig) return;
    hapticSuccess();
    const updated = [...figures, nextFig];
    setFigures(updated);
    setActiveIdx(updated.length - 1);

    // Smart auto-columns when adding multiple figures
    if (updated.length >= 2 && layoutCfg.placement === 'below') {
      setLayoutCfg((prev) => ({
        ...prev,
        columns: Math.min(4, updated.length) as 1 | 2 | 3 | 4,
      }));
    }
    const nextNum = updated.length;
    setDraftCaption(`(${['i', 'ii', 'iii', 'iv'][nextNum] || nextNum + 1})`);
  };

  const moveFigure = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= figures.length) return;
    hapticTap();
    const next = [...figures];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setFigures(next);
    setActiveIdx(target);
  };

  const removeFigureAt = (idx: number) => {
    hapticWarn();
    const next = figures.filter((_, i) => i !== idx);
    setFigures(next);
    setActiveIdx(next.length > 0 ? Math.min(idx, next.length - 1) : -1);
  };

  const updateFigureAt = (idx: number, patch: Partial<QuestionFigure>) => {
    setFigures((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const handleSaveAll = () => {
    hapticSuccess();
    onApply({
      figures: figures.length > 0 ? figures : undefined,
      figureLayout: figures.length > 0 ? layoutCfg : undefined,
      // Clear legacy single-figure fields so they don't duplicate
      diagram: undefined,
      svgCode: undefined,
      mathVisual: undefined,
      figureBox: undefined,
    });
    onClose();
  };

  const selectedFig = activeIdx >= 0 && activeIdx < figures.length ? figures[activeIdx] : null;
  const previewVisual: MathVisual = {
    kind: 'geometry',
    geoShape,
    geoVertices,
    geoLabel1: geoL1,
    geoLabel2: geoL2,
    geoLabel3: geoL3,
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[92] bg-slate-900/45 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-xl rounded-[30px] flex flex-col max-h-[92vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-slate-200/70 shrink-0 space-y-2">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-sky-500 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Columns2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  Figure &amp; Placement Studio
                </h3>
                <p className="text-[11px] font-bold text-slate-500 truncate">
                  Multi-figure strips, Q-Left / Fig-Right &amp; B&amp;W vectors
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

        {/* Scrollable Content */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* 1. Attached Figure Strip (Multi-Figure Manager) */}
          <div className="p-3 rounded-2xl bg-white/85 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-700">
                Attached Figures ({figures.length})
              </span>
              {figures.length > 0 && (
                <span className="text-[10px] font-bold text-sky-600">
                  Tap a card to caption, border, or reorder
                </span>
              )}
            </div>

            {figures.length === 0 ? (
              <div className="text-[11px] font-semibold text-slate-400 text-center py-2 border border-dashed border-slate-200 rounded-xl">
                No figures yet — pick a shape, photo, SVG, or 4:3 box below and tap &ldquo;+ Add to Question&rdquo;.
              </div>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {figures.map((fig, idx) => {
                  const isSel = idx === activeIdx;
                  return (
                    <button
                      key={fig.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setActiveIdx(idx);
                      }}
                      className={`shrink-0 w-24 p-1.5 rounded-2xl border text-left transition-all ${
                        isSel
                          ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="h-14 bg-white rounded-xl border border-slate-100 flex items-center justify-center overflow-hidden p-0.5">
                        {fig.kind === 'image' && fig.dataUrl && (
                          <img src={fig.dataUrl} alt="" className="max-h-full max-w-full object-contain" />
                        )}
                        {fig.kind === 'svg' && fig.svgCode && (
                          <div
                            className="w-full max-h-full"
                            dangerouslySetInnerHTML={{ __html: sanitizeMathSvg(fig.svgCode) }}
                          />
                        )}
                        {fig.kind === 'mathVisual' && fig.mathVisual && (
                          <div className="w-20">
                            <MathVisualSvg visual={fig.mathVisual} fillContainer />
                          </div>
                        )}
                        {fig.kind === 'blankBox' && fig.figureBox && (
                          <div className="text-[9px] font-extrabold text-slate-500 border border-slate-400 px-2 py-1">
                            4:3 Box
                          </div>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-extrabold text-slate-700">
                        <span className="truncate">{fig.caption || `Fig ${idx + 1}`}</span>
                        <span className="text-[9px] text-slate-400">#{idx + 1}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Figure Quick Controls */}
            {selectedFig && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={selectedFig.caption || ''}
                  onChange={(e) => updateFigureAt(activeIdx, { caption: e.target.value })}
                  placeholder="Caption (e.g. (i) or Fig. 1)"
                  className="glass-input flex-1 min-w-[120px] rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
                />
                <button
                  type="button"
                  onClick={() => updateFigureAt(activeIdx, { border: !selectedFig.border })}
                  className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold border ${
                    selectedFig.border
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Border
                </button>
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => moveFigure(activeIdx, -1)}
                  className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 disabled:opacity-30"
                  title="Move Left"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activeIdx >= figures.length - 1}
                  onClick={() => moveFigure(activeIdx, 1)}
                  className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 disabled:opacity-30"
                  title="Move Right"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeFigureAt(activeIdx)}
                  className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600"
                  title="Delete Figure"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 2. Placement & Side-by-Side Layout Controls */}
          <div className="p-3 rounded-2xl bg-sky-50/60 border border-sky-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-sky-900">
                A4 Placement &amp; Side-by-Side Layout
              </span>
              <button
                type="button"
                onClick={() =>
                  setLayoutCfg((prev) => ({ ...prev, equalHeight: !prev.equalHeight }))
                }
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  layoutCfg.equalHeight !== false
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Equal Height {layoutCfg.equalHeight !== false ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PLACEMENT_OPTIONS.map((opt) => {
                const active = layoutCfg.placement === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setLayoutCfg((prev) => ({ ...prev, placement: opt.id }));
                    }}
                    className={`btn-bouncy px-2 py-2 rounded-xl border text-center ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="text-[10.5px] font-extrabold leading-tight">{opt.label}</div>
                    <div className={`text-[9px] font-semibold ${active ? 'text-sky-300' : 'text-slate-400'}`}>
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {layoutCfg.placement === 'right-split' || layoutCfg.placement === 'left-split' ? (
                <div className="bg-white/90 rounded-xl p-2 border border-slate-200/70">
                  <div className="flex justify-between text-[10.5px] font-bold text-slate-700">
                    <span>Figure Column Width</span>
                    <span className="text-sky-600">{layoutCfg.splitPct || 36}%</span>
                  </div>
                  <input
                    type="range"
                    min={22}
                    max={55}
                    value={layoutCfg.splitPct || 36}
                    onChange={(e) =>
                      setLayoutCfg((prev) => ({ ...prev, splitPct: Number(e.target.value) }))
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
              ) : (
                <div className="bg-white/90 rounded-xl p-2 border border-slate-200/70">
                  <div className="text-[10.5px] font-bold text-slate-700 mb-1">
                    Side-by-Side Columns
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([1, 2, 3, 4] as const).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setLayoutCfg((prev) => ({ ...prev, columns: col }))}
                        className={`py-1 rounded-lg text-[10.5px] font-extrabold border ${
                          (layoutCfg.columns || 2) === col
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white/90 rounded-xl p-2 border border-slate-200/70">
                <div className="flex justify-between text-[10.5px] font-bold text-slate-700">
                  <span>Figure Max Height</span>
                  <span className="text-emerald-600">{layoutCfg.maxHeightPx || 140}px</span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={220}
                  step={5}
                  value={layoutCfg.maxHeightPx || 140}
                  onChange={(e) =>
                    setLayoutCfg((prev) => ({ ...prev, maxHeightPx: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* 3. Add New Figure Tabs */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-2xl">
              {(
                [
                  { id: 'shapes', label: 'NCERT Shapes' },
                  { id: 'photo', label: 'Photo Ink' },
                  { id: 'svg', label: 'Vector SVG' },
                  { id: 'box', label: '4:3 Box' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setTab(t.id);
                  }}
                  className={`py-2 rounded-xl text-[10.5px] font-extrabold transition-all ${
                    tab === t.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: NCERT Parametric Shapes */}
            {tab === 'shapes' && (
              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
                <div className="grid grid-cols-4 gap-1">
                  {GEO_SHAPES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setGeoShape(g.id);
                      }}
                      className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                        geoShape === g.id
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={geoVertices}
                    onChange={(e) => setGeoVertices(e.target.value)}
                    placeholder="Vertices (A,B,C,D)"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={geoL1}
                    onChange={(e) => setGeoL1(e.target.value)}
                    placeholder="Label 1 (e.g. 7 cm / 60°)"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={geoL2}
                    onChange={(e) => setGeoL2(e.target.value)}
                    placeholder="Label 2 (e.g. h = 10 cm)"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={geoL3}
                    onChange={(e) => setGeoL3(e.target.value)}
                    placeholder="Label 3 (Optional)"
                    className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
                <div className="p-2 rounded-xl bg-white border border-slate-200 flex justify-center">
                  <MathVisualSvg visual={previewVisual} />
                </div>
              </div>
            )}

            {/* Tab 2: Photo -> B&W Ink Cleaner */}
            {tab === 'photo' && (
              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
                <label className="btn-bouncy w-full py-2.5 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {photoSrc ? 'Pick Another Textbook Photo' : 'Upload / Capture Textbook Figure'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>

                {photoOut && (
                  <>
                    <div className="p-2 rounded-xl bg-white border border-slate-200 flex justify-center">
                      <img src={photoOut} alt="B&W Preview" className="max-h-36 object-contain" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setInkMode('ink');
                          setThreshold(184);
                          setContrast(175);
                        }}
                        className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[10px] font-extrabold"
                      >
                        NCERT Sharp Ink
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInkMode('clean');
                          setThreshold(165);
                          setContrast(145);
                        }}
                        className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold"
                      >
                        Soft Clean
                      </button>
                      <button
                        type="button"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                        className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-[10px] font-extrabold flex items-center gap-1"
                      >
                        <RotateCw className="w-3 h-3" /> Rotate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCropT(10);
                          setCropB(10);
                          setCropL(6);
                          setCropR(6);
                        }}
                        className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-extrabold flex items-center gap-1"
                      >
                        <Crop className="w-3 h-3" /> Trim Edges
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10.5px] font-bold text-slate-600">
                      <div>
                        <div className="flex justify-between">
                          <span className="flex items-center gap-1"><Sliders className="w-3 h-3" /> Ink Cutoff</span>
                          <span>{threshold}</span>
                        </div>
                        <input
                          type="range"
                          min={90}
                          max={235}
                          value={threshold}
                          onChange={(e) => setThreshold(Number(e.target.value))}
                          className="w-full accent-slate-900"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span>Contrast</span>
                          <span>{contrast}%</span>
                        </div>
                        <input
                          type="range"
                          min={100}
                          max={240}
                          value={contrast}
                          onChange={(e) => setContrast(Number(e.target.value))}
                          className="w-full accent-sky-600"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: Vector SVG + Starters */}
            {tab === 'svg' && (
              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-2">
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {SVG_STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setSvgDraft(tpl.svg);
                      }}
                      className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10.5px] font-extrabold flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-pink-500" /> {tpl.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={svgDraft}
                  onChange={(e) => setSvgDraft(e.target.value)}
                  placeholder='<svg viewBox="0 0 240 180">...</svg>'
                  className="glass-input w-full rounded-xl p-2 text-[11px] font-mono"
                />
                {sanitizeMathSvg(svgDraft) && (
                  <div className="p-2 rounded-xl bg-white border border-slate-200 flex justify-center">
                    <div
                      className="w-44"
                      dangerouslySetInnerHTML={{ __html: sanitizeMathSvg(svgDraft) }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: 4:3 Blank Diagram Box */}
            {tab === 'box' && (
              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 space-y-2">
                <input
                  type="text"
                  value={boxCaption}
                  onChange={(e) => setBoxCaption(e.target.value)}
                  placeholder="Box Caption (e.g. Fig. 1 — Draw neatly)"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold"
                />
                <div className="flex justify-center">
                  <div className="w-44">
                    <FigureBoxView box={{ caption: boxCaption, widthPct: 100 }} fillContainer />
                  </div>
                </div>
              </div>
            )}

            {/* Caption + Add to Strip Bar */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draftCaption}
                onChange={(e) => setDraftCaption(e.target.value)}
                placeholder="Caption e.g. (i), Fig. 1"
                className="glass-input flex-1 rounded-2xl px-3 py-2.5 text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => setDraftBorder((b) => !b)}
                className={`px-3 py-2.5 rounded-2xl text-xs font-extrabold border shrink-0 ${
                  draftBorder
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Box
              </button>
              <button
                type="button"
                disabled={tab === 'photo' && !photoOut}
                onClick={addFigureFromCurrentTab}
                className="btn-bouncy px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-emerald-500 disabled:opacity-40 text-white text-xs font-extrabold shadow-sm flex items-center gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" /> Add to Question
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-3.5 border-t border-slate-200/70 bg-white/85 shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-slate-100 text-slate-700 text-xs font-extrabold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-slate-900 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            Save {figures.length > 0 ? `${figures.length} Figure${figures.length > 1 ? 's' : ''} & Layout` : 'Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
