import { calculatePaperMarks } from './storage';
import {
  DataTable,
  ExamPaper,
  GraphGrid,
  LayoutSettings,
  NumberGrid,
  PaperMeta,
  QuestionItem,
  QuestionSection,
  QuestionType,
} from './types';

const VALID_TYPES: QuestionType[] = [
  'mcq',
  'short',
  'long',
  'fill',
  'tf',
  'match',
  'passage',
  'assertion',
];

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function sanitizeRawJSON(raw: string): string {
  let text = raw.trim();

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  text = text.replace(/,\s*([}\]])/g, '$1');

  return text;
}

function repairLatexBackslashes(jsonStr: string): string {
  return jsonStr.replace(/\\(.)/g, (match, nextChar: string) => {
    if (nextChar === '\\' || nextChar === '"' || nextChar === '/' || nextChar === 'u') {
      return match;
    }
    return '\\\\' + nextChar;
  });
}

function normalizeTable(rawTable: any): DataTable | undefined {
  if (!rawTable || typeof rawTable !== 'object') return undefined;
  const headers = Array.isArray(rawTable.headers)
    ? rawTable.headers.map((h: any) => String(h ?? '').trim())
    : [];
  const rows = Array.isArray(rawTable.rows)
    ? rawTable.rows
        .filter((r: any) => Array.isArray(r))
        .map((r: any[]) => r.map((cell: any) => String(cell ?? '').trim()))
    : [];
  if (headers.length === 0 && rows.length === 0) return undefined;
  return {
    headers,
    rows,
    spreadsheetMode: Boolean(rawTable.spreadsheetMode),
  };
}

function normalizeNumberGrid(rawGrid: any): NumberGrid | undefined {
  if (!rawGrid || typeof rawGrid !== 'object' || !Array.isArray(rawGrid.items)) return undefined;
  const items = rawGrid.items.map((item: any) => {
    const val = String(item ?? '').trim();
    return val === '_' || val === '__' || val === '?' ? '' : val;
  });
  if (items.length === 0) return undefined;
  const cols = Number(rawGrid.cols);
  return {
    items,
    cols: Number.isFinite(cols) && cols >= 2 && cols <= 12 ? Math.floor(cols) : Math.min(8, items.length),
  };
}

function normalizeGraphGrid(rawGraph: any): GraphGrid | undefined {
  if (!rawGraph || typeof rawGraph !== 'object') return undefined;
  const rows = Number(rawGraph.rows);
  const cols = Number(rawGraph.cols);
  if (!Number.isFinite(rows) || !Number.isFinite(cols)) return undefined;
  return {
    rows: Math.max(4, Math.min(16, Math.floor(rows))),
    cols: Math.max(4, Math.min(24, Math.floor(cols))),
    showAxes: Boolean(rawGraph.showAxes),
  };
}

