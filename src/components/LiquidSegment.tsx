import React, { useRef, useState } from 'react';
import { hapticTap } from '../lib/haptics';

export interface LiquidSegmentOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface LiquidSegmentProps<T extends string> {
  options: readonly LiquidSegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function LiquidSegment<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  className = '',
}: LiquidSegmentProps<T>) {
  const [dragPos, setDragPos] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lastHapticIdx = useRef<number>(-1);

  const count = Math.max(1, options.length);
  const activeIdx = Math.max(0, options.findIndex((o) => o.id === value));
  const pillPos = dragPos !== null ? dragPos : activeIdx;
  const highlightedIdx = Math.round(pillPos);

  const computePos = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return activeIdx;
    const rect = el.getBoundingClientRect();
    const pad = 4;
    const innerW = Math.max(1, rect.width - pad * 2);
    const tabW = innerW / count;
    const relX = clientX - rect.left - pad - tabW / 2;
    return Math.max(0, Math.min(count - 1, relX / tabW));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    const pos = computePos(e.touches[0].clientX);
    lastHapticIdx.current = Math.round(pos);
    setDragPos(pos);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length !== 1 || dragPos === null) return;
    const pos = computePos(e.touches[0].clientX);
    const nearest = Math.round(pos);
    if (nearest !== lastHapticIdx.current) {
      lastHapticIdx.current = nearest;
      hapticTap();
    }
    setDragPos(pos);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (dragPos === null) return;
    const targetIdx = Math.max(0, Math.min(count - 1, Math.round(dragPos)));
    const targetId = options[targetIdx].id;
    setDragPos(null);
    if (targetId !== value) {
      hapticTap();
      onChange(targetId);
    }
  };

  const padCls = size === 'md' ? 'py-2 text-[11.5px]' : 'py-1.5 text-[11px]';

  return (
    <div
      ref={trackRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => setDragPos(null)}
      className={`relative glass-dock rounded-full p-1 grid touch-none select-none ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-1 rounded-full glass-nav-pill pointer-events-none"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translate3d(${pillPos * 100}%, 0, 0) scale(${dragPos !== null ? 1.03 : 1})`,
          transition:
            dragPos !== null
              ? 'transform 40ms linear'
              : 'transform 320ms cubic-bezier(0.22, 1.25, 0.36, 1)',
        }}
      />
      {options.map((opt, idx) => {
        const isActive = highlightedIdx === idx;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              if (opt.id !== value) {
                hapticTap();
                onChange(opt.id);
              }
            }}
            className={`relative z-10 ${padCls} px-2 rounded-full font-extrabold flex items-center justify-center gap-1 transition-colors duration-200 truncate ${
              isActive ? 'text-slate-950' : 'text-slate-600/85 hover:text-slate-900'
            }`}
          >
            {opt.icon}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
