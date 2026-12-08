import React from 'react';
import {
  Columns2,
  Edit3,
  MoveHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import type { FigureAlign, FigureLayoutConfig, FigurePlacement } from '../lib/types';
import { LiquidSegment } from './LiquidSegment';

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

const PLACEMENTS: { id: FigureAlign; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
  { id: 'wrap-left', label: 'Wrap L' },
  { id: 'wrap-right', label: 'Wrap R' },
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
      className="no-print fixed inset-x-3 z-50 flex justify-center pointer-events-none"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div className="w-full max-w-lg glass-dock rounded-[28px] p-3 space-y-2.5 pointer-events-auto animate-sheet-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500 text-white text-[11px] font-extrabold shrink-0 shadow-sm">
              {LABELS[kind]}
            </span>
            <span className="text-[11px] font-bold text-slate-700 truncate">
              Slide to align or drag corner
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClose();
            }}
            className="btn-bouncy w-7 h-7 rounded-full glass-pill text-slate-700 flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Finger-Draggable Placement Segment */}
        <LiquidSegment<FigureAlign>
          options={PLACEMENTS}
          value={align}
          onChange={(next) => {
            onChangeAlign(next);
            if ((next === 'wrap-left' || next === 'wrap-right') && widthPct > 55) {
              onChangeWidth(36);
            }
          }}
          size="sm"
        />

        {/* Sliders: Size + Horizontal Nudge */}
        <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-2xl glass-card">
          <div>
            <div className="flex justify-between text-[11px] font-extrabold text-slate-800">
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
            <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-800">
              <span className="flex items-center gap-1">
                <MoveHorizontal className="w-3 h-3 text-emerald-600" /> Shift
              </span>
              <button
                type="button"
                onClick={() => onChangeOffsetX(0)}
                className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-0.5"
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
            className="btn-bouncy py-2 rounded-2xl glass-nav-pill text-slate-900 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Edit3 className="w-3.5 h-3.5 text-sky-600" /> Edit
          </button>
          {onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="btn-bouncy py-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-pink-500 text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-sm"
            >
              <Columns2 className="w-3.5 h-3.5" /> Split / +
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="btn-bouncy py-2 rounded-2xl bg-rose-500/15 border border-rose-300/70 text-rose-700 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
        </div>
      </div>
    </div>
  );
};

/* =====================================================================
 * Live On-Canvas Multi-Figure & Split-Placement Dock (v8.0.0)
 * ===================================================================== */
const STRIP_PLACEMENTS: { id: FigurePlacement; label: string }[] = [
  { id: 'right-split', label: 'Q L | Fig R' },
  { id: 'left-split', label: 'Fig L | Q R' },
  { id: 'below', label: 'Below' },
  { id: 'above', label: 'Above' },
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
      className="no-print fixed inset-x-3 z-50 flex justify-center pointer-events-none"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div className="w-full max-w-lg glass-dock rounded-[28px] p-3 space-y-2.5 pointer-events-auto animate-sheet-up">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-sky-500 to-pink-500 text-white text-[11px] font-extrabold shrink-0 shadow-sm">
              {figureCount} Figure{figureCount > 1 ? 's' : ''}
            </span>
            <span className="text-[11px] font-bold text-slate-700 truncate">
              Slide to switch split &amp; row placement
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClose();
            }}
            className="btn-bouncy w-7 h-7 rounded-full glass-pill text-slate-700 flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Finger-Draggable Placement Segment */}
        <LiquidSegment<FigurePlacement>
          options={STRIP_PLACEMENTS}
          value={layout.placement}
          onChange={(p) => onChangeLayout({ placement: p })}
          size="sm"
        />

        {/* Split Width OR Columns + Max Height */}
        <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-2xl glass-card">
          {isSplit ? (
            <div>
              <div className="flex justify-between text-[11px] font-extrabold text-slate-800">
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
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold text-slate-800">Columns</div>
              <LiquidSegment<'1' | '2' | '3' | '4'>
                options={[
                  { id: '1', label: '1' },
                  { id: '2', label: '2' },
                  { id: '3', label: '3' },
                  { id: '4', label: '4' },
                ]}
                value={String(layout.columns || 2) as '1' | '2' | '3' | '4'}
                onChange={(v) => onChangeLayout({ columns: Number(v) as 1 | 2 | 3 | 4 })}
                size="sm"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between text-[11px] font-extrabold text-slate-800">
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
            className="col-span-2 btn-bouncy py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add / Edit Figures
          </button>
          <button
            type="button"
            onClick={onRemoveAll}
            className="btn-bouncy py-2 rounded-2xl bg-rose-500/15 border border-rose-300/70 text-rose-700 text-xs font-extrabold flex items-center justify-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>
    </div>
  );
};
