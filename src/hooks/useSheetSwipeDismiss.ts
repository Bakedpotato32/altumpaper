import { useCallback, useRef, useState } from 'react';
import type React from 'react';
import { hapticTap } from '../lib/haptics';

interface UseSheetSwipeDismissOptions {
  onDismiss: () => void;
  /** Minimum downward drag distance in px required to dismiss. Defaults to 80. */
  threshold?: number;
  /** Minimum downward velocity (px/ms) to allow a quick flick dismiss. */
  velocityThreshold?: number;
}

/**
 * Reusable swipe-down-to-dismiss hook for bottom sheet drag handles / headers.
 * Attach `handleProps` to the drag-handle/header element, and apply `sheetStyle`
 * to the sheet panel container.
 */
export function useSheetSwipeDismiss({
  onDismiss,
  threshold = 80,
  velocityThreshold = 0.45,
}: UseSheetSwipeDismissOptions) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const reset = useCallback(() => {
    setDragY(0);
    setIsDragging(false);
    startYRef.current = null;
    startXRef.current = null;
  }, []);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    if (
      target.closest('button') ||
      target.closest('input') ||
      target.closest('textarea') ||
      target.closest('select') ||
      target.closest('a')
    ) {
      startYRef.current = null;
      return;
    }
    startYRef.current = e.touches[0].clientY;
    startXRef.current = e.touches[0].clientX;
    startTimeRef.current = Date.now();
  }, []);

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (startYRef.current === null || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startYRef.current;
      const dx = startXRef.current !== null ? e.touches[0].clientX - startXRef.current : 0;

      if (!isDragging && Math.abs(dx) > Math.abs(dy) + 4) {
        startYRef.current = null;
        return;
      }

      if (dy > 6) {
        if (!isDragging) setIsDragging(true);
        setDragY(dy);
      } else if (dy < 0 && isDragging) {
        setDragY(Math.max(-16, dy * 0.18));
      }
    },
    [isDragging]
  );

  const onTouchEnd = useCallback(() => {
    if (startYRef.current === null && !isDragging) return;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed;

    setIsDragging(false);
    startYRef.current = null;
    startXRef.current = null;

    if (dragY > threshold || (dragY > 40 && velocity > velocityThreshold)) {
      hapticTap();
      setIsClosing(true);
      setDragY(320);
      window.setTimeout(() => {
        onDismiss();
      }, 170);
    } else {
      setDragY(0);
    }
  }, [dragY, isDragging, onDismiss, threshold, velocityThreshold]);

  const progress = Math.max(0, Math.min(1, dragY / 280));

  const sheetStyle: React.CSSProperties = {
    transform: dragY !== 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
    transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1.15, 0.36, 1)',
  };

  const backdropStyle: React.CSSProperties = {
    opacity: isClosing ? 0 : Math.max(0.15, 1 - progress * 0.85),
    transition: isDragging ? 'none' : 'opacity 180ms ease-out',
  };

  return {
    dragY,
    isDragging,
    isClosing,
    handleProps: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: reset,
    },
    sheetStyle,
    backdropStyle,
  };
}
