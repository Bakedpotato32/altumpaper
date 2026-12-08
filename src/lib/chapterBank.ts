import { Capacitor, registerPlugin } from '@capacitor/core';
import { buildFillWordBankFromSection, shuffleMatchColumnB } from './paperHelpers';
import { INSTRUCTION_PRESETS } from './presets';
import { saveQuestionBankAll } from './storage';
import type {
  BankQuestion,
  BlueprintRow,
  DifficultyLevel,
  ChapterReviewContext,
  ExamPaper,
  LayoutSettings,
  PaperMeta,
  QuestionItem,
  QuestionSection,
  QuestionType,
} from './types';

export interface ChapterSummary {
  key: string;
  className: string;
  subject: string;
  chapter: string;
  totalQuestions: number;
  byType: Partial<Record<QuestionType, number>>;
  items: BankQuestion[];
}

const TYPE_SECTION_TITLES: Record<QuestionType, { en: string; hi: string }> = {
  mcq: { en: 'Multiple Choice Questions (MCQ)', hi: 'बहुविकल्पीय प्रश्न (MCQ)' },
  fill: { en: 'Fill in the Blanks', hi: 'रिक्त स्थानों की पूर्ति कीजिए' },
  tf: { en: 'True / False', hi: 'सत्य / असत्य' },
  match: { en: 'Match the Following', hi: 'सही मिलान कीजिए' },
  assertion: { en: 'Assertion & Reason', hi: 'अभिकथन एवं कारण' },
  short: { en: 'Short Answer Questions', hi: 'लघु उत्तरीय प्रश्न' },
  long: { en: 'Long Answer Questions', hi: 'दीर्घ उत्तरीय प्रश्न' },
  passage: { en: 'Passage / Case Study', hi: 'गद्यांश / केस स्टडी' },
};

const VALID_TYPES: QuestionType[] = [
  'mcq',
  'fill',
  'tf',
  'match',
  'short',
  'long',
  'assertion',
  'passage',
];

function isMathSubjectName(subject: string): boolean {
  return /math|geometry|algebra|trigonometry|calculus|गणित/i.test(subject || '');
}

const MATH_PROMPT_RULES = [
  'MATHEMATICS SPECIAL RULES:',
  '- Wrap ALL formulas, fractions, roots, exponents, angles, degrees, and matrices in LaTeX ($...$ inline, e.g. "$\\frac{3}{4} + \\sqrt{16}$", "$\\angle ABC = 60^\\circ$"). Never use raw unicode fractions.',
  '- For multi-part drills like "Find the value of: (i)... (ii)... (iii)...", put the prompt in "text", put each part in "subParts": ["..."], and set "subPartColumns": 2 or 3 for short expressions so they pack cleanly on A4.',
  '- For geometry proofs, include "proofGiven" and "proofToProve" when explicitly stated.',
  '- Include step-wise marking in "solutionSteps": [{"step": "Formula: $A = \\pi r^2$", "marks": "0.5"}, {"step": "Substitution & calculation", "marks": "1"}, {"step": "Final answer with unit", "marks": "0.5"}].',
  '- If a question needs a single textbook figure, include clean monochrome vector SVG in "svgCode" (viewBox="0 0 240 180", stroke="#000", fill="none", crisp labels, NO scripts/styles) and optionally set "figureLayout": {"placement": "right-split", "splitPct": 34} to pin the figure beside the question.',
  '- For multi-figure questions (e.g. "Find x in each figure (i), (ii), (iii)"), output "figures": [{"kind": "svg", "caption": "(i)", "svgCode": "<svg ...>...</svg>"}, ...] and "figureLayout": {"placement": "below", "columns": 3, "equalHeight": true}.',
].join('\n');

