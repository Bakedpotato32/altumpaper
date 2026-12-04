import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Captures the A4 exam sheet at high-DPI (preserving Hindi, KaTeX math,
 * borders, and B&W diagrams) and generates a real binary .pdf file.
 * - Web: triggers an instant .pdf file download.
 * - Android APK: saves the .pdf file and opens the native Share/Open sheet.
 */
export async function exportSheetToPDF(
  sheetElement: HTMLElement,
  rawName: string
): Promise<{ savedPath?: string }> {
  const safeName =
    rawName.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() ||
    'AltumPaper_Exam';
  const fileName = `${safeName}.pdf`;

  // Ensure fonts are fully loaded before rasterizing
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(sheetElement, {
    scale: 2.5,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: 794,
    onclone: (clonedDoc) => {
      // Hide all UI controls & red page-break lines in the clone
      clonedDoc.querySelectorAll('.no-print').forEach((el) => {
        (el as HTMLElement).style.display = 'none';
      });

      // Remove mobile preview scale transform so capture is true 1:1 A4 width
      const printRoot = clonedDoc.getElementById('print-root');
      if (printRoot) {
        printRoot.style.transform = 'none';
        printRoot.style.width = '794px';
        printRoot.style.margin = '0';
      }

      // Clean any active question selection rings
      clonedDoc.querySelectorAll('.q-block').forEach((el) => {
        el.classList.remove('ring-2', 'ring-sky-500', 'bg-sky-50/70');
      });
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

  // If content is within 2% of 1 page height, fit cleanly onto 1 page (no blank trailing page)
  if (canvas.height <= pageHeightPx * 1.02) {
    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const renderedHeightMm = Math.min(
      pageHeightMm,
      (canvas.height * pageWidthMm) / canvas.width
    );
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, renderedHeightMm, undefined, 'FAST');
  } else {
    // Slice cleanly across multiple A4 pages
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

      const sliceData = pageCanvas.toDataURL('image/jpeg', 0.96);
      const sliceHeightMm = (sliceHeight * pageWidthMm) / canvas.width;

      if (pageIndex > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(sliceData, 'JPEG', 0, 0, pageWidthMm, sliceHeightMm, undefined, 'FAST');

      offsetY += sliceHeight;
      pageIndex += 1;
    }
  }

  // Web / Chrome: direct .pdf file download
  if (!Capacitor.isNativePlatform()) {
    pdf.save(fileName);
    return { savedPath: fileName };
  }

  // Android APK: extract base64 PDF bytes
  const dataUri = pdf.output('datauristring');
  const base64Data = dataUri.split(',')[1];

  // 1. Save a permanent copy in Documents/AltumPaper/ (best-effort)
  let savedPath = `Documents/AltumPaper/${fileName}`;
  try {
    await Filesystem.writeFile({
      path: `AltumPaper/${fileName}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
  } catch {
    savedPath = fileName;
  }

  // 2. Write to Cache and immediately open Android Share / Open PDF sheet
  const cacheWrite = await Filesystem.writeFile({
    path: fileName,
    data: base64Data,
    directory: Directory.Cache,
  });

  await Share.share({
    title: fileName,
    text: 'Exam Paper PDF created with AltumPaper',
    files: [cacheWrite.uri],
    dialogTitle: 'Open or Share Exam PDF',
  });

  return { savedPath };
}
