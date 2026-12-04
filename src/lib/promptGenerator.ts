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
- Transcribe EVERY question, section, sub-part, MCQ option, match-the-following pair, and mark EXACTLY as written.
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
- Make sure the sum of all "marks" fields equals EXACTLY ${blueprintTotal || meta.maxMarks}.`;

  const answerRule = config.includeAnswers
    ? '- Include a concise, accurate "answer" string for EVERY question (used to auto-generate the Teacher Answer Key).'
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
4. Supported question "type" values ONLY: "mcq", "fill", "tf", "match", "short", "long".
   - For "mcq": include "options": ["Option 1", "Option 2", "Option 3", "Option 4"] (do NOT prefix with A/B/C/D, the app adds labels automatically).
   - For "match": include "matchPairs": [{"left": "Item 1", "right": "Match 1"}, ...] (shuffle the right column for students, put correct pairing in "answer").
   - For "fill": use _______ (7 underscores) for blanks.
   - For multi-part questions: put extra parts inside "subParts": ["(a) ...", "(b) ..."].
5. OUTPUT ONLY RAW VALID JSON. Do NOT include any explanation, greeting, or text before or after the JSON block.

REQUIRED JSON SCHEMA:
{
  "instructions": ["All questions are compulsory."],
  "sections": [
    {
      "title": "Section A — Multiple Choice Questions",
      "instruction": "Choose the correct option.",
      "questions": [
        {
          "type": "mcq",
          "text": "Question text here",
          "marks": 1,
          "options": ["Opt 1", "Opt 2", "Opt 3", "Opt 4"],
          "answer": "Opt 1"
        },
        {
          "type": "match",
          "text": "Match the following:",
          "marks": 4,
          "matchPairs": [
            { "left": "Column A item", "right": "Column B item" }
          ],
          "answer": "1-a, 2-b"
        },
        {
          "type": "short",
          "text": "Short question with math $\\\\frac{1}{2} + \\\\frac{1}{3}$",
          "marks": 2,
          "subParts": [],
          "answer": "$\\\\frac{5}{6}$"
        }
      ]
    }
  ]
}`;
}
