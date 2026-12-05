import { Capacitor, registerPlugin } from '@capacitor/core';
import { ASSERTION_OPTIONS_EN, ASSERTION_OPTIONS_HI } from './presets';
import { ExamPaper } from './types';

interface NativePrintPlugin {
  saveHtmlToDownloads(options: {
    fileName: string;
    htmlContent: string;
  }): Promise<{ savedPath: string }>;
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint');

interface QuizItem {
  num: number;
  prompt: string;
  subText?: string;
  options: string[];
  correctIdx: number;
  answerNote: string;
  diagram?: string;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function detectCorrectIndex(answer: string | undefined, options: string[]): number {
  if (!answer || !answer.trim()) return -1;
  const clean = answer.trim();
  const letterMatch = clean.match(/^[(\[]?([a-dA-D])[)\].:\s]/);
  if (letterMatch) {
    const idx = letterMatch[1].toLowerCase().charCodeAt(0) - 97;
    if (idx >= 0 && idx < options.length) return idx;
  }
  const lower = clean.toLowerCase();
  if (lower === 'true') return 0;
  if (lower === 'false') return 1;
  return options.findIndex(
    (opt) => lower.includes(opt.trim().toLowerCase()) && opt.trim().length > 0
  );
}

export function extractQuizItems(paper: ExamPaper): QuizItem[] {
  const isHi = paper.meta.language === 'hi';
  const items: QuizItem[] = [];
  let qNum = 0;

  paper.sections.forEach((sec) => {
    sec.questions.forEach((q) => {
      qNum += 1;
      if (q.type === 'mcq' && q.options && q.options.length >= 2) {
        items.push({
          num: qNum,
          prompt: q.text,
          options: q.options,
          correctIdx: detectCorrectIndex(q.answer, q.options),
          answerNote: q.answer || '',
          diagram: q.diagram,
        });
      } else if (q.type === 'assertion') {
        const opts =
          q.options && q.options.length > 0
            ? q.options
            : isHi
            ? ASSERTION_OPTIONS_HI
            : ASSERTION_OPTIONS_EN;
        const sub = `${isHi ? 'अभिकथन (A)' : 'Assertion (A)'}: ${q.assertionText || ''}\n${
          isHi ? 'कारण (R)' : 'Reason (R)'
        }: ${q.reasonText || ''}`;
        items.push({
          num: qNum,
          prompt: q.text || (isHi ? 'सही विकल्प चुनें:' : 'Choose the correct option:'),
          subText: sub,
          options: opts,
          correctIdx: detectCorrectIndex(q.answer, opts),
          answerNote: q.answer || '',
          diagram: q.diagram,
        });
      } else if (q.type === 'tf') {
        const opts = isHi ? ['सत्य (True)', 'असत्य (False)'] : ['True', 'False'];
        items.push({
          num: qNum,
          prompt: q.text,
          options: opts,
          correctIdx: detectCorrectIndex(q.answer, ['True', 'False']),
          answerNote: q.answer || '',
          diagram: q.diagram,
        });
      }
    });
  });

  return items;
}

export async function exportProjectorQuizHTML(
  paper: ExamPaper
): Promise<{ savedPath: string; count: number }> {
  const items = extractQuizItems(paper);
  if (items.length === 0) {
    throw new Error('No MCQ, Assertion–Reason, or True/False questions found in this paper.');
  }

  const rawName = `${paper.meta.className}_${paper.meta.subject}_${paper.meta.examName}_Quiz`;
  const safeName =
    rawName.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() || 'AltumPaper_Quiz';
  const fileName = `${safeName}.html`;

  const quizDataJson = JSON.stringify(items).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(paper.meta.className)} ${escapeHtml(paper.meta.subject)} — Interactive Quiz</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
    body {
      min-height: 100vh;
      color: #0f172a;
      background:
        radial-gradient(60% 50% at 10% 10%, rgba(16,185,129,.22), transparent 70%),
        radial-gradient(60% 50% at 90% 12%, rgba(14,165,233,.22), transparent 70%),
        radial-gradient(60% 50% at 85% 88%, rgba(236,72,153,.16), transparent 70%),
        radial-gradient(55% 45% at 12% 88%, rgba(245,158,11,.18), transparent 70%),
        #f5faff;
      padding: 20px 14px 40px;
      display: flex;
      justify-content: center;
    }
    .wrap { width: 100%; max-width: 820px; display: flex; flex-direction: column; gap: 16px; }
    .glass {
      background: rgba(255,255,255,.86);
      backdrop-filter: blur(18px);
      border: 1.5px solid rgba(255,255,255,.98);
      border-radius: 28px;
      box-shadow: 0 14px 36px -14px rgba(15,23,42,.12);
      padding: 20px 22px;
    }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .school { font-size: 13px; font-weight: 800; color: #0284c7; text-transform: uppercase; letter-spacing: .04em; }
    .title { font-size: clamp(20px, 3.2vw, 28px); font-weight: 900; color: #0f172a; margin-top: 2px; }
    .pill {
      padding: 8px 16px; border-radius: 999px; font-weight: 800; font-size: 14px;
      background: #0f172a; color: #fff;
    }
    .progress { height: 8px; border-radius: 999px; background: rgba(148,163,184,.25); overflow: hidden; margin-top: 12px; }
    .bar { height: 100%; width: 0%; background: linear-gradient(90deg,#10b981,#0ea5e9,#ec4899); transition: width .3s ease; }
    .q-num { display: inline-block; padding: 5px 12px; border-radius: 999px; background: #e0f2fe; color: #0369a1; font-weight: 800; font-size: 13px; margin-bottom: 10px; }
    .q-text { font-size: clamp(20px, 3vw, 26px); font-weight: 800; line-height: 1.4; }
    .q-sub { margin-top: 10px; padding: 12px 14px; border-radius: 16px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: clamp(16px, 2.3vw, 20px); white-space: pre-line; line-height: 1.45; }
    .q-img { max-width: 100%; max-height: 240px; object-fit: contain; display: block; margin: 14px auto; border: 1px solid #cbd5e1; border-radius: 12px; background: #fff; padding: 6px; }
    .opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 18px; }
    .opt {
      text-align: left; border: 2px solid #e2e8f0; background: #fff; border-radius: 20px;
      padding: 15px 18px; font-size: clamp(16px, 2.3vw, 20px); font-weight: 700; cursor: pointer;
      display: flex; gap: 10px; align-items: flex-start; transition: transform .18s ease, border-color .2s ease, background .2s ease;
    }
    .opt:active { transform: scale(.97); }
    .opt:hover { border-color: #38bdf8; }
    .opt.correct { background: #dcfce7; border-color: #10b981; color: #065f46; }
    .opt.wrong { background: #ffe4e6; border-color: #f43f5e; color: #9f1239; }
    .ans-note { margin-top: 14px; padding: 12px 16px; border-radius: 16px; background: #ecfdf5; border: 1.5px solid #a7f3d0; font-size: 15px; font-weight: 700; color: #065f46; display: none; }
    .controls { display: flex; justify-content: space-between; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
    .btn {
      border: none; border-radius: 18px; padding: 13px 20px; font-size: 15px; font-weight: 800; cursor: pointer;
      transition: transform .18s ease;
    }
    .btn:active { transform: scale(.95); }
    .btn-dark { background: #0f172a; color: #fff; }
    .btn-grad { background: linear-gradient(90deg,#10b981,#0ea5e9); color: #fff; }
    .btn-soft { background: #fff; color: #334155; border: 1.5px solid #cbd5e1; }
    .footer { text-align: center; font-size: 12px; font-weight: 700; color: #64748b; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="glass">
      <div class="top">
        <div>
          <div class="school">${escapeHtml(paper.meta.schoolName)}</div>
          <div class="title">${escapeHtml(paper.meta.className)} • ${escapeHtml(paper.meta.subject)} (${escapeHtml(paper.meta.examName)})</div>
        </div>
        <div class="pill" id="scorePill">Score: 0 / ${items.length}</div>
      </div>
      <div class="progress"><div class="bar" id="progBar"></div></div>
    </div>

    <div class="glass" id="quizCard">
      <div class="q-num" id="qBadge">Question 1 of ${items.length}</div>
      <div class="q-text" id="qText"></div>
      <div class="q-sub" id="qSub" style="display:none"></div>
      <img class="q-img" id="qImg" style="display:none" alt="Diagram" />
      <div class="opts" id="optsBox"></div>
      <div class="ans-note" id="ansNote"></div>

      <div class="controls">
        <button class="btn btn-soft" onclick="prevQ()">← Prev</button>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-soft" onclick="revealAns()">Reveal Answer</button>
          <button class="btn btn-grad" id="nextBtn" onclick="nextQ()">Next →</button>
        </div>
      </div>
    </div>

    <div class="footer">
      made by karan with love ♥ • a product of Altumcore Corp. (AltumPaper Classroom Quiz)
    </div>
  </div>

  <script>
    const ITEMS = ${quizDataJson};
    let idx = 0;
    const picked = {};

    function computeScore() {
      let s = 0;
      ITEMS.forEach((it, i) => {
        if (picked[i] !== undefined && picked[i] === it.correctIdx) s++;
      });
      document.getElementById('scorePill').textContent = 'Score: ' + s + ' / ' + ITEMS.length;
    }

    function render() {
      const it = ITEMS[idx];
      document.getElementById('qBadge').textContent = 'Question ' + (idx + 1) + ' of ' + ITEMS.length + ' (Paper Q' + it.num + ')';
      document.getElementById('qText').textContent = it.prompt;
      document.getElementById('progBar').style.width = (((idx + 1) / ITEMS.length) * 100) + '%';

      const subEl = document.getElementById('qSub');
      if (it.subText) { subEl.style.display = 'block'; subEl.textContent = it.subText; }
      else { subEl.style.display = 'none'; }

      const imgEl = document.getElementById('qImg');
      if (it.diagram) { imgEl.style.display = 'block'; imgEl.src = it.diagram; }
      else { imgEl.style.display = 'none'; }

      const box = document.getElementById('optsBox');
      box.innerHTML = '';
      const chosen = picked[idx];

      it.options.forEach((opt, oIdx) => {
        const btn = document.createElement('button');
        btn.className = 'opt';
        btn.innerHTML = '<span>(' + String.fromCharCode(97 + oIdx) + ')</span><span></span>';
        btn.lastChild.textContent = opt;

        if (chosen !== undefined) {
          if (oIdx === it.correctIdx) btn.classList.add('correct');
          else if (oIdx === chosen) btn.classList.add('wrong');
        }

        btn.onclick = () => {
          if (picked[idx] !== undefined) return;
          picked[idx] = oIdx;
          computeScore();
          render();
        };
        box.appendChild(btn);
      });

      const noteEl = document.getElementById('ansNote');
      if (chosen !== undefined && it.answerNote) {
        noteEl.style.display = 'block';
        noteEl.textContent = 'Answer: ' + it.answerNote;
      } else {
        noteEl.style.display = 'none';
      }

      document.getElementById('nextBtn').textContent = idx === ITEMS.length - 1 ? 'Restart Quiz ↻' : 'Next →';
    }

    function revealAns() {
      const it = ITEMS[idx];
      picked[idx] = it.correctIdx >= 0 ? it.correctIdx : -2;
      render();
    }
    function prevQ() { if (idx > 0) { idx--; render(); } }
    function nextQ() {
      if (idx < ITEMS.length - 1) { idx++; render(); }
      else { Object.keys(picked).forEach(k => delete picked[k]); idx = 0; computeScore(); render(); }
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') nextQ();
      if (e.key === 'ArrowLeft') prevQ();
    });

    render();
  </script>
</body>
</html>`;

  if (Capacitor.isNativePlatform()) {
    const res = await NativePrint.saveHtmlToDownloads({
      fileName,
      htmlContent: html,
    });
    return { savedPath: res.savedPath || `Downloads/${fileName}`, count: items.length };
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedPath: fileName, count: items.length };
}
