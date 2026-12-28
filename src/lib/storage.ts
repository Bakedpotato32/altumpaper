import { Capacitor, registerPlugin } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { DEFAULT_BLUEPRINT_TEMPLATES, DEFAULT_SCHOOLS } from './presets';
import {
  BankQuestion,
  BlueprintTemplate,
  BoardPreset,
  ExamPaper,
  QuestionItem,
  QuestionSection,
  SchoolPreset,
} from './types';

const SCHOOLS_KEY = 'altumpaper_schools_v1';
const VAULT_KEY = 'altumpaper_vault_v1';
const BANK_KEY = 'altumpaper_qbank_v1';
const BLUEPRINTS_KEY = 'altumpaper_blueprints_v1';
const CUSTOM_PRESETS_KEY = 'altumpaper_custom_presets_v1';
const ACTIVE_DRAFT_KEY = 'altumpaper_active_draft_v1';

export function saveActiveDraft(paper: ExamPaper): void {
  try {
    localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify({ ...paper, updatedAt: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveDraft(): ExamPaper | null {
  try {
    const raw = localStorage.getItem(ACTIVE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.sections) ? (parsed as ExamPaper) : null;
  } catch {
    return null;
  }
}

interface NativePrintPlugin {
  print(options: { jobName: string; landscape?: boolean }): Promise<void>;
  saveJsonToDownloads(options: {
    fileName: string;
    jsonContent: string;
  }): Promise<{ savedPath: string }>;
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
    // ignore quota errors
  }
}

export function loadBlueprints(): BlueprintTemplate[] {
  try {
    const raw = localStorage.getItem(BLUEPRINTS_KEY);
    if (!raw) return DEFAULT_BLUEPRINT_TEMPLATES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BLUEPRINT_TEMPLATES;
  } catch {
    return DEFAULT_BLUEPRINT_TEMPLATES;
  }
}

export function saveBlueprints(templates: BlueprintTemplate[]): void {
  try {
    localStorage.setItem(BLUEPRINTS_KEY, JSON.stringify(templates));
  } catch {
    // ignore
  }
}


export function loadCustomPresets(): BoardPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item: any) => ({ ...item, id: item.id || item.bankId || `bq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, bankId: item.bankId || item.id })) : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: BoardPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore quota errors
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
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(updated.slice(0, 20)));
    } catch {
      // ignore
    }
  }
  return updated;
}

export function saveMultiplePapersToVault(newPapers: ExamPaper[]): ExamPaper[] {
  const newIds = new Set(newPapers.map((p) => p.id));
  const existing = loadVault().filter((p) => !newIds.has(p.id));
  const updated = [...newPapers, ...existing].slice(0, 60);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(updated));
  } catch {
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

export function loadQuestionBank(): BankQuestion[] {
  try {
    const raw = localStorage.getItem(BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuestionToBank(
  question: QuestionItem,
  className: string,
  subject: string
): BankQuestion[] {
  const current = loadQuestionBank();
  const generatedId = 'bank-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const entry: BankQuestion = {
    id: generatedId,
    bankId: generatedId,
    className: className || 'General',
    subject: subject || 'General',
    savedAt: Date.now(),
    question: JSON.parse(JSON.stringify(question)),
  };
  const updated = [entry, ...current].slice(0, 300);
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function deleteQuestionFromBank(bankId: string): BankQuestion[] {
  const updated = loadQuestionBank().filter((b) => b.bankId !== bankId);
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export async function exportBackupToDownloads(
  schools: SchoolPreset[],
  vault: ExamPaper[],
  questionBank: BankQuestion[],
  blueprints: BlueprintTemplate[],
  customPresets: BoardPreset[] = []
): Promise<{ savedPath: string }> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `AltumPaper_Backup_${dateStamp}.json`;
  const payload = JSON.stringify(
    {
      app: 'AltumPaper',
      version: 4,
      exportedAt: Date.now(),
      schools,
      vault,
      questionBank,
      blueprints,
      customPresets,
    },
    null,
    2
  );

  if (Capacitor.isNativePlatform()) {
    const res = await NativePrint.saveJsonToDownloads({
      fileName,
      jsonContent: payload,
    });
    return { savedPath: res.savedPath || `Downloads/${fileName}` };
  }

  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedPath: fileName };
}

export function restoreBackupFromJSON(rawText: string): {
  schools?: SchoolPreset[];
  vault?: ExamPaper[];
  questionBank?: BankQuestion[];
  blueprints?: BlueprintTemplate[];
  customPresets?: BoardPreset[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Invalid backup file.' };
    }

    const schools: SchoolPreset[] =
      Array.isArray(parsed.schools) && parsed.schools.length > 0
        ? parsed.schools
        : loadSchools();
    const vault: ExamPaper[] = Array.isArray(parsed.vault) ? parsed.vault : loadVault();
    const questionBank: BankQuestion[] = Array.isArray(parsed.questionBank)
      ? parsed.questionBank
      : loadQuestionBank();
    const blueprints: BlueprintTemplate[] =
      Array.isArray(parsed.blueprints) && parsed.blueprints.length > 0
        ? parsed.blueprints
        : loadBlueprints();
    const customPresets: BoardPreset[] = Array.isArray(parsed.customPresets)
      ? parsed.customPresets
      : loadCustomPresets();

    saveSchools(schools);
    saveBlueprints(blueprints);
    saveCustomPresets(customPresets);
    localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    localStorage.setItem(BANK_KEY, JSON.stringify(questionBank));

    return { schools, vault, questionBank, blueprints, customPresets };
  } catch (err: any) {
    return { error: `Could not read backup JSON: ${err?.message || 'syntax error'}` };
  }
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

export function calculateSectionMarks(sec: QuestionSection): number {
  const marksList = sec.questions.map((q) => Number(q.marks) || 0);
  const limit =
    sec.attemptAny && sec.attemptAny > 0
      ? sec.attemptAny
      : sec.attemptCount && sec.attemptCount > 0
      ? sec.attemptCount
      : 0;
  if (limit > 0 && limit < marksList.length) {
    return [...marksList]
      .sort((a, b) => b - a)
      .slice(0, limit)
      .reduce((s, m) => s + m, 0);
  }
  return marksList.reduce((s, m) => s + m, 0);
}

export function calculatePaperMarks(paper: ExamPaper): number {
  let total = 0;
  for (const sec of paper.sections) {
    const limit =
      sec.attemptAny && sec.attemptAny > 0
        ? sec.attemptAny
        : sec.attemptCount && sec.attemptCount > 0
        ? sec.attemptCount
        : 0;
    if (
      limit > 0 &&
      limit < sec.questions.length &&
      sec.questions.length > 0
    ) {
      const sortedMarks = sec.questions
        .map((q) => Number(q.marks) || 0)
        .sort((a, b) => b - a);
      for (let i = 0; i < limit; i++) {
        total += sortedMarks[i] || 0;
      }
    } else {
      for (const q of sec.questions) {
        total += Number(q.marks) || 0;
      }
    }
  }
  return Math.round(total * 100) / 100;
}

export function saveQuestionBankAll(items: BankQuestion[]): BankQuestion[] {
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
  return items;
}


// --- Custom Subject Chips Persistence (v7.6) ---
const CUSTOM_SUBJECTS_KEY = 'altumpaper_custom_subjects_v1';

export const DEFAULT_SUBJECT_CHIPS = [
  'Science',
  'E.V.S',
  'Maths',
  'G.K.',
  'Computer',
  'IT 402',
  'English',
  'Hindi',
  'SST',
  'Sanskrit',
  'Physics',
  'Chemistry',
  'Biology',
];

export function loadCustomSubjects(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SUBJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function rememberCustomSubject(subject: string): string[] {
  const cleaned = subject.trim();
  if (!cleaned) return loadCustomSubjects();
  const isDefault = DEFAULT_SUBJECT_CHIPS.some(
    (d) => d.toLowerCase() === cleaned.toLowerCase()
  );
  const existing = loadCustomSubjects();
  if (isDefault) return existing;
  const next = [
    cleaned,
    ...existing.filter((s) => s.toLowerCase() !== cleaned.toLowerCase()),
  ].slice(0, 20);
  try {
    localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function getAllSubjectChips(): string[] {
  const custom = loadCustomSubjects();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of [...custom, ...DEFAULT_SUBJECT_CHIPS]) {
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

export interface FullBackupEnvelope {
  app: 'AltumPaper';
  backupVersion: 1;
  exportedAt: string;
  data: {
    schools: SchoolPreset[];
    vault: ExamPaper[];
    questionBank: BankQuestion[];
    blueprints: BlueprintTemplate[];
    customPresets: BoardPreset[];
    activeDraft: ExamPaper | null;
    customSubjects: string[];
  };
}

export interface BackupSummaryCounts {
  booksCount: number;
  papersCount: number;
  schoolsCount: number;
  questionsCount: number;
}

function countBooksInBank(bank: BankQuestion[]): number {
  const set = new Set<string>();
  bank.forEach((b) => {
    set.add(`${b.className || 'General'}||${b.subject || 'General'}`);
  });
  return set.size;
}

export function buildFullAppBackupJson(): string {
  const envelope: FullBackupEnvelope = {
    app: 'AltumPaper',
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      schools: loadSchools(),
      vault: loadVault(),
      questionBank: loadQuestionBank(),
      blueprints: loadBlueprints(),
      customPresets: loadCustomPresets(),
      activeDraft: loadActiveDraft(),
      customSubjects: loadCustomSubjects(),
    },
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Bundles all AltumPaper localStorage data into a versioned JSON file and saves/downloads it.
 */
export async function exportFullAppBackup(): Promise<{ savedPath: string; counts: BackupSummaryCounts }> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `AltumPaper_FullBackup_${dateStamp}.json`;
  const jsonContent = buildFullAppBackupJson();
  const parsed: FullBackupEnvelope = JSON.parse(jsonContent);
  const counts: BackupSummaryCounts = {
    booksCount: countBooksInBank(parsed.data.questionBank),
    papersCount: parsed.data.vault.length,
    schoolsCount: parsed.data.schools.length,
    questionsCount: parsed.data.questionBank.length,
  };

  if (Capacitor.isNativePlatform()) {
    const res = await NativePrint.saveJsonToDownloads({ fileName, jsonContent });
    return { savedPath: res.savedPath || `Downloads/${fileName}`, counts };
  }

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedPath: fileName, counts };
}

/**
 * Validates a backup JSON string (v1 envelope or legacy v4 flat format) before overwriting.
 */
export function inspectFullAppBackup(rawJson: string): {
  valid: boolean;
  counts?: BackupSummaryCounts;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file is empty or corrupted.' };
    }
    if (parsed.app && parsed.app !== 'AltumPaper') {
      return { valid: false, error: 'This JSON file is not an AltumPaper backup.' };
    }
    const payload = parsed.backupVersion === 1 && parsed.data ? parsed.data : parsed;
    const vault: ExamPaper[] = Array.isArray(payload.vault) ? payload.vault : [];
    const bank: BankQuestion[] = Array.isArray(payload.questionBank) ? payload.questionBank : [];
    const schools: SchoolPreset[] = Array.isArray(payload.schools) ? payload.schools : [];

    if (
      !Array.isArray(payload.vault) &&
      !Array.isArray(payload.questionBank) &&
      !Array.isArray(payload.schools)
    ) {
      return { valid: false, error: 'No AltumPaper backup data found in this file.' };
    }

    return {
      valid: true,
      counts: {
        booksCount: countBooksInBank(bank),
        papersCount: vault.length,
        schoolsCount: schools.length,
        questionsCount: bank.length,
      },
    };
  } catch (err: any) {
    return { valid: false, error: `Invalid JSON: ${err?.message || 'syntax error'}` };
  }
}

/**
 * Restores all AltumPaper data from a validated full backup JSON string.
 */
export function importFullAppBackup(jsonString: string): {
  schools?: SchoolPreset[];
  vault?: ExamPaper[];
  questionBank?: BankQuestion[];
  blueprints?: BlueprintTemplate[];
  customPresets?: BoardPreset[];
  activeDraft?: ExamPaper | null;
  counts?: BackupSummaryCounts;
  error?: string;
} {
  const check = inspectFullAppBackup(jsonString);
  if (!check.valid) return { error: check.error };

  try {
    const parsed = JSON.parse(jsonString);
    const payload = parsed.backupVersion === 1 && parsed.data ? parsed.data : parsed;

    const schools: SchoolPreset[] =
      Array.isArray(payload.schools) && payload.schools.length > 0
        ? payload.schools
        : loadSchools();
    const vault: ExamPaper[] = Array.isArray(payload.vault) ? payload.vault : loadVault();
    const questionBank: BankQuestion[] = Array.isArray(payload.questionBank)
      ? payload.questionBank
      : loadQuestionBank();
    const blueprints: BlueprintTemplate[] =
      Array.isArray(payload.blueprints) && payload.blueprints.length > 0
        ? payload.blueprints
        : loadBlueprints();
    const customPresets: BoardPreset[] = Array.isArray(payload.customPresets)
      ? payload.customPresets
      : loadCustomPresets();
    const activeDraft: ExamPaper | null =
      payload.activeDraft && Array.isArray(payload.activeDraft.sections)
        ? payload.activeDraft
        : null;

    saveSchools(schools);
    saveBlueprints(blueprints);
    saveCustomPresets(customPresets);
    localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    localStorage.setItem(BANK_KEY, JSON.stringify(questionBank));
    if (activeDraft) {
      saveActiveDraft(activeDraft);
    }
    if (Array.isArray(payload.customSubjects)) {
      localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(payload.customSubjects));
    }

    return {
      schools,
      vault,
      questionBank,
      blueprints,
      customPresets,
      activeDraft,
      counts: {
        booksCount: countBooksInBank(questionBank),
        papersCount: vault.length,
        schoolsCount: schools.length,
        questionsCount: questionBank.length,
      },
    };
  } catch (err: any) {
    return { error: `Restore failed: ${err?.message || 'unexpected error'}` };
  }
}
