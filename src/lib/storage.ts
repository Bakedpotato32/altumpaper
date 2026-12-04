import { Capacitor, registerPlugin } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { DEFAULT_SCHOOLS } from './presets';
import { ExamPaper, SchoolPreset } from './types';

const SCHOOLS_KEY = 'altumpaper_schools_v1';
const VAULT_KEY = 'altumpaper_vault_v1';

interface NativePrintPlugin {
  print(options: { jobName: string; landscape?: boolean }): Promise<void>;
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint');

export function loadSchools(): SchoolPreset[] {
  try {
    const raw = localStorage.getItem(SCHOOLS_KEY);
    if (!raw) return DEFAULT_SCHOOLS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SCHOOLS;
  } catch {
    return DEFAULT_SCHOOLS;
  }
}

export function saveSchools(schools: SchoolPreset[]): void {
  try {
    localStorage.setItem(SCHOOLS_KEY, JSON.stringify(schools));
  } catch {
    // ignore storage quota errors
  }
}

export function loadVault(): ExamPaper[] {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePaperToVault(paper: ExamPaper): ExamPaper[] {
  const existing = loadVault().filter((p) => p.id !== paper.id);
  const updated = [{ ...paper, updatedAt: Date.now() }, ...existing].slice(0, 60);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(updated));
  } catch {
    // If localStorage is full (large diagrams), keep newest 20
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(updated.slice(0, 20)));
    } catch {
      // ignore
    }
  }
  return updated;
}

export function deletePaperFromVault(id: string): ExamPaper[] {
  const updated = loadVault().filter((p) => p.id !== id);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Clipboard.write({ string: text });
      return true;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function readFromClipboard(): Promise<string> {
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await Clipboard.read();
      return res.value || '';
    }
    if (navigator.clipboard && navigator.clipboard.readText) {
      return await navigator.clipboard.readText();
    }
    return '';
  } catch {
    return '';
  }
}

export async function triggerPrintPDF(jobName: string, landscape = false): Promise<void> {
  const cleanName = jobName.replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'AltumPaper_Exam';
  if (Capacitor.isNativePlatform()) {
    await NativePrint.print({ jobName: cleanName, landscape });
  } else {
    const oldTitle = document.title;
    document.title = cleanName;
    window.print();
    setTimeout(() => {
      document.title = oldTitle;
    }, 500);
  }
}

export function calculatePaperMarks(paper: ExamPaper): number {
  return paper.sections.reduce(
    (sum, sec) => sum + sec.questions.reduce((qSum, q) => qSum + (Number(q.marks) || 0), 0),
    0
  );
}
