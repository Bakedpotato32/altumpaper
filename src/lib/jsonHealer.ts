export interface JsonDiagnostic {
  message: string;
  plainReason: string;
  line: number;
  column: number;
  snippetLines: { lineNo: number; text: string; isError: boolean; caretCol?: number }[];
  aiFixPrompt: string;
}

export interface HealJsonResult<T = any> {
  ok: boolean;
  data?: T;
  repaired: boolean;
  repairs: string[];
  error?: string;
  diagnostic?: JsonDiagnostic;
}

const LATEX_CMD_RE =
  /\\(frac|dfrac|tfrac|forall|times|theta|Theta|tan|text|textbf|textit|triangle|to|tau|beta|binom|bar|big|Big|begin|neq|nu|nabla|not|right|rho|rangle|cdot|cdots|cos|sin|sqrt|sum|sec|csc|cot|cup|cap|circ|deg|degree|div|delta|Delta|alpha|gamma|Gamma|lambda|Lambda|mu|omega|Omega|pi|Pi|phi|Phi|psi|Psi|sigma|Sigma|le|leq|ge|geq|pm|mp|approx|equiv|infty|int|lim|log|ln|left|langle|ldots|underline|overline|vec|hat|quad|qquad|end|matrix|pmatrix|bmatrix|cases|subset|subseteq|supset|in|notin|cup|cap|angle|perp|parallel|cong|sim|therefore|because|rightarrow|leftarrow|Rightarrow|Leftarrow)\b/g;

function extractJsonBounds(raw: string): { text: string; stripped: boolean } {
  let text = raw.replace(/^\uFEFF/, '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
  const orig = text;

  const fenceMatch = text.match(/```(?:json|jsonc|javascript|js)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  } else {
    text = text.replace(/^```(?:json|jsonc)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }

  const firstBrace = text.indexOf('{');
  const firstBracket = text.indexOf('[');
  let start = -1;
  let end = -1;

  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    start = firstBracket;
    end = text.lastIndexOf(']');
  } else if (firstBrace !== -1) {
    start = firstBrace;
    end = text.lastIndexOf('}');
  }

  if (start !== -1) {
    text = end > start ? text.slice(start, end + 1) : text.slice(start);
  }

  return { text, stripped: text !== orig };
}

function healStringsAndComments(input: string): { text: string; changed: boolean } {
  let out = '';
  let inStr = false;
  let escaped = false;
  let changed = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inStr) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inStr = false;
        out += ch;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        changed = true;
        continue;
      }
      if (ch === '\r') {
        changed = true;
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        changed = true;
        continue;
      }
      out += ch;
    } else {
      // Strip // comments outside strings
      if (ch === '/' && next === '/') {
        changed = true;
        while (i < input.length && input[i] !== '\n') i++;
        if (i < input.length) out += '\n';
        continue;
      }
      // Strip /* */ comments outside strings
      if (ch === '/' && next === '*') {
        changed = true;
        i += 2;
        while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++;
        i++;
        continue;
      }
      // Smart quotes outside/opening strings
      if (ch === '\u201C' || ch === '\u201D') {
        inStr = true;
        out += '"';
        changed = true;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        out += ch;
        continue;
      }
      out += ch;
    }
  }

  return { text: out, changed };
}

function healLatexAndEscapes(input: string): { text: string; changed: boolean } {
  let text = input.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const before = text;

  // 1. Heal known LaTeX commands even when starting with f/t/b/n/r (e.g. \frac, \times, \beta, \neq, \right)
  text = text.replace(LATEX_CMD_RE, (match, cmd, offset, full) => {
    // Check if already double-escaped
    let backslashes = 0;
    for (let k = offset - 1; k >= 0 && full[k] === '\\'; k--) backslashes++;
    if (backslashes % 2 === 1) return match;
    return '\\\\' + cmd;
  });

  // 2. Escape any remaining invalid single backslashes
  text = text.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');

  // 3. Fix malformed \u escapes that are not 4 hex digits
  text = text.replace(/\\u(?![0-9a-fA-F]{4})/g, '\\\\u');

  return { text, changed: text !== before };
}

