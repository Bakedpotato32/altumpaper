import React, { useRef } from 'react';
import type { FigureAlign } from '../lib/types';

interface InteractiveFigureProps {
  isStatic: boolean;
  isSelected: boolean;
  widthPct: number;
  align: FigureAlign;
  offsetX?: number;
  onSelect: () => void;
  onChangeWidth: (nextWidth: number) => void;
  children: React.ReactNode;
}

export const InteractiveFigure: React.FC<InteractiveFigureProps> = ({
  isStatic,
  isSelected,
  widthPct,
  align,
  offsetX = 0,
  onSelect,
  onChangeWidth,
  children,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startWidth: number;
    parentScreenW: number;
    invert: boolean;
    multiplier: number;
  } | null>(null);

  const isWrapped = align === 'wrap-right' || align === 'wrap-left';
  const handleOnLeft = align === 'right' || align === 'wrap-right';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isStatic) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const parentEl = isWrapped ? boxRef.current?.parentElement : outerRef.current;
    const parentScreenW = parentEl?.getBoundingClientRect().width || 320;

    dragRef.current = {
      startX: e.clientX,
      startWidth: widthPct,
      parentScreenW,
      invert: handleOnLeft,
      multiplier: align === 'center' ? 1.8 : 1,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    const { startX, startWidth, parentScreenW, invert, multiplier } = dragRef.current;
    const rawDeltaPx = e.clientX - startX;
    const signedDeltaPx = invert ? -rawDeltaPx : rawDeltaPx;
    const deltaPct = (signedDeltaPx / parentScreenW) * 100 * multiplier;
    const maxW = isWrapped ? 65 : 95;
    const next = Math.max(14, Math.min(maxW, Math.round(startWidth + deltaPct)));
    if (next !== widthPct) {
      onChangeWidth(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
  };

  const innerBox = (
    <div
      ref={boxRef}
      onClick={(e) => {
        if (isStatic) return;
        e.stopPropagation();
        onSelect();
      }}
      style={{
        width: `${widthPct}%`,
        transform: offsetX ? `translateX(${offsetX}px)` : undefined,
        ...(align === 'wrap-right'
          ? { float: 'right', marginLeft: '12px', marginBottom: '6px', marginTop: '2px' }
          : align === 'wrap-left'
          ? { float: 'left', marginRight: '12px', marginBottom: '6px', marginTop: '2px' }
          : {}),
      }}
      className={`relative select-none transition-shadow ${
        !isStatic ? 'cursor-pointer' : ''
      } ${
        isSelected && !isStatic
          ? 'ring-2 ring-sky-500 ring-offset-2 rounded-sm bg-sky-50/30'
          : ''
      }`}
    >
      {children}

      {/* Drag-to-Resize Corner Handle & Size Pill (Screen Only, Never Prints) */}
      {isSelected && !isStatic && (
        <>
          <div className="no-print absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-sky-500 text-white text-[8pt] font-extrabold whitespace-nowrap shadow pointer-events-none">
            {widthPct}%
          </div>
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={(e) => e.stopPropagation()}
            title="Drag to resize"
            className={`no-print touch-none absolute -bottom-2.5 ${
              handleOnLeft ? '-left-2.5 cursor-nesw-resize' : '-right-2.5 cursor-nwse-resize'
            } w-6 h-6 rounded-full bg-sky-500 border-2 border-white shadow-md flex items-center justify-center`}
          >
            <div className="w-2 h-2 rounded-full bg-white" />
          </div>
        </>
      )}
    </div>
  );

  if (isWrapped) {
    return innerBox;
  }

  const justifyClass =
    align === 'left'
      ? 'justify-start'
      : align === 'right'
      ? 'justify-end'
      : 'justify-center';

  return (
    <div ref={outerRef} className={`w-full flex ${justifyClass} my-1.5`}>
      {innerBox}
    </div>
  );
};
