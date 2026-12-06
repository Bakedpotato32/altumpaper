import type { ExamPaper } from './types';

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Prints any self-contained HTML document via a hidden iframe (works even when popups are blocked).
 */
export function printHtmlDocument(html: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 250);

    return true;
  } catch {
    return false;
  }
}

/**
 * 1-Tap Native Share (Android WebView / Chrome Share Sheet with File + Text fallback).
 */
export async function shareViaNativeSheet(params: {
  title: string;
  text: string;
  filename?: string;
  content?: string;
  mimeType?: string;
}): Promise<{ shared: boolean; method: 'file' | 'text' | 'download' | 'clipboard' }> {
  const nav = navigator as any;

  // 1. Try native file share (WhatsApp / Telegram / Print Shop)
  if (params.filename && params.content && typeof File !== 'undefined' && nav.share) {
    try {
      const file = new File([params.content], params.filename, {
        type: params.mimeType || 'text/html',
      });
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await nav.share({
          title: params.title,
          text: params.text,
          files: [file],
        });
        return { shared: true, method: 'file' };
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return { shared: false, method: 'file' };
    }
  }

  // 2. Try native text share
  if (nav.share) {
    try {
      await nav.share({ title: params.title, text: params.text });
      return { shared: true, method: 'text' };
    } catch (err: any) {
      if (err?.name === 'AbortError') return { shared: false, method: 'text' };
    }
  }

  // 3. Fallback: download file or copy text
  if (params.filename && params.content) {
    const blob = new Blob([params.content], { type: params.mimeType || 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = params.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { shared: true, method: 'download' };
  }

  try {
    await navigator.clipboard.writeText(params.text);
  } catch {
    // ignore
  }
  return { shared: true, method: 'clipboard' };
}

/**
 * Builds a clean WhatsApp-ready text summary of the current question paper.
 */
export function buildPaperShareText(paper: ExamPaper): string {
  const totalQs = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);
  const lines = [
    `*${paper.meta.schoolName}*`,
    `*${paper.meta.examName}*${paper.meta.setCode ? ` (SET - ${paper.meta.setCode})` : ''}`,
    `Class: ${paper.meta.className} | Subject: ${paper.meta.subject}`,
    `Max Marks: ${paper.meta.maxMarks} | Time: ${paper.meta.time} | Questions: ${totalQs}`,
    `────────────────────`,
  ];

  let qNo = 1;
  paper.sections.forEach((sec) => {
    lines.push(`\n*${sec.title}*`);
    sec.questions.forEach((q) => {
      lines.push(`Q${qNo}. ${q.text} [${q.marks}]`);
      if (q.type === 'mcq' && q.options?.length) {
        lines.push(
          q.options.map((opt, idx) => `(${String.fromCharCode(97 + idx)}) ${opt}`).join('   ')
        );
      }
      qNo += 1;
    });
  });

  return lines.join('\n');
}

/**
 * 1. Printable Monochrome A4 OMR Bubble Sheet Generator
 */
export function generateOmrSheetHtml(
  paper: ExamPaper,
  opts: {
    questionCount: number;
    optionCount: 4 | 5;
    showRollGrid: boolean;
  }
): string {
  const isHi = paper.meta.language === 'hi';
  const count = Math.max(5, Math.min(100, opts.questionCount));
  const letters = opts.optionCount === 5 ? ['A', 'B', 'C', 'D', 'E'] : ['A', 'B', 'C', 'D'];
  const cols = count <= 20 ? 2 : count <= 45 ? 3 : 4;
  const perCol = Math.ceil(count / cols);

  const columnsHtml = Array.from({ length: cols }, (_, cIdx) => {
    const start = cIdx * perCol + 1;
    const end = Math.min(count, (cIdx + 1) * perCol);
    if (start > count) return '';
    const rows = Array.from({ length: end - start + 1 }, (__, rIdx) => {
      const qNum = start + rIdx;
      const bubbles = letters
        .map((l) => `<span class="bubble">${l}</span>`)
        .join('');
      return `<div class="omr-row"><span class="q-num">${String(qNum).padStart(2, '0')}</span><div class="bubbles">${bubbles}</div></div>`;
    }).join('');
    return `<div class="omr-col">${rows}</div>`;
  }).join('');

  const rollGridHtml = opts.showRollGrid
    ? `<div class="roll-box">
        <div class="roll-title">${isHi ? 'अनुक्रमांक (ROLL NUMBER)' : 'ROLL NUMBER (Darken Bubbles)'}</div>
        <div class="roll-digits">
          ${Array.from({ length: 6 }, () => `<span class="digit-cell"></span>`).join('')}
        </div>
        <div class="roll-grid">
          ${Array.from({ length: 6 }, () => {
            const nums = Array.from({ length: 10 }, (_, d) => `<span class="mini-b">${d}</span>`).join('');
            return `<div class="roll-col">${nums}</div>`;
          }).join('')}
        </div>
      </div>`
    : '';

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>OMR Sheet - ${esc(paper.meta.subject)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: 0; padding: 0; }
  .sheet { border: 2px solid #000; padding: 12px 14px; min-height: 274mm; display: flex; flex-direction: column; }
  .header { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 8px; margin-bottom: 10px; }
  .school { font-size: 15pt; font-weight: 900; text-transform: uppercase; letter-spacing: 0.4px; }
  .sub { font-size: 9.5pt; font-weight: 700; margin-top: 2px; }
  .badge { display: inline-block; margin-top: 5px; padding: 2px 12px; border: 1.5px solid #000; font-size: 9.5pt; font-weight: 900; letter-spacing: 1px; }
  .top-grid { display: flex; gap: 12px; margin-bottom: 12px; align-items: stretch; }
  .info-box { flex: 1; border: 1.2px solid #000; padding: 8px 10px; font-size: 9pt; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; }
  .field-row { display: flex; gap: 8px; align-items: baseline; }
  .field-label { font-weight: 800; white-space: nowrap; }
  .field-line { flex: 1; border-bottom: 1px solid #000; height: 14px; }
  .instr { font-size: 7.5pt; border-top: 1px dashed #000; padding-top: 5px; line-height: 1.35; }
  .roll-box { width: 145px; border: 1.2px solid #000; padding: 6px; text-align: center; }
  .roll-title { font-size: 7pt; font-weight: 900; margin-bottom: 4px; }
  .roll-digits { display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px; margin-bottom: 5px; }
  .digit-cell { height: 18px; border: 1px solid #000; display: block; }
  .roll-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px; }
  .roll-col { display: flex; flex-direction: column; align-items: center; gap: 2.5px; }
  .mini-b { width: 13px; height: 13px; border: 1px solid #000; border-radius: 50%; font-size: 6.5pt; font-weight: 700; display: flex; align-items: center; justify-content: center; }
  .omr-grid { display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 10px; flex: 1; align-content: start; }
  .omr-col { border: 1.2px solid #000; padding: 6px 8px; }
  .omr-row { display: flex; align-items: center; justify-content: space-between; padding: 3.5px 0; border-bottom: 0.5px dotted #888; }
  .omr-row:last-child { border-bottom: none; }
  .q-num { font-size: 8.5pt; font-weight: 800; width: 22px; }
  .bubbles { display: flex; gap: 6px; }
  .bubble { width: 17px; height: 17px; border: 1.2px solid #000; border-radius: 50%; font-size: 7.5pt; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
  .footer { margin-top: 12px; padding-top: 8px; border-top: 1.5px solid #000; display: flex; justify-content: space-between; font-size: 8.5pt; font-weight: 800; }
</style></head><body>
<div class="sheet">
  <div class="header">
    <div class="school">${esc(paper.meta.schoolName)}</div>
    ${paper.meta.address ? `<div class="sub">${esc(paper.meta.address)}</div>` : ''}
    <div class="sub">${esc(paper.meta.examName)} | ${esc(paper.meta.className)} | ${esc(paper.meta.subject)}${paper.meta.setCode ? ` | SET - ${esc(paper.meta.setCode)}` : ''}</div>
    <div class="badge">${isHi ? 'ओ.एम.आर. उत्तर पत्रक (OMR ANSWER SHEET)' : 'OMR RESPONSE SHEET'}</div>
  </div>

  <div class="top-grid">
    <div class="info-box">
      <div class="field-row"><span class="field-label">${isHi ? 'छात्र का नाम:' : 'Student Name:'}</span><span class="field-line"></span></div>
      <div class="field-row">
        <span class="field-label">${isHi ? 'कक्षा/वर्ग:' : 'Class / Sec:'}</span><span class="field-line"></span>
        <span class="field-label">${isHi ? 'दिनांक:' : 'Date:'}</span><span class="field-line"></span>
      </div>
      <div class="field-row">
        <span class="field-label">${isHi ? 'सेट कोड:' : 'Paper Set:'}</span>
        <span style="display:inline-flex;gap:8px;margin-left:4px;">
          <span class="bubble">A</span><span class="bubble">B</span><span class="bubble">C</span><span class="bubble">D</span>
        </span>
      </div>
      <div class="instr">
        <b>${isHi ? 'निर्देश:' : 'Instructions:'}</b>
        ${isHi
          ? 'केवल काले या नीले बॉल पेन से गोले को पूरा भरें। एक प्रश्न के लिए केवल एक ही गोला भरें। कांट-छांट या व्हाइटनर का प्रयोग वर्जित है।'
          : 'Use Black/Blue ballpoint pen only. Darken the circle completely ●. Do not mark more than one circle per question. Rough work is not allowed on OMR.'}
      </div>
    </div>
    ${rollGridHtml}
  </div>

  <div class="omr-grid">${columnsHtml}</div>

  <div class="footer">
    <span>${isHi ? 'परीक्षार्थी हस्ताक्षर: _______________' : 'Candidate Sign: _______________'}</span>
    <span>${isHi ? 'प्राप्तांक: _____ / ' + count : 'Marks Obt.: _____ / ' + count}</span>
    <span>${isHi ? 'कक्ष निरीक्षक: _______________' : 'Invigilator Sign: _______________'}</span>
  </div>
</div>
</body></html>`;
}

/**
 * 2. Printable Monochrome A4 Exam Attendance & Marks Register Generator
 */
export function generateAttendanceRegisterHtml(
  paper: ExamPaper,
  opts: {
    rowCount: number;
    roomNo: string;
    examDate: string;
    includeMarksCol: boolean;
  }
): string {
  const isHi = paper.meta.language === 'hi';
  const rows = Array.from({ length: opts.rowCount }, (_, idx) => {
    return `<tr>
      <td class="c">${idx + 1}</td>
      <td></td>
      <td></td>
      <td></td>
      <td></td>
      ${opts.includeMarksCol ? '<td></td>' : ''}
    </tr>`;
  }).join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Exam Attendance Register</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Times New Roman', Georgia, serif; color: #000; margin: 0; }
  .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
  .school { font-size: 15pt; font-weight: 900; text-transform: uppercase; }
  .title { font-size: 11pt; font-weight: 800; margin-top: 2px; text-decoration: underline; }
  .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 12px; font-size: 9.5pt; margin-bottom: 8px; border: 1px solid #000; padding: 6px 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th, td { border: 1px solid #000; padding: ${opts.rowCount > 35 ? '3px 5px' : '4.5px 6px'}; }
  th { background: #efefef; font-weight: 800; text-align: center; }
  td { height: ${opts.rowCount > 35 ? '17px' : '21px'}; }
  .c { text-align: center; font-weight: 700; width: 32px; }
  .summary { margin-top: 10px; display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: 700; border: 1px solid #000; padding: 6px 10px; }
  .signs { margin-top: 22px; display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: 800; }
</style></head><body>
  <div class="header">
    <div class="school">${esc(paper.meta.schoolName)}</div>
    ${paper.meta.address ? `<div style="font-size:9pt;">${esc(paper.meta.address)}</div>` : ''}
    <div class="title">${isHi ? 'परीक्षा उपस्थिति एवं अंक पंजिका' : 'EXAMINATION ATTENDANCE & MARKS REGISTER'}</div>
  </div>
  <div class="meta">
    <div><b>${isHi ? 'परीक्षा:' : 'Exam:'}</b> ${esc(paper.meta.examName)}</div>
    <div><b>${isHi ? 'कक्षा:' : 'Class:'}</b> ${esc(paper.meta.className)}</div>
    <div><b>${isHi ? 'विषय:' : 'Subject:'}</b> ${esc(paper.meta.subject)}</div>
    <div><b>${isHi ? 'दिनांक:' : 'Date:'}</b> ${esc(opts.examDate || '____/____/2026')}</div>
    <div><b>${isHi ? 'कक्ष सं.:' : 'Room No.:'}</b> ${esc(opts.roomNo || '________')}</div>
    <div><b>${isHi ? 'पूर्णांक:' : 'Max Marks:'}</b> ${paper.meta.maxMarks}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:32px;">${isHi ? 'क्र.' : 'S.No'}</th>
        <th style="width:74px;">${isHi ? 'अनुक्रमांक' : 'Roll No.'}</th>
        <th>${isHi ? 'छात्र / छात्रा का नाम' : 'Student Name'}</th>
        <th style="width:88px;">${isHi ? 'उत्तर पुस्तिका सं.' : 'Sheet No.'}</th>
        <th style="width:92px;">${isHi ? 'हस्ताक्षर' : 'Signature'}</th>
        ${opts.includeMarksCol ? `<th style="width:62px;">${isHi ? 'प्राप्तांक' : 'Marks'}</th>` : ''}
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="summary">
    <span>${isHi ? 'कुल पंजीकृत:' : 'Total Registered:'} ______</span>
    <span>${isHi ? 'उपस्थित:' : 'Present:'} ______</span>
    <span>${isHi ? 'अनुपस्थित:' : 'Absent:'} ______</span>
  </div>
  <div class="signs">
    <span>${isHi ? 'कक्ष निरीक्षक हस्ताक्षर' : 'Invigilator Signature'}</span>
    <span>${isHi ? 'परीक्षा प्रभारी' : 'Exam Controller'}</span>
    <span>${isHi ? 'प्रधानाचार्य हस्ताक्षर' : 'Principal Signature'}</span>
  </div>
</body></html>`;
}

export interface DateSheetRow {
  id: string;
  date: string;
  day: string;
  subjects: string[]; // aligned with classColumns
}

export interface DateSheetConfig {
  schoolName: string;
  address: string;
  examTitle: string;
  shiftTime: string;
  classColumns: string[];
  rows: DateSheetRow[];
  notes: string;
}

/**
 * 3. Printable Monochrome A4 Exam Date Sheet / Timetable Generator
 */
export function generateDateSheetHtml(cfg: DateSheetConfig): string {
  const thCols = cfg.classColumns.map((c) => `<th>${esc(c)}</th>`).join('');
  const bodyRows = cfg.rows
    .map(
      (r) => `<tr>
        <td class="date-cell"><b>${esc(r.date)}</b><br/><span style="font-size:8pt;">${esc(r.day)}</span></td>
        ${cfg.classColumns
          .map((_, idx) => `<td class="subj-cell">${esc(r.subjects[idx] || '—')}</td>`)
          .join('')}
      </tr>`
    )
    .join('');

  const noteLines = cfg.notes
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<li>${esc(l)}</li>`)
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Exam Date Sheet - ${esc(cfg.examTitle)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Times New Roman', Georgia, serif; color: #000; margin: 0; }
  .frame { border: 2px double #000; padding: 14px 18px; min-height: 188mm; display: flex; flex-direction: column; }
  .header { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 8px; margin-bottom: 10px; }
  .school { font-size: 18pt; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; }
  .addr { font-size: 10pt; margin-top: 2px; }
  .exam { display: inline-block; margin-top: 6px; padding: 3px 16px; border: 1.5px solid #000; font-size: 12pt; font-weight: 900; text-transform: uppercase; }
  .time { font-size: 10pt; font-weight: 700; margin-top: 5px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10pt; }
  th, td { border: 1.2px solid #000; padding: 7px 6px; text-align: center; }
  th { background: #efefef; font-weight: 900; }
  .date-cell { width: 115px; background: #fafafa; }
  .subj-cell { font-weight: 700; }
  .notes { margin-top: 12px; font-size: 9pt; }
  .notes ul { margin: 4px 0 0 18px; padding: 0; line-height: 1.45; }
  .footer { margin-top: auto; padding-top: 26px; display: flex; justify-content: space-between; font-size: 10pt; font-weight: 800; }
</style></head><body>
<div class="frame">
  <div class="header">
    <div class="school">${esc(cfg.schoolName)}</div>
    ${cfg.address ? `<div class="addr">${esc(cfg.address)}</div>` : ''}
    <div class="exam">${esc(cfg.examTitle)} — DATE SHEET</div>
    <div class="time">Exam Timing: ${esc(cfg.shiftTime)}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Date &amp; Day</th>
        ${thCols}
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>

  ${noteLines ? `<div class="notes"><b>Important Instructions:</b><ul>${noteLines}</ul></div>` : ''}

  <div class="footer">
    <span>Exam Controller</span>
    <span>Principal Signature &amp; Stamp</span>
  </div>
</div>
</body></html>`;
}

export function buildDateSheetWhatsAppText(cfg: DateSheetConfig): string {
  const lines = [
    `*${cfg.schoolName}*`,
    `*${cfg.examTitle} — EXAM DATE SHEET*`,
    `Timing: ${cfg.shiftTime}`,
    `────────────────────`,
  ];
  cfg.rows.forEach((r) => {
    const items = cfg.classColumns
      .map((cls, i) => (r.subjects[i]?.trim() ? `${cls}: ${r.subjects[i].trim()}` : null))
      .filter(Boolean)
      .join(' | ');
    lines.push(`*${r.date} (${r.day})*: ${items || 'Holiday'}`);
  });
  if (cfg.notes.trim()) {
    lines.push(`\n*Note:* ${cfg.notes.trim()}`);
  }
  return lines.join('\n');
}
