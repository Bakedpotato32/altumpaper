import {
  BlueprintRow,
  BlueprintTemplate,
  BoardPreset,
  ExamPaper,
  LayoutSettings,
  PaperMeta,
  SchoolPreset,
} from './types';

export const DEFAULT_SCHOOLS: SchoolPreset[] = [
  {
    id: 'school-winners',
    name: "WINNER'S ACADEMY",
    address: 'Mahuli, Sant Kabir Nagar (U.P.)',
    tagline: 'English Medium',
    defaultLanguage: 'en',
  },
  {
    id: 'school-santkabir',
    name: 'संत कबीर उच्चतर माध्यमिक विद्यालय',
    address: 'महुली, संत कबीर नगर (उ.प्र.)',
    tagline: 'Sant Kabir HS School (Hindi Medium)',
    defaultLanguage: 'hi',
  },
];

export const EXAM_PRESETS = [
  'Unit Test - 1',
  'Unit Test - 2',
  'Half-Yearly Examination',
  'Pre-Board Examination',
  'Annual Examination',
  'Weekly Class Test',
];

export const INSTRUCTION_PRESETS = {
  en: [
    'All questions are compulsory.',
    'Marks are indicated against each question.',
  ],
  hi: [
    'सभी प्रश्न अनिवार्य हैं।',
    'प्रश्नों के अंक उनके सामने अंकित हैं।',
  ],
};

export const READING_TIME_NOTES = {
  en: 'Note: First 15 minutes are allotted for the candidates to read the question paper.',
  hi: 'नोट: प्रारम्भ के 15 मिनट परीक्षार्थियों को प्रश्नपत्र पढ़ने के लिए निर्धारित हैं।',
};

export const ASSERTION_OPTIONS_EN = [
  'Both A and R are true, and R is the correct explanation of A.',
  'Both A and R are true, but R is not the correct explanation of A.',
  'A is true, but R is false.',
  'A is false, but R is true.',
];

export const ASSERTION_OPTIONS_HI = [
  'कथन (A) और कारण (R) दोनों सत्य हैं, और (R), (A) की सही व्याख्या है।',
  'कथन (A) और कारण (R) दोनों सत्य हैं, लेकिन (R), (A) की सही व्याख्या नहीं है।',
  'कथन (A) सत्य है, लेकिन कारण (R) असत्य है।',
  'कथन (A) असत्य है, लेकिन कारण (R) सत्य है।',
];

