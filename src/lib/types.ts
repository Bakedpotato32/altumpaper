export type Language = 'en' | 'hi' | 'bilingual';
export type InputMode = 'handwritten' | 'textbook';
export type QuestionType =
  | 'mcq'
  | 'short'
  | 'long'
  | 'fill'
  | 'tf'
  | 'match'
  | 'passage'
  | 'assertion';
export type HeaderStyle = 'classic' | 'cbse' | 'compact';
export type SetCode = '' | 'A' | 'B' | 'C' | 'D';
export type WorksheetLineStyle = 'single' | 'fourLine';

export interface SchoolPreset {
  id: string;
  name: string;
  address: string;
  tagline?: string;
  defaultLanguage: Language;
  logoBase64?: string;
}

export interface BlueprintRow {
  id: string;
  type: QuestionType;
  label: string;
  count: number;
  marksEach: number;
}

export interface BlueprintTemplate {
  id: string;
  name: string;
  rows: BlueprintRow[];
}

export interface BoardPreset {
  id: string;
  label: string;
  badge: string;
  maxMarks: number;
  time: string;
  readingTimeNote: boolean;
  defaultLanguage?: Language;
  isCustom?: boolean;
  headerStyle?: HeaderStyle;
  worksheetMode?: boolean;
  worksheetLineStyle?: WorksheetLineStyle;
  rows: BlueprintRow[];
}

export interface PaperMeta {
  schoolName: string;
  address: string;
  tagline: string;
  examName: string;
  session: string;
  className: string;
  subject: string;
  time: string;
  maxMarks: number;
  date: string;
  language: Language;
  instructions: string[];
  logoBase64?: string;
  setCode?: SetCode;
  readingTimeNote?: boolean;
}

export interface MatchPair {
  left: string;
  right: string;
}

export interface DataTable {
  headers: string[];
  rows: string[][];
  spreadsheetMode?: boolean;
}

export interface NumberGrid {
  items: string[];
  cols: number;
}

export interface GraphGrid {
  rows: number;
  cols: number;
  showAxes?: boolean;
}

export interface FigureBox {
  caption?: string;
  widthPct?: number; // 25 - 80%
}

export interface MathVisual {
  kind: 'clock' | 'abacus' | 'fraction';
  // Clock
  hours?: number;
  minutes?: number;
  // Abacus
  hundreds?: number;
  tens?: number;
  ones?: number;
  // Fraction
  fractionShape?: 'circle' | 'bar';
  totalParts?: number;
  shadedParts?: number;
}

export interface QuestionItem {
  id: string;
  type: QuestionType;
  text: string;
  marks: number;
  options?: string[];
  subParts?: string[];
  matchPairs?: MatchPair[];
  answer?: string;
  diagram?: string;
  diagramWidth?: number;
  diagramAlign?: 'left' | 'center' | 'right';
  orText?: string;
  orSubParts?: string[];
  orAnswer?: string;
  passageTitle?: string;
  passageText?: string;
  assertionText?: string;
  reasonText?: string;
  showAssertionOptions?: boolean;
  table?: DataTable;
  codeBlock?: string;
  numberGrid?: NumberGrid;
  graphGrid?: GraphGrid;
  figureBox?: FigureBox;
  mathVisual?: MathVisual;
}

export interface BankQuestion {
  bankId: string;
  className: string;
  subject: string;
  savedAt: number;
  question: QuestionItem;
}

export interface QuestionSection {
  id: string;
  title: string;
  instruction?: string;
  attemptAny?: number;
  pageBreakBefore?: boolean;
  wordBank?: string[];
  questions: QuestionItem[];
}

export interface LayoutSettings {
  fontSize: number;
  lineHeight: number;
  marginMm: number;
  columns: 1 | 2;
  twoUp: boolean;
  mcqColumns: 1 | 2 | 4;
  fontFamily: 'sans' | 'serif';
  headerStyle?: HeaderStyle;
  worksheetMode?: boolean;
  worksheetLineStyle?: WorksheetLineStyle;
  worksheetShortLines?: number;
  worksheetLongLines?: number;
  showOmrStrip?: boolean;
  showBlueprintSummary?: boolean;
  showRunningHeader?: boolean;
  showWatermark?: boolean;
  showFooter?: boolean;
  appendRoughWorkPage?: boolean;
  showBorder: boolean;
  showMarksBadge: boolean;
  compactHeader: boolean;
  showAnswerKey: boolean;
}

export interface ExamPaper {
  id: string;
  updatedAt: number;
  meta: PaperMeta;
  sections: QuestionSection[];
  layout: LayoutSettings;
}

export interface PromptConfig {
  mode: InputMode;
  chaptersRange: string;
  extraNotes: string;
  includeAnswers: boolean;
  verbatimBookOnly?: boolean;
  blueprint: BlueprintRow[];
}
