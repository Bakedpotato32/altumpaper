import { INSTRUCTION_PRESETS } from './presets';
import type { ExamPaper, Language } from './types';

export interface SchoolPresetProfile {
  id: string;
  schoolName: string;
  address: string;
  language: Language;
  badge: string;
}

export const QUICK_SCHOOL_PROFILES: SchoolPresetProfile[] = [
  {
    id: 'winners-academy',
    schoolName: "Winner's Academy",
    address: 'Mahuli, Sant Kabir Nagar',
    language: 'en',
    badge: 'English Medium',
  },
  {
    id: 'sant-kabir-hs',
    schoolName: 'Sant Kabir HS School',
    address: 'Mahuli, Sant Kabir Nagar',
    language: 'hi',
    badge: 'Hindi Medium',
  },
];

/**
 * 1-Tap Switch School & Clone: duplicates the active paper with a new ID,
 * swapped school metadata, and matching language instructions.
 */
export function clonePaperForSchool(
  basePaper: ExamPaper,
  target: {
    schoolName: string;
    address: string;
    language: Language;
    examName?: string;
    resetSetCode?: boolean;
  }
): ExamPaper {
  const cloned: ExamPaper = JSON.parse(JSON.stringify(basePaper));
  cloned.id = `paper-clone-${Date.now()}`;
  cloned.updatedAt = Date.now();
  cloned.meta = {
    ...cloned.meta,
    schoolName: target.schoolName.trim() || cloned.meta.schoolName,
    address: target.address.trim(),
    language: target.language,
    examName: target.examName?.trim() || cloned.meta.examName,
    setCode: target.resetSetCode ? '' : cloned.meta.setCode,
    instructions:
      target.language === 'hi'
        ? [...INSTRUCTION_PRESETS.hi]
        : [...INSTRUCTION_PRESETS.en],
  };
  return cloned;
}

// ===== EXAM SEASON CHECKLIST STORAGE =====
export type ChecklistStatus = 'draft' | 'ready' | 'printed';

export interface ExamChecklistItem {
  id: string;
  className: string;
  subject: string;
  status: ChecklistStatus;
  notes?: string;
}

export interface ExamSeasonTracker {
  termName: string;
  items: ExamChecklistItem[];
}

const CHECKLIST_STORAGE_KEY = 'altumpaper_exam_season_v1';

export function loadExamSeasonTracker(): ExamSeasonTracker {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.termName === 'string' && Array.isArray(parsed.items)) {
        return parsed as ExamSeasonTracker;
      }
    }
  } catch {
    // ignore
  }
  return {
    termName: 'Half-Yearly Exam 2026',
    items: [
      { id: 'chk-1', className: 'Class 7', subject: 'Science', status: 'draft' },
      { id: 'chk-2', className: 'Class 10', subject: 'IT 402', status: 'draft' },
      { id: 'chk-3', className: 'Class 10', subject: 'Science', status: 'draft' },
    ],
  };
}

export function saveExamSeasonTracker(tracker: ExamSeasonTracker): void {
  try {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(tracker));
  } catch {
    // ignore quota error
  }
}

// ===== VAULT STORAGE METER & B&W DIAGRAM OPTIMIZER =====
export interface StorageBreakdown {
  totalBytes: number;
  limitBytes: number;
  usedPct: number;
  keyCount: number;
  diagramCount: number;
  topKeys: { key: string; bytes: number }[];
}

const ESTIMATED_LIMIT_BYTES = 5 * 1024 * 1024; // ~5 MB standard WebView localStorage quota

export function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function measureStorageHealth(): StorageBreakdown {
  let totalBytes = 0;
  let diagramCount = 0;
  const entries: { key: string; bytes: number }[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const val = localStorage.getItem(key) || '';
    const bytes = (key.length + val.length) * 2; // UTF-16
    totalBytes += bytes;
    entries.push({ key, bytes });

    const matches = val.match(/data:image\/(png|jpeg|jpg|webp);base64,/g);
    if (matches) diagramCount += matches.length;
  }

  entries.sort((a, b) => b.bytes - a.bytes);
  const usedPct = Math.min(100, Math.round((totalBytes / ESTIMATED_LIMIT_BYTES) * 100));

  return {
    totalBytes,
    limitBytes: ESTIMATED_LIMIT_BYTES,
    usedPct,
    keyCount: entries.length,
    diagramCount,
    topKeys: entries.slice(0, 5),
  };
}

function compressDataUrlToBwJpeg(dataUrl: string, maxWidth = 560): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Convert to crisp high-contrast grayscale for monochrome A4 printing
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
          const crisp = lum > 205 ? 255 : lum < 70 ? 0 : lum;
          d[i] = crisp;
          d[i + 1] = crisp;
          d[i + 2] = crisp;
        }
        ctx.putImageData(imgData, 0, 0);

        const nextUrl = canvas.toDataURL('image/jpeg', 0.68);
        resolve(nextUrl.length < dataUrl.length ? nextUrl : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function optimizeObjectImages(obj: any): Promise<{ changed: boolean; count: number }> {
  let changed = false;
  let count = 0;

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      const sub = await optimizeObjectImages(obj[i]);
      if (sub.changed) changed = true;
      count += sub.count;
    }
    return { changed, count };
  }

  if (obj && typeof obj === 'object') {
    const keys = Object.keys(obj);
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === 'string' && v.startsWith('data:image/') && v.length > 18000) {
        const compressed = await compressDataUrlToBwJpeg(v);
        if (compressed !== v) {
          obj[k] = compressed;
          changed = true;
          count += 1;
        }
      } else if (v && typeof v === 'object') {
        const sub = await optimizeObjectImages(v);
        if (sub.changed) changed = true;
        count += sub.count;
      }
    }
  }

  return { changed, count };
}

/**
 * Re-compresses all large embedded diagrams in localStorage to crisp monochrome JPEG.
 */
export async function optimizeAllStoredDiagrams(): Promise<{
  optimizedCount: number;
  bytesSaved: number;
}> {
  const before = measureStorageHealth().totalBytes;
  let optimizedCount = 0;

  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) keys.push(k);
  }

  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (!raw || !raw.includes('data:image/')) continue;
    try {
      const parsed = JSON.parse(raw);
      const res = await optimizeObjectImages(parsed);
      if (res.changed) {
        localStorage.setItem(key, JSON.stringify(parsed));
        optimizedCount += res.count;
      }
    } catch {
      // Skip non-JSON values
    }
  }

  const after = measureStorageHealth().totalBytes;
  return {
    optimizedCount,
    bytesSaved: Math.max(0, before - after),
  };
}