export function buildChapterDigitizePrompt(
  ctx: ChapterReviewContext,
  options: { verbatim?: boolean; includeAnswers?: boolean; extraNotes?: string } = {}
): string {
  const verbatim = options.verbatim !== false;
  const includeAnswers = options.includeAnswers !== false;
  const langRule =
    ctx.language === 'hi'
      ? 'Output all questions, options, and answers strictly in Hindi (Devanagari script).'
      : ctx.language === 'bilingual'
      ? 'Preserve both English and Hindi (Devanagari) text as printed in the book.'
      : 'Output all questions, options, and answers strictly in English.';

  return [
    `You are digitizing ALL end-of-chapter textbook exercises into a permanent school question bank.`,
    `Book Metadata: Class = ${ctx.className} | Subject = ${ctx.subject} | Chapter = ${ctx.chapter}.`,
    ``,
    `STRICT RULES:`,
    `1. Extract EVERY SINGLE exercise question visible in the attached textbook photos (MCQs, Fill in the Blanks, True/False, Match Columns, Very Short, Short, Long, Case Studies, Assertion-Reason). Do NOT skip any question.`,
    verbatim
      ? `2. VERBATIM LOCK: Copy the exact wording, numbers, and sub-parts straight from the book photos. Do NOT invent new questions or rewrite textbook questions.`
      : `2. Keep questions faithful to the attached textbook pages while fixing obvious OCR/print typos.`,
    `3. ${langRule}`,
    `4. Wrap math expressions, fractions, powers, and chemical formulas in LaTeX $...$ (escape backslashes as \\\\ inside JSON strings, e.g. "$\\\\frac{1}{2}$").`,
    includeAnswers
      ? `5. Include a concise, accurate "answer" field for every question so the teacher's Answer Key works automatically.`
      : `5. Leave "answer" as an empty string "" unless explicitly printed in the photo.`,
    `6. BOOK QUESTION NUMBERS: Always capture the exact printed textbook question/exercise number in "bookQNo" (e.g. "Q.1", "Q.4", "Ex 4.2 Q.3", "B.2") and keep "text" clean without repeating that number at the start.`,
    `7. BOOK QUESTION NUMBERS: Capture the exact printed textbook question/exercise number in "bookQNo" (e.g. "Q.1", "Q.4", "Ex 4.2 Q.3") and keep "text" clean without repeating that prefix.`,
    `8. Assign sensible default "marks" (1 for MCQ/Fill/TF, 2-3 for Short, 4-5 for Long, or total pairs for Match).`,
    `7. Return ONLY raw valid JSON (no markdown fences, no commentary outside JSON).`,
    options.extraNotes?.trim() ? `8. Teacher Note: ${options.extraNotes.trim()}` : '',
    ``,
    `EXACT JSON SCHEMA:`,
    `{`,
    `  "sections": [`,
    `    {`,
    `      "title": "Multiple Choice Questions",`,
    `      "instruction": "Tick the correct option.",`,
    `      "wordBank": ["optional", "help", "words"],`,
    `      "questions": [`,
    `        {`,
    `          "bookQNo": "Q.1",`,
    `          "type": "mcq | fill | tf | match | short | long | assertion | passage",`,
    `          "text": "Exact question text from the textbook",`,
    `          "marks": 1,`,
    `          "options": ["Option A", "Option B", "Option C", "Option D"],`,
    `          "matchPairs": [{"left": "Item 1", "right": "Match 1"}],`,
    `          "subParts": ["Sub-part 1", "Sub-part 2"],
          "subPartColumns": 2,
          "proofGiven": "",
          "proofToProve": "",
          "solutionSteps": [{"step": "Formula / Step 1", "marks": "0.5"}, {"step": "Final Answer", "marks": "0.5"}],
          "svgCode": "",`,
    `          "assertionText": "Only for assertion type",`,
    `          "reasonText": "Only for assertion type",`,
    `          "passageTitle": "Only for passage type",`,
    `          "passageText": "Only for passage type",`,
    `          "table": {"headers": ["Col 1"], "rows": [["Val 1"]], "spreadsheetMode": false},`,
    `          "codeBlock": "Optional code/SQL snippet",`,
    `          "answer": "Concise correct answer"`,
    `        }`,
    `      ]`,
    `    }`,
    `  ]`,
    `}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

function normalizeQuestion(raw: any, idx: number): QuestionItem {
  const rawType = String(raw?.type || 'short').toLowerCase().trim();
  const type: QuestionType = VALID_TYPES.includes(rawType as QuestionType)
    ? (rawType as QuestionType)
    : raw?.options?.length
    ? 'mcq'
    : raw?.matchPairs?.length
    ? 'match'
    : 'short';

  const defaultMarks =
    type === 'mcq' || type === 'fill' || type === 'tf' || type === 'assertion'
      ? 1
      : type === 'match'
      ? Math.max(2, Array.isArray(raw?.matchPairs) ? raw.matchPairs.length : 4)
      : type === 'long'
      ? 5
      : 2;

  let rawText = String(raw?.text || raw?.question || '').trim();
  let bookQNo = String(
    raw?.bookQNo || raw?.qNo || raw?.questionNo || raw?.qNumber || raw?.bookNumber || ''
  ).trim();
  if (!bookQNo && rawText) {
    const exMatch = rawText.match(/^(Ex\.?\s*\d+(?:\.\d+)?\s*Q\.?\s*\d+[a-z]?)[.):\-]?\s+/i);
    const qMatch = rawText.match(/^(?:Q\.?|प्र\.?)\s*(\d+(?:\.[a-z0-9]+)?)[.):\-]?\s+/i);
    const numMatch = rawText.match(/^(\d{1,3})[.)]\s+/);
    if (exMatch) {
      bookQNo = exMatch[1].replace(/\s+/g, ' ').trim();
      rawText = rawText.slice(exMatch[0].length).trim();
    } else if (qMatch) {
      bookQNo = 'Q.' + qMatch[1];
      rawText = rawText.slice(qMatch[0].length).trim();
    } else if (numMatch) {
      bookQNo = 'Q.' + numMatch[1];
      rawText = rawText.slice(numMatch[0].length).trim();
    }
  }
  if (!bookQNo) {
    bookQNo = 'Q.' + (idx + 1);
  }

  const q: QuestionItem = {
    id: `q-rev-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    bookQNo,
    type,
    text: rawText,
    marks: Number(raw?.marks) > 0 ? Number(raw.marks) : defaultMarks,
    answer: raw?.answer ? String(raw.answer) : '',
  };

  if (Array.isArray(raw?.options) && raw.options.length > 0) {
    q.options = raw.options.map((o: any) => String(o));
  }
  if (Array.isArray(raw?.matchPairs) && raw.matchPairs.length > 0) {
    q.matchPairs = raw.matchPairs.map((p: any) => ({
      left: String(p?.left || ''),
      right: String(p?.right || ''),
    }));
  }
  if (Array.isArray(raw?.subParts) && raw.subParts.length > 0) {
    q.subParts = raw.subParts.map((sp: any) => String(sp));
  }
  if (raw?.assertionText) q.assertionText = String(raw.assertionText);
  if (raw?.reasonText) q.reasonText = String(raw.reasonText);
  if (raw?.passageTitle) q.passageTitle = String(raw.passageTitle);
  if (raw?.passageText) q.passageText = String(raw.passageText);
  if (raw?.codeBlock) q.codeBlock = String(raw.codeBlock);
  if (raw?.orText) q.orText = String(raw.orText);
  if (raw?.orAnswer) q.orAnswer = String(raw.orAnswer);
  if (raw?.table && (Array.isArray(raw.table.headers) || Array.isArray(raw.table.rows))) {
    q.table = {
      headers: Array.isArray(raw.table.headers) ? raw.table.headers.map(String) : [],
      rows: Array.isArray(raw.table.rows)
        ? raw.table.rows.map((r: any) => (Array.isArray(r) ? r.map(String) : []))
        : [],
      spreadsheetMode: Boolean(raw.table.spreadsheetMode),
    };
  }
  if (raw?.numberGrid) q.numberGrid = raw.numberGrid;
  if (raw?.graphGrid) q.graphGrid = raw.graphGrid;
  if (raw?.figureBox) q.figureBox = raw.figureBox;
  if (raw?.mathVisual) q.mathVisual = raw.mathVisual;
  if (raw?.subPartColumns === 1 || raw?.subPartColumns === 2 || raw?.subPartColumns === 3) {
    q.subPartColumns = raw.subPartColumns;
  }
  if (raw?.proofGiven) q.proofGiven = String(raw.proofGiven).trim();
  if (raw?.proofToProve) q.proofToProve = String(raw.proofToProve).trim();
  if (typeof raw?.svgCode === 'string' && raw.svgCode.includes('<svg')) {
    q.svgCode = raw.svgCode.trim();
  }
  if (Array.isArray(raw?.figures) && raw.figures.length > 0) {
    const parsedFigs = raw.figures
      .map((f: any, idx: number) => {
        if (typeof f?.svgCode === 'string' && f.svgCode.includes('<svg')) {
          return {
            id: `fig_ai_${Date.now()}_${idx}`,
            kind: 'svg' as const,
            svgCode: f.svgCode.trim(),
            caption: f.caption ? String(f.caption).trim() : '',
            border: Boolean(f.border),
          };
        }
        return null;
      })
      .filter(Boolean);
    if (parsedFigs.length > 0) {
      q.figures = parsedFigs as any;
    }
  }
  if (raw?.figureLayout && typeof raw.figureLayout === 'object') {
    const p = raw.figureLayout.placement;
    if (p === 'below' || p === 'above' || p === 'right-split' || p === 'left-split') {
      q.figureLayout = {
        placement: p,
        splitPct: Number(raw.figureLayout.splitPct) || 36,
        columns: ([1, 2, 3, 4].includes(Number(raw.figureLayout.columns))
          ? Number(raw.figureLayout.columns)
          : 2) as 1 | 2 | 3 | 4,
        equalHeight: raw.figureLayout.equalHeight !== false,
        maxHeightPx: Number(raw.figureLayout.maxHeightPx) || 140,
      };
    }
  }
  if (Array.isArray(raw?.solutionSteps) && raw.solutionSteps.length > 0) {
    q.solutionSteps = raw.solutionSteps
      .map((st: any) => ({
        step: String(st?.step || st?.text || '').trim(),
        marks: String(st?.marks ?? '0.5').trim(),
      }))
      .filter((st: { step: string; marks: string }) => Boolean(st.step));
  }

  return q;
}

