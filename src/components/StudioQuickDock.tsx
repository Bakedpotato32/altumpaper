import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  Columns2,
  GripHorizontal,
  ListOrdered,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { hapticTap } from '../lib/haptics';

interface StudioQuickDockProps {
  fontSize: number;
  columns: 1 | 2;
  onChangeFontSize: (next: number) => void;
  onToggleColumns: () => void;
  onOpenReorder: () => void;
  onOpenAllLayout: () => void;
  onOpenQuickFind: () => void;
}

export const StudioQuickDock: React.FC<StudioQuickDockProps> = ({
  fontSize,
  columns,
  onChangeFontSize,
  onToggleColumns,
  onOpenReorder,
  onOpenAllLayout,
  onOpenQuickFind,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<{
    touchX: number;
    touchY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const startDrag = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    e.stopPropagation();
    dragStartRef.current = {
      touchX: e.touches[0].clientX,
      touchY: e.touches[0].clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const moveDrag = (e: React.TouchEvent) => {
    if (!dragStartRef.current || e.touches.length !== 1) return;
    e.stopPropagation();
    const dx = e.touches[0].clientX - dragStartRef.current.touchX;
    const dy = e.touches[0].clientY - dragStartRef.current.touchY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragStartRef.current.moved = true;
      if (!dragging) setDragging(true);
    }
    const maxX = Math.max(80, window.innerWidth * 0.42);
    const maxUp = Math.max(120, window.innerHeight * 0.68);
    const nextX = Math.max(-maxX, Math.min(maxX, dragStartRef.current.origX + dx));
    const nextY = Math.max(-maxUp, Math.min(48, dragStartRef.current.origY + dy));
    setOffset({ x: nextX, y: nextY });
  };

  const endDrag = (toggleOnTap?: boolean) => {
    const wasMoved = dragStartRef.current?.moved ?? false;
    dragStartRef.current = null;
    setDragging(false);
    if (toggleOnTap && !wasMoved) {
      hapticTap();
      setCollapsed(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-x-3 z-30 flex justify-center pointer-events-none"
      style={{
        bottom: 'calc(4.65rem + env(safe-area-inset-bottom))',
      }}
    >
      <div
        className="pointer-events-auto touch-none"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${dragging ? 1.04 : 1})`,
          transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1.2, 0.36, 1)',
        }}
      >
        {collapsed ? (
          <button
            type="button"
            onTouchStart={startDrag}
            onTouchMove={moveDrag}
            onTouchEnd={() => endDrag(true)}
            onClick={() => {
              if (!dragging) {
                hapticTap();
                setCollapsed(false);
              }
            }}
            aria-label="Expand Quick Controls"
            className="glass-dock w-11 h-11 rounded-full flex items-center justify-center text-sky-600 shadow-lg active:scale-95 transition-transform"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        ) : (
          <div className="glass-dock rounded-full p-1 flex items-center gap-1">
            {/* Drag Handle */}
            <div
              onTouchStart={startDrag}
              onTouchMove={moveDrag}
              onTouchEnd={() => endDrag(false)}
              title="Drag to move"
              className="w-7 h-8 rounded-full flex items-center justify-center text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripHorizontal className="w-4 h-4" />
            </div>

            {/* Quick Font Size - / + */}
            <div className="flex items-center rounded-full glass-nav-pill px-1 py-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onChangeFontSize(Math.max(8, Number((fontSize - 0.5).toFixed(1))));
                }}
                className="btn-bouncy w-6 h-6 rounded-full text-slate-800 text-[11px] font-extrabold flex items-center justify-center"
                title="Smaller Font"
              >
                A-
              </button>
              <span className="text-[10.5px] font-extrabold text-sky-700 px-0.5 min-w-[26px] text-center">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onChangeFontSize(Math.min(16, Number((fontSize + 0.5).toFixed(1))));
                }}
                className="btn-bouncy w-6 h-6 rounded-full text-slate-800 text-[11px] font-extrabold flex items-center justify-center"
                title="Larger Font"
              >
                A+
              </button>
            </div>

            {/* 1-Tap 1/2 Column Toggle */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onToggleColumns();
              }}
              className="btn-bouncy px-2.5 py-1.5 rounded-full glass-nav-pill text-slate-900 text-[11px] font-extrabold flex items-center gap-1"
            >
              <Columns2 className="w-3.5 h-3.5 text-emerald-600" />
              {columns === 2 ? '2C' : '1C'}
            </button>

            {/* Reorder Questions */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenReorder();
              }}
              className="btn-bouncy w-8 h-8 rounded-full glass-nav-pill text-sky-600 flex items-center justify-center"
              aria-label="Reorder Questions"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>

            {/* All Advanced Layout Settings */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenAllLayout();
              }}
              aria-label="All Layout Settings"
              className="btn-bouncy w-8 h-8 rounded-full glass-nav-pill text-pink-600 flex items-center justify-center"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Quick Find */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenQuickFind();
              }}
              aria-label="Find any tool"
              className="btn-bouncy w-8 h-8 rounded-full glass-nav-pill text-slate-700 flex items-center justify-center"
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            {/* Collapse to Orb */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setCollapsed(true);
              }}
              aria-label="Collapse Quick Controls"
              className="btn-bouncy w-7 h-8 rounded-full text-slate-500 hover:text-slate-900 flex items-center justify-center shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
