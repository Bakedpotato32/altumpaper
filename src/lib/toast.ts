export interface ToastPayload {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

type ToastListener = (payload: ToastPayload) => void;

const listeners = new Set<ToastListener>();
let nextId = 1;

export function subscribeToToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function showSnackbar(
  message: string,
  options?: {
    actionLabel?: string;
    onAction?: () => void;
    durationMs?: number;
  }
): void {
  const payload: ToastPayload = {
    id: nextId++,
    message,
    actionLabel: options?.actionLabel,
    onAction: options?.onAction,
    durationMs: options?.durationMs ?? (options?.actionLabel ? 5000 : 2600),
  };
  listeners.forEach((fn) => fn(payload));
}

export function showUndoSnackbar(message: string, onUndo: () => void): void {
  showSnackbar(message, {
    actionLabel: 'UNDO',
    onAction: onUndo,
    durationMs: 5000,
  });
}