function tryParseJsonLoose(rawInput: string): any {
  let cleaned = rawInput
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/,\s*([}\]])/g, '$1');

  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let start = -1;
  let end = -1;

  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    start = firstBracket;
    end = cleaned.lastIndexOf(']');
  } else if (firstBrace !== -1) {
    start = firstBrace;
    end = cleaned.lastIndexOf('}');
  }

  if (start !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Auto-escape single LaTeX backslashes like \frac, \sqrt, \times
    const repaired = cleaned.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    return JSON.parse(repaired);
  }
}

export function parseChapterJsonToReviewPaper(
  rawInput: string,
  ctx: ChapterReviewContext,
  baseMeta: PaperMeta,
  baseLayout: LayoutSettings
): { paper?: ExamPaper; count?: number; error?: string } {
  if (!rawInput.trim()) {
    return { error: 'Paste the JSON output from your AI app first.' };
  }

  let parsed: any;
  try {
    parsed = tryParseJsonLoose(rawInput);
  } catch (err: any) {
    return { error: `Invalid JSON: ${err?.message || 'Check that you copied the full JSON.'}` };
  }

  const sections: QuestionSection[] = [];
  let totalCount = 0;

  if (Array.isArray(parsed?.sections) && parsed.sections.length > 0) {
    parsed.sections.forEach((sec: any, sIdx: number) => {
      const rawQs = Array.isArray(sec?.questions) ? sec.questions : [];
      if (rawQs.length === 0) return;
      const questions = rawQs.map((q: any, qIdx: number) =>
        normalizeQuestion(q, sIdx * 100 + qIdx)
      );
      totalCount += questions.length;
      sections.push({
        id: `sec-rev-${Date.now()}-${sIdx}`,
        title: String(sec?.title || `Section ${String.fromCharCode(65 + sIdx)}`),
        instruction: sec?.instruction ? String(sec.instruction) : '',
        wordBank: Array.isArray(sec?.wordBank) && sec.wordBank.length > 0 ? sec.wordBank.map(String) : undefined,
        questions,
      });
    });
  } else {
    const flatList = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
      ? parsed.questions
      : [];

    if (flatList.length === 0) {
      return { error: 'No questions found in the pasted JSON.' };
    }

    const grouped = new Map<QuestionType, QuestionItem[]>();
    flatList.forEach((rawQ: any, idx: number) => {
      const q = normalizeQuestion(rawQ, idx);
      totalCount += 1;
      const list = grouped.get(q.type) || [];
      list.push(q);
      grouped.set(q.type, list);
    });

    let sIdx = 0;
    grouped.forEach((qs, qType) => {
      const labelObj = TYPE_SECTION_TITLES[qType] || { en: qType.toUpperCase(), hi: qType.toUpperCase() };
      sections.push({
        id: `sec-rev-${Date.now()}-${sIdx}`,
        title: ctx.language === 'hi' ? labelObj.hi : labelObj.en,
        instruction: '',
        questions: qs,
      });
      sIdx += 1;
    });
  }

  if (sections.length === 0 || totalCount === 0) {
    return { error: 'No valid questions found in the JSON.' };
  }

  const totalMarks = sections.reduce(
    (sum, s) => sum + s.questions.reduce((qs, q) => qs + (Number(q.marks) || 0), 0),
    0
  );

  const paper: ExamPaper = {
    id: `review-${Date.now()}`,
    updatedAt: Date.now(),
    reviewContext: ctx,
    meta: {
      ...baseMeta,
      className: ctx.className,
      subject: ctx.subject,
      examName: ctx.chapter,
      language: ctx.language,
      maxMarks: totalMarks,
      setCode: '',
      instructions:
        ctx.language === 'hi' ? [...INSTRUCTION_PRESETS.hi] : [...INSTRUCTION_PRESETS.en],
    },
    layout: {
      ...baseLayout,
      showAnswerKey: false,
      twoUp: false,
    },
    sections,
  };

  return { paper, count: totalCount };
}

function makeDedupSignature(className: string, subject: string, chapter: string, text: string): string {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  return `${norm(className)}||${norm(subject)}||${norm(chapter)}||${norm(text)}`;
}

/**
 * Upserts one or more questions into the Chapter Bank without creating duplicates.
 * Preserves all attached B&W diagrams, 4:3 boxes, 10 SVG visuals, and MS Word sizing/wrapping!
 */
