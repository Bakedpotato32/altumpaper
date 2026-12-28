import { ExamPaper, QuestionItem, SetCode } from './types';

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleMcqOptions(q: QuestionItem): QuestionItem {
  if (q.type !== 'mcq' || !q.options || q.options.length < 2) return q;

  const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
  let shuffled = fisherYates(indexed);
  // Try to guarantee at least one option moves when options are distinct
  if (indexed.length >= 2 && shuffled.every((item, idx) => item.origIdx === idx)) {
    shuffled = [...indexed.slice(1), indexed[0]];
  }
  const newOptions = shuffled.map((item) => item.text);

  let newAnswer = q.answer || '';
  if (newAnswer.trim()) {
    const trimmedAns = newAnswer.trim();
    // Detect original answer index from "(a)", "a)", "a.", standalone "a", or option text match
    const letterMatch =
      trimmedAns.match(/^\(([a-dA-D])\)/) ||
      trimmedAns.match(/^([a-dA-D])[.)]\s*/) ||
      trimmedAns.match(/^([a-dA-D])$/);
    let matchedOrigIdx = -1;

    if (letterMatch) {
      matchedOrigIdx = letterMatch[1].toLowerCase().charCodeAt(0) - 97;
    } else {
      matchedOrigIdx = q.options.findIndex(
        (opt) => opt.trim().toLowerCase() === trimmedAns.toLowerCase()
      );
    }

    if (matchedOrigIdx >= 0 && matchedOrigIdx < q.options.length) {
      const newIdx = shuffled.findIndex((item) => item.origIdx === matchedOrigIdx);
      if (newIdx !== -1) {
        const newLetter = String.fromCharCode(97 + newIdx);
        newAnswer = `(${newLetter}) ${newOptions[newIdx]}`;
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
 * Shuffles question order inside every section while keeping section grouping intact.
 */
export function shuffleQuestionsInSections(paper: ExamPaper): ExamPaper {
  const cloned: ExamPaper = JSON.parse(JSON.stringify(paper));
  cloned.sections = cloned.sections.map((sec) => {
    if (sec.questions.length < 2) return sec;
    let shuffled = fisherYates(sec.questions);
    if (shuffled.every((q, idx) => q.id === sec.questions[idx].id)) {
      shuffled = [...sec.questions.slice(1), sec.questions[0]];
    }
    return { ...sec, questions: shuffled };
  });
  return cloned;
}

/**
 * Shuffles (a)(b)(c)(d) options for every MCQ question and remaps q.answer to keep the Answer Key accurate.
 */
export function shuffleAllMcqOptionsWithKeySync(paper: ExamPaper): {
  paper: ExamPaper;
  shuffledCount: number;
} {
  const cloned: ExamPaper = JSON.parse(JSON.stringify(paper));
  let shuffledCount = 0;
  cloned.sections = cloned.sections.map((sec) => ({
    ...sec,
    questions: sec.questions.map((q) => {
      if (q.type === 'mcq' && Array.isArray(q.options) && q.options.length >= 2) {
        shuffledCount += 1;
        return shuffleMcqOptions(q);
      }
      return q;
    }),
  }));
  return { paper: cloned, shuffledCount };
}

/**
 * Shuffles question order inside every section (and optionally MCQ options)
 * while preserving marks, sections, and updating the Answer Key automatically.
 */
export function generateShuffledSet(
  paper: ExamPaper,
  setCode: SetCode,
  shuffleOptions = true
): ExamPaper {
  const cloned: ExamPaper = JSON.parse(JSON.stringify(paper));
  cloned.meta.setCode = setCode;
  cloned.sections = cloned.sections.map((sec) => {
    const shuffledQs = fisherYates(sec.questions).map((q) =>
      shuffleOptions ? shuffleMcqOptions(q) : q
    );
    return {
      ...sec,
      questions: shuffledQs,
    };
  });
  return cloned;
}
