import { shuffleArray, shuffleMatchColumnB } from './paperHelpers';
import type { ExamPaper, QuestionItem } from './types';

export type SetCode = 'A' | 'B' | 'C' | 'D';

export interface MultiSetOptions {
  setCodes: SetCode[];
  shuffleQuestions: boolean;
  shuffleMcqOptions: boolean;
  shuffleMatchB: boolean;
}

const OPTION_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];

/**
 * Shuffles an MCQ's options and remaps its stored answer letter if possible.
 */
function shuffleMcqQuestion(q: QuestionItem): QuestionItem {
  if (q.type !== 'mcq' || !Array.isArray(q.options) || q.options.length < 2) {
    return q;
  }

  const indexed = q.options.map((text, idx) => ({ text, origIdx: idx }));
  const shuffled = shuffleArray(indexed);
  const newOptions = shuffled.map((item) => item.text);

  let newAnswer = q.answer;
  if (q.answer) {
    const letterMatch = q.answer.trim().match(/^\(?([a-fA-F])\)?[\s.):-]*(.*)$/);
    if (letterMatch) {
      const origLetterIdx = OPTION_LETTERS.indexOf(letterMatch[1].toLowerCase());
      if (origLetterIdx >= 0 && origLetterIdx < q.options.length) {
        const newIdx = shuffled.findIndex((item) => item.origIdx === origLetterIdx);
        if (newIdx >= 0) {
          const optText = newOptions[newIdx];
          newAnswer = `(${OPTION_LETTERS[newIdx]}) ${optText}`;
        }
      }
    } else {
      // Try matching by exact option text
      const cleanAns = q.answer.trim().toLowerCase();
      const newIdx = newOptions.findIndex((opt) => opt.trim().toLowerCase() === cleanAns);
      if (newIdx >= 0) {
        newAnswer = `(${OPTION_LETTERS[newIdx]}) ${newOptions[newIdx]}`;
      }
    }
  }

  return {
    ...q,
    options: newOptions,
    answer: newAnswer,
  };
}

/**
 * Generates anti-cheating exam sets (Set A, B, C, D) from any ExamPaper.
 * Set A keeps the original order if desired (or shuffles if all sets are shuffled).
 */
export function generateExamSets(
  basePaper: ExamPaper,
  options: MultiSetOptions
): ExamPaper[] {
  const codes = options.setCodes.length > 0 ? options.setCodes : (['A', 'B'] as SetCode[]);

  return codes.map((code, setIdx) => {
    const cloned: ExamPaper = JSON.parse(JSON.stringify(basePaper));
    cloned.id = `${basePaper.id}-set-${code}-${Date.now()}`;
    cloned.updatedAt = Date.now();
    cloned.meta = {
      ...cloned.meta,
      setCode: code,
    };

    // Keep Set A as the clean baseline; shuffle Sets B, C, D
    if (setIdx === 0) {
      return cloned;
    }

    cloned.sections = cloned.sections.map((sec) => {
      let qs = sec.questions.map((q) => {
        let nextQ = q;
        if (options.shuffleMcqOptions && nextQ.type === 'mcq') {
          nextQ = shuffleMcqQuestion(nextQ);
        }
        if (
          options.shuffleMatchB &&
          nextQ.type === 'match' &&
          nextQ.matchPairs &&
          nextQ.matchPairs.length >= 2
        ) {
          nextQ = {
            ...nextQ,
            matchPairs: shuffleMatchColumnB(nextQ.matchPairs),
          };
        }
        return nextQ;
      });

      if (options.shuffleQuestions && qs.length > 1) {
        qs = shuffleArray(qs);
      }

      return {
        ...sec,
        questions: qs,
      };
    });

    return cloned;
  });
}

export interface MasterKeyRow {
  qNumber: number;
  answersBySet: Record<string, string>;
}

/**
 * Builds a side-by-side Master Answer Key table across all generated sets.
 */
export function buildMasterAnswerKeyRows(sets: ExamPaper[]): MasterKeyRow[] {
  if (sets.length === 0) return [];
  const flattened = sets.map((s) => s.sections.flatMap((sec) => sec.questions));
  const maxLen = Math.max(...flattened.map((arr) => arr.length), 0);
  const rows: MasterKeyRow[] = [];

  for (let i = 0; i < maxLen; i++) {
    const answersBySet: Record<string, string> = {};
    sets.forEach((s, sIdx) => {
      const raw = s.meta.setCode || String.fromCharCode(65 + sIdx);
      const label = raw.startsWith('SET') ? raw : `SET - ${raw}`;
      const q = flattened[sIdx][i];
      answersBySet[label] = q?.answer?.trim() || '—';
    });
    rows.push({ qNumber: i + 1, answersBySet });
  }

  return rows;
}