export function upsertQuestionsToChapterBank(
  existingBank: BankQuestion[],
  questions: QuestionItem[],
  ctx: ChapterReviewContext
): {
  bank: BankQuestion[];
  savedIdMap: Record<string, string>;
  addedCount: number;
  updatedCount: number;
} {
  const nextBank = [...existingBank];
  const savedIdMap: Record<string, string> = {};
  let addedCount = 0;
  let updatedCount = 0;

  const now = Date.now();

  questions.forEach((q, idx) => {
    const sig = makeDedupSignature(ctx.className, ctx.subject, ctx.chapter, q.text);
    const existingIdx = nextBank.findIndex(
      (entry) =>
        (q.bankId && entry.id === q.bankId) ||
        makeDedupSignature(
          entry.className,
          entry.subject,
          entry.chapter || 'General',
          entry.question.text
        ) === sig
    );

    const clonedQ: QuestionItem = JSON.parse(JSON.stringify(q));

    if (existingIdx >= 0) {
      const existing = nextBank[existingIdx];
      clonedQ.bankId = existing.id;
      nextBank[existingIdx] = {
        ...existing,
        className: ctx.className,
        subject: ctx.subject,
        chapter: ctx.chapter,
        language: ctx.language,
        question: clonedQ,
        savedAt: now,
      };
      savedIdMap[q.id] = existing.id;
      updatedCount += 1;
    } else {
      const newBankId = `bq-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
      clonedQ.bankId = newBankId;
      nextBank.unshift({
        id: newBankId,
        bankId: newBankId,
        className: ctx.className,
        subject: ctx.subject,
        chapter: ctx.chapter,
        language: ctx.language,
        question: clonedQ,
        savedAt: now,
      });
      savedIdMap[q.id] = newBankId;
      addedCount += 1;
    }
  });

  saveQuestionBankAll(nextBank);
  return { bank: nextBank, savedIdMap, addedCount, updatedCount };
}

export function getBankChapterSummaries(bank: BankQuestion[]): ChapterSummary[] {
  const map = new Map<string, ChapterSummary>();

  bank.forEach((entry) => {
    const cls = entry.className || 'General';
    const sub = entry.subject || 'General';
    const ch = entry.chapter || 'General / Unsorted';
    const key = `${cls}||${sub}||${ch}`;

    let group = map.get(key);
    if (!group) {
      group = {
        key,
        className: cls,
        subject: sub,
        chapter: ch,
        totalQuestions: 0,
        byType: {},
        items: [],
      };
      map.set(key, group);
    }

    group.items.push(entry);
    group.totalQuestions += 1;
    const t = entry.question.type;
    group.byType[t] = (group.byType[t] || 0) + 1;
  });

  return Array.from(map.values()).sort((a, b) =>
    `${a.className} ${a.subject} ${a.chapter}`.localeCompare(
      `${b.className} ${b.subject} ${b.chapter}`,
      undefined,
      { numeric: true }
    )
  );
}

interface NativePrintJsonPlugin {
  saveJsonToDownloads(options: {
    fileName: string;
    jsonContent: string;
  }): Promise<{ savedPath: string }>;
}

const NativePrintJson = registerPlugin<NativePrintJsonPlugin>('NativePrint');

const TYPE_ORDER: QuestionType[] = [
  'mcq',
  'fill',
  'tf',
  'match',
  'assertion',
  'short',
  'long',
  'passage',
];

function groupQuestionsIntoSections(
  items: { q: QuestionItem; marksOverride?: number }[],
  language: PaperMeta['language']
): QuestionSection[] {
  const byType = new Map<QuestionType, QuestionItem[]>();

  items.forEach(({ q, marksOverride }, idx) => {
    const cloned: QuestionItem = JSON.parse(JSON.stringify(q));
    cloned.id = `q-gen-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    if (marksOverride !== undefined && marksOverride > 0) {
      cloned.marks = marksOverride;
    }
    const list = byType.get(cloned.type) || [];
    list.push(cloned);
    byType.set(cloned.type, list);
  });

  const sections: QuestionSection[] = [];
  let secLetterIdx = 0;

  TYPE_ORDER.forEach((t) => {
    const qs = byType.get(t);
    if (!qs || qs.length === 0) return;
    const letter = String.fromCharCode(65 + secLetterIdx);
    const titleObj = TYPE_SECTION_TITLES[t];
    sections.push({
      id: `sec-gen-${Date.now()}-${secLetterIdx}`,
      title:
        language === 'hi'
          ? `खण्ड ${letter} — ${titleObj.hi}`
          : `Section ${letter} — ${titleObj.en}`,
      instruction: '',
      questions: qs,
    });
    secLetterIdx += 1;
  });

  return sections;
}

/**
 * Re-opens a saved chapter from Book Bank inside A4 Chapter Review Mode.
 */
export function buildReviewPaperFromChapterSummary(
  summary: ChapterSummary,
  baseMeta: PaperMeta,
  baseLayout: LayoutSettings
): ExamPaper {
  const lang = summary.items[0]?.language || baseMeta.language || 'en';
  const grouped = new Map<QuestionType, QuestionItem[]>();

  summary.items.forEach((entry) => {
    const cloned: QuestionItem = JSON.parse(JSON.stringify(entry.question));
    cloned.bankId = entry.id;
    const list = grouped.get(cloned.type) || [];
    list.push(cloned);
    grouped.set(cloned.type, list);
  });

  const sections: QuestionSection[] = [];
  let sIdx = 0;
  TYPE_ORDER.forEach((t) => {
    const qs = grouped.get(t);
    if (!qs || qs.length === 0) return;
    const lbl = TYPE_SECTION_TITLES[t];
    sections.push({
      id: `sec-edit-${Date.now()}-${sIdx}`,
      title: lang === 'hi' ? lbl.hi : lbl.en,
      instruction: '',
      questions: qs,
    });
    sIdx += 1;
  });

  const totalMarks = summary.items.reduce(
    (sum, it) => sum + (Number(it.question.marks) || 0),
    0
  );

  return {
    id: `review-${Date.now()}`,
    updatedAt: Date.now(),
    reviewContext: {
      className: summary.className,
      subject: summary.subject,
      chapter: summary.chapter,
      language: lang,
    },
    meta: {
      ...baseMeta,
      className: summary.className,
      subject: summary.subject,
      examName: summary.chapter,
      language: lang,
      maxMarks: totalMarks,
      setCode: '',
      instructions:
        lang === 'hi' ? [...INSTRUCTION_PRESETS.hi] : [...INSTRUCTION_PRESETS.en],
    },
    layout: {
      ...baseLayout,
      showAnswerKey: false,
      twoUp: false,
    },
    sections,
  };
}

function applySectionPolish(
  sections: QuestionSection[],
  opts?: { autoHelpBox?: boolean; autoShuffleMatch?: boolean }
): QuestionSection[] {
  return sections.map((sec) => {
    let nextQs = sec.questions;
    if (opts?.autoShuffleMatch) {
      nextQs = nextQs.map((q) =>
        q.type === 'match' && q.matchPairs && q.matchPairs.length >= 2
          ? { ...q, matchPairs: shuffleMatchColumnB(q.matchPairs) }
          : q
      );
    }
    let nextWordBank = sec.wordBank;
    if (
      opts?.autoHelpBox &&
      (!nextWordBank || nextWordBank.length === 0) &&
      nextQs.some((q) => q.type === 'fill')
    ) {
      const wb = buildFillWordBankFromSection({ ...sec, questions: nextQs });
      if (wb.length > 0) nextWordBank = wb;
    }
    return {
      ...sec,
      questions: nextQs,
      wordBank: nextWordBank,
    };
  });
}

/**
 * Smart Multi-Chapter Offline Auto-Generator:
 * - Round-robin chapter balancing spreads picks evenly across all selected chapters.
 * - Prioritizes least-recently-used questions inside each chapter.
 * - Optional Auto Internal OR pairing, Auto Help Box & Match Column B Shuffle.
 */
export function generateAutoPaperFromBank(
  selectedChapters: ChapterSummary[],
  blueprint: BlueprintRow[],
  baseMeta: PaperMeta,
  baseLayout: LayoutSettings,
  overrides?: {
    maxMarks?: number;
    time?: string;
    readingTimeNote?: boolean;
    examName?: string;
    balanceChapters?: boolean;
    autoOrForLong?: boolean;
    autoHelpBox?: boolean;
    autoShuffleMatch?: boolean;
    prioritizeStarred?: boolean;
    difficultyMix?: 'any' | 'balanced' | 'easy' | 'hard';
    metaPatch?: Partial<PaperMeta>;
    layoutPatch?: Partial<LayoutSettings>;
  }
): {
  paper?: ExamPaper;
  usedBankIds: string[];
  shortfallNotes: string[];
  error?: string;
} {
  const pool = selectedChapters.flatMap((ch) => ch.items);
  if (pool.length === 0) {
    return { usedBankIds: [], shortfallNotes: [], error: 'No questions in selected chapters.' };
  }

  const balanceChapters = overrides?.balanceChapters !== false;
  const autoOrForLong = Boolean(overrides?.autoOrForLong);
  const pickedIds = new Set<string>();
  const pickedItems: { q: QuestionItem; marksOverride?: number }[] = [];
  const attemptByType = new Map<string, number>();
  const shortfallNotes: string[] = [];

  const prioritizeStarred = Boolean(overrides?.prioritizeStarred);
  const difficultyMix = overrides?.difficultyMix || 'any';

  const getDiffBonus = (diff?: DifficultyLevel) => {
    if (difficultyMix === 'any') return 0;
    if (difficultyMix === 'easy') {
      return diff === 'easy' ? -5e11 : diff === 'medium' ? -1e11 : 3e11;
    }
    if (difficultyMix === 'hard') {
      return diff === 'hard' ? -5e11 : diff === 'medium' ? -2e11 : 3e11;
    }
    // balanced: slight preference for tagged questions over untagged
    return diff ? -1e10 : 0;
  };

  const rankItems = (items: BankQuestion[]) =>
    items
      .map((entry) => {
        const starBonus = prioritizeStarred && entry.starred ? -1e12 : 0;
        const diffBonus = getDiffBonus(entry.difficulty);
        return {
          entry,
          score: (entry.lastUsedAt || 0) + starBonus + diffBonus + Math.random() * 1000 * 60 * 60,
        };
      })
      .sort((a, b) => a.score - b.score)
      .map((x) => x.entry);

  blueprint.forEach((row) => {
    const needed = Math.max(0, Math.round(row.count));
    if (needed === 0) return;

    const chosen: BankQuestion[] = [];

    if (balanceChapters && selectedChapters.length > 1) {
      const queues = selectedChapters
        .map((ch) => ({
          chKey: ch.key,
          items: rankItems(
            ch.items.filter((e) => e.question.type === row.type && !pickedIds.has(e.id))
          ),
        }))
        .sort(() => Math.random() - 0.5);

      let progress = true;
      while (chosen.length < needed && progress) {
        progress = false;
        for (const q of queues) {
          if (chosen.length >= needed) break;
          const next = q.items.shift();
          if (next && !pickedIds.has(next.id)) {
            pickedIds.add(next.id);
            chosen.push(next);
            progress = true;
          }
        }
      }
    } else {
      const candidates = rankItems(
        pool.filter((entry) => entry.question.type === row.type && !pickedIds.has(entry.id))
      );
      candidates.slice(0, needed).forEach((entry) => {
        pickedIds.add(entry.id);
        chosen.push(entry);
      });
    }

    if (row.attemptCount && row.attemptCount > 0) {
      attemptByType.set(row.type, row.attemptCount);
    }

    const wantOr = Boolean(row.addOrChoices || (autoOrForLong && row.type === 'long'));
    const sectionAlternates = wantOr
      ? rankItems(pool.filter((e) => e.question.type === row.type && !pickedIds.has(e.id)))
      : [];

    chosen.forEach((entry) => {
      const qCopy: QuestionItem = JSON.parse(JSON.stringify(entry.question));
      qCopy.bankId = entry.id;

      if (wantOr && !qCopy.orText && sectionAlternates.length > 0) {
        const diffIdx = sectionAlternates.findIndex((alt) => alt.chapter !== entry.chapter);
        const alt = sectionAlternates.splice(diffIdx >= 0 ? diffIdx : 0, 1)[0];
        if (alt) {
          pickedIds.add(alt.id);
          qCopy.orText = alt.question.text;
          if (alt.question.subParts && alt.question.subParts.length > 0) {
            qCopy.orSubParts = [...alt.question.subParts];
          }
          if (alt.question.answer) {
            qCopy.orAnswer = alt.question.answer;
          }
        }
      }

      pickedItems.push({ q: qCopy, marksOverride: row.marksEach });
    });

    if (chosen.length < needed) {
      shortfallNotes.push(`${row.label}: picked ${chosen.length}/${needed}`);
    }
  });

  if (pickedItems.length === 0) {
    return {
      usedBankIds: [],
      shortfallNotes,
      error: 'None of the selected chapters have questions matching your blueprint types.',
    };
  }

  const primary = selectedChapters[0];
  const lang = overrides?.metaPatch?.language || primary.items[0]?.language || baseMeta.language || 'en';
  const rawSections = groupQuestionsIntoSections(pickedItems, lang);
  const polishedSections = applySectionPolish(rawSections, {
    autoHelpBox: overrides?.autoHelpBox,
    autoShuffleMatch: overrides?.autoShuffleMatch,
  });

  const sections = polishedSections.map((sec) => {
    const qType = sec.questions[0]?.type;
    const reqAttempt = qType ? attemptByType.get(qType) : undefined;
    if (reqAttempt && reqAttempt > 0 && reqAttempt < sec.questions.length) {
      const suffix =
        lang === 'hi'
          ? ` (किन्हीं ${reqAttempt} प्रश्नों के उत्तर दीजिए)`
          : ` (Attempt any ${reqAttempt} out of ${sec.questions.length} questions)`;
      return {
        ...sec,
        attemptCount: reqAttempt,
        instruction: `${sec.instruction || ''}${suffix}`.trim(),
      };
    }
    return sec;
  });

  const computedMarks = sections.reduce((sum, s) => {
    if (s.attemptCount && s.attemptCount > 0 && s.attemptCount < s.questions.length) {
      const topMarks = s.questions
        .map((q) => Number(q.marks) || 0)
        .sort((a, b) => b - a)
        .slice(0, s.attemptCount)
        .reduce((a, b) => a + b, 0);
      return sum + topMarks;
    }
    return sum + s.questions.reduce((qs, q) => qs + (Number(q.marks) || 0), 0);
  }, 0);

  const paper: ExamPaper = {
    id: `paper-bank-${Date.now()}`,
    updatedAt: Date.now(),
    meta: {
      ...baseMeta,
      ...(overrides?.metaPatch || {}),
      className: overrides?.metaPatch?.className?.trim() || primary.className || baseMeta.className,
      subject: overrides?.metaPatch?.subject?.trim() || primary.subject || baseMeta.subject,
      examName: overrides?.examName?.trim() || overrides?.metaPatch?.examName || baseMeta.examName,
      language: lang,
      maxMarks: overrides?.maxMarks || computedMarks,
      time: overrides?.time || overrides?.metaPatch?.time || baseMeta.time,
      readingTimeNote:
        overrides?.readingTimeNote !== undefined
          ? overrides.readingTimeNote
          : baseMeta.readingTimeNote,
      setCode: '',
      instructions:
        lang === 'hi' ? [...INSTRUCTION_PRESETS.hi] : [...INSTRUCTION_PRESETS.en],
    },
    layout: {
      ...baseLayout,
      ...(overrides?.layoutPatch || {}),
      showAnswerKey: false,
    },
    sections,
  };

  return {
    paper,
    usedBankIds: Array.from(pickedIds),
    shortfallNotes,
  };
}

/**
 * Manual Checkbox Picker Paper Builder (supports Step 1 setup, inline marks overrides & polish rules).
 */
export function buildPaperFromSelectedBankItems(
  selectedEntries: BankQuestion[],
  baseMeta: PaperMeta,
  baseLayout: LayoutSettings,
  options?: {
    examName?: string;
    maxMarks?: number;
    time?: string;
    readingTimeNote?: boolean;
    marksByBankId?: Record<string, number>;
    autoHelpBox?: boolean;
    autoShuffleMatch?: boolean;
    metaPatch?: Partial<PaperMeta>;
    layoutPatch?: Partial<LayoutSettings>;
  }
): { paper?: ExamPaper; usedBankIds: string[]; error?: string } {
  if (selectedEntries.length === 0) {
    return { usedBankIds: [], error: 'Select at least 1 question first.' };
  }

  const first = selectedEntries[0];
  const lang = options?.metaPatch?.language || first.language || baseMeta.language || 'en';
  const rawSections = groupQuestionsIntoSections(
    selectedEntries.map((entry) => {
      const qCopy: QuestionItem = JSON.parse(JSON.stringify(entry.question));
      qCopy.bankId = entry.id;
      const customMark = options?.marksByBankId?.[entry.id];
      return { q: qCopy, marksOverride: customMark };
    }),
    lang
  );

  const sections = applySectionPolish(rawSections, {
    autoHelpBox: options?.autoHelpBox,
    autoShuffleMatch: options?.autoShuffleMatch,
  });

  const computedMarks = sections.reduce(
    (sum, s) => sum + s.questions.reduce((qs, q) => qs + (Number(q.marks) || 0), 0),
    0
  );

  const paper: ExamPaper = {
    id: `paper-pick-${Date.now()}`,
    updatedAt: Date.now(),
    meta: {
      ...baseMeta,
      ...(options?.metaPatch || {}),
      className: options?.metaPatch?.className?.trim() || first.className || baseMeta.className,
      subject: options?.metaPatch?.subject?.trim() || first.subject || baseMeta.subject,
      examName: options?.examName?.trim() || options?.metaPatch?.examName || baseMeta.examName,
      language: lang,
      maxMarks: options?.maxMarks || computedMarks,
      time: options?.time || options?.metaPatch?.time || baseMeta.time,
      readingTimeNote:
        options?.readingTimeNote !== undefined
          ? options.readingTimeNote
          : baseMeta.readingTimeNote,
      setCode: '',
      instructions:
        lang === 'hi' ? [...INSTRUCTION_PRESETS.hi] : [...INSTRUCTION_PRESETS.en],
    },
    layout: {
      ...baseLayout,
      ...(options?.layoutPatch || {}),
      showAnswerKey: false,
    },
    sections,
  };

  return {
    paper,
    usedBankIds: selectedEntries.map((e) => e.id),
  };
}

export function markBankQuestionsUsed(
  bank: BankQuestion[],
  usedIds: string[]
): BankQuestion[] {
  if (usedIds.length === 0) return bank;
  const set = new Set(usedIds);
  const now = Date.now();
  const next = bank.map((entry) =>
    set.has(entry.id) ? { ...entry, lastUsedAt: now } : entry
  );
  return saveQuestionBankAll(next);
}

/**
 * Exports a single Chapter or multiple Chapters as a shareable .json pack to Downloads/.
 */
export async function exportChapterPackToDownloads(
  items: BankQuestion[],
  packLabel: string
): Promise<{ savedPath: string }> {
  const safeName =
    packLabel.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() ||
    'AltumPaper_ChapterPack';
  const fileName = `${safeName}_Pack.json`;
  const payload = JSON.stringify(
    {
      app: 'AltumPaper',
      type: 'chapter-pack',
      version: 6,
      exportedAt: new Date().toISOString(),
      packLabel,
      items,
    },
    null,
    2
  );

  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return { savedPath: fileName };
  }

  const res = await NativePrintJson.saveJsonToDownloads({
    fileName,
    jsonContent: payload,
  });
  return { savedPath: res.savedPath || `Downloads/${fileName}` };
}

