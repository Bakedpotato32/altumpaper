import React, { useEffect, useRef, useState } from 'react';
import { hapticTap } from '../lib/haptics';
import { useBackHandler } from '../hooks/useBackHandler';

interface LiquidSheetProps {
  onClose: () => void;
  zIndexClass?: string;
  backdropClass?: string;
  maxWidthClass?: string;
  panelClass?: string;
  children: React.ReactNode;
}

export const LiquidSheet: React.FC<LiquidSheetProps> = ({
  onClose,
  zIndexClass = 'z-[85]',
  backdropClass = 'bg-slate-900/38',
  maxWidthClass = 'max-w-md',
  panelClass = 'rounded-[30px] flex flex-col max-h-[88vh] overflow-hidden',
  children,
}) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const canDragRef = useRef<boolean>(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') triggerClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const triggerClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setDragY(320);
    window.setTimeout(() => {
      onClose();
    }, 180);
  };

  useBackHandler(true, triggerClose);

  const findScrollableParent = (node: HTMLElement | null): HTMLElement | null => {
    let cur = node;
    while (cur && cur !== panelRef.current) {
      const style = window.getComputedStyle(cur);
      const oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll') && cur.scrollHeight > cur.clientHeight + 2) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    // Never hijack range sliders or textareas
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      canDragRef.current = false;
      return;
    }
    const scrollable = findScrollableParent(target);
    canDragRef.current = !scrollable || scrollable.scrollTop <= 1;
    startYRef.current = e.touches[0].clientY;
    startXRef.current = e.touches[0].clientX;
    startTimeRef.current = Date.now();
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!canDragRef.current || startYRef.current === null || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startYRef.current;
    const dx = startXRef.current !== null ? e.touches[0].clientX - startXRef.current : 0;
    if (!isDragging && Math.abs(dx) > Math.abs(dy) + 4) {
      canDragRef.current = false;
      return;
    }

    if (dy > 10) {
      if (!isDragging) setIsDragging(true);
      setDragY(dy);
    } else if (dy < 0 && isDragging) {
      // Subtle rubber-band resistance if pulled slightly above resting position
      setDragY(Math.max(-18, dy * 0.18));
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging) {
      startYRef.current = null;
      canDragRef.current = false;
      return;
    }
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed; // px per ms

    setIsDragging(false);
    startYRef.current = null;
    canDragRef.current = false;

    if (dragY > 80 || (dragY > 40 && velocity > 0.45)) {
      hapticTap();
      triggerClose();
    } else {
      setDragY(0);
    }
  };

  const progress = Math.max(0, Math.min(1, dragY / 280));
  const backdropOpacity = isClosing ? 0 : Math.max(0.12, 1 - progress * 0.85);

  return (
    <div
      onClick={triggerClose}
      className={`no-print fixed inset-0 ${zIndexClass} ${backdropClass} backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4 animate-backdrop-in`}
      style={{
        opacity: backdropOpacity,
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        transition: isDragging ? 'none' : 'opacity 180ms ease-out',
      }}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`glass-sheet w-full ${maxWidthClass} ${panelClass} ${
          dragY === 0 && !isClosing ? 'animate-sheet-up' : ''
        }`}
        style={{
          transform: dragY !== 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
          transition: isDragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.22, 1.15, 0.36, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
};
