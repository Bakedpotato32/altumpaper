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
export type FigureAlign = 'left' | 'center' | 'right' | 'wrap-left' | 'wrap-right';

export interface SchoolPreset {
  id: string;
  name: string;
  address: string;
  tagline?: string;
  defaultLanguage: Language;
  logoBase64?: string;
}

export interface BlueprintRow {
  attemptCount?: number;
  addOrChoices?: boolean;
  locked?: boolean;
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
  widthPct?: number;
  align?: FigureAlign;
  offsetX?: number;
}

export interface FigureBox {
  caption?: string;
  widthPct?: number;
  align?: FigureAlign;
  offsetX?: number;
}

export type MathVisualKind =
  | 'clock'
  | 'abacus'
  | 'fraction'
  | 'numberline'
  | 'geometry'
  | 'angle'
  | 'base10'
  | 'thermometer'
  | 'bargraph'
  | 'science';

export interface MathVisual {
  kind: MathVisualKind;
  // 1. Clock
  hours?: number;
  minutes?: number;
  blankClock?: boolean;
  clockNumerals?: 'arabic' | 'roman' | 'none';
  // 2. Abacus
  abacusRods?: 2 | 3 | 4;
  thousands?: number;
  hundreds?: number;
  tens?: number;
  ones?: number;
  blankAbacus?: boolean;
  // 3. Fraction
  fractionShape?: 'circle' | 'bar' | 'grid';
  totalParts?: number;
  shadedParts?: number;
  fractionFill?: 'hatch' | 'solid' | 'dots';
  // 4. Number Line
  nlStart?: number;
  nlEnd?: number;
  nlStep?: number;
  nlShowMark?: boolean;
  nlMark?: number;
  nlJumpTo?: number;
  // 5. Geometry
  geoShape?: 'triangle' | 'right-triangle' | 'rectangle' | 'square' | 'circle' | 'parallel' | 'chord' | 'trapezium' | 'cylinder' | 'cone' | 'cuboid' | 'coordinate';
  geoVertices?: string;
  geoLabel1?: string;
  geoLabel2?: string;
  geoLabel3?: string;
  // 6. Angle & Protractor
  angleDeg?: number;
  angleShowLabel?: boolean;
  angleProtractor?: boolean;
  angleVertex?: string;
  // 7. Base-10 Blocks
  b10Hundreds?: number;
  b10Tens?: number;
  b10Ones?: number;
  // 8. Thermometer
  tempValue?: number;
  tempMin?: number;
  tempMax?: number;
  tempShowLabel?: boolean;
  // 9. Bar Graph
  barTitle?: string;
  barData?: string;
  // 10. Science Circuit & Optics
  sciKind?: 'circuit' | 'concave-mirror' | 'convex-mirror' | 'convex-lens';
  sciSwitchClosed?: boolean;
  sciShowLabels?: boolean;
  // Interactive layout (Batch 2)
  widthPct?: number;
  align?: FigureAlign;
  offsetX?: number;
}

export type FigurePlacement = 'below' | 'above' | 'right-split' | 'left-split';

export interface FigureLayoutConfig {
  placement: FigurePlacement;
  splitPct?: number; // 22..55 width % of figure column in left/right split
  columns?: 1 | 2 | 3 | 4; // side-by-side grid columns
  equalHeight?: boolean;
  maxHeightPx?: number; // 75..220px
}

export interface QuestionFigure {
  id: string;
  kind: 'image' | 'svg' | 'mathVisual' | 'blankBox';
  caption?: string;
  border?: boolean;
  widthPct?: number; // 20..100 when single figure above/below
  dataUrl?: string;
  svgCode?: string;
  mathVisual?: MathVisual;
  figureBox?: FigureBox;
}

export interface QuestionItem {
  annotatedDiagram?: { dataUrl: string; caption?: string };
  worksheetSvg?: string;
  id: string;
  bankId?: string;
  bookQNo?: string;
  type: QuestionType;
  text: string;
  marks: number;
  options?: string[];
  subParts?: string[];
  matchPairs?: MatchPair[];
  answer?: string;
  diagram?: string;
  diagramWidth?: number;
  diagramAlign?: FigureAlign;
  diagramOffsetX?: number;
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
  subPartColumns?: 1 | 2 | 3;
  solutionSteps?: { step: string; marks: string }[];
  proofGiven?: string;
  proofToProve?: string;
  svgCode?: string;
  svgWidth?: number;
  svgAlign?: FigureAlign;
  svgOffsetX?: number;
  figures?: QuestionFigure[];
  figureLayout?: FigureLayoutConfig;
}

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface BankQuestion {
  starred?: boolean;
  pyqTag?: string;
  difficulty?: DifficultyLevel;
  id: string;
  chapter?: string;
  language?: Language;
  lastUsedAt?: number;
  bankId?: string;
  className: string;
  subject: string;
  savedAt: number;
  question: QuestionItem;
}

export interface QuestionSection {
  attemptCount?: number;
  id: string;
  title: string;
  instruction?: string;
  attemptAny?: number;
  pageBreakBefore?: boolean;
  wordBank?: string[];
  questions: QuestionItem[];
}

export type TrueFalseStyle = 'box' | 'tf' | 'full' | 'none';
export type NumberingMode = 'continuous' | 'per-section';
export type QuestionPrefixStyle = 'auto' | 'Q' | 'num' | 'hi';
export type McqColumnsMode = 'auto' | 1 | 2 | 4;
export type PaperFontPack = 'classic' | 'modern' | 'primary' | 'devanagari';

export interface LayoutSettings {
  tfStyle?: TrueFalseStyle;
  showStudentStrip?: boolean;
  showSectionMarks?: boolean;
  showPtoFooter?: boolean;
  numberingMode?: NumberingMode;
  qPrefixStyle?: QuestionPrefixStyle;
  fontPack?: PaperFontPack;
  watermarkText?: string;
  twoUpMode?: boolean;
  fitScale?: number;
  showInvigilatorBox?: boolean;
  customFooterNote?: string;
  fontSize: number;
  lineHeight: number;
  marginMm: number;
  columns: 1 | 2;
  twoUp: boolean;
  mcqColumns: McqColumnsMode;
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
  reviewContext?: ChapterReviewContext;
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

export interface ChapterReviewContext {
  className: string;
  subject: string;
  chapter: string;
  language: Language;
}
