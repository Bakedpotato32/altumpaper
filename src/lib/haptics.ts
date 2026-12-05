export function hapticTap(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  } catch {
    // ignore unsupported environments
  }
}

export function hapticSuccess(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([14, 45, 22]);
    }
  } catch {
    // ignore
  }
}

export function hapticWarn(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([24, 35, 24]);
    }
  } catch {
    // ignore
  }
}