/**
 * Imports a shared Chapter Pack .json with automatic duplicate protection.
 */
export function importChapterPackFromJSON(
  rawJson: string,
  existingBank: BankQuestion[]
): { bank?: BankQuestion[]; added: number; updated: number; error?: string } {
  try {
    const parsed = JSON.parse(rawJson);
    const incoming: BankQuestion[] = Array.isArray(parsed?.items)
      ? parsed.items
      : Array.isArray(parsed?.questionBank)
      ? parsed.questionBank
      : [];

    if (incoming.length === 0) {
      return { added: 0, updated: 0, error: 'No chapter questions found in this file.' };
    }

    let currentBank = [...existingBank];
    let totalAdded = 0;
    let totalUpdated = 0;

    // Group incoming by ChapterReviewContext for clean dedup upserts
    const groups = new Map<string, { ctx: ChapterReviewContext; qs: QuestionItem[] }>();
    incoming.forEach((entry) => {
      const ctx: ChapterReviewContext = {
        className: entry.className || 'Class 7',
        subject: entry.subject || 'Science',
        chapter: entry.chapter || 'Imported Chapter',
        language: entry.language || 'en',
      };
      const k = `${ctx.className}||${ctx.subject}||${ctx.chapter}`;
      if (!groups.has(k)) groups.set(k, { ctx, qs: [] });
      if (entry.question) {
        const qClone: QuestionItem = JSON.parse(JSON.stringify(entry.question));
        delete qClone.bankId;
        groups.get(k)!.qs.push(qClone);
      }
    });

    groups.forEach(({ ctx, qs }) => {
      const res = upsertQuestionsToChapterBank(currentBank, qs, ctx);
      currentBank = res.bank;
      totalAdded += res.addedCount;
      totalUpdated += res.updatedCount;
    });

    return { bank: currentBank, added: totalAdded, updated: totalUpdated };
  } catch (err: any) {
    return { added: 0, updated: 0, error: `Invalid pack file: ${err?.message || 'Try again'}` };
  }
}

