import { renderMathHtml } from './mathRender';
import { formatMarksValue } from './paperHelpers';
import type { ExamPaper, QuestionItem } from './types';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function splitAnswerIntoSteps(q: QuestionItem): { text: string; marks: string }[] {
  if (Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0) {
    return q.solutionSteps.map((st) => ({
      text: st.step,
      marks: st.marks || '0.5',
    }));
  }
  const ans = (q.answer || '').trim();
  const total = Number(q.marks) || 1;

  if (!ans) {
    return [{ text: 'Award marks for relevant key points / correct method.', marks: formatMarksValue(total) }];
  }

  // Split by newlines, numbered/bulleted points, or semicolons/sentences for multi-mark answers
  const rawParts = ans
    .split(/\n+|;\s+|\.\s+(?=[A-Z0-9])/)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter(Boolean);

  if (total <= 1 || rawParts.length <= 1) {
    return [{ text: ans, marks: formatMarksValue(total) }];
  }

  const maxSteps = Math.min(rawParts.length, Math.max(2, Math.round(total)));
  const merged: string[] = [];
  for (let i = 0; i < maxSteps; i++) {
    if (i === maxSteps - 1 && rawParts.length > maxSteps) {
      merged.push(rawParts.slice(i).join('. '));
    } else {
      merged.push(rawParts[i]);
    }
  }

  const perStep = Math.round((total / merged.length) * 2) / 2 || 0.5;
  return merged.map((stepText, idx) => {
    const stepMark =
      idx === merged.length - 1
        ? Math.max(0.5, Math.round((total - perStep * (merged.length - 1)) * 2) / 2)
        : perStep;
    return {
      text: stepText,
      marks: formatMarksValue(stepMark),
    };
  });
}

/**
 * 1. Colorful Glassmorphic Student Study Notes & Revision Handout PDF
 */
