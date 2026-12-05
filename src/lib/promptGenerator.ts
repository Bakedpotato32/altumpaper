import { PaperMeta, PromptConfig } from './types';

export function buildAIPrompt(meta: PaperMeta, config: PromptConfig): string {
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

  const taskBlock =
    config.mode === 'handwritten'
      ? `TASK MODE: HANDWRITTEN QUESTION PAPER TRANSCRIPTION
- I have attached photo(s) of a handwritten/raw question paper.
- Transcribe EVERY question, section, OR/अथवा internal choice, "Attempt any X" rule, sub-part, MCQ option, match pair, passage, assertion-reason, and mark EXACTLY as written.
- Fix only obvious spelling/punctuation slips without changing the meaning or difficulty.
- If a question refers to a diagram/figure on the sheet, keep the question text clean (I will crop and attach the diagram inside my app).
- Ensure total marks match ${meta.maxMarks} (or the exact sum written on the sheet).`
      : `TASK MODE: TEXTBOOK EXERCISE PAPER GENERATOR
- I have attached photo(s) of textbook chapters/exercises.
- Scope / Chapters: ${config.chaptersRange || 'Use the attached textbook pages'}
- Create a well-balanced, exam-ready question paper strictly following this Marks Blueprint (Target Total: ${
          blueprintTotal || meta.maxMarks
        } marks):
${blueprintLines || `  - Balanced mix of questions totaling ${meta.maxMarks} marks`}
- Pick clear, age-appropriate questions directly from the attached textbook pages without repeating the same concept.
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
   - For "fill": use _______ (7 underscores) for blanks.
   - For "passage" (Unseen Passage / Case Study): put the passage heading in "passageTitle", the reading/case text in "passageText", and the linked questions in "subParts": ["Question 1...", "Question 2..."].
   - For "assertion" (CBSE Assertion-Reason): put Assertion in "assertionText" and Reason in "reasonText". Leave "options" omitted so the app auto-fills the standard 4 CBSE options.
   - For Internal Choice (OR / अथवा): put the alternate question in "orText" (and optional "orAnswer") on the SAME question object so marks are NOT double-counted.
   - For "Attempt any X" sections: add "attemptAny": X on the section object.
5. OUTPUT ONLY RAW VALID JSON. Do NOT include any explanation, greeting, or text before or after the JSON block.

REQUIRED JSON SCHEMA:
{
  "instructions": ["All questions are compulsory."],
  "sections": [
    {
      "title": "Section A — Objective Questions",
      "instruction": "Choose the correct option.",
      "attemptAny": 0,
      "questions": [
        {
          "type": "mcq",
          "text": "Question text here",
          "marks": 1,
          "options": ["Opt 1", "Opt 2", "Opt 3", "Opt 4"],
          "answer": "Opt 1"
        },
        {
          "type": "assertion",
          "text": "Select the correct option:",
          "assertionText": "Assertion statement here",
          "reasonText": "Reason statement here",
          "marks": 1,
          "answer": "(a) Both A and R are true, and R is the correct explanation of A."
        },
        {
          "type": "passage",
          "text": "Read the passage carefully and answer the questions below:",
          "passageTitle": "Case Study / Unseen Passage",
          "passageText": "Full paragraph text goes here...",
          "subParts": ["Sub-question 1?", "Sub-question 2?"],
          "marks": 4,
          "answer": "(i) Ans 1; (ii) Ans 2"
        },
        {
          "type": "long",
          "text": "Main question text",
          "orText": "Optional OR / अथवा alternate question",
          "marks": 5,
          "answer": "Main answer",
          "orAnswer": "Alternate answer"
        }
      ]
    }
  ]
}`;
}
