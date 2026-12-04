import { ExamPaper, LayoutSettings, PaperMeta, QuestionItem, QuestionSection, QuestionType } from './types';

const VALID_TYPES: QuestionType[] = ['mcq', 'short', 'long', 'fill', 'tf', 'match'];

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Cleans messy AI responses (chat text, markdown fences, smart quotes,
 * trailing commas, and unescaped LaTeX backslashes inside JSON strings).
 */
export function sanitizeRawJSON(raw: string): string {
  let text = raw.trim();

  // Extract inside ```json ... ``` if present
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  // Slice from first { to last }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  // Replace curly quotes that break JSON outside/inside keys
  text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");

  // Remove trailing commas before } or ]
  text = text.replace(/,\s*([}\]])/g, '$1');

  return text;
}

/**
 * Escapes stray single backslashes (commonly from LaTeX like \frac, \sqrt, \times)
 * without corrupting already-escaped \\ or valid JSON escapes like \n, \", \uXXXX.
 */
function repairLatexBackslashes(jsonStr: string): string {
  return jsonStr.replace(/\\(.)/g, (match, nextChar: string) => {
    // Keep already-escaped backslashes or valid JSON quote/slash/unicode escapes
    if (nextChar === '\\' || nextChar === '"' || nextChar === '/' || nextChar === 'u') {
      return match;
    }
    // Common LaTeX commands starting with b, f, n, r, t (e.g. \frac, \times, \text, \beta, \right, \neq)
    // Escape them so JSON.parse doesn't turn \frac into form-feed + "rac"
    return '\\\\' + nextChar;
  });
}

function normalizeQuestion(rawQ: any): QuestionItem {
  const rawType = String(rawQ?.type || 'short').toLowerCase().trim();
  let type: QuestionType = VALID_TYPES.includes(rawType as QuestionType)
    ? (rawType as QuestionType)
    : 'short';

  if (Array.isArray(rawQ?.options) && rawQ.options.length > 0 && type === 'short') {
    type = 'mcq';
  }
  if (Array.isArray(rawQ?.matchPairs) && rawQ.matchPairs.length > 0) {
    type = 'match';
  }

  const parsedMarks = Number(rawQ?.marks);
  const marks = Number.isFinite(parsedMarks) && parsedMarks >= 0 ? parsedMarks : 1;

  return {
    id: makeId('q'),
    type,
    text: String(rawQ?.text || rawQ?.question || '').trim(),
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
  };
}

export function parseAIResponseToPaper(
  rawInput: string,
  currentMeta: PaperMeta,
  currentLayout: LayoutSettings
): { paper?: ExamPaper; error?: string; stats?: { sections: number; questions: number; totalMarks: number } } {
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

  // Support both { sections: [...] } and flat { questions: [...] }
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
        ? sec.questions.map(normalizeQuestion).filter((q: QuestionItem) => q.text.length > 0 || (q.matchPairs && q.matchPairs.length > 0))
        : [];
      return {
        id: makeId('sec'),
        title: String(sec?.title || `Section ${String.fromCharCode(65 + idx)}`).trim(),
        instruction: sec?.instruction ? String(sec.instruction).trim() : '',
        questions: qs,
      };
    })
    .filter((s) => s.questions.length > 0);

  if (sections.length === 0) {
    return { error: 'No valid questions were found inside the pasted JSON.' };
  }

  const totalQuestions = sections.reduce((sum, s) => sum + s.questions.length, 0);
  const totalMarks = sections.reduce(
    (sum, s) => sum + s.questions.reduce((qSum, q) => qSum + (Number(q.marks) || 0), 0),
    0
  );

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
      totalMarks,
    },
  };
}
