import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Columns2,
  Edit3,
  MoveHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  WrapText,
  X,
} from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import type { FigureAlign, FigureLayoutConfig, FigurePlacement } from '../lib/types';

export type FigureKind = 'diagram' | 'mathVisual' | 'figureBox' | 'graphGrid' | 'svgCode';

interface FigureDockProps {
  kind: FigureKind;
  widthPct: number;
  align: FigureAlign;
  offsetX: number;
  onChangeWidth: (w: number) => void;
  onChangeAlign: (a: FigureAlign) => void;
  onChangeOffsetX: (x: number) => void;
  onEdit: () => void;
  onOpenStudio?: () => void;
  onRemove: () => void;
  onClose: () => void;
}

const LABELS: Record<FigureKind, string> = {
  diagram: 'B&W Diagram',
  mathVisual: 'SVG Visual',
  figureBox: '4:3 Figure Box',
  graphGrid: 'Maths Graph',
  svgCode: 'Vector SVG',
};

const PLACEMENTS: { id: FigureAlign; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'left', label: 'Left', icon: AlignLeft },
  { id: 'center', label: 'Center', icon: AlignCenter },
  { id: 'right', label: 'Right', icon: AlignRight },
  { id: 'wrap-left', label: 'Wrap L', icon: WrapText },
  { id: 'wrap-right', label: 'Wrap R', icon: WrapText },
];

export const FigureDock: React.FC<FigureDockProps> = ({
  kind,
  widthPct,
  align,
  offsetX,
  onChangeWidth,
  onChangeAlign,
  onChangeOffsetX,
  onEdit,
  onOpenStudio,
  onRemove,
  onClose,
}) => {
  const isWrapped = align === 'wrap-left' || align === 'wrap-right';
  const maxWidth = isWrapped ? 65 : 95;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3.5 space-y-3 shadow-2xl pointer-events-auto animate-sheet-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500 text-white text-xs font-extrabold shrink-0">
              {LABELS[kind]}
            </span>
            <span className="text-[11px] font-bold text-slate-500 truncate">
              Drag corner dot or adjust below
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy p-1.5 rounded-xl bg-slate-100 text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5 Placement Modes */}
        <div className="grid grid-cols-5 gap-1.5">
          {PLACEMENTS.map((p) => {
            const Icon = p.icon;
            const active = align === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onChangeAlign(p.id);
                  if ((p.id === 'wrap-left' || p.id === 'wrap-right') && widthPct > 55) {
                    onChangeWidth(36);
                  }
                }}
                className={`btn-bouncy py-2 rounded-2xl text-[10px] font-extrabold flex flex-col items-center justify-center gap-0.5 border ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Sliders: Size + Horizontal Nudge */}
        <div className="grid grid-cols-2 gap-3 p-2.5 rounded-2xl bg-white/85 border border-slate-200/70">
          <div>
            <div className="flex justify-between text-[11px] font-bold text-slate-700">
              <span>Size</span>
              <span className="text-sky-600">{widthPct}%</span>
            </div>
            <input
              type="range"
              min={14}
              max={maxWidth}
              value={Math.min(maxWidth, widthPct)}
              onChange={(e) => onChangeWidth(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
              <span className="flex items-center gap-1">
                <MoveHorizontal className="w-3 h-3 text-emerald-500" /> Shift
              </span>
              <button
                type="button"
                onClick={() => onChangeOffsetX(0)}
                className="text-[10px] font-extrabold text-emerald-600 flex items-center gap-0.5"
              >
                {offsetX}px {offsetX !== 0 && <RotateCcw className="w-2.5 h-2.5" />}
              </button>
            </div>
            <input
              type="range"
              min={-60}
              max={60}
              step={2}
              value={offsetX}
              onChange={(e) => onChangeOffsetX(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
        </div>

        {/* Edit, Split/+Multi & Remove */}
        <div className={`grid gap-2 ${onOpenStudio ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <button
            type="button"
            onClick={onEdit}
            className="btn-bouncy py-2.5 rounded-2xl bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-sm"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit
          </button>
          {onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="btn-bouncy py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-pink-500 text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-sm"
            >
              <Columns2 className="w-3.5 h-3.5" /> Split / +
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="btn-bouncy py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
        </div>
      </div>
    </div>
  );
};

/* =====================================================================
 * Live On-Canvas Multi-Figure & Split-Placement Dock (v7.8.0)
 * ===================================================================== */
const STRIP_PLACEMENTS: { id: FigurePlacement; label: string }[] = [
  { id: 'right-split', label: 'Q L | Fig R' },
  { id: 'left-split', label: 'Fig L | Q R' },
  { id: 'below', label: 'Below Row' },
  { id: 'above', label: 'Above Row' },
];

interface FigureStripDockProps {
  figureCount: number;
  layout: FigureLayoutConfig;
  onChangeLayout: (patch: Partial<FigureLayoutConfig>) => void;
  onOpenStudio: () => void;
  onRemoveAll: () => void;
  onClose: () => void;
}

export const FigureStripDock: React.FC<FigureStripDockProps> = ({
  figureCount,
  layout,
  onChangeLayout,
  onOpenStudio,
  onRemoveAll,
  onClose,
}) => {
  const isSplit = layout.placement === 'right-split' || layout.placement === 'left-split';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="no-print fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-lg glass-sheet rounded-[28px] p-3.5 space-y-2.5 shadow-2xl pointer-events-auto animate-sheet-up">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-extrabold shrink-0">
              {figureCount} Figure{figureCount > 1 ? 's' : ''}
            </span>
            <span className="text-[11px] font-bold text-slate-500 truncate">
              Live Split &amp; Side-by-Side Controls
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy p-1.5 rounded-xl bg-slate-100 text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Placement Pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {STRIP_PLACEMENTS.map((p) => {
            const active = layout.placement === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onChangeLayout({ placement: p.id });
                }}
                className={`btn-bouncy py-2 rounded-2xl text-[10.5px] font-extrabold border ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Split Width OR Columns + Max Height */}
        <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-2xl bg-white/85 border border-slate-200/70">
          {isSplit ? (
            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700">
                <span>Figure Width</span>
                <span className="text-sky-600">{layout.splitPct || 36}%</span>
              </div>
              <input
                type="range"
                min={22}
                max={55}
                value={layout.splitPct || 36}
                onChange={(e) => onChangeLayout({ splitPct: Number(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>
          ) : (
            <div>
              <div className="text-[11px] font-bold text-slate-700 mb-1">Side-by-Side Cols</div>
              <div className="grid grid-cols-4 gap-1">
                {([1, 2, 3, 4] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onChangeLayout({ columns: col });
                    }}
                    className={`py-1 rounded-lg text-[11px] font-extrabold border ${
                      (layout.columns || 2) === col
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

          <div>
            <div className="flex justify-between text-[11px] font-bold text-slate-700">
              <span>Max Height</span>
              <span className="text-emerald-600">{layout.maxHeightPx || 140}px</span>
            </div>
            <input
              type="range"
              min={70}
              max={220}
              step={5}
              value={layout.maxHeightPx || 140}
              onChange={(e) => onChangeLayout({ maxHeightPx: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onOpenStudio}
            className="col-span-2 btn-bouncy py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add / Edit Figures
          </button>
          <button
            type="button"
            onClick={onRemoveAll}
            className="btn-bouncy py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>
    </div>
  );
};
