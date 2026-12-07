import { Capacitor, registerPlugin } from '@capacitor/core';
import { toCanvas } from 'html-to-image';
import jsPDF from 'jspdf';

interface NativePrintPlugin {
  savePdfToDownloads(options: {
    fileName: string;
    base64Data: string;
  }): Promise<{ savedPath: string }>;
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint');

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

async function finalizePdf(pdf: jsPDF, rawName: string): Promise<{ savedPath: string }> {
  const safeName =
    rawName.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() ||
    'AltumPaper_Exam';
  const fileName = `${safeName}.pdf`;

  if (!Capacitor.isNativePlatform()) {
    pdf.save(fileName);
    return { savedPath: fileName };
  }

  const dataUri = pdf.output('datauristring');
  const base64Data = dataUri.split(',')[1];
  const res = await NativePrint.savePdfToDownloads({ fileName, base64Data });
  return { savedPath: res.savedPath || `Downloads/${fileName}` };
}

/**
 * Captures an array of discrete A4 page DOM nodes (794x1123px each)
 * and writes each one as an exact 1:1 A4 page in the exported PDF.
 */
export async function exportPagesToPDF(
  pageElements: HTMLElement[],
  rawName: string,
  onProgress?: (current: number, total: number) => void
): Promise<{ savedPath: string }> {
  if (!pageElements || pageElements.length === 0) {
    throw new Error('No A4 pages found to export.');
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  await new Promise((r) => requestAnimationFrame(() => r(null)));

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Use 2.0x pixel ratio for multi-page papers to stay crisp (~192 DPI) without Android OOM
  const pixelRatio = pageElements.length > 4 ? 2.0 : 2.3;

  for (let i = 0; i < pageElements.length; i++) {
    onProgress?.(i + 1, pageElements.length);
    const el = pageElements[i];

    const canvas = await toCanvas(el, {
      width: A4_WIDTH_PX,
      height: A4_HEIGHT_PX,
      pixelRatio,
      backgroundColor: '#ffffff',
      skipAutoScale: true,
      filter: (node) => {
        if (node instanceof HTMLElement && node.classList.contains('no-print')) {
          return false;
        }
        return true;
      },
      style: {
        transform: 'none',
        margin: '0',
        boxShadow: 'none',
        borderRadius: '0',
      },
    });

    const imgData = canvas.toDataURL('image/png');
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  }

  return finalizePdf(pdf, rawName);
}

/**
 * Single-element exporter (used by Standalone OMR Studio).
 */
export async function exportSheetToPDF(
  sheetElement: HTMLElement,
  rawName: string
): Promise<{ savedPath: string }> {
  return exportPagesToPDF([sheetElement], rawName);
}

/**
 * Renders any standalone HTML document (Study Notes, Marking Scheme, etc.)
 * into a crisp, paginated A4 PDF and saves it directly to Downloads (Android)
 * or triggers a browser download (Web).
 */
export async function exportHtmlToPDF(
  htmlDoc: string,
  rawName: string
): Promise<{ savedPath: string }> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const styleMatches = Array.from(htmlDoc.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi))
    .map((m) => m[1])
    .join('\n');
  const bodyMatch = htmlDoc.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : htmlDoc;

  const scopeId = 'altum-html-pdf-stage';
  const scopedCss = styleMatches
    .replace(/@page\s*\{[^}]*\}/gi, '')
    .replace(/\bbody\b/g, `#${scopeId}`)
    .replace(/\bhtml\b/g, `#${scopeId}`);

  const styleEl = document.createElement('style');
  styleEl.textContent = `#${scopeId} { box-sizing: border-box; width: ${A4_WIDTH_PX}px; min-height: ${A4_HEIGHT_PX}px; }\n${scopedCss}`;
  document.head.appendChild(styleEl);

  const stage = document.createElement('div');
  stage.id = scopeId;
  stage.style.position = 'fixed';
  stage.style.left = '-10000px';
  stage.style.top = '0';
  stage.style.width = `${A4_WIDTH_PX}px`;
  stage.style.background = '#ffffff';
  stage.style.zIndex = '-1';
  stage.innerHTML = bodyHtml;
  document.body.appendChild(stage);

  try {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const totalH = Math.max(A4_HEIGHT_PX, stage.scrollHeight);
    const pixelRatio = totalH > A4_HEIGHT_PX * 4 ? 1.7 : 2.0;

    const fullCanvas = await toCanvas(stage, {
      width: A4_WIDTH_PX,
      height: totalH,
      pixelRatio,
      backgroundColor: '#ffffff',
      skipAutoScale: true,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageSlicePx = Math.round(A4_HEIGHT_PX * pixelRatio);
    const totalPages = Math.max(1, Math.ceil(fullCanvas.height / pageSlicePx));

    for (let p = 0; p < totalPages; p++) {
      const sy = p * pageSlicePx;
      const sh = Math.min(pageSlicePx, fullCanvas.height - sy);

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = fullCanvas.width;
      pageCanvas.height = pageSlicePx;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(fullCanvas, 0, sy, fullCanvas.width, sh, 0, 0, fullCanvas.width, sh);
      }

      const imgData = pageCanvas.toDataURL('image/png');
      if (p > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    }

    return await finalizePdf(pdf, rawName);
  } finally {
    stage.remove();
    styleEl.remove();
  }
}
