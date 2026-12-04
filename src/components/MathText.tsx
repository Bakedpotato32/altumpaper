import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed English, Hindi (Devanagari), and LaTeX math ($...$ and $$...$$).
 * Falls back gracefully to plain text if an expression has a syntax typo.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const renderedHtml = useMemo(() => {
    if (!text) return '';

    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    // Split on $$...$$ (display) or $...$ (inline)
    const tokenRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
    const parts = text.split(tokenRegex);

    return parts
      .map((part) => {
        if (!part) return '';
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          const expr = part.slice(2, -2).trim();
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
          const expr = part.slice(1, -1).trim();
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
  }, [text]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
};
