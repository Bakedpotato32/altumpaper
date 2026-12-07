import type {
  FigureLayoutConfig,
  QuestionFigure,
  QuestionItem,
} from './types';

export function makeFigureId(): string {
  return 'fig_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

export const DEFAULT_FIGURE_LAYOUT: FigureLayoutConfig = {
  placement: 'below',
  splitPct: 36,
  columns: 2,
  equalHeight: true,
  maxHeightPx: 140,
};

/**
 * Combines any existing unified figures[] with legacy single-figure fields
 * so old Bank/Paper questions upgrade seamlessly when opened in Figure Studio.
 */
export function collectUnifiedFigures(q: QuestionItem): QuestionFigure[] {
  const list: QuestionFigure[] = Array.isArray(q.figures)
    ? q.figures.map((f) => ({ ...f }))
    : [];

  if (q.diagram) {
    list.push({
      id: makeFigureId(),
      kind: 'image',
      dataUrl: q.diagram,
      widthPct: q.diagramWidth || 46,
      caption: '',
      border: false,
    });
  }
  if (q.svgCode) {
    list.push({
      id: makeFigureId(),
      kind: 'svg',
      svgCode: q.svgCode,
      widthPct: q.svgWidth || 46,
      caption: '',
      border: false,
    });
  }
  if (q.mathVisual) {
    list.push({
      id: makeFigureId(),
      kind: 'mathVisual',
      mathVisual: { ...q.mathVisual },
      widthPct: q.mathVisual.widthPct || 44,
      caption: '',
      border: false,
    });
  }
  if (q.figureBox) {
    list.push({
      id: makeFigureId(),
      kind: 'blankBox',
      figureBox: { ...q.figureBox },
      widthPct: q.figureBox.widthPct || 44,
      caption: q.figureBox.caption || '',
      border: false,
    });
  }

  return list;
}

export function getEffectiveFigureLayout(q: QuestionItem): FigureLayoutConfig {
  const base = { ...DEFAULT_FIGURE_LAYOUT, ...(q.figureLayout || {}) };
  if (!q.figureLayout && (q.diagramAlign === 'wrap-right' || q.svgAlign === 'wrap-right')) {
    base.placement = 'right-split';
  } else if (!q.figureLayout && (q.diagramAlign === 'wrap-left' || q.svgAlign === 'wrap-left')) {
    base.placement = 'left-split';
  }
  return base;
}

export const SVG_STARTER_TEMPLATES: { id: string; label: string; svg: string }[] = [
  {
    id: 'tri-angles',
    label: 'Triangle + Angle',
    svg: '<svg viewBox="0 0 240 165" xmlns="http://www.w3.org/2000/svg"><polygon points="35,140 205,140 120,25" fill="none" stroke="#000" stroke-width="2"/><path d="M 65 140 A 30 30 0 0 0 53 116" fill="none" stroke="#000" stroke-width="1.3"/><text x="120" y="18" text-anchor="middle" font-size="13" font-weight="bold">A</text><text x="24" y="148" text-anchor="end" font-size="13" font-weight="bold">B</text><text x="215" y="148" text-anchor="start" font-size="13" font-weight="bold">C</text><text x="72" y="132" font-size="12" font-weight="bold">x°</text><text x="120" y="158" text-anchor="middle" font-size="12">10 cm</text></svg>',
  },
  {
    id: 'circuit',
    label: 'Physics Circuit',
    svg: '<svg viewBox="0 0 240 155" xmlns="http://www.w3.org/2000/svg"><polyline points="35,35 90,35 96,25 106,45 116,25 126,45 136,25 142,35 205,35 205,120 132,120" fill="none" stroke="#000" stroke-width="2"/><polyline points="108,120 35,120 35,35" fill="none" stroke="#000" stroke-width="2"/><line x1="108" y1="104" x2="108" y2="136" stroke="#000" stroke-width="2.2"/><line x1="120" y1="112" x2="120" y2="128" stroke="#000" stroke-width="3.2"/><line x1="120" y1="120" x2="132" y2="120" stroke="#000" stroke-width="2"/><text x="116" y="18" text-anchor="middle" font-size="12" font-weight="bold">R = 10 Ω</text><text x="114" y="150" text-anchor="middle" font-size="12" font-weight="bold">V = 6 V</text><text x="98" y="108" font-size="12" font-weight="bold">+</text><text x="125" y="110" font-size="12" font-weight="bold">−</text></svg>',
  },
  {
    id: 'ray-mirror',
    label: 'Concave Mirror',
    svg: '<svg viewBox="0 0 240 155" xmlns="http://www.w3.org/2000/svg"><line x1="12" y1="82" x2="225" y2="82" stroke="#000" stroke-width="1.4"/><path d="M 185 22 Q 210 82 185 142" fill="none" stroke="#000" stroke-width="2.4"/><line x1="60" y1="82" x2="60" y2="42" stroke="#000" stroke-width="2"/><polygon points="60,36 56,45 64,45" fill="#000"/><line x1="60" y1="42" x2="195" y2="42" stroke="#000" stroke-width="1.3"/><line x1="195" y1="42" x2="110" y2="105" stroke="#000" stroke-width="1.3"/><circle cx="142" cy="82" r="2.5" fill="#000"/><circle cx="92" cy="82" r="2.5" fill="#000"/><text x="142" y="98" text-anchor="middle" font-size="12" font-weight="bold">F</text><text x="92" y="98" text-anchor="middle" font-size="12" font-weight="bold">C</text><text x="202" y="96" font-size="12" font-weight="bold">P</text><text x="54" y="38" font-size="11" font-weight="bold">A</text><text x="54" y="96" font-size="11" font-weight="bold">B</text></svg>',
  },
  {
    id: 'venn',
    label: 'Venn Diagram',
    svg: '<svg viewBox="0 0 240 155" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="14" width="212" height="127" fill="none" stroke="#000" stroke-width="1.8"/><circle cx="95" cy="80" r="44" fill="none" stroke="#000" stroke-width="1.8"/><circle cx="145" cy="80" r="44" fill="none" stroke="#000" stroke-width="1.8"/><text x="24" y="32" font-size="12" font-weight="bold">U</text><text x="78" y="84" text-anchor="middle" font-size="13" font-weight="bold">A</text><text x="162" y="84" text-anchor="middle" font-size="13" font-weight="bold">B</text></svg>',
  },
  {
    id: 'fbd',
    label: 'Force Block (FBD)',
    svg: '<svg viewBox="0 0 240 155" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="112" x2="220" y2="112" stroke="#000" stroke-width="2"/><rect x="88" y="64" width="64" height="48" fill="none" stroke="#000" stroke-width="2"/><line x1="152" y1="88" x2="205" y2="88" stroke="#000" stroke-width="1.8"/><polygon points="210,88 201,84 201,92" fill="#000"/><line x1="120" y1="64" x2="120" y2="24" stroke="#000" stroke-width="1.8"/><polygon points="120,18 116,27 124,27" fill="#000"/><text x="120" y="92" text-anchor="middle" font-size="13" font-weight="bold">m</text><text x="182" y="80" text-anchor="middle" font-size="12" font-weight="bold">F</text><text x="130" y="34" font-size="12" font-weight="bold">N</text></svg>',
  },
];