export interface SubjectBookSummary {
  key: string;
  className: string;
  subject: string;
  language: PaperMeta['language'];
  chapters: ChapterSummary[];
  totalQuestions: number;
  items: BankQuestion[];
}

export function getBankBookSummaries(bank: BankQuestion[]): SubjectBookSummary[] {
  const chapters = getBankChapterSummaries(bank);
  const map = new Map<string, SubjectBookSummary>();

  chapters.forEach((ch) => {
    const key = `${ch.className}||${ch.subject}`;
    let book = map.get(key);
    if (!book) {
      book = {
        key,
        className: ch.className,
        subject: ch.subject,
        language: ch.items[0]?.language || 'en',
        chapters: [],
        totalQuestions: 0,
        items: [],
      };
      map.set(key, book);
    }
    book.chapters.push(ch);
    book.totalQuestions += ch.totalQuestions;
    book.items.push(...ch.items);
  });

  return Array.from(map.values()).sort((a, b) =>
    `${a.className} ${a.subject}`.localeCompare(`${b.className} ${b.subject}`, undefined, {
      numeric: true,
    })
  );
}

export function renameChapterInBank(
  bank: BankQuestion[],
  summary: ChapterSummary,
  newChapterName: string
): BankQuestion[] {
  const cleaned = newChapterName.trim();
  if (!cleaned) return bank;
  const targetIds = new Set(summary.items.map((it) => it.id));
  const next = bank.map((entry) =>
    targetIds.has(entry.id) ? { ...entry, chapter: cleaned } : entry
  );
  return saveQuestionBankAll(next);
}