export function generateStudyNotesHtml(
  paper: ExamPaper,
  opts: {
    showAnswers: boolean;
    subtitle: string;
    accentTheme: 'vibrant' | 'ocean' | 'sunset' | 'monochrome';
  }
): string {
  const isHi = paper.meta.language === 'hi';
  const palettes = {
    vibrant: {
      hero: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 52%, #ec4899 100%)',
      bg: 'linear-gradient(180deg, #f0fdf4 0%, #f0f9ff 50%, #fdf2f8 100%)',
      badges: ['#10b981', '#0ea5e9', '#ec4899', '#f59e0b'],
    },
    ocean: {
      hero: 'linear-gradient(135deg, #0284c7 0%, #14b8a6 100%)',
      bg: 'linear-gradient(180deg, #f0f9ff 0%, #ecfeff 100%)',
      badges: ['#0284c7', '#0d9488', '#0ea5e9', '#059669'],
    },
    sunset: {
      hero: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)',
      bg: 'linear-gradient(180deg, #fdf2f8 0%, #fffbeb 100%)',
      badges: ['#ec4899', '#f59e0b', '#e11d48', '#ea580c'],
    },
    monochrome: {
      hero: '#ffffff',
      bg: '#ffffff',
      badges: ['#111111', '#111111', '#111111', '#111111'],
    },
  };
  const isMono = opts.accentTheme === 'monochrome';
  const pal = palettes[opts.accentTheme];

  let qCounter = 1;
  const sectionsHtml = paper.sections
    .map((sec, sIdx) => {
      const badgeColor = pal.badges[sIdx % pal.badges.length];
      const wordBankHtml =
        sec.wordBank && sec.wordBank.length > 0
          ? `<div class="word-bank">
              <span class="wb-label">${isHi ? 'सहायता पेटी' : 'Key Terms'}</span>
              ${sec.wordBank.map((w) => `<span class="wb-chip">${esc(w)}</span>`).join('')}
            </div>`
          : '';

      const cardsHtml = sec.questions
        .map((q) => {
          const num = qCounter++;
          let extra = '';

          if (q.type === 'mcq' && q.options?.length) {
            extra += `<div class="opts">${q.options
              .map(
                (o, i) =>
                  `<div class="opt"><b>(${String.fromCharCode(97 + i)})</b> ${esc(o)}</div>`
              )
              .join('')}</div>`;
          }

          if (q.type === 'assertion' && (q.assertionText || q.reasonText)) {
            extra += `<div class="ar-box">
              <div><b>Assertion (A):</b> ${esc(q.assertionText || '')}</div>
              <div><b>Reason (R):</b> ${esc(q.reasonText || '')}</div>
            </div>`;
          }

          if (q.type === 'match' && q.matchPairs?.length) {
            extra += `<table class="mini-table">
              <thead><tr><th>Column A</th><th>Column B</th></tr></thead>
              <tbody>${q.matchPairs
                .map((p, i) => `<tr><td>${i + 1}. ${esc(p.left)}</td><td>${esc(p.right)}</td></tr>`)
                .join('')}</tbody>
            </table>`;
          }

          if (q.subParts?.length) {
            extra += `<ol class="subparts">${q.subParts
              .map((sp) => `<li>${renderMathHtml(sp)}</li>`)
              .join('')}</ol>`;
          }

          if (q.codeBlock) {
            extra += `<pre class="code-box">${esc(q.codeBlock)}</pre>`;
          }

          const ansHtml =
            opts.showAnswers && q.answer
              ? `<div class="ans-pill">
                  <span class="ans-tag">${isHi ? 'उत्तर' : 'Ans'}</span>
                  <span>${renderMathHtml(q.answer)}</span>
                </div>`
              : '';

          return `<div class="q-card">
            <div class="q-top">
              <span class="q-num" style="background:${badgeColor};">Q${num}</span>
              <div class="q-text">${renderMathHtml(q.text)}</div>
              <span class="q-marks">${formatMarksValue(q.marks)}m</span>
            </div>
            ${extra}
            ${ansHtml}
          </div>`;
        })
        .join('');

      return `<section class="sec-block">
        <div class="sec-head" style="border-left: 5px solid ${badgeColor};">
          <div class="sec-title" style="color:${badgeColor};">${esc(sec.title)}</div>
          ${sec.instruction ? `<div class="sec-inst">${esc(sec.instruction)}</div>` : ''}
        </div>
        ${wordBankHtml}
        <div class="cards-wrap">${cardsHtml}</div>
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Study Notes - ${esc(paper.meta.subject)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    margin: 0; padding: 12px; color: #0f172a; background: ${pal.bg};
  }
  .hero {
    background: ${pal.hero}; color: #fff; border-radius: 22px; padding: 16px 20px;
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12); margin-bottom: 14px;
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
  }
  .hero-school { font-size: 10pt; font-weight: 800; opacity: 0.92; letter-spacing: 0.5px; text-transform: uppercase; }
  .hero-title { font-size: 16pt; font-weight: 900; margin: 2px 0; }
  .hero-sub { font-size: 9.5pt; font-weight: 700; opacity: 0.95; }
  .hero-pill {
    background: rgba(255,255,255,0.22); border: 1.5px solid rgba(255,255,255,0.45);
    border-radius: 16px; padding: 8px 14px; text-align: center; font-weight: 900; font-size: 10pt;
  }
  .sec-block { margin-bottom: 14px; }
  .sec-head {
    background: rgba(255,255,255,0.88); border-radius: 14px; padding: 8px 12px;
    margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.95);
    box-shadow: 0 2px 8px rgba(15,23,42,0.04);
  }
  .sec-title { font-size: 11pt; font-weight: 900; text-transform: uppercase; letter-spacing: 0.3px; }
  .sec-inst { font-size: 8.5pt; color: #475569; font-weight: 600; margin-top: 2px; }
  .word-bank {
    display: flex; flex-wrap: wrap; gap: 6px; align-items: center;
    background: rgba(255,255,255,0.9); border: 1px dashed #94a3b8; border-radius: 14px;
    padding: 7px 10px; margin-bottom: 8px;
  }
  .wb-label { font-size: 8pt; font-weight: 900; color: #0f172a; text-transform: uppercase; margin-right: 4px; }
  .wb-chip { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-radius: 99px; padding: 2px 9px; font-size: 8.5pt; font-weight: 700; }
  .cards-wrap { display: flex; flex-direction: column; gap: 7px; }
  .q-card {
    background: rgba(255,255,255,0.92); border: 1px solid rgba(226,232,240,0.95);
    border-radius: 16px; padding: 9px 12px; page-break-inside: avoid;
    box-shadow: 0 2px 6px rgba(15,23,42,0.03);
  }
  .q-top { display: flex; align-items: flex-start; gap: 8px; }
  .q-num {
    color: #fff; font-size: 8.5pt; font-weight: 900; padding: 2px 8px;
    border-radius: 99px; flex-shrink: 0; margin-top: 1px;
  }
  .q-text { flex: 1; font-size: 9.8pt; font-weight: 700; line-height: 1.4; color: #0f172a; }
  .q-marks {
    font-size: 8pt; font-weight: 800; color: #0369a1; background: #e0f2fe;
    padding: 2px 7px; border-radius: 99px; flex-shrink: 0;
  }
  .opts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 12px; margin: 6px 0 0 34px; font-size: 9pt; color: #334155; }
  .ar-box { margin: 6px 0 0 34px; padding: 6px 10px; border-radius: 10px; background: #f8fafc; font-size: 8.8pt; line-height: 1.4; }
  .mini-table { width: calc(100% - 34px); margin: 6px 0 0 34px; border-collapse: collapse; font-size: 8.8pt; }
  .mini-table th, .mini-table td { border: 1px solid #cbd5e1; padding: 4px 8px; text-align: left; }
  .mini-table th { background: #f1f5f9; }
  .subparts { margin: 5px 0 0 48px; padding: 0; font-size: 9pt; line-height: 1.4; }
  .code-box { margin: 6px 0 0 34px; padding: 7px 10px; background: #0f172a; color: #e2e8f0; border-radius: 10px; font-size: 8.5pt; overflow-x: auto; }
  .ans-pill {
    margin: 7px 0 0 34px; padding: 6px 10px; border-radius: 12px;
    background: #ecfdf5; border: 1px solid #a7f3d0; font-size: 9pt;
    color: #064e3b; font-weight: 600; display: flex; gap: 7px; align-items: baseline; line-height: 1.4;
  }
  .ans-tag {
    background: #10b981; color: #fff; font-size: 7.5pt; font-weight: 900;
    padding: 1px 7px; border-radius: 99px; text-transform: uppercase; flex-shrink: 0;
  }
  .footer { text-align: center; font-size: 8pt; font-weight: 700; color: #64748b; margin-top: 12px; }

  ${isMono ? `
  body { background: #ffffff !important; color: #000000 !important; }
  .hero { background: #ffffff !important; color: #000000 !important; border: 2px solid #000000 !important; box-shadow: none !important; }
  .hero-badge { background: #ffffff !important; color: #000000 !important; border: 1.5px solid #000000 !important; }
  .sec-banner, .q-card, .word-bank, .ans-pill, .ar-box { background: #ffffff !important; border: 1.2px solid #000000 !important; box-shadow: none !important; color: #000000 !important; }
  .wb-chip, .q-marks { background: #f3f4f6 !important; color: #000000 !important; border: 1px solid #000000 !important; }
  .ans-tag, .q-num { background: #000000 !important; color: #ffffff !important; }
  .code-box { background: #f8fafc !important; color: #000000 !important; border: 1px solid #000000 !important; }
  ` : ''}
</style></head><body>
  <div class="hero">
    <div>
      <div class="hero-school">${esc(paper.meta.schoolName)}</div>
      <div class="hero-title">${esc(paper.meta.className)} • ${esc(paper.meta.subject)}</div>
      <div class="hero-sub">${esc(opts.subtitle || paper.meta.examName)}</div>
    </div>
    <div class="hero-pill">
      ${opts.showAnswers ? (isHi ? 'हल सहित नोट्स' : 'REVISION NOTES') : (isHi ? 'अभ्यास पत्रक' : 'PRACTICE SHEET')}
    </div>
  </div>
  ${sectionsHtml}
  <div class="footer">Prepared with AltumPaper • ${esc(paper.meta.schoolName)}</div>
</body></html>`;
}

/**
 * 2. Board-Style Teacher's Marking Scheme & Step-Rubric PDF
 */
export function generateMarkingSchemeHtml(
  paper: ExamPaper,
  opts: {
    showStepBreakdown: boolean;
    includeTeacherNotesCol: boolean;
    colorMode?: 'monochrome' | 'colorful';
    accentTheme?: 'vibrant' | 'ocean' | 'sunset';
  }
): string {
  const rubricColorful = opts.colorMode === 'colorful';
  const rubricPalettes = {
    vibrant: { hero: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 55%, #ec4899 100%)', accent: '#0284c7', tint: '#f0f9ff', border: '#bae6fd' },
    ocean: { hero: 'linear-gradient(135deg, #0284c7 0%, #14b8a6 100%)', accent: '#0d9488', tint: '#f0fdfa', border: '#99f6e4' },
    sunset: { hero: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)', accent: '#e11d48', tint: '#fff1f2', border: '#fecdd3' },
  };
  const rPal = rubricPalettes[opts.accentTheme || 'vibrant'];
  const isHi = paper.meta.language === 'hi';
  let qNo = 1;

  const sectionTables = paper.sections
    .map((sec) => {
      const rows = sec.questions
        .map((q) => {
          const num = qNo++;
          const steps = opts.showStepBreakdown
            ? splitAnswerIntoSteps(q)
            : [{ text: q.answer || 'Evaluate based on textbook key points.', marks: formatMarksValue(q.marks) }];

          const stepsHtml = steps
            .map(
              (st) => `<div class="step-row">
                <span class="step-txt">• ${renderMathHtml(st.text)}</span>
                <span class="step-m">[${st.marks}]</span>
              </div>`
            )
            .join('');

          const orHtml = q.orAnswer
            ? `<div class="or-ans"><b>${isHi ? 'अथवा (OR):' : 'OR:'}</b> ${esc(q.orAnswer)}</div>`
            : '';

          return `<tr>
            <td class="c bold">Q${num}</td>
            <td>
              <div class="q-mini">${renderMathHtml(q.text).slice(0, 110)}${q.text.length > 110 ? '…' : ''}</div>
              ${stepsHtml}
              ${orHtml}
            </td>
            <td class="c bold">${formatMarksValue(q.marks)}</td>
            ${opts.includeTeacherNotesCol ? '<td class="notes-col"></td>' : ''}
          </tr>`;
        })
        .join('');

      return `<div class="sec-hdr">${esc(sec.title)}</div>
      <table>
        <thead>
          <tr>
            <th style="width:42px;">${isHi ? 'प्र.' : 'Q.No'}</th>
            <th>${isHi ? 'अपेक्षित उत्तर एवं चरण-वार अंक योजना (Value Points)' : 'Expected Answer & Step-Wise Value Points'}</th>
            <th style="width:52px;">${isHi ? 'अंक' : 'Marks'}</th>
            ${opts.includeTeacherNotesCol ? `<th style="width:105px;">${isHi ? 'टिप्पणी' : 'Examiner Note'}</th>` : ''}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
    })
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Marking Scheme - ${esc(paper.meta.subject)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Times New Roman', Georgia, serif; color: #000; margin: 0; }
  .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
  .school { font-size: 14pt; font-weight: 900; text-transform: uppercase; }
  .badge { display: inline-block; margin-top: 3px; padding: 2px 12px; border: 1.5px solid #000; font-size: 9.5pt; font-weight: 900; letter-spacing: 0.6px; }
  .meta { display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: 700; margin-top: 6px; }
  .note-box { border: 1px dashed #000; padding: 5px 8px; font-size: 8.5pt; margin-bottom: 8px; }
  .sec-hdr { font-size: 10pt; font-weight: 900; text-transform: uppercase; margin: 10px 0 4px; background: #eee; padding: 3px 8px; border: 1px solid #000; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th, td { border: 1px solid #000; padding: 5px 6px; vertical-align: top; }
  th { background: #f3f3f3; text-align: center; font-weight: 800; }
  .c { text-align: center; }
  .bold { font-weight: 800; }
  .q-mini { font-size: 8pt; color: #444; font-style: italic; margin-bottom: 3px; }
  .step-row { display: flex; justify-content: space-between; gap: 8px; line-height: 1.35; margin-bottom: 2px; }
  .step-txt { flex: 1; }
  .step-m { font-weight: 800; white-space: nowrap; }
  .or-ans { margin-top: 4px; padding-top: 3px; border-top: 0.5px dotted #666; font-size: 8.5pt; }
  .notes-col { min-width: 90px; }
  .footer { margin-top: 16px; display: flex; justify-content: space-between; font-size: 9pt; font-weight: 800; }

  ${rubricColorful ? `
  .hdr { background: ${rPal.hero}; color: #ffffff; border: none !important; border-radius: 16px; padding: 14px 16px !important; margin-bottom: 12px; }
  .hdr * { color: #ffffff !important; }
  .sec-hdr { background: ${rPal.tint} !important; color: ${rPal.accent} !important; border: 1.5px solid ${rPal.border} !important; border-radius: 10px; }
  table { border-color: ${rPal.border} !important; }
  th { background: ${rPal.tint} !important; color: #0f172a !important; border-color: ${rPal.border} !important; }
  td { border-color: #e2e8f0 !important; }
  ` : ''}
</style></head><body>
  <div class="header">
    <div class="school">${esc(paper.meta.schoolName)}</div>
    <div class="badge">${isHi ? 'मूल्यांकन योजना (MARKING SCHEME & RUBRIC)' : 'CONFIDENTIAL — MARKING SCHEME & STEP RUBRIC'}</div>
    <div class="meta">
      <span>${esc(paper.meta.examName)}${paper.meta.setCode ? ` (SET - ${esc(paper.meta.setCode)})` : ''}</span>
      <span>${esc(paper.meta.className)} • ${esc(paper.meta.subject)}</span>
      <span>Max Marks: ${paper.meta.maxMarks}</span>
    </div>
  </div>
  <div class="note-box">
    <b>General Evaluation Instructions:</b> Award full credit for any valid alternative correct method/explanation. Follow step-wise marking shown in brackets [ ]. Do not deduct marks twice for the same arithmetic/spelling error.
  </div>
  ${sectionTables}
  <div class="footer">
    <span>Subject Teacher Signature</span>
    <span>Head Examiner / Principal</span>
  </div>
</body></html>`;
}
