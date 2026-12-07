import katex from 'katex';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalizes common AI LaTeX quirks before KaTeX rendering:
 * - \( ... \) -> $...$
 * - \[ ... \] -> $$...$$
 * - Unescaped % inside math -> \%
 * - \deg -> ^\circ
 */
export function normalizeMathDelimiters(raw: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => `$$${inner}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, inner) => `$${inner}$`);
}

function cleanLatexExpr(expr: string): string {
  return expr
    .trim()
    .replace(/(^|[^\\])%/g, '$1\\%')
    .replace(/\\deg\b/g, '^\\circ');
}

/**
 * Renders mixed English, Hindi (Devanagari), and LaTeX math ($...$ and $$...$$) to HTML.
 * Safe for both React (MathText.tsx) and A4 Print/Handouts HTML strings (handoutsEngine.ts).
 */
export function renderMathHtml(text: string): string {
  if (!text) return '';
  const normalized = normalizeMathDelimiters(text);
  const tokenRegex = /(\$$[\s\S]+?\$$|\$[^$\n]+?\$)/g;
  const parts = normalized.split(tokenRegex);

  return parts
    .map((part) => {
      if (!part) return '';
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        const expr = cleanLatexExpr(part.slice(2, -2));
        try {
          return katex.renderToString(expr, {
            displayMode: true,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return escapeHtml(part);
        }
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const expr = cleanLatexExpr(part.slice(1, -1));
        try {
          return katex.renderToString(expr, {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return escapeHtml(part);
        }
      }
      return escapeHtml(part).replace(/\n/g, '<br/>');
    })
    .join('');
}
