import type { Language, McqColumnsMode, QuestionItem, QuestionPrefixStyle, QuestionSection } from './types';

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffles Column B of a Match the Following question while keeping Column A fixed.
 * Guarantees at least one position changes when there are 2+ distinct items.
 */
export function shuffleMatchColumnB(
  pairs: { left: string; right: string }[]
): { left: string; right: string }[] {
  if (!Array.isArray(pairs) || pairs.length < 2) return pairs;
  const origRights = pairs.map((p) => p.right);
  const distinctCount = new Set(origRights).size;

  let shuffled = shuffleArray(origRights);
  if (distinctCount > 1) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const sameOrder = shuffled.every((val, idx) => val === origRights[idx]);
      if (!sameOrder) break;
      shuffled = shuffleArray(origRights);
    }
    if (shuffled.every((val, idx) => val === origRights[idx])) {
      shuffled = [...origRights.slice(1), origRights[0]];
    }
  }

  return pairs.map((p, idx) => ({
    left: p.left,
    right: shuffled[idx],
  }));
}

/**
 * Extracts and shuffles answers from all Fill-in-the-Blanks questions in a section
 * to build a ready-to-print Help Box (Word Bank).
 */
export function buildFillWordBankFromSection(section: QuestionSection): string[] {
  const words: string[] = [];
  const seen = new Set<string>();

  section.questions.forEach((q: QuestionItem) => {
    if (q.type !== 'fill' || !q.answer) return;
    const cleaned = q.answer
      .replace(/^(?:ans(?:wer)?[:.\-\s]*|\([a-z0-9]+\)\s*)/i, '')
      .trim();
    if (!cleaned) return;

    // Split multi-blank answers separated by comma, semicolon, or " / "
    const parts = cleaned
      .split(/[,;]|(?:\s+\/\s+)/)
      .map((p) => p.trim())
      .filter(Boolean);

    parts.forEach((word) => {
      const key = word.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        words.push(word);
      }
    });
  });

  return shuffleArray(words);
}

export function formatMarksValue(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n * 10) / 10;
  if (Math.abs(rounded - 0.5) < 0.01) return '½';
  const whole = Math.floor(rounded);
  const frac = rounded - whole;
  if (Math.abs(frac - 0.5) < 0.01) return `${whole}½`;
  return String(rounded);
}

/**
 * Returns crisp exam-style section marks math, e.g. "5 × 1 = 5" or "12 Marks".
 */
export function formatSectionMarksFormula(section: QuestionSection): string {
  const qs = section.questions || [];
  if (qs.length === 0) return '';
  const marksList = qs.map((q) => Number(q.marks) || 0).filter((m) => m > 0);
  if (marksList.length === 0) return '';

  const total = marksList.reduce((acc, m) => acc + m, 0);
  const allEqual =
    marksList.length === qs.length && marksList.every((m) => m === marksList[0]);

  if (allEqual && qs.length > 1) {
    return `${qs.length} × ${formatMarksValue(marksList[0])} = ${formatMarksValue(total)}`;
  }
  return `[${formatMarksValue(total)}]`;
}

export function formatQuestionPrefix(
  num: number,
  language: Language,
  style: QuestionPrefixStyle = 'auto'
): string {
  const mode = style === 'auto' ? (language === 'hi' ? 'hi' : 'Q') : style;
  if (mode === 'hi') return `प्र. ${num}.`;
  if (mode === 'num') return `${num}.`;
  return `Q${num}.`;
}

export function getMcqGridClass(
  options?: string[],
  mode: McqColumnsMode = 'auto'
): string {
  if (mode === 1) return 'grid-cols-1';
  if (mode === 2) return 'grid-cols-2';
  if (mode === 4) return 'grid-cols-4';
  if (!Array.isArray(options) || options.length === 0) return 'grid-cols-2';

  const maxLen = Math.max(...options.map((o) => String(o || '').trim().length));
  const hasComplexMath = options.some((o) => /\\frac|\\sqrt|\\sum/.test(String(o || '')));

  if (options.length === 4 && maxLen <= 14 && !hasComplexMath) {
    return 'grid-cols-4';
  }
  if (maxLen <= 44 && !hasComplexMath) {
    return 'grid-cols-2';
  }
  return 'grid-cols-1';
}
