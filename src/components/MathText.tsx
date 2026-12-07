import React, { useMemo } from 'react';
import { renderMathHtml } from '../lib/mathRender';

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed English, Hindi (Devanagari), and LaTeX math ($...$, $$...$$, \(...\), \[...\]).
 * Falls back gracefully to plain text if an expression has a syntax typo.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const renderedHtml = useMemo(() => renderMathHtml(text), [text]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
};
