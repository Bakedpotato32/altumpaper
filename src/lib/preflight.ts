import { calculatePaperMarks } from './storage';
import { ExamPaper, QuestionItem } from './types';

export interface PreflightIssue {
  id: string;
  severity: 'error' | 'warn';
  title: string;
  detail: string;
  actionType?: 'syncMarks' | 'editQuestion';
  sectionId?: string;
  question?: QuestionItem;
}

export function runPreflightCheck(paper: ExamPaper): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  const actualMarks = calculatePaperMarks(paper);

  if (actualMarks !== paper.meta.maxMarks) {
    issues.push({
      id: 'marks-mismatch',
      severity: 'error',
      title: 'Total Marks Mismatch',
      detail: `Questions add up to ${actualMarks} marks, but header says Max Marks: ${paper.meta.maxMarks}.`,
      actionType: 'syncMarks',
    });
  }

  if (!paper.meta.schoolName.trim() || !paper.meta.subject.trim() || !paper.meta.className.trim()) {
    issues.push({
      id: 'missing-meta',
      severity: 'warn',
      title: 'Incomplete Paper Header',
      detail: 'School name, Class, or Subject is blank in the header.',
    });
  }

  const seenTexts = new Map<string, number>();
  let globalNum = 0;
  let missingAnswerCount = 0;

  paper.sections.forEach((sec) => {
    sec.questions.forEach((q) => {
      globalNum += 1;
      const mainText = (q.text || q.assertionText || q.passageText || '').trim();

      if (!mainText || mainText.toLowerCase().startsWith('new question — tap to edit')) {
        issues.push({
          id: `blank-${q.id}`,
          severity: 'error',
          title: `Q${globalNum} has placeholder or blank text`,
          detail: `Tap to edit Q${globalNum} in ${sec.title}.`,
          actionType: 'editQuestion',
          sectionId: sec.id,
          question: q,
        });
      } else {
        const key = mainText.toLowerCase().replace(/\s+/g, ' ');
        if (seenTexts.has(key)) {
          issues.push({
            id: `dup-${q.id}`,
            severity: 'warn',
            title: `Q${globalNum} looks like a duplicate of Q${seenTexts.get(key)}`,
            detail: mainText.slice(0, 70),
            actionType: 'editQuestion',
            sectionId: sec.id,
            question: q,
          });
        } else {
          seenTexts.set(key, globalNum);
        }
      }

      if (q.type === 'mcq') {
        const validOpts = (q.options || []).filter((o) => o.trim().length > 0);
        if (validOpts.length < 4) {
          issues.push({
            id: `mcq-${q.id}`,
            severity: 'warn',
            title: `Q${globalNum} (MCQ) has only ${validOpts.length} option(s)`,
            detail: 'Standard school MCQs usually have 4 options (a–d).',
            actionType: 'editQuestion',
            sectionId: sec.id,
            question: q,
          });
        }
      }

      if (!q.answer || !q.answer.trim()) {
        missingAnswerCount += 1;
      }
    });
  });

  if (missingAnswerCount > 0) {
    issues.push({
      id: 'missing-answers',
      severity: 'warn',
      title: `${missingAnswerCount} question(s) missing Answer Key`,
      detail: 'Your student paper is fine, but the Teacher Answer Key will show blanks for these.',
    });
  }

  return issues;
}

/**
 * Collapses accidental double/multiple spaces while preserving LaTeX ($...$) blocks and line breaks.
 */
function cleanTextPreservingMath(raw: string): string {
  if (!raw) return raw;
  const parts = raw.split(/(\$[^$]*\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith('$') && part.endsWith('$')) return part;
      return part
        .split('\n')
        .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
        .join('\n');
    })
    .join('')
    .trim();
}

/**
 * Strips redundant manual option prefixes like "(a) (i) Sparrow" or "(b) Sparrow".
 */
function stripDuplicateMcqPrefix(opt: string): string {
  let cleaned = cleanTextPreservingMath(opt);
  // Strip stacked prefixes at the start (e.g. "(a) (i) ", "a) b. ", "(1) ")
  const prefixRe = /^(?:\([a-dA-DiIvVxX0-9]{1,3}\)|[a-dA-D][.)]|[0-9]{1,2}[.)])\s+/;
  let guard = 0;
  while (prefixRe.test(cleaned) && guard < 3) {
    cleaned = cleaned.replace(prefixRe, '').trim();
    guard += 1;
  }
  return cleaned;
}

