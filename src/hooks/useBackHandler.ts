import { useEffect, useRef } from 'react';

type BackCallback = () => void;

const backStack: BackCallback[] = [];

/**
 * Invokes the topmost registered back handler (e.g., open modal, sheet, or wizard).
 * Returns true if a handler consumed the back press.
 */
export function consumeTopBackHandler(): boolean {
  const top = backStack[backStack.length - 1];
  if (!top) return false;
  top();
  return true;
}

/**
 * Registers a close handler for the Android hardware back button while `active` is true.
 * Handlers execute in LIFO order so the topmost overlay closes first.
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    const wrapper: BackCallback = () => onBackRef.current();
    backStack.push(wrapper);
    return () => {
      const idx = backStack.lastIndexOf(wrapper);
      if (idx !== -1) backStack.splice(idx, 1);
    };
  }, [active]);
}
