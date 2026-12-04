import React, { useEffect, useMemo, useState } from 'react';
import {
  FileJson,
  FileText,
  FolderOpen,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { DiagramStudioModal } from './components/DiagramStudioModal';
import { ImportModal } from './components/ImportModal';
import { PreviewStudio } from './components/PreviewStudio';
import { PromptBridgeModal } from './components/PromptBridgeModal';
import { QuestionEditorModal } from './components/QuestionEditorModal';
import { SetupScreen } from './components/SetupScreen';
import { VaultScreen } from './components/VaultScreen';
import { DEFAULT_BLUEPRINT, createDemoPaper } from './lib/presets';
import { buildAIPrompt } from './lib/promptGenerator';
import {
  deletePaperFromVault,
  loadSchools,
  loadVault,
  savePaperToVault,
  saveSchools,
} from './lib/storage';
import { ExamPaper, PromptConfig, QuestionItem, SchoolPreset } from './lib/types';

type Tab = 'setup' | 'studio' | 'vault';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [schools, setSchools] = useState<SchoolPreset[]>(() => loadSchools());
  const [vault, setVault] = useState<ExamPaper[]>(() => loadVault());

  const [paper, setPaper] = useState<ExamPaper>(() => {
    const saved = loadVault();
    return saved.length > 0 ? saved[0] : createDemoPaper();
  });

  const [promptConfig, setPromptConfig] = useState<PromptConfig>({
    mode: 'handwritten',
    chaptersRange: 'Lesson 4 to Lesson 8',
    extraNotes: '',
    includeAnswers: true,
    blueprint: DEFAULT_BLUEPRINT,
  });

  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [editingTarget, setEditingTarget] = useState<{
    sectionId: string;
    question: QuestionItem;
  } | null>(null);

  const [diagramTarget, setDiagramTarget] = useState<{
    sectionId: string;
    question: QuestionItem;
    returnToEditor: boolean;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Auto-save active paper to Offline Vault
  useEffect(() => {
    const timer = setTimeout(() => {
      const updated = savePaperToVault(paper);
      setVault(updated);
    }, 500);
    return () => clearTimeout(timer);
  }, [paper]);

  const handleUpdateSchools = (next: SchoolPreset[]) => {
    setSchools(next);
    saveSchools(next);
  };

  const generatedPrompt = useMemo(
    () => buildAIPrompt(paper.meta, promptConfig),
    [paper.meta, promptConfig]
  );

  const handleSaveQuestion = (updatedQ: QuestionItem) => {
    if (!editingTarget) return;
    setPaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === editingTarget.sectionId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q)),
            }
          : sec
      ),
    }));
    showToast('Question updated');
  };

  const handleSaveDiagram = (data: {
    diagram?: string;
    diagramWidth: number;
    diagramAlign: 'left' | 'center' | 'right';
  }) => {
    if (!diagramTarget) return;
    const updatedQ: QuestionItem = {
      ...diagramTarget.question,
      diagram: data.diagram,
      diagramWidth: data.diagramWidth,
      diagramAlign: data.diagramAlign,
    };

    setPaper((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === diagramTarget.sectionId
          ? {
              ...sec,
              questions: sec.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q)),
            }
          : sec
      ),
    }));

    if (diagramTarget.returnToEditor) {
      setEditingTarget({ sectionId: diagramTarget.sectionId, question: updatedQ });
    }
    showToast(data.diagram ? 'B&W Diagram attached!' : 'Diagram removed');
  };

  const handleCreateNewPaper = () => {
    const fresh = createDemoPaper();
    fresh.meta = { ...paper.meta };
    setPaper(fresh);
    setActiveTab('setup');
    showToast('Started a fresh exam paper');
  };

  const handleDuplicatePaper = (source: ExamPaper) => {
    const clone: ExamPaper = {
      ...JSON.parse(JSON.stringify(source)),
      id: 'paper-' + Date.now(),
      updatedAt: Date.now(),
    };
    setPaper(clone);
    setActiveTab('studio');
    showToast('Duplicated paper');
  };

  const handleDeleteVaultPaper = (id: string) => {
    const next = deletePaperFromVault(id);
    setVault(next);
    showToast('Deleted from vault');
  };

  return (
    <div className="min-h-screen liquid-bg relative overflow-x-hidden">
      {/* Ambient Animated AltumCore Liquid Blobs (Hidden when printing) */}
      <div className="no-print fixed inset-0 pointer-events-none overflow-hidden -z-0">
        <div className="w-72 h-72 rounded-full bg-emerald-300/25 blur-3xl absolute -top-20 -left-16 animate-float-slow" />
        <div className="w-80 h-80 rounded-full bg-sky-300/25 blur-3xl absolute top-16 -right-24 animate-float-delayed" />
        <div className="w-72 h-72 rounded-full bg-pink-300/20 blur-3xl absolute bottom-20 -left-20 animate-float-delayed" />
        <div className="w-64 h-64 rounded-full bg-amber-300/25 blur-3xl absolute -bottom-16 right-0 animate-float-slow" />
      </div>

      {/* Top Glass Header (Hidden when printing) */}
      <header className="no-print sticky top-0 z-30 px-3 pt-3 pb-2">
        <div className="max-w-2xl mx-auto glass-pill rounded-3xl px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 via-sky-500 to-pink-500 text-white flex items-center justify-center shadow-md shadow-sky-200 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-slate-800 leading-tight">
                AltumPaper
              </h1>
              <p className="text-[10px] font-medium text-slate-500 truncate">
                {paper.meta.className} • {paper.meta.subject} • {paper.meta.examName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="btn-bouncy shrink-0 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 text-white text-[11px] font-bold shadow-sm flex items-center gap-1"
          >
            <FileJson className="w-3.5 h-3.5" />
            Paste JSON
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-2xl mx-auto px-3 pt-1">
        {activeTab === 'setup' && (
          <SetupScreen
            schools={schools}
            onUpdateSchools={handleUpdateSchools}
            meta={paper.meta}
            onChangeMeta={(meta) => setPaper({ ...paper, meta })}
            promptConfig={promptConfig}
            onChangePromptConfig={setPromptConfig}
            onOpenPrompt={() => setShowPromptModal(true)}
            onOpenImport={() => setShowImportModal(true)}
            onOpenPreview={() => setActiveTab('studio')}
          />
        )}

        {activeTab === 'studio' && (
          <PreviewStudio
            paper={paper}
            onChangePaper={setPaper}
            onEditQuestion={(sectionId, question) =>
              setEditingTarget({ sectionId, question })
            }
            onQuickDiagram={(sectionId, question) =>
              setDiagramTarget({ sectionId, question, returnToEditor: false })
            }
            onToast={showToast}
          />
        )}

        {activeTab === 'vault' && (
          <VaultScreen
            papers={vault}
            currentPaperId={paper.id}
            onOpenPaper={(p) => {
              setPaper(p);
              setActiveTab('studio');
              showToast(`Opened ${p.meta.subject} (${p.meta.className})`);
            }}
            onDuplicatePaper={handleDuplicatePaper}
            onDeletePaper={handleDeleteVaultPaper}
            onCreateNew={handleCreateNewPaper}
          />
        )}
      </main>

      {/* Floating Bottom iOS Liquid Glass Tab Bar (Hidden when printing) */}
      <nav className="no-print fixed bottom-3 left-0 right-0 z-30 px-4 pointer-events-none">
        <div className="max-w-sm mx-auto glass-pill rounded-full p-1.5 grid grid-cols-3 gap-1 pointer-events-auto shadow-xl shadow-slate-900/10">
          {(
            [
              { id: 'setup', label: 'Setup', icon: Sliders },
              { id: 'studio', label: 'A4 Studio', icon: FileText },
              { id: 'vault', label: 'Vault', icon: FolderOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`btn-bouncy py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-md shadow-sky-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <PromptBridgeModal
        isOpen={showPromptModal}
        onClose={() => setShowPromptModal(false)}
        promptText={generatedPrompt}
        onProceedToImport={() => setShowImportModal(true)}
        onToast={showToast}
      />

      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        meta={paper.meta}
        layout={paper.layout}
        onImportSuccess={(newPaper) => {
          setPaper(newPaper);
          setActiveTab('studio');
        }}
        onLoadDemo={() => {
          setPaper(createDemoPaper());
          setActiveTab('studio');
          showToast('Loaded Demo Paper');
        }}
        onToast={showToast}
      />

      <QuestionEditorModal
        question={editingTarget?.question || null}
        onClose={() => setEditingTarget(null)}
        onSave={handleSaveQuestion}
        onOpenDiagramStudio={(draftQ) => {
          if (!editingTarget) return;
          const secId = editingTarget.sectionId;
          setEditingTarget(null);
          setDiagramTarget({ sectionId: secId, question: draftQ, returnToEditor: true });
        }}
      />

      <DiagramStudioModal
        isOpen={Boolean(diagramTarget)}
        initialImage={diagramTarget?.question.diagram}
        initialWidth={diagramTarget?.question.diagramWidth}
        initialAlign={diagramTarget?.question.diagramAlign}
        onClose={() => setDiagramTarget(null)}
        onSave={handleSaveDiagram}
      />

      {/* Floating Glass Toast */}
      {toast && (
        <div className="no-print fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full glass-pill border-emerald-200 text-xs font-bold text-slate-800 shadow-lg animate-pop-in max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