export interface AutoFixResult {
  paper: ExamPaper;
  changes: string[];
  totalFixes: number;
}

/**
 * Safely fixes common print/formatting issues in one pass:
 * - Trims stray whitespace & collapses double spaces (preserving LaTeX $...$ and newlines)
 * - Removes completely empty sections (0 questions)
 * - Strips redundant manual prefixes inside MCQ options
 * - Syncs header maxMarks to actual total paper marks
 */
export function autoFixPaperForPrint(paper: ExamPaper): AutoFixResult {
  const cloned: ExamPaper = JSON.parse(JSON.stringify(paper));
  const changes: string[] = [];
  let textCleanCount = 0;
  let mcqPrefixCount = 0;
  let emptySecRemoved = 0;

  const nonEmptySections = cloned.sections.filter((sec) => {
    const hasQs = Array.isArray(sec.questions) && sec.questions.length > 0;
    if (!hasQs && cloned.sections.length > 1) {
      emptySecRemoved += 1;
      return false;
    }
    return true;
  });
  cloned.sections = nonEmptySections.length > 0 ? nonEmptySections : cloned.sections;
  if (emptySecRemoved > 0) {
    changes.push(`removed ${emptySecRemoved} empty section${emptySecRemoved > 1 ? 's' : ''}`);
  }

  cloned.sections.forEach((sec) => {
    const cleanTitle = cleanTextPreservingMath(sec.title || '');
    if (cleanTitle !== (sec.title || '')) {
      sec.title = cleanTitle;
      textCleanCount += 1;
    }
    if (sec.instruction) {
      const cleanInst = cleanTextPreservingMath(sec.instruction);
      if (cleanInst !== sec.instruction) {
        sec.instruction = cleanInst;
        textCleanCount += 1;
      }
    }

    sec.questions.forEach((q) => {
      const cText = cleanTextPreservingMath(q.text || '');
      if (cText !== (q.text || '')) {
        q.text = cText;
        textCleanCount += 1;
      }
      if (q.assertionText) {
        const ca = cleanTextPreservingMath(q.assertionText);
        if (ca !== q.assertionText) {
          q.assertionText = ca;
          textCleanCount += 1;
        }
      }
      if (q.reasonText) {
        const cr = cleanTextPreservingMath(q.reasonText);
        if (cr !== q.reasonText) {
          q.reasonText = cr;
          textCleanCount += 1;
        }
      }
      if (q.passageText) {
        const cp = cleanTextPreservingMath(q.passageText);
        if (cp !== q.passageText) {
          q.passageText = cp;
          textCleanCount += 1;
        }
      }
      if (q.answer) {
        const cAns = cleanTextPreservingMath(q.answer);
        if (cAns !== q.answer) {
          q.answer = cAns;
          textCleanCount += 1;
        }
      }
      if (Array.isArray(q.subParts)) {
        q.subParts = q.subParts.map((sp) => {
          const cs = cleanTextPreservingMath(sp);
          if (cs !== sp) textCleanCount += 1;
          return cs;
        });
      }
      if (q.type === 'mcq' && Array.isArray(q.options)) {
        q.options = q.options.map((opt) => {
          const stripped = stripDuplicateMcqPrefix(opt);
          if (stripped !== opt) {
            if (stripped !== cleanTextPreservingMath(opt)) {
              mcqPrefixCount += 1;
            } else {
              textCleanCount += 1;
            }
          }
          return stripped;
        });
      }
    });
  });

  if (textCleanCount > 0) {
    changes.push(`cleaned spacing (${textCleanCount})`);
  }
  if (mcqPrefixCount > 0) {
    changes.push(`cleaned ${mcqPrefixCount} MCQ prefix${mcqPrefixCount > 1 ? 'es' : ''}`);
  }

  const actualMarks = calculatePaperMarks(cloned);
  let marksSynced = false;
  if (actualMarks !== cloned.meta.maxMarks) {
    cloned.meta.maxMarks = actualMarks;
    marksSynced = true;
    changes.push(`synced marks to ${actualMarks}`);
  }

  const totalFixes = emptySecRemoved + textCleanCount + mcqPrefixCount + (marksSynced ? 1 : 0);
  return { paper: cloned, changes, totalFixes };
}

export function hasAutoFixableIssues(paper: ExamPaper): boolean {
  return autoFixPaperForPrint(paper).totalFixes > 0;
}
