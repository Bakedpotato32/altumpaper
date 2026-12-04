import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  FileJson,
  FileText,
  Image as ImageIcon,
  Languages,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  X,
  Eye,
} from 'lucide-react';
import { EXAM_PRESETS } from '../lib/presets';
import {
  BlueprintRow,
  Language,
  PaperMeta,
  PromptConfig,
  QuestionType,
  SchoolPreset,
} from '../lib/types';

interface SetupScreenProps {
  schools: SchoolPreset[];
  onUpdateSchools: (schools: SchoolPreset[]) => void;
  meta: PaperMeta;
  onChangeMeta: (meta: PaperMeta) => void;
  promptConfig: PromptConfig;
  onChangePromptConfig: (cfg: PromptConfig) => void;
  onOpenPrompt: () => void;
  onOpenImport: () => void;
  onOpenPreview: () => void;
}

const QTYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: 'mcq', label: 'MCQ' },
  { value: 'fill', label: 'Fill Blanks' },
  { value: 'tf', label: 'True / False' },
  { value: 'match', label: 'Match' },
  { value: 'short', label: 'Short Answer' },
  { value: 'long', label: 'Long Answer' },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  schools,
  onUpdateSchools,
  meta,
  onChangeMeta,
  promptConfig,
  onChangePromptConfig,
  onOpenPrompt,
  onOpenImport,
  onOpenPreview,
}) => {
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolAddr, setNewSchoolAddr] = useState('');
  const [newSchoolTag, setNewSchoolTag] = useState('');
  const [newSchoolLang, setNewSchoolLang] = useState<Language>('en');

  const blueprintTotal = promptConfig.blueprint.reduce(
    (sum, r) => sum + Math.max(0, r.count) * Math.max(0, r.marksEach),
    0
  );

  const selectSchool = (school: SchoolPreset) => {
    onChangeMeta({
      ...meta,
      schoolName: school.name,
      address: school.address,
      tagline: school.tagline || '',
      language: school.defaultLanguage,
      logoBase64: school.logoBase64,
    });
  };

  const handleAddSchool = () => {
    if (!newSchoolName.trim()) return;
    const preset: SchoolPreset = {
      id: 'school-' + Date.now(),
      name: newSchoolName.trim(),
      address: newSchoolAddr.trim(),
      tagline: newSchoolTag.trim(),
      defaultLanguage: newSchoolLang,
    };
    const updated = [...schools, preset];
    onUpdateSchools(updated);
    selectSchool(preset);
    setNewSchoolName('');
    setNewSchoolAddr('');
    setNewSchoolTag('');
    setShowAddSchool(false);
  };

  const handleDeleteSchool = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (schools.length <= 1) return;
    onUpdateSchools(schools.filter((s) => s.id !== id));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 180;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.filter = 'grayscale(100%) contrast(165%)';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const bwLogo = canvas.toDataURL('image/png');
        onChangeMeta({ ...meta, logoBase64: bwLogo });
        // Also persist logo onto matching school preset
        const updated = schools.map((s) =>
          s.name === meta.schoolName ? { ...s, logoBase64: bwLogo } : s
        );
        onUpdateSchools(updated);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const updateBlueprintRow = (id: string, patch: Partial<BlueprintRow>) => {
    const next = promptConfig.blueprint.map((row) =>
      row.id === id ? { ...row, ...patch } : row
    );
    onChangePromptConfig({ ...promptConfig, blueprint: next });
  };

  const addBlueprintRow = () => {
    const next: BlueprintRow = {
      id: 'bp-' + Date.now(),
      type: 'short',
      label: 'Short Answer Questions',
      count: 2,
      marksEach: 2,
    };
    onChangePromptConfig({
      ...promptConfig,
      blueprint: [...promptConfig.blueprint, next],
    });
  };

  const removeBlueprintRow = (id: string) => {
    onChangePromptConfig({
      ...promptConfig,
      blueprint: promptConfig.blueprint.filter((r) => r.id !== id),
    });
  };

  const syncBlueprintMarks = () => {
    if (blueprintTotal > 0) {
      onChangeMeta({ ...meta, maxMarks: blueprintTotal });
    }
  };

  return (
    <div className="space-y-4 pb-28 animate-pop-in">
      {/* Quick School Presets */}
      <section className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-sm">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">School Presets</h2>
              <p className="text-[11px] text-slate-500">Tap to autofill header & language</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddSchool(!showAddSchool)}
            className="btn-bouncy px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-600 border border-sky-200 flex items-center gap-1"
          >
            {showAddSchool ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showAddSchool ? 'Cancel' : 'Add School'}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {schools.map((s) => {
            const active = meta.schoolName === s.name;
            return (
              <div
                key={s.id}
                onClick={() => selectSchool(s)}
                className={`btn-bouncy shrink-0 cursor-pointer rounded-2xl px-3.5 py-2.5 border transition-all flex items-center gap-2 ${
                  active
                    ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white border-transparent shadow-md shadow-sky-200'
                    : 'bg-white/80 text-slate-700 border-slate-200/80'
                }`}
              >
                <div>
                  <div className="text-xs font-bold leading-tight">{s.name}</div>
                  <div className={`text-[10px] ${active ? 'text-white/85' : 'text-slate-500'}`}>
                    {s.tagline || s.address}
                  </div>
                </div>
                {schools.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSchool(s.id, e)}
                    className={`p-1 rounded-full ${
                      active ? 'hover:bg-white/20 text-white/80' : 'hover:bg-rose-50 text-slate-400 hover:text-rose-500'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {showAddSchool && (
          <div className="p-3 rounded-2xl bg-white/85 border border-sky-100 space-y-2.5 animate-slide-up">
            <input
              type="text"
              placeholder="School Name"
              value={newSchoolName}
              onChange={(e) => setNewSchoolName(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs font-medium"
            />
            <input
              type="text"
              placeholder="Address (e.g. Mahuli, Sant Kabir Nagar)"
              value={newSchoolAddr}
              onChange={(e) => setNewSchoolAddr(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Subtitle (optional)"
                value={newSchoolTag}
                onChange={(e) => setNewSchoolTag(e.target.value)}
                className="glass-input rounded-xl px-3 py-2 text-xs"
              />
              <select
                value={newSchoolLang}
                onChange={(e) => setNewSchoolLang(e.target.value as Language)}
                className="glass-input rounded-xl px-3 py-2 text-xs font-medium"
              >
                <option value="en">English Default</option>
                <option value="hi">Hindi Default</option>
                <option value="bilingual">Bilingual</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleAddSchool}
              className="btn-bouncy w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold shadow-sm"
            >
              Save School Preset
            </button>
          </div>
        )}
      </section>

      {/* Exam Details Form */}
      <section className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-500 text-white flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Paper Header Details</h2>
              <p className="text-[11px] text-slate-500">Printed at the top of the A4 exam sheet</p>
            </div>
          </div>

          <label className="btn-bouncy cursor-pointer px-2.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold flex items-center gap-1">
            <ImageIcon className="w-3.5 h-3.5" />
            {meta.logoBase64 ? 'Change Logo' : 'B&W Logo'}
            <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
          </label>
        </div>

        {meta.logoBase64 && (
          <div className="flex items-center gap-3 p-2 rounded-2xl bg-white/80 border border-slate-200/70">
            <img src={meta.logoBase64} alt="School Logo" className="w-10 h-10 object-contain rounded-lg border border-slate-200 bg-white p-0.5" />
            <span className="text-xs text-slate-600 flex-1">Monochrome logo active</span>
            <button
              type="button"
              onClick={() => onChangeMeta({ ...meta, logoBase64: undefined })}
              className="text-xs text-rose-500 font-semibold px-2 py-1"
            >
              Remove
            </button>
          </div>
        )}

        <div className="space-y-2.5">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 ml-1">School Name</label>
            <input
              type="text"
              value={meta.schoolName}
              onChange={(e) => onChangeMeta({ ...meta, schoolName: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Address</label>
              <input
                type="text"
                value={meta.address}
                onChange={(e) => onChangeMeta({ ...meta, address: e.target.value })}
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Session</label>
              <input
                type="text"
                value={meta.session}
                onChange={(e) => onChangeMeta({ ...meta, session: e.target.value })}
                placeholder="2026-27"
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-medium text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-500 ml-1">Exam Name</label>
            <input
              type="text"
              value={meta.examName}
              onChange={(e) => onChangeMeta({ ...meta, examName: e.target.value })}
              className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs font-semibold text-slate-800"
            />
            <div className="flex gap-1.5 overflow-x-auto mt-1.5 pb-0.5">
              {EXAM_PRESETS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => onChangeMeta({ ...meta, examName: ex })}
                  className={`btn-bouncy shrink-0 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
                    meta.examName === ex
                      ? 'bg-sky-500 text-white border-sky-500'
                      : 'bg-white/75 text-slate-600 border-slate-200'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Class</label>
              <input
                type="text"
                value={meta.className}
                onChange={(e) => onChangeMeta({ ...meta, className: e.target.value })}
                placeholder="Class 10"
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Subject</label>
              <input
                type="text"
                value={meta.subject}
                onChange={(e) => onChangeMeta({ ...meta, subject: e.target.value })}
                placeholder="Science / IT 402"
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Max Marks</label>
              <input
                type="number"
                value={meta.maxMarks}
                onChange={(e) => onChangeMeta({ ...meta, maxMarks: Number(e.target.value) || 0 })}
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-bold text-emerald-700"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Time</label>
              <input
                type="text"
                value={meta.time}
                onChange={(e) => onChangeMeta({ ...meta, time: e.target.value })}
                placeholder="1 Hr"
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Date (Opt)</label>
              <input
                type="text"
                value={meta.date}
                onChange={(e) => onChangeMeta({ ...meta, date: e.target.value })}
                placeholder="DD/MM/YY"
                className="glass-input w-full rounded-2xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Language Picker */}
          <div className="pt-1">
            <label className="text-[11px] font-semibold text-slate-500 ml-1 flex items-center gap-1 mb-1">
              <Languages className="w-3.5 h-3.5 text-pink-500" /> Paper Language
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'हिन्दी' },
                  { id: 'bilingual', label: 'Both' },
                ] as { id: Language; label: string }[]
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onChangeMeta({ ...meta, language: lang.id })}
                  className={`btn-bouncy py-2 rounded-2xl text-xs font-bold border ${
                    meta.language === lang.id
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white border-transparent shadow-sm shadow-pink-200'
                      : 'bg-white/75 text-slate-600 border-slate-200'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Input Mode Selector */}
      <section className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">What Do You Have?</h2>
            <p className="text-[11px] text-slate-500">Tailors the AI prompt to your photos</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangePromptConfig({ ...promptConfig, mode: 'handwritten' })}
            className={`btn-bouncy p-3 rounded-2xl text-left border transition-all ${
              promptConfig.mode === 'handwritten'
                ? 'bg-gradient-to-br from-sky-500 to-emerald-500 text-white border-transparent shadow-md shadow-sky-200'
                : 'bg-white/80 text-slate-700 border-slate-200'
            }`}
          >
            <PenTool className="w-5 h-5 mb-1.5" />
            <div className="text-xs font-bold">Handwritten Sheet</div>
            <div className={`text-[10px] mt-0.5 ${promptConfig.mode === 'handwritten' ? 'text-white/85' : 'text-slate-500'}`}>
              Exact copy from teacher&apos;s pen-written paper
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangePromptConfig({ ...promptConfig, mode: 'textbook' })}
            className={`btn-bouncy p-3 rounded-2xl text-left border transition-all ${
              promptConfig.mode === 'textbook'
                ? 'bg-gradient-to-br from-amber-500 to-pink-500 text-white border-transparent shadow-md shadow-amber-200'
                : 'bg-white/80 text-slate-700 border-slate-200'
            }`}
          >
            <BookOpen className="w-5 h-5 mb-1.5" />
            <div className="text-xs font-bold">Book Exercises</div>
            <div className={`text-[10px] mt-0.5 ${promptConfig.mode === 'textbook' ? 'text-white/85' : 'text-slate-500'}`}>
              Pick balanced questions from chapters
            </div>
          </button>
        </div>

        {/* Textbook Blueprint Builder */}
        {promptConfig.mode === 'textbook' && (
          <div className="space-y-3 pt-2 border-t border-slate-200/70 animate-slide-up">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 ml-1">
                Chapters / Lessons Scope
              </label>
              <input
                type="text"
                value={promptConfig.chaptersRange}
                onChange={(e) =>
                  onChangePromptConfig({ ...promptConfig, chaptersRange: e.target.value })
                }
                placeholder="e.g. Lesson 4 to Lesson 8 (Unit Test 2)"
                className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs font-medium"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Marks Blueprint</span>
                <button
                  type="button"
                  onClick={syncBlueprintMarks}
                  className={`btn-bouncy px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    blueprintTotal === meta.maxMarks
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  Total: {blueprintTotal} / {meta.maxMarks}m{' '}
                  {blueprintTotal !== meta.maxMarks && '(Tap to sync)'}
                </button>
              </div>

              {promptConfig.blueprint.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-12 gap-1.5 items-center bg-white/80 p-2 rounded-2xl border border-slate-200/70"
                >
                  <select
                    value={row.type}
                    onChange={(e) => {
                      const t = e.target.value as QuestionType;
                      const found = QTYPE_OPTIONS.find((o) => o.value === t);
                      updateBlueprintRow(row.id, {
                        type: t,
                        label: found ? found.label : row.label,
                      });
                    }}
                    className="col-span-5 glass-input rounded-xl px-2 py-1.5 text-[11px] font-semibold"
                  >
                    {QTYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      value={row.count}
                      onChange={(e) =>
                        updateBlueprintRow(row.id, { count: Math.max(0, Number(e.target.value)) })
                      }
                      className="glass-input w-full rounded-xl px-2 py-1.5 text-[11px] font-bold text-center"
                    />
                    <span className="text-[10px] text-slate-400">Q</span>
                  </div>
                  <div className="col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={row.marksEach}
                      onChange={(e) =>
                        updateBlueprintRow(row.id, {
                          marksEach: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="glass-input w-full rounded-xl px-2 py-1.5 text-[11px] font-bold text-center"
                    />
                    <span className="text-[10px] text-slate-400">m</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBlueprintRow(row.id)}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={addBlueprintRow}
                className="btn-bouncy w-full py-2 rounded-2xl border border-dashed border-sky-300 text-sky-600 text-xs font-semibold bg-sky-50/50 flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Question Type Row
              </button>
            </div>
          </div>
        )}

        {/* Extra notes & Answer key toggle */}
        <div className="space-y-2.5 pt-1">
          <input
            type="text"
            value={promptConfig.extraNotes}
            onChange={(e) => onChangePromptConfig({ ...promptConfig, extraNotes: e.target.value })}
            placeholder="Optional extra instructions for AI (e.g. keep difficulty easy)"
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs"
          />

          <label className="flex items-center justify-between p-2.5 rounded-2xl bg-white/75 border border-slate-200/70 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-700">Auto-Generate Answer Key</div>
              <div className="text-[10px] text-slate-500">
                Ask AI to include hidden answers for 1-tap Teacher Key PDF
              </div>
            </div>
            <input
              type="checkbox"
              checked={promptConfig.includeAnswers}
              onChange={(e) =>
                onChangePromptConfig({ ...promptConfig, includeAnswers: e.target.checked })
              }
              className="w-5 h-5 accent-emerald-500 rounded-lg"
            />
          </label>
        </div>
      </section>

      {/* Primary Action Buttons */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onOpenPrompt}
          className="btn-bouncy w-full py-4 rounded-3xl bg-gradient-to-r from-emerald-500 via-sky-500 to-blue-500 text-white font-extrabold text-sm shadow-lg shadow-sky-200/80 flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          1. Generate &amp; Copy AI Prompt
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="btn-bouncy py-3.5 rounded-3xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-bold text-xs shadow-md shadow-pink-200/70 flex items-center justify-center gap-1.5"
          >
            <FileJson className="w-4 h-4" />
            2. Paste AI JSON
          </button>

          <button
            type="button"
            onClick={onOpenPreview}
            className="btn-bouncy py-3.5 rounded-3xl glass-pill text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Eye className="w-4 h-4 text-sky-500" />
            Open A4 Studio
          </button>
        </div>
      </div>
    </div>
  );
};
