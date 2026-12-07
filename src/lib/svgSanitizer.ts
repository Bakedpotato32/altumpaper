/**
 * Sanitizes AI-generated or pasted <svg> markup for safe, crisp monochrome A4 print & PDF export.
 * Strips scripts, event handlers, foreignObject, and external links while enforcing vector scaling.
 */
export function sanitizeMathSvg(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';

  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';

  let svg = match[0]
    // Strip dangerous elements
    .replace(/<(script|style|iframe|object|embed|foreignObject|link|meta)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|foreignObject|link|meta)[^>]*\/?>/gi, '')
    // Strip inline event handlers (onclick, onload, etc.)
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Strip javascript: or data: hrefs
    .replace(/(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|data):[^"]*"|'\s*(?:javascript|data):[^']*')/gi, '');

  // Ensure <svg> opening tag has a viewBox and responsive width/height
  svg = svg.replace(/<svg([^>]*)>/i, (_, attrs: string) => {
    let cleanedAttrs = attrs
      .replace(/\s(width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
      .replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');

    if (!/viewBox\s*=/i.test(cleanedAttrs)) {
      cleanedAttrs += ' viewBox="0 0 240 180"';
    }
    if (!/xmlns\s*=/i.test(cleanedAttrs)) {
      cleanedAttrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    return `<svg${cleanedAttrs} width="100%" height="auto" style="display:block;max-width:100%;height:auto;color:#000;background:#fff;">`;
  });

  return svg;
}
