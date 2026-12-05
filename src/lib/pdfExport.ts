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