export function renameBookInBank(
  bank: BankQuestion[],
  oldClassName: string,
  oldSubject: string,
  newClassName: string,
  newSubject: string
): BankQuestion[] {
  const cleanClass = newClassName.trim() || oldClassName;
  const cleanSub = newSubject.trim() || oldSubject;
  const next = bank.map((entry) =>
    entry.className === oldClassName && entry.subject === oldSubject
      ? { ...entry, className: cleanClass, subject: cleanSub }
      : entry
  );
  return saveQuestionBankAll(next);
}

export function buildMultiChapterDigitizePrompt(
  params: {
    className: string;
    subject: string;
    language: PaperMeta['language'];
    chapterHints?: string;
    verbatim?: boolean;
    includeAnswers?: boolean;
    extraNotes?: string;
  }
): string {
  const verbatim = params.verbatim !== false;
  const includeAnswers = params.includeAnswers !== false;
  const langRule =
    params.language === 'hi'
      ? 'Output all chapter titles, questions, options, and answers strictly in Hindi (Devanagari script).'
      : params.language === 'bilingual'
      ? 'Preserve both English and Hindi (Devanagari) text as printed in the book.'
      : 'Output all chapter titles, questions, options, and answers strictly in English.';

  const hintsList = (params.chapterHints || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const chapterRule =
    hintsList.length > 0
      ? `1. CHAPTER MAPPING: The attached photos contain exercises from these chapters: ${hintsList.join(' | ')}. Group every exercise under its matching chapter title based on the question topics.`
      : `1. AUTO-DETECT CHAPTERS: Chapter names/numbers are NOT printed on the exercise pages. Analyze the topic/subject matter of the questions across the photos (and use any attached Contents/Index photo if provided) to group exercises into separate chapters with clear titles like "Ch 1: <Topic Name>", "Ch 2: <Topic Name>".`;

  return [
    `You are digitizing MULTIPLE chapters of end-of-chapter textbook exercises into a permanent school question bank.`,
    `Book Metadata: Class = ${params.className} | Subject = ${params.subject}.`,
    ``,
    `STRICT RULES:`,
    chapterRule,
    `2. Extract EVERY SINGLE exercise question visible in the attached photos (MCQs, Fill in the Blanks, True/False, Match Columns, Very Short, Short, Long, Case Studies, Assertion-Reason). Do NOT skip any question.`,
    verbatim
      ? `3. VERBATIM LOCK: Copy the exact wording, numbers, and sub-parts straight from the book photos. Do NOT invent new questions.`
      : `3. Keep questions faithful to the attached textbook pages while fixing obvious OCR/print typos.`,
    `4. ${langRule}`,
    `5. Wrap math expressions, fractions, powers, and chemical formulas in LaTeX $...$ (escape backslashes as \\\\ inside JSON strings, e.g. "$\\\\frac{1}{2}$").`,
    includeAnswers
      ? `6. Include a concise, accurate "answer" field for every question so the teacher's Answer Key works automatically.`
      : `6. Leave "answer" as an empty string "" unless explicitly printed in the photo.`,
    `7. Assign sensible default "marks" (1 for MCQ/Fill/TF, 2-3 for Short, 4-5 for Long, or total pairs for Match).`,
    `8. Return ONLY raw valid JSON (no markdown fences, no commentary outside JSON).`,
    params.extraNotes?.trim() ? `9. Teacher Note: ${params.extraNotes.trim()}` : '',
    ``,
    `EXACT JSON SCHEMA:`,
    `{`,
    `  "chapters": [`,
    `    {`,
    `      "chapter": "Ch 1: Topic Name",`,
    `      "sections": [`,
    `        {`,
    `          "title": "Multiple Choice Questions",`,
    `          "instruction": "Tick the correct option.",`,
    `          "wordBank": ["optional", "help", "words"],`,
    `          "questions": [`,
    `            {`,
    `              "bookQNo": "Q.1",`,
    `              "type": "mcq | fill | tf | match | short | long | assertion | passage",`,
    `              "text": "Exact question text from the textbook",`,
    `              "marks": 1,`,
    `              "options": ["Option A", "Option B", "Option C", "Option D"],`,
    `              "matchPairs": [{"left": "Item 1", "right": "Match 1"}],`,
    `              "subParts": ["Sub-part 1", "Sub-part 2"],`,
    `              "assertionText": "Only for assertion type",`,
    `              "reasonText": "Only for assertion type",`,
    `              "passageTitle": "Only for passage type",`,
    `              "passageText": "Only for passage type",`,
    `              "table": {"headers": ["Col 1"], "rows": [["Val 1"]], "spreadsheetMode": false},`,
    `              "codeBlock": "Optional code/SQL snippet",`,
    `              "answer": "Concise correct answer"`,
    `            }`,
    `          ]`,
    `        }`,
    `      ]`,
    `    }`,
    `  ]`,
    `}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export function parseMultiChapterJsonToReviewPapers(
  rawInput: string,
  baseCtx: ChapterReviewContext,
  baseMeta: PaperMeta,
  baseLayout: LayoutSettings
): { papers?: ExamPaper[]; totalQuestions?: number; chapterCount?: number; error?: string } {
  if (!rawInput.trim()) {
    return { error: 'Paste the JSON output from your AI app first.' };
  }

  let parsed: any;
  try {
    parsed = tryParseJsonLoose(rawInput);
  } catch (err: any) {
    return { error: `Invalid JSON: ${err?.message || 'Check that you copied the full JSON.'}` };
  }

  // Multi-chapter format: { chapters: [{ chapter, sections | questions }] }
  if (Array.isArray(parsed?.chapters) && parsed.chapters.length > 0) {
    const papers: ExamPaper[] = [];
    let totalQuestions = 0;

    parsed.chapters.forEach((chObj: any, chIdx: number) => {
      const chName = String(chObj?.chapter || chObj?.title || `Ch ${chIdx + 1}`).trim();
      const chCtx: ChapterReviewContext = {
        ...baseCtx,
        chapter: chName,
      };
      const singlePayload = JSON.stringify(
        Array.isArray(chObj?.sections)
          ? { sections: chObj.sections }
          : Array.isArray(chObj?.questions)
          ? { questions: chObj.questions }
          : {}
      );
      const res = parseChapterJsonToReviewPaper(singlePayload, chCtx, baseMeta, baseLayout);
      if (res.paper && (res.count || 0) > 0) {
        res.paper.id = `review-${Date.now()}-${chIdx}`;
        papers.push(res.paper);
        totalQuestions += res.count || 0;
      }
    });

    if (papers.length === 0) {
      return { error: 'No valid questions found inside the "chapters" array.' };
    }

    return { papers, totalQuestions, chapterCount: papers.length };
  }

  // Fallback: Single-chapter JSON auto-detected
  const singleRes = parseChapterJsonToReviewPaper(rawInput, baseCtx, baseMeta, baseLayout);
  if (singleRes.error || !singleRes.paper) {
    return { error: singleRes.error || 'Could not parse JSON.' };
  }

  return {
    papers: [singleRes.paper],
    totalQuestions: singleRes.count || 0,
    chapterCount: 1,
  };
}

export function updateBankQuestionMeta(
  bank: BankQuestion[],
  bankId: string,
  patch: { starred?: boolean; pyqTag?: string; difficulty?: DifficultyLevel | undefined }
): BankQuestion[] {
  const next = bank.map((entry) =>
    entry.id === bankId ? { ...entry, ...patch } : entry
  );
  return saveQuestionBankAll(next);
}

export interface DuplicateGroup {
  key: string;
  className: string;
  subject: string;
  similarity: number;
  items: BankQuestion[];
}

function normalizeForDup(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccard(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = new Set(a.split(' ').filter((w) => w.length > 2));
  const setB = new Set(b.split(' ').filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  setA.forEach((w) => {
    if (setB.has(w)) inter += 1;
  });
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function findDuplicateGroupsInBank(bank: BankQuestion[]): DuplicateGroup[] {
  const byBucket = new Map<string, BankQuestion[]>();
  bank.forEach((item) => {
    const bucketKey = `${item.className}||${item.subject}||${item.question.type}`;
    const list = byBucket.get(bucketKey) || [];
    list.push(item);
    byBucket.set(bucketKey, list);
  });

  const groups: DuplicateGroup[] = [];
  const visited = new Set<string>();

  byBucket.forEach((items) => {
    if (items.length < 2) return;
    const normed = items.map((it) => ({
      it,
      norm: normalizeForDup(it.question.text),
    }));

    for (let i = 0; i < normed.length; i++) {
      const a = normed[i];
      if (!a.norm || visited.has(a.it.id)) continue;

      const cluster: BankQuestion[] = [a.it];
      let minSim = 1;

      for (let j = i + 1; j < normed.length; j++) {
        const b = normed[j];
        if (!b.norm || visited.has(b.it.id)) continue;
        const sim = tokenJaccard(a.norm, b.norm);
        if (sim >= 0.82) {
          cluster.push(b.it);
          minSim = Math.min(minSim, sim);
          visited.add(b.it.id);
        }
      }

      if (cluster.length > 1) {
        visited.add(a.it.id);
        groups.push({
          key: `dup-${a.it.id}`,
          className: a.it.className,
          subject: a.it.subject,
          similarity: Math.round(minSim * 100),
          items: cluster,
        });
      }
    }
  });

  return groups;
}

export function mergeDuplicateGroupInBank(
  bank: BankQuestion[],
  keepId: string,
  removeIds: string[]
): BankQuestion[] {
  const removeSet = new Set(removeIds.filter((id) => id !== keepId));
  if (removeSet.size === 0) return bank;

  const removedEntries = bank.filter((e) => removeSet.has(e.id));
  const next = bank
    .filter((e) => !removeSet.has(e.id))
    .map((entry) => {
      if (entry.id !== keepId) return entry;
      const anyStarred = entry.starred || removedEntries.some((r) => r.starred);
      const bestPyq = entry.pyqTag || removedEntries.find((r) => r.pyqTag)?.pyqTag;
      const bestDiff = entry.difficulty || removedEntries.find((r) => r.difficulty)?.difficulty;
      const bestAns =
        entry.question.answer?.trim() ||
        removedEntries.find((r) => r.question.answer?.trim())?.question.answer;

      return {
        ...entry,
        starred: anyStarred,
        pyqTag: bestPyq,
        difficulty: bestDiff,
        question: {
          ...entry.question,
          answer: bestAns || entry.question.answer,
        },
      };
    });

  return saveQuestionBankAll(next);
}

export function autoTagMissingBookQNos(
  bank: BankQuestion[],
  filter?: { className?: string; subject?: string; chapter?: string }
): { updated: BankQuestion[]; taggedCount: number } {
  const counters = new Map<string, number>();
  let taggedCount = 0;
  const updated = bank.map((entry) => {
    if (filter?.className && entry.className !== filter.className) return entry;
    if (filter?.subject && entry.subject !== filter.subject) return entry;
    if (filter?.chapter && (entry.chapter || "General / Unsorted") !== filter.chapter) return entry;
    const groupKey = `${entry.className}||${entry.subject}||${entry.chapter || ""}||${entry.question.type}`;
    const nextNum = (counters.get(groupKey) || 0) + 1;
    counters.set(groupKey, nextNum);
    if (entry.question.bookQNo && entry.question.bookQNo.trim()) return entry;
    taggedCount += 1;
    return {
      ...entry,
      question: { ...entry.question, bookQNo: `Q.${nextNum}` },
    };
  });
  return { updated, taggedCount };
}
