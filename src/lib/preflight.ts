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
