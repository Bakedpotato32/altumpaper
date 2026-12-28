import type React from 'react';

/**
 * Ensures focused inputs/textareas scroll cleanly into view when the Android soft keyboard opens.
 * Attach via `onFocusCapture={handleModalFocusScroll}` on a modal's scrollable form container.
 */
export function handleModalFocusScroll(e: React.FocusEvent<HTMLElement>): void {
  const target = e.target as HTMLElement | null;
  if (!target) return;
  const tag = target.tagName;
  if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
  const inputType = (target as HTMLInputElement).type;
  if (inputType === 'checkbox' || inputType === 'radio' || inputType === 'file') return;

  window.setTimeout(() => {
    try {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      // ignore if element unmounted
    }
  }, 250);
}
