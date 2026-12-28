import type {
  BankQuestion,
  ExamPaper,
  Language,
  McqColumnsMode,
  QuestionItem,
  QuestionPrefixStyle,
  QuestionSection,
  QuestionType,
} from './types';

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

export interface SwapCandidateResult {
  entry: BankQuestion;
  replacement: QuestionItem;
  matchTier: 'chapter' | 'subject-class' | 'subject' | 'any';
}

/**
 * Finds an unused question in the local Book Bank matching the same type as `currentQ`.
 * Priority: same subject + className + chapter → same subject + className → same subject → any unused of same type.
 * Preserves `currentQ.marks` so total paper marks stay balanced.
 */
export function findSwapCandidateFromBank(
  bank: BankQuestion[],
  currentQ: QuestionItem,
  paper: ExamPaper
): SwapCandidateResult | null {
  if (!Array.isArray(bank) || bank.length === 0) return null;

  const norm = (s?: string) => String(s || '').trim().toLowerCase();

  const existingBankIds = new Set<string>();
  const existingTexts = new Set<string>();
  paper.sections.forEach((s) =>
    s.questions.forEach((q) => {
      if (q.bankId) existingBankIds.add(q.bankId);
      const t = norm(q.text);
      if (t) existingTexts.add(t);
    })
  );

  // Determine current question's chapter from bank if available
  const currentEntry = currentQ.bankId
    ? bank.find((b) => b.id === currentQ.bankId)
    : bank.find((b) => norm(b.question.text) === norm(currentQ.text));
  const targetChapter = norm(currentEntry?.chapter);
  const targetSubject = norm(paper.meta.subject || currentEntry?.subject);
  const targetClass = norm(paper.meta.className || currentEntry?.className);

  const eligible = bank.filter(
    (entry) =>
      entry.question.type === currentQ.type &&
      !existingBankIds.has(entry.id) &&
      !existingTexts.has(norm(entry.question.text))
  );

  if (eligible.length === 0) return null;

  const sameChapter = targetChapter
    ? eligible.filter(
        (e) =>
          norm(e.subject) === targetSubject &&
          norm(e.className) === targetClass &&
          norm(e.chapter) === targetChapter
      )
    : [];

  const sameSubClass =
    targetSubject && targetClass
      ? eligible.filter(
          (e) => norm(e.subject) === targetSubject && norm(e.className) === targetClass
        )
      : [];

  const sameSub = targetSubject
    ? eligible.filter((e) => norm(e.subject) === targetSubject)
    : [];

  let pool: BankQuestion[] = eligible;
  let matchTier: SwapCandidateResult['matchTier'] = 'any';

  if (sameChapter.length > 0) {
    pool = sameChapter;
    matchTier = 'chapter';
  } else if (sameSubClass.length > 0) {
    pool = sameSubClass;
    matchTier = 'subject-class';
  } else if (sameSub.length > 0) {
    pool = sameSub;
    matchTier = 'subject';
  }

  const ranked = pool
    .map((entry) => ({
      entry,
      score: (entry.lastUsedAt || 0) + Math.random() * 1000 * 60 * 60,
    }))
    .sort((x, y) => x.score - y.score);

  const picked = ranked[0].entry;
  const replacement: QuestionItem = {
    ...JSON.parse(JSON.stringify(picked.question)),
    id: `q-swap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bankId: picked.id,
    marks: currentQ.marks > 0 ? currentQ.marks : picked.question.marks,
  };

  return { entry: picked, replacement, matchTier };
}

export type QuickBlankType = 'mcq' | 'fill' | 'tf' | 'short' | 'long';

const BLANK_SECTION_META: Record<QuickBlankType, { titleEn: string; titleHi: string }> = {
  mcq: { titleEn: 'Multiple Choice Questions (MCQ)', titleHi: 'बहुविकल्पीय प्रश्न (MCQ)' },
  fill: { titleEn: 'Fill in the Blanks', titleHi: 'रिक्त स्थानों की पूर्ति कीजिए' },
  tf: { titleEn: 'True / False', titleHi: 'सत्य / असत्य' },
  short: { titleEn: 'Short Answer Questions', titleHi: 'लघु उत्तरीय प्रश्न' },
  long: { titleEn: 'Long Answer Questions', titleHi: 'दीर्घ उत्तरीय प्रश्न' },
};

export function createBlankQuestionTemplate(
  type: QuickBlankType,
  language: Language = 'en'
): { question: QuestionItem; sectionTitle: string } {
  const id = `q-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isHi = language === 'hi';
  const sectionTitle = isHi ? BLANK_SECTION_META[type].titleHi : BLANK_SECTION_META[type].titleEn;

  if (type === 'mcq') {
    return {
      sectionTitle,
      question: {
        id,
        type: 'mcq',
        text: isHi ? 'सही विकल्प चुनिए:' : 'Choose the correct option:',
        options: isHi
          ? ['विकल्प A', 'विकल्प B', 'विकल्प C', 'विकल्प D']
          : ['Option A', 'Option B', 'Option C', 'Option D'],
        marks: 1,
        answer: '',
      },
    };
  }
  if (type === 'fill') {
    return {
      sectionTitle,
      question: {
        id,
        type: 'fill',
        text: isHi
          ? 'रिक्त स्थान की पूर्ति कीजिए: _____________ ।'
          : 'Complete the statement: _____________.',
        marks: 1,
        answer: '',
      },
    };
  }
  if (type === 'tf') {
    return {
      sectionTitle,
      question: {
        id,
        type: 'tf',
        text: isHi
          ? 'निम्नलिखित कथन सत्य है या असत्य लिखिए।'
          : 'State whether the following statement is True or False.',
        marks: 1,
        answer: 'True',
      },
    };
  }
  if (type === 'long') {
    return {
      sectionTitle,
      question: {
        id,
        type: 'long',
        text: isHi
          ? 'निम्नलिखित प्रश्न का विस्तारपूर्वक उत्तर लिखिए।'
          : 'Explain in detail with a suitable example.',
        marks: 5,
        answer: '',
      },
    };
  }
  return {
    sectionTitle,
    question: {
      id,
      type: 'short',
      text: isHi
        ? 'निम्नलिखित प्रश्न का संक्षिप्त उत्तर लिखिए।'
        : 'Answer the following question briefly.',
      marks: 2,
      answer: '',
    },
  };
}

export function getShortTypeLabel(type: QuestionType): string {
  switch (type) {
    case 'mcq':
      return 'MCQ';
    case 'fill':
      return 'Fill';
    case 'tf':
      return 'T/F';
    case 'match':
      return 'Match';
    case 'assertion':
      return 'A–R';
    case 'passage':
      return 'Passage';
    case 'short':
      return 'Short';
    case 'long':
      return 'Long';
    default:
      return String(type).toUpperCase();
  }
}

/**
 * Computes a compact live section marks breakdown chip:
 * - Uniform marks: "6 × 2m = 12m"
 * - Mixed marks: "6 Qs • 14m"
 * - Attempt Any K of N: "Any 4 of 6 × 2m = 8m" or "Any 4 of 6 • 10m"
 */
export function formatSectionBreakdownChip(section: QuestionSection): string {
  const qs = section.questions || [];
  const count = qs.length;
  if (count === 0) return '0 Qs • 0m';

  const marksList = qs.map((q) => Number(q.marks) || 0);
  const allEqual = marksList.every((m) => m === marksList[0]);
  const attemptLim =
    section.attemptAny && section.attemptAny > 0
      ? section.attemptAny
      : section.attemptCount && section.attemptCount > 0
      ? section.attemptCount
      : 0;
  const hasAttempt = attemptLim > 0 && attemptLim < count;

  if (hasAttempt) {
    const totalAttemptMarks = [...marksList]
      .sort((a, b) => b - a)
      .slice(0, attemptLim)
      .reduce((s, m) => s + m, 0);
    if (allEqual && marksList[0] > 0) {
      return `Any ${attemptLim} of ${count} × ${formatMarksValue(marksList[0])}m = ${formatMarksValue(totalAttemptMarks)}m`;
    }
    return `Any ${attemptLim} of ${count} • ${formatMarksValue(totalAttemptMarks)}m`;
  }

  const total = marksList.reduce((s, m) => s + m, 0);
  if (allEqual && marksList[0] > 0 && count > 1) {
    return `${count} × ${formatMarksValue(marksList[0])}m = ${formatMarksValue(total)}m`;
  }
  return `${count} Q${count === 1 ? '' : 's'} • ${formatMarksValue(total)}m`;
}

/**
 * Creates a deep clone of a paper as a Retest / next Set (A→B→C→D, or appends "(Retest)" to examName).
 */
export function clonePaperAsRetest(source: ExamPaper): ExamPaper {
  const clone: ExamPaper = JSON.parse(JSON.stringify(source));
  clone.id = `paper-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  clone.updatedAt = Date.now();
  delete clone.reviewContext;

  const currentSet = (clone.meta.setCode || '').toUpperCase();
  if (currentSet === 'A') {
    clone.meta.setCode = 'B';
  } else if (currentSet === 'B') {
    clone.meta.setCode = 'C';
  } else if (currentSet === 'C') {
    clone.meta.setCode = 'D';
  } else if (currentSet === 'D') {
    clone.meta.setCode = 'A';
  } else {
    const baseName = (clone.meta.examName || 'Exam').trim();
    if (!/\(retest\)/i.test(baseName)) {
      clone.meta.examName = `${baseName} (Retest)`;
    }
  }

  return clone;
}