export const BOARD_PRESETS_2026: BoardPreset[] = [
  {
    id: 'board-up70',
    label: 'UP Board 70m',
    badge: '20 OMR + 50m • 3h 15m',
    maxMarks: 70,
    time: '3 Hrs 15 Min',
    readingTimeNote: true,
    rows: [
      { id: 'up-1', type: 'mcq', label: 'Part A — OMR MCQs', count: 20, marksEach: 1 },
      { id: 'up-2', type: 'short', label: 'Part B — Short Answer (4m)', count: 5, marksEach: 4 },
      { id: 'up-3', type: 'long', label: 'Part B — Long Answer (6m)', count: 5, marksEach: 6 },
    ],
  },
  {
    id: 'board-cbse80',
    label: 'CBSE 80m',
    badge: 'Sec A–E • Competency',
    maxMarks: 80,
    time: '3 Hrs 15 Min',
    readingTimeNote: true,
    rows: [
      { id: 'c80-1', type: 'mcq', label: 'Sec A — MCQs', count: 16, marksEach: 1 },
      { id: 'c80-2', type: 'assertion', label: 'Sec A — Assertion–Reason', count: 4, marksEach: 1 },
      { id: 'c80-3', type: 'short', label: 'Sec B — Very Short (2m)', count: 5, marksEach: 2 },
      { id: 'c80-4', type: 'short', label: 'Sec C — Short Answer (3m)', count: 6, marksEach: 3 },
      { id: 'c80-5', type: 'long', label: 'Sec D — Long Answer (5m)', count: 4, marksEach: 5 },
      { id: 'c80-6', type: 'passage', label: 'Sec E — Case Study (4m)', count: 3, marksEach: 4 },
    ],
  },
  {
    id: 'board-cbse70',
    label: 'CBSE 70m PCB',
    badge: 'Class 12 Bio/Phy/Chem',
    maxMarks: 70,
    time: '3 Hrs 15 Min',
    readingTimeNote: true,
    rows: [
      { id: 'c70-1', type: 'mcq', label: 'Sec A — MCQs', count: 12, marksEach: 1 },
      { id: 'c70-2', type: 'assertion', label: 'Sec A — Assertion–Reason', count: 4, marksEach: 1 },
      { id: 'c70-3', type: 'short', label: 'Sec B — Short (2m)', count: 5, marksEach: 2 },
      { id: 'c70-4', type: 'short', label: 'Sec C — Short (3m)', count: 7, marksEach: 3 },
      { id: 'c70-5', type: 'passage', label: 'Sec D — Case Study (4m)', count: 2, marksEach: 4 },
      { id: 'c70-6', type: 'long', label: 'Sec E — Long Answer (5m)', count: 3, marksEach: 5 },
    ],
  },
  {
    id: 'board-it50',
    label: 'CBSE IT 402',
    badge: '50m • 2 Hrs',
    maxMarks: 50,
    time: '2 Hrs',
    readingTimeNote: false,
    rows: [
      { id: 'it-1', type: 'mcq', label: 'Sec A — Objective MCQs', count: 24, marksEach: 1 },
      { id: 'it-2', type: 'short', label: 'Sec B — Short Answer (2m)', count: 7, marksEach: 2 },
      { id: 'it-3', type: 'long', label: 'Sec B — Long / Calc / SQL (4m)', count: 3, marksEach: 4 },
    ],
  },
];

export const DEFAULT_LAYOUT: LayoutSettings = {
  fontSize: 10.5,
  lineHeight: 1.32,
  marginMm: 8,
  columns: 1,
  twoUp: false,
  mcqColumns: 2,
  fontFamily: 'sans',
  headerStyle: 'classic',
  worksheetMode: false,
  worksheetLineStyle: 'single',
  worksheetShortLines: 3,
  worksheetLongLines: 6,
  showOmrStrip: false,
  showBlueprintSummary: false,
  showRunningHeader: true,
  showWatermark: false,
  showFooter: true,
  appendRoughWorkPage: false,
  showBorder: true,
  showMarksBadge: true,
  compactHeader: false,
  showAnswerKey: false,
};

export const DEFAULT_BLUEPRINT: BlueprintRow[] = [
  { id: 'bp-1', type: 'mcq', label: 'Multiple Choice Questions (MCQ)', count: 5, marksEach: 1 },
  { id: 'bp-2', type: 'fill', label: 'Fill in the Blanks', count: 4, marksEach: 1 },
  { id: 'bp-3', type: 'short', label: 'Short Answer Questions', count: 4, marksEach: 2 },
  { id: 'bp-4', type: 'long', label: 'Long Answer Questions', count: 1, marksEach: 3 },
];

export const DEFAULT_BLUEPRINT_TEMPLATES: BlueprintTemplate[] = [
  {
    id: 'tpl-ut20',
    name: '20m Unit Test',
    rows: [
      { id: 't1-1', type: 'mcq', label: 'MCQ', count: 5, marksEach: 1 },
      { id: 't1-2', type: 'fill', label: 'Fill Blanks', count: 4, marksEach: 1 },
      { id: 't1-3', type: 'short', label: 'Short Answer', count: 4, marksEach: 2 },
      { id: 't1-4', type: 'long', label: 'Long Answer', count: 1, marksEach: 3 },
    ],
  },
  {
    id: 'tpl-up70',
    name: 'UP Board 70m',
    rows: BOARD_PRESETS_2026[0].rows,
  },
  {
    id: 'tpl-cbse80',
    name: 'CBSE 80m',
    rows: BOARD_PRESETS_2026[1].rows,
  },
  {
    id: 'tpl-it50',
    name: '50m CBSE IT 402',
    rows: BOARD_PRESETS_2026[3].rows,
  },
];