function healCommonSyntax(input: string): { text: string; changed: boolean } {
  let text = input;
  const before = text;

  // Remove trailing commas before } or ]
  text = text.replace(/,\s*([}\]])/g, '$1');

  // Fix missing comma between adjacent objects/arrays: } { or ] [
  text = text.replace(/}\s*{/g, '}, {');
  text = text.replace(/]\s*\[/g, '], [');

  // Fix duplicate or leading commas like ,, or [, or {,
  text = text.replace(/,\s*,+/g, ',');
  text = text.replace(/([{\[])\s*,+/g, '$1');

  // Fix missing comma between adjacent quoted strings in arrays on new lines
  text = text.replace(/"\s*\n(\s*")/g, '",\n$1');

  // Fix missing comma after string/number/boolean/null before next quoted key on new line
  text = text.replace(/("|d|true|false|null|\}|\])\s*\n(\s*"[^"\n]+"s*:)/g, '$1,\n$2');

  // Fix Python literals outside quotes (best-effort)
  text = text.replace(/(:\s*)True(\s*[,}\]\n])/g, '$1true$2');
  text = text.replace(/(:\s*)False(\s*[,}\]\n])/g, '$1false$2');
  text = text.replace(/(:\s*)None(\s*[,}\]\n])/g, '$1null$2');
  text = text.replace(/(:\s*)undefined(\s*[,}\]\n])/g, '$1null$2');

  // Quote unquoted simple keys like { title: "..." }
  text = text.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)(\s*:)/g, '$1"$2"$3');

  // Re-strip any trailing commas introduced
  text = text.replace(/,\s*([}\]])/g, '$1');

  return { text, changed: text !== before };
}


function healUnescapedInnerQuotes(input: string): { text: string; changed: boolean } {
  let out = '';
  let inStr = false;
  let escaped = false;
  let changed = false;

  const isClosingQuote = (idx: number): boolean => {
    let j = idx + 1;
    while (j < input.length && /\s/.test(input[j])) j++;
    if (j >= input.length) return true;
    const ch = input[j];
    if (ch === ':' || ch === '}' || ch === ']') return true;
    if (ch === ',') {
      let k = j + 1;
      while (k < input.length && /\s/.test(input[k])) k++;
      if (k >= input.length) return true;
      const afterComma = input[k];
      return /["{\[\-0-9tfn}\]]/.test(afterComma);
    }
    return false;
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inStr) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        if (isClosingQuote(i)) {
          inStr = false;
          out += ch;
        } else {
          out += '\\"';
          changed = true;
        }
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') {
        inStr = true;
      }
      out += ch;
    }
  }

  return { text: out, changed };
}

function rescueTruncatedJson(input: string): string | null {
  const stack: string[] = [];
  let inStr = false;
  let escaped = false;
  let lastSafeIndex = -1;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inStr) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }

    if (ch === '"') {
      inStr = true;
    } else if (ch === '{' || ch === '[') {
      stack.push(ch);
    } else if (ch === '}' || ch === ']') {
      const top = stack[stack.length - 1];
      if ((ch === '}' && top === '{') || (ch === ']' && top === '[')) {
        stack.pop();
        lastSafeIndex = i;
      }
    } else if (ch === ',') {
      lastSafeIndex = i - 1;
    }
  }

  if (stack.length === 0 && !inStr) return null;

  // Trim back to last safe completed element, then close remaining open brackets
  let base = lastSafeIndex > 0 ? input.slice(0, lastSafeIndex + 1) : input;
  base = base.replace(/,\s*$/, '').trim();

  // Recompute remaining open stack on trimmed base
  const remStack: string[] = [];
  let sIn = false;
  let sEsc = false;
  for (let i = 0; i < base.length; i++) {
    const ch = base[i];
    if (sIn) {
      if (sEsc) sEsc = false;
      else if (ch === '\\') sEsc = true;
      else if (ch === '"') sIn = false;
      continue;
    }
    if (ch === '"') sIn = true;
    else if (ch === '{' || ch === '[') remStack.push(ch);
    else if (ch === '}' || ch === ']') remStack.pop();
  }

  if (sIn) base += '"';
  base = base.replace(/,\s*$/, '');

  let closers = '';
  for (let i = remStack.length - 1; i >= 0; i--) {
    closers += remStack[i] === '{' ? '}' : ']';
  }

  return base + closers;
}

