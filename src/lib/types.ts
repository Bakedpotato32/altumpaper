export type Language = 'en' | 'hi' | 'bilingual';
export type InputMode = 'handwritten' | 'textbook';
export type QuestionType = 'mcq' | 'short' | 'long' | 'fill' | 'tf' | 'match';
export type HeaderStyle = 'classic' | 'cbse' | 'compact';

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
}

export interface MatchPair {
  left: string;
  right: string;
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
}

export interface QuestionSection {
  id: string;
  title: string;
  instruction?: string;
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
  worksheetShortLines?: number;
  worksheetLongLines?: number;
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
  blueprint: BlueprintRow[];
}