function normalizeQuestion(rawQ: any): QuestionItem {
  const rawType = String(rawQ?.type || 'short').toLowerCase().trim();
  let type: QuestionType = VALID_TYPES.includes(rawType as QuestionType)
    ? (rawType as QuestionType)
    : 'short';

  if (rawQ?.assertionText || rawQ?.reasonText) {
    type = 'assertion';
  } else if (rawQ?.passageText) {
    type = 'passage';
  } else if (Array.isArray(rawQ?.matchPairs) && rawQ.matchPairs.length > 0) {
    type = 'match';
  } else if (Array.isArray(rawQ?.options) && rawQ.options.length > 0 && type === 'short') {
    type = 'mcq';
  }

  const parsedMarks = Number(rawQ?.marks);
  const marks = Number.isFinite(parsedMarks) && parsedMarks >= 0 ? parsedMarks : 1;

  let rawText = String(rawQ?.text || rawQ?.question || '').trim();
  let bookQNo = String(
    rawQ?.bookQNo || rawQ?.qNo || rawQ?.questionNo || rawQ?.qNumber || rawQ?.bookNumber || ''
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

  return {
    id: makeId('q'),
    ...(bookQNo ? { bookQNo } : {}),
    type,
    text: rawText,
    marks,
    options: Array.isArray(rawQ?.options)
      ? rawQ.options.map((o: any) => String(o).replace(/^[(\[]?[a-dA-D1-4][)\].:\-]\s*/, '').trim())
      : undefined,
    subParts: Array.isArray(rawQ?.subParts)
      ? rawQ.subParts.map((s: any) => String(s).trim()).filter(Boolean)
      : undefined,
    matchPairs: Array.isArray(rawQ?.matchPairs)
      ? rawQ.matchPairs.map((p: any) => ({
          left: String(p?.left || p?.a || '').trim(),
          right: String(p?.right || p?.b || '').trim(),
        }))
      : undefined,
    answer: rawQ?.answer ? String(rawQ.answer).trim() : '',
    diagram: typeof rawQ?.diagram === 'string' ? rawQ.diagram : undefined,
    diagramWidth: typeof rawQ?.diagramWidth === 'number' ? rawQ.diagramWidth : 45,
    diagramAlign: rawQ?.diagramAlign || 'center',
    orText: rawQ?.orText ? String(rawQ.orText).trim() : undefined,
    orSubParts: Array.isArray(rawQ?.orSubParts)
      ? rawQ.orSubParts.map((s: any) => String(s).trim()).filter(Boolean)
      : undefined,
    orAnswer: rawQ?.orAnswer ? String(rawQ.orAnswer).trim() : undefined,
    passageTitle: rawQ?.passageTitle ? String(rawQ.passageTitle).trim() : undefined,
    passageText: rawQ?.passageText ? String(rawQ.passageText).trim() : undefined,
    assertionText: rawQ?.assertionText ? String(rawQ.assertionText).trim() : undefined,
    reasonText: rawQ?.reasonText ? String(rawQ.reasonText).trim() : undefined,
    showAssertionOptions:
      typeof rawQ?.showAssertionOptions === 'boolean' ? rawQ.showAssertionOptions : true,
    table: normalizeTable(rawQ?.table),
    codeBlock: rawQ?.codeBlock ? String(rawQ.codeBlock).trim() : undefined,
    numberGrid: normalizeNumberGrid(rawQ?.numberGrid),
    graphGrid: normalizeGraphGrid(rawQ?.graphGrid),
  };
}

export function parseAIResponseToPaper(
  rawInput: string,
  currentMeta: PaperMeta,
  currentLayout: LayoutSettings
): {
  paper?: ExamPaper;
  error?: string;
  stats?: { sections: number; questions: number; totalMarks: number };
} {
  if (!rawInput || !rawInput.trim()) {
    return { error: 'Paste the JSON response from Gemini, ChatGPT, or Claude first.' };
  }

  const cleaned = sanitizeRawJSON(rawInput);
  let parsed: any;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    try {
      parsed = JSON.parse(repairLatexBackslashes(cleaned));
    } catch (err: any) {
      return {
        error: `Could not read JSON (${err?.message || 'syntax error'}). Make sure you copied the complete JSON block from the AI.`,
      };
    }
  }

  let rawSections: any[] = [];
  if (Array.isArray(parsed?.sections)) {
    rawSections = parsed.sections;
  } else if (Array.isArray(parsed?.questions)) {
    rawSections = [{ title: 'Questions', questions: parsed.questions }];
  } else {
    return { error: 'JSON is valid, but no "sections" or "questions" list was found inside it.' };
  }

  const sections: QuestionSection[] = rawSections
    .map((sec: any, idx: number) => {
      const qs = Array.isArray(sec?.questions)
        ? sec.questions
            .map(normalizeQuestion)
            .filter(
              (q: QuestionItem) =>
                q.text.length > 0 ||
                Boolean(q.passageText) ||
                Boolean(q.assertionText) ||
                Boolean(q.table) ||
                Boolean(q.codeBlock) ||
                Boolean(q.numberGrid) ||
                Boolean(q.graphGrid) ||
                Boolean(q.matchPairs && q.matchPairs.length > 0)
            )
        : [];
      const parsedAttempt = Number(sec?.attemptAny);
      const wordBank = Array.isArray(sec?.wordBank)
        ? sec.wordBank.map((w: any) => String(w).trim()).filter(Boolean)
        : undefined;
      return {
        id: makeId('sec'),
        title: String(sec?.title || `Section ${String.fromCharCode(65 + idx)}`).trim(),
        instruction: sec?.instruction ? String(sec.instruction).trim() : '',
        attemptAny:
          Number.isFinite(parsedAttempt) && parsedAttempt > 0 ? Math.floor(parsedAttempt) : undefined,
        wordBank: wordBank && wordBank.length > 0 ? wordBank : undefined,
        questions: qs,
      };
    })
    .filter((s) => s.questions.length > 0);

  if (sections.length === 0) {
    return { error: 'No valid questions were found inside the pasted JSON.' };
  }

  const totalQuestions = sections.reduce((sum, s) => sum + s.questions.length, 0);
  const instructions =
    Array.isArray(parsed?.instructions) && parsed.instructions.length > 0
      ? parsed.instructions.map((i: any) => String(i).trim()).filter(Boolean)
      : currentMeta.instructions;

  const paper: ExamPaper = {
    id: makeId('paper'),
    updatedAt: Date.now(),
    meta: {
      ...currentMeta,
      instructions,
    },
    sections,
    layout: { ...currentLayout },
  };

  return {
    paper,
    stats: {
      sections: sections.length,
      questions: totalQuestions,
      totalMarks: calculatePaperMarks(paper),
    },
  };
}