export const DEFAULT_META: PaperMeta = {
  schoolName: DEFAULT_SCHOOLS[0].name,
  address: DEFAULT_SCHOOLS[0].address,
  tagline: DEFAULT_SCHOOLS[0].tagline || '',
  examName: 'Unit Test - 2',
  session: '2026-27',
  className: 'Class 7',
  subject: 'Science',
  time: '1 Hr',
  maxMarks: 20,
  date: '',
  language: 'en',
  readingTimeNote: false,
  instructions: [...INSTRUCTION_PRESETS.en],
};

export function createDemoPaper(): ExamPaper {
  return {
    id: 'paper-demo-' + Date.now(),
    updatedAt: Date.now(),
    meta: { ...DEFAULT_META },
    layout: { ...DEFAULT_LAYOUT },
    sections: [
      {
        id: 'sec-a',
        title: 'Section A — Objective Questions',
        instruction: 'Tick the correct option.',
        questions: [
          {
            id: 'q-1',
            type: 'mcq',
            text: 'Which acid is found in ant sting?',
            marks: 1,
            options: ['Formic acid', 'Acetic acid', 'Citric acid', 'Lactic acid'],
            answer: '(a) Formic acid',
          },
          {
            id: 'q-2',
            type: 'assertion',
            text: 'Choose the correct option for the following statements:',
            assertionText: 'Plants are green in colour.',
            reasonText: 'Plants contain a green pigment called chlorophyll.',
            showAssertionOptions: true,
            marks: 1,
            answer: '(a) Both A and R are true, and R is the correct explanation of A.',
          },
          {
            id: 'q-3',
            type: 'fill',
            text: 'The normal temperature of a healthy human body is _______ °C.',
            marks: 1,
            answer: '37',
          },
          {
            id: 'q-4',
            type: 'tf',
            text: 'Rusting of iron is a chemical change.',
            marks: 1,
            answer: 'True',
          },
        ],
      },
      {
        id: 'sec-b',
        title: 'Section B — Match the Following',
        questions: [
          {
            id: 'q-5',
            type: 'match',
            text: 'Match Column A with Column B:',
            marks: 4,
            matchPairs: [
              { left: 'Chlorophyll', right: 'Leaf' },
              { left: 'Nitrogen', right: 'Rhizobium' },
              { left: 'Amarbel', right: 'Parasite' },
              { left: 'Insects', right: 'Pitcher plant' },
            ],
            answer: '1-Leaf, 2-Rhizobium, 3-Parasite, 4-Pitcher plant',
          },
        ],
      },
      {
        id: 'sec-c',
        title: 'Section C — Short & Long Answers',
        questions: [
          {
            id: 'q-6',
            type: 'short',
            text: 'Distinguish between a parasite and a saprotroph with one example each.',
            marks: 3,
            answer: 'Parasite derives food from living host (Cuscuta). Saprotroph feeds on dead decaying matter (Fungi).',
          },
          {
            id: 'q-7',
            type: 'short',
            text: 'Calculate the value of $\\frac{3}{4} + \\frac{5}{8}$ and express it in simplest form.',
            marks: 3,
            answer: '$\\frac{6+5}{8} = \\frac{11}{8} = 1\\frac{3}{8}$',
          },
          {
            id: 'q-8',
            type: 'long',
            text: 'Explain the process of photosynthesis with a balanced word equation and neat diagram.',
            marks: 6,
            orText: 'Explain the human digestive system and state the function of villi in the small intestine.',
            orAnswer: 'Digestion breaks down complex food; villi increase surface area for absorption in the small intestine.',
            subParts: [
              'Write the role of stomata in leaves.',
              'Name the green pigment present in leaves.',
            ],
            answer: 'Carbon dioxide + Water --(Sunlight/Chlorophyll)--> Carbohydrate + Oxygen. Stomata exchange gases; pigment is chlorophyll.',
          },
        ],
      },
    ],
  };
}
