import fs from 'fs';

// 1. Upgrade generateAutoPaperFromBank in src/lib/chapterBank.ts for per-section OR & Attempt Any K of N
{
  let cb = fs.readFileSync('src/lib/chapterBank.ts', 'utf8');

  if (!cb.includes('const wantOr = Boolean(row.addOrChoices')) {
    const longAltRegex = /const longAlternates\s*=\s*([\s\S]*?):\s*\[\];/;
    const match = cb.match(longAltRegex);
    if (!match) {
      throw new Error('Could not locate `const longAlternates = ... : [];` in src/lib/chapterBank.ts');
    }

    // Preserve whatever override flag name is already used (e.g. addOrForLong / autoOrForLong)
    const flagMatch = match[1].match(/overrides\?\.(\w+)/);
    const orFlagExpr = flagMatch
      ? `(overrides?.${flagMatch[1]} && row.type === 'long')`
      : 'false';

    const newOrBlock = `const wantOr = Boolean(row.addOrChoices || ${orFlagExpr});
    const sectionAlternates = wantOr
      ? rankItems(pool.filter((e) => e.question.type === row.type && !pickedIds.has(e.id)))
      : [];`;

    cb = cb.replace(longAltRegex, newOrBlock);
    cb = cb.replace(
      /if\s*\([^\n]*longAlternates\.length\s*>\s*0\s*\)/,
      'if (wantOr && sectionAlternates.length > 0)'
    );
    cb = cb.replaceAll('longAlternates', 'sectionAlternates');
    console.log('✓ Upgraded per-section OR logic in src/lib/chapterBank.ts');
  } else {
    console.log('• Per-section OR already upgraded in src/lib/chapterBank.ts');
  }

  // Add attemptCount & "Attempt any K out of N" instruction to the sections.push inside generateAutoPaperFromBank
  if (!cb.includes('attemptCount: validAttempt')) {
    const anchorIdx = cb.indexOf('sectionAlternates');
    const pushIdx = cb.indexOf('sections.push({', anchorIdx);
    if (anchorIdx === -1 || pushIdx === -1) {
      throw new Error('Could not locate sections.push inside generateAutoPaperFromBank');
    }

    const before = cb.slice(0, pushIdx);
    let after = cb.slice(pushIdx);

    const instMatch = after.match(/instruction:\s*([^,\n]+),/);
    if (!instMatch) {
      throw new Error('Could not locate instruction field in sections.push');
    }

    const origInstExpr = instMatch[1].trim();
    const helperSnippet = `const validAttempt =
      row.attemptCount && row.attemptCount > 0 && row.attemptCount < sectionQs.length
        ? row.attemptCount
        : undefined;
    const baseAutoInst = ${origInstExpr};
    const choiceSuffix = validAttempt
      ? isHi
        ? \` (किन्हीं \${validAttempt} प्रश्नों के उत्तर दीजिए)\`
        : \` (Attempt any \${validAttempt} out of \${sectionQs.length} questions)\`
      : '';

    `;

    after = after.replace(
      instMatch[0],
      `instruction: \`\${baseAutoInst || ''}\${choiceSuffix}\`.trim(),\n      attemptCount: validAttempt,`
    );

    cb = before + helperSnippet + after;
    console.log('✓ Added Attempt Any K of N support to generateAutoPaperFromBank');
  } else {
    console.log('• Attempt Any K of N already present in src/lib/chapterBank.ts');
  }

  fs.writeFileSync('src/lib/chapterBank.ts', cb, 'utf8');
}

// 2. Ensure section header math in PreviewStudio.tsx uses sec.attemptCount when set
{
  let ps = fs.readFileSync('src/components/PreviewStudio.tsx', 'utf8');
  if (!ps.includes('sec.attemptCount && sec.attemptCount < sec.questions.length')) {
    const oldMath = 'const secTotal = sec.questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);';
    if (ps.includes(oldMath)) {
      ps = ps.replace(
        oldMath,
        `const effectiveCount =
              sec.attemptCount && sec.attemptCount > 0 && sec.attemptCount < sec.questions.length
                ? sec.attemptCount
                : sec.questions.length;
            const secTotal =
              sec.attemptCount && sec.attemptCount > 0 && sec.attemptCount < sec.questions.length
                ? sec.questions
                    .map((q) => Number(q.marks) || 0)
                    .sort((a, b) => b - a)
                    .slice(0, sec.attemptCount)
                    .reduce((s, m) => s + m, 0)
                : sec.questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);`
      );
      ps = ps.replace(
        'sec.questions.length > 1 && allSameMarks',
        'effectiveCount > 1 && allSameMarks'
      );
      ps = ps.replace(
        '`${sec.questions.length} × ${formatMarksValue(firstMark)} = ${formatMarksValue(secTotal)}`',
        '`${effectiveCount} × ${formatMarksValue(firstMark)} = ${formatMarksValue(secTotal)}`'
      );
      fs.writeFileSync('src/components/PreviewStudio.tsx', ps, 'utf8');
      console.log('✓ Updated section header marks math in PreviewStudio.tsx');
    } else {
      console.log('• PreviewStudio.tsx section math anchor not found (skipping)');
    }
  } else {
    console.log('• PreviewStudio.tsx already upgraded');
  }
}
