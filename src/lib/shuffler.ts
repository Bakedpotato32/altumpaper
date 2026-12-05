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
  const shuffled = fisherYates(indexed);
  const newOptions = shuffled.map((item) => item.text);

  let newAnswer = q.answer || '';
  if (newAnswer) {
    // Detect original answer index from "(a)" / "(b)" prefix or option text match
    const letterMatch = newAnswer.trim().match(/^\(([a-dA-D])\)/);
    let matchedOrigIdx = -1;

    if (letterMatch) {
      matchedOrigIdx = letterMatch[1].toLowerCase().charCodeAt(0) - 97;
    } else {
      matchedOrigIdx = q.options.findIndex(
        (opt) => opt.trim().toLowerCase() === newAnswer.trim().toLowerCase()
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