function buildDiagnostic(source: string, err: any): JsonDiagnostic {
  const rawMsg = String(err?.message || 'Invalid JSON syntax');
  let line = 1;
  let column = 1;

  const lineColMatch = rawMsg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  const posMatch = rawMsg.match(/position\s+(\d+)/i);

  if (lineColMatch) {
    line = Math.max(1, Number(lineColMatch[1]) || 1);
    column = Math.max(1, Number(lineColMatch[2]) || 1);
  } else if (posMatch) {
    const pos = Math.min(source.length, Math.max(0, Number(posMatch[1]) || 0));
    const before = source.slice(0, pos);
    const parts = before.split('\n');
    line = parts.length;
    column = parts[parts.length - 1].length + 1;
  }

  const lines = source.split('\n');
  const startLine = Math.max(1, line - 2);
  const endLine = Math.min(lines.length, line + 2);
  const snippetLines = [];

  for (let ln = startLine; ln <= endLine; ln++) {
    snippetLines.push({
      lineNo: ln,
      text: lines[ln - 1] ?? '',
      isError: ln === line,
      caretCol: ln === line ? column : undefined,
    });
  }

  let plainReason = 'Syntax error in JSON structure.';
  if (/Unexpected token|Expected ',' or '}'/i.test(rawMsg)) {
    plainReason = `Missing comma, extra bracket, or unescaped quote near Line ${line}, Col ${column}.`;
  } else if (/Unterminated string/i.test(rawMsg)) {
    plainReason = `A quote (") was opened but never closed around Line ${line}.`;
  } else if (/Unexpected end of JSON/i.test(rawMsg)) {
    plainReason = 'The AI response was cut off before finishing the JSON.';
  } else if (/Bad escaped character/i.test(rawMsg)) {
    plainReason = `Unescaped backslash (like LaTeX \\frac) near Line ${line}, Col ${column}.`;
  }

  const snippetText = snippetLines
    .map((s) => `${s.isError ? '>> ' : '   '}${s.lineNo}: ${s.text}`)
    .join('\n');

  const aiFixPrompt = [
    `The JSON you gave has a syntax error at Line ${line}, Column ${column}:`,
    `Error: ${rawMsg}`,
    ``,
    `Broken section:`,
    snippetText,
    ``,
    `Please fix ONLY the JSON syntax error (make sure all quotes, commas, brackets, and LaTeX backslashes like \\\\frac are valid JSON) and return the COMPLETE valid raw JSON with no extra explanation.`,
  ].join('\n');

  return {
    message: rawMsg,
    plainReason,
    line,
    column,
    snippetLines,
    aiFixPrompt,
  };
}

export function healAndParseJson<T = any>(rawInput: string): HealJsonResult<T> {
  if (!rawInput || !rawInput.trim()) {
    return {
      ok: false,
      repaired: false,
      repairs: [],
      error: 'Paste the JSON output from your AI app first.',
    };
  }

  // Stage 0: Fast path (already valid JSON)
  try {
    return { ok: true, data: JSON.parse(rawInput.trim()) as T, repaired: false, repairs: [] };
  } catch {
    // Continue to healing pipeline
  }

  const repairs: string[] = [];

  // Stage 1: Strip fences & conversational wrapper
  const s1 = extractJsonBounds(rawInput);
  if (s1.stripped) repairs.push('Stripped extra text / markdown fences');
  try {
    return { ok: true, data: JSON.parse(s1.text) as T, repaired: repairs.length > 0, repairs };
  } catch {
    // Continue
  }

  // Stage 2: Heal comments, smart quotes & raw newlines inside strings
  const s2 = healStringsAndComments(s1.text);
  if (s2.changed) repairs.push('Fixed multi-line strings / smart quotes');
  try {
    return { ok: true, data: JSON.parse(s2.text) as T, repaired: true, repairs };
  } catch {
    // Continue
  }

  // Stage 3: Heal LaTeX & invalid backslashes
  const s3 = healLatexAndEscapes(s2.text);
  if (s3.changed) repairs.push('Auto-escaped LaTeX backslashes');
  try {
    return { ok: true, data: JSON.parse(s3.text) as T, repaired: true, repairs };
  } catch {
    // Continue
  }

  // Stage 4: Heal trailing/missing commas, unquoted keys, Python booleans
  const s4 = healCommonSyntax(s3.text);
  if (s4.changed) repairs.push('Fixed commas / JSON syntax');
  try {
    return { ok: true, data: JSON.parse(s4.text) as T, repaired: true, repairs };
  } catch {
    // Continue to inner-quote healer
  }

  // Stage 4.5: Heal unescaped dialogue quotes inside strings (e.g. "He said "Hi"")
  const s4b = healUnescapedInnerQuotes(s4.text);
  if (s4b.changed) repairs.push('Escaped inner dialogue quotes');
  try {
    return { ok: true, data: JSON.parse(s4b.text) as T, repaired: true, repairs };
  } catch (finalErr: any) {
    // Stage 5: Rescue truncated AI output
    const rescued = rescueTruncatedJson(s4b.text);
    if (rescued) {
      try {
        const parsedRescued = JSON.parse(rescued) as T;
        repairs.push('Rescued truncated AI JSON');
        return { ok: true, data: parsedRescued, repaired: true, repairs };
      } catch {
        // Fall through to diagnostic
      }
    }

    // Stage 6: Build exact line/column diagnostic & 1-tap AI fix prompt
    const diagnostic = buildDiagnostic(s4b.text, finalErr);
    return {
      ok: false,
      repaired: false,
      repairs,
      error: diagnostic.plainReason,
      diagnostic,
    };
  }
}
