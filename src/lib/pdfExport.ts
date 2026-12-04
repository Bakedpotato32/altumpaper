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

/**
 * Renders the A4 sheet using the browser's own native engine (html-to-image)
 * so tables, borders, Hindi matras, and KaTeX math match the preview 1:1.
 * - Web: downloads the .pdf file directly.
 * - Android APK: saves directly into the phone's Downloads/ folder (no share sheet).
 */
export async function exportSheetToPDF(
  sheetElement: HTMLElement,
  rawName: string
): Promise<{ savedPath: string }> {
  const safeName =
    rawName.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() ||
    'AltumPaper_Exam';
  const fileName = `${safeName}.pdf`;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Wait one frame so any cleared selection rings disappear before capture
  await new Promise((r) => requestAnimationFrame(() => r(null)));

  const sheetWidth = sheetElement.offsetWidth || 794;
  const sheetHeight = sheetElement.scrollHeight || 1123;

  const canvas = await toCanvas(sheetElement, {
    width: sheetWidth,
    height: sheetHeight,
    pixelRatio: 2.5,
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

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const pageHeightPx = Math.floor(canvas.width * (pageHeightMm / pageWidthMm));

  if (canvas.height <= pageHeightPx * 1.02) {
    const imgData = canvas.toDataURL('image/png');
    const renderedHeightMm = Math.min(
      pageHeightMm,
      (canvas.height * pageWidthMm) / canvas.width
    );
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidthMm, renderedHeightMm, undefined, 'FAST');
  } else {
    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const sliceHeight = Math.min(pageHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;

      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight
        );
      }

      const sliceData = pageCanvas.toDataURL('image/png');
      const sliceHeightMm = (sliceHeight * pageWidthMm) / canvas.width;

      if (pageIndex > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(sliceData, 'PNG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST');

      offsetY += sliceHeight;
      pageIndex += 1;
    }
  }

  // Web / Chrome: direct file download
  if (!Capacitor.isNativePlatform()) {
    pdf.save(fileName);
    return { savedPath: fileName };
  }

  // Android APK: silent save straight to Downloads/
  const dataUri = pdf.output('datauristring');
  const base64Data = dataUri.split(',')[1];
  const res = await NativePrint.savePdfToDownloads({ fileName, base64Data });
  return { savedPath: res.savedPath || `Downloads/${fileName}` };
}
