import { PaperMeta, PromptConfig } from './types';

export function buildAIPrompt(meta: PaperMeta, config: PromptConfig): string {
  const isVerbatim = config.verbatimBookOnly !== false;

  const langRule =
    meta.language === 'hi'
      ? 'Write ALL headings, instructions, questions, options, and answers in clean Hindi (Devanagari Unicode script). Do NOT use Hinglish.'
      : meta.language === 'bilingual'
      ? 'Write questions bilingually (English followed by Hindi in Devanagari Unicode script).'
      : 'Write ALL headings, instructions, questions, options, and answers in clean, grammatically correct English.';

  const blueprintTotal = config.blueprint.reduce(
    (sum, r) => sum + Math.max(0, r.count) * Math.max(0, r.marksEach),
    0
  );

  const blueprintLines = config.blueprint
    .filter((r) => r.count > 0)
    .map(
      (r, idx) =>
        `  ${idx + 1}. ${r.label} (type: "${r.type}") — ${r.count} questions × ${r.marksEach} mark(s) = ${
          r.count * r.marksEach
        } marks`
    )
    .join('\n');

  const verbatimBlock = isVerbatim
    ? `- STRICT VERBATIM BOOK-ONLY RULE: Copy EVERY question, MCQ option, fill-in-the-blank, and match pair WORD-FOR-WORD directly from the attached images. DO NOT invent new questions, DO NOT paraphrase textbook wording, and DO NOT add questions from outside the attached pages.`
    : `- You may adapt or rephrase questions from the attached pages as needed to hit the exact marks blueprint.`;

  const taskBlock =
    config.mode === 'handwritten'
      ? `TASK MODE: HANDWRITTEN QUESTION PAPER TRANSCRIPTION
- I have attached photo(s) of a handwritten/raw question paper.
- Transcribe EVERY question, section, Word Bank / Help Box, Data Table, Code/SQL snippet, Missing-Number Grid, OR/अथवा internal choice, "Attempt any X" rule, sub-part, MCQ option, match pair, passage, assertion-reason, and mark EXACTLY as written.
${verbatimBlock}
- If a question refers to a diagram/figure on the sheet, keep the question text clean (I will crop and attach the diagram inside my app).
- Ensure total marks match ${meta.maxMarks} (or the exact sum written on the sheet).`
      : `TASK MODE: TEXTBOOK EXERCISE PAPER GENERATOR
- I have attached photo(s) of textbook chapters/exercises.
- Scope / Chapters: ${config.chaptersRange || 'Use the attached textbook pages'}
${verbatimBlock}
- Create a well-balanced, exam-ready question paper strictly following this Marks Blueprint (Target Total: ${
          blueprintTotal || meta.maxMarks
        } marks):
${blueprintLines || `  - Balanced mix of questions totaling ${meta.maxMarks} marks`}
- Make sure the total attempted marks equal EXACTLY ${blueprintTotal || meta.maxMarks}.`;

  const answerRule = config.includeAnswers
    ? '- Include a concise, accurate "answer" string for EVERY question (and "orAnswer" if the question has an "orText" choice).'
    : '- You may omit the "answer" field or leave it as an empty string "".';

  return `You are an expert Indian school exam paper typesetter for ${meta.schoolName}.

${taskBlock}

EXAM METADATA:
- School: ${meta.schoolName} (${meta.address})
- Exam: ${meta.examName} | Session: ${meta.session}
- Class: ${meta.className} | Subject: ${meta.subject}
- Time: ${meta.time} | Max Marks: ${meta.maxMarks}
${config.extraNotes.trim() ? `- Extra Teacher Notes: ${config.extraNotes.trim()}` : ''}

STRICT FORMATTING RULES:
1. ${langRule}
2. Math & Science Formulas: Wrap inline math in single dollar signs like $x^2 + 3x - 4 = 0$ or $\\\\frac{a}{b}$ and chemical formulas like $H_2O$ or $CO_2$. IMPORTANT: Inside JSON strings, ALWAYS double-escape backslashes (write \\\\frac, \\\\sqrt, \\\\times, \\\\div, \\\\degree).
3. ${answerRule}
4. Supported question "type" values ONLY: "mcq", "fill", "tf", "match", "short", "long", "passage", "assertion".
   - For "mcq": include "options": ["Option 1", "Option 2", "Option 3", "Option 4"] (do NOT prefix with A/B/C/D).
   - For "match": include "matchPairs": [{"left": "Item 1", "right": "Match 1"}, ...].
   - For "fill": use _______ (7 underscores) for blanks. If the section has a Word Bank / Help Box, add "wordBank": ["word1", "word2", ...] on the section object.
   - For "passage" (Unseen Passage / Case Study): put heading in "passageTitle", reading/case text in "passageText", and linked questions in "subParts".
   - For "assertion" (CBSE Assertion-Reason): put Assertion in "assertionText" and Reason in "reasonText".
   - For Internal Choice (OR / अथवा): put the alternate question in "orText" (and optional "orAnswer") on the SAME question object.
   - For "Attempt any X" sections: add "attemptAny": X on the section object.
   - For Data Tables / Spreadsheet tables inside any question: add "table": { "headers": ["Col 1", "Col 2"], "rows": [["val1", "val2"]], "spreadsheetMode": false } (set "spreadsheetMode": true for Excel/LibreOffice Calc questions).
   - For SQL, HTML, Python, or Calc formula snippets: add "codeBlock": "SELECT * FROM Students;".
   - For Primary Missing-Number / Counting Grids: add "numberGrid": { "items": ["11", "", "13", "", "15"], "cols": 5 } (use "" for empty boxes students fill in).
   - Textbook Question Number: Always include "bookQNo" (e.g. "Q.1", "Q.4", "Ex 4.2 Q.3") matching the exact printed number in the textbook, and do NOT repeat that number prefix inside "text".
5. STRICT JSON HYGIENE (ZERO SYNTAX ERRORS):
   - Output ONLY raw valid JSON (no markdown code fences, no greeting, no comments, no trailing commas).
   - NEVER put raw double quotes (") inside "text", "options", or "answer" — always use single quotes ('...') for dialogue/speech.
   - Do NOT repeat question numbers (1., Q.1) inside "text" or option labels ((a), (i), A.) inside "options".
   - OMIT unused optional keys (do not include empty arrays/strings for fields that do not apply to that question).

REQUIRED JSON SCHEMA:
{
  "instructions": ["All questions are compulsory."],
  "sections": [
    {
      "title": "Section A — Objective Questions",
      "instruction": "Choose the correct option.",
      "wordBank": [],
      "attemptAny": 0,
      "questions": [
        {
          "bookQNo": "Q.1",
          "type": "mcq",
          "text": "Question text here",
          "marks": 1,
          "options": ["Opt 1", "Opt 2", "Opt 3", "Opt 4"],
          "answer": "Opt 1"
        }
      ]
    }
  ]
}`;
}
