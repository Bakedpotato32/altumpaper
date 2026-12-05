import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderDown,
  Heart,
  Loader2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  UpdateInfo,
  UpdateProgress,
  addUpdateProgressListener,
  checkForAppUpdate,
  downloadAppUpdate,
  formatMB,
  openWhatsAppChat,
} from '../lib/updater';

interface AboutUpdateModalProps {
  isOpen: boolean;
  updateInfo: UpdateInfo | null;
  onUpdateInfo: (info: UpdateInfo) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const AboutUpdateModal: React.FC<AboutUpdateModalProps> = ({
  isOpen,
  updateInfo,
  onUpdateInfo,
  onClose,
  onToast,
}) => {
  const [checking, setChecking] = useState(false);
  const [busyMode, setBusyMode] = useState<'install' | 'save' | null>(null);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    return addUpdateProgressListener((p) => setProgress(p));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCheck = async () => {
    setChecking(true);
    setStatusError(null);
    try {
      const info = await checkForAppUpdate();
      onUpdateInfo(info);
      if (info.hasUpdate) {
        onToast(`Update v${info.latestVersion} is ready!`);
      } else {
        onToast(`You are on the latest version (v${APP_VERSION})`);
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Could not reach GitHub.');
    } finally {
      setChecking(false);
    }
  };

  const handleAction = async (mode: 'install' | 'save') => {
    if (!updateInfo || busyMode) return;
    setBusyMode(mode);
    setStatusError(null);
    setProgress({ downloadedBytes: 0, totalBytes: 0, percent: 0, phase: 'connecting' });

    try {
      const res = await downloadAppUpdate(updateInfo, {
        saveToDownloads: true,
        installAfter: mode === 'install',
      });

      if (res.needsPermission) {
        onToast('Allow "Install unknown apps" for AltumPaper, then tap Install Now again!');
      } else if (mode === 'save') {
        onToast(`Saved APK to ${res.savedPath || 'Downloads/'}`);
      } else {
        onToast(`APK saved to Downloads & launching installer...`);
      }
    } catch (err: any) {
      setStatusError(err?.message || 'Download failed.');
      onToast(`Update failed: ${err?.message || 'Try again'}`);
    } finally {
      setBusyMode(null);
      setTimeout(() => setProgress(null), 1200);
    }
  };

  const noteLines = (updateInfo?.notes || '')
    .split('\n')
    .map((line) => line.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean)
    .slice(0, 5);

  const pct = progress && progress.percent >= 0 ? progress.percent : 0;

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] p-5 space-y-4 max-h-[90vh] overflow-y-auto animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <img
              src="./favicon.svg"
              alt="AltumPaper"
              className="w-12 h-12 rounded-2xl shadow-md"
            />
            <div>
              <h3 className="text-base font-extrabold text-slate-900">AltumPaper</h3>
              <p className="text-xs font-bold text-sky-600">Version v{APP_VERSION}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sleek Signature */}
        <div className="rounded-3xl bg-white/75 border border-white shadow-sm px-4 py-3.5 text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-emerald-500/10 via-sky-500/10 to-pink-500/10 border border-white">
            <span className="text-xs font-bold text-slate-700">
              made by <span className="font-extrabold text-slate-900">karan</span> with love
            </span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
          </div>
          <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-slate-400">
            a product of Altumcore Corp.
          </div>
        </div>

        {/* In-App GitHub Self-Updater Box */}
        <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" />
              <span className="text-xs font-extrabold text-slate-800">In-App Updates</span>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              Installed: v{APP_VERSION}
            </span>
          </div>

          {updateInfo?.hasUpdate ? (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold flex items-center justify-between">
                <span>New release ready</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px]">
                  v{updateInfo.latestVersion}
                </span>
              </div>

              {/* What's New Release Notes */}
              {noteLines.length > 0 && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    What&apos;s New
                  </div>
                  <ul className="space-y-0.5 text-[11px] font-medium text-slate-700 list-disc pl-4">
                    {noteLines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Live Download Progress Bar */}
              {busyMode && progress && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span className="capitalize">
                      {progress.phase === 'connecting'
                        ? 'Connecting to GitHub...'
                        : progress.phase === 'saving'
                        ? 'Saving to Downloads...'
                        : progress.phase === 'installing'
                        ? 'Opening Installer...'
                        : `Downloading APK (${pct}%)`}
                    </span>
                    <span className="text-sky-700">
                      {progress.totalBytes > 0
                        ? `${formatMB(progress.downloadedBytes)} / ${formatMB(progress.totalBytes)}`
                        : formatMB(progress.downloadedBytes)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-500 to-blue-500 transition-all duration-150"
                      style={{ width: `${Math.max(6, pct)}%` }}
                    />
                  </div>
                </div>
              )}

              {statusError && (
                <div className="text-[11px] font-semibold text-rose-600">{statusError}</div>
              )}

              {/* Install Now + Save APK to Downloads */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyMode)}
                  onClick={() => handleAction('install')}
                  className="btn-bouncy py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
                >
                  {busyMode === 'install' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {busyMode === 'install' ? `${pct}%` : 'Install Now'}
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyMode)}
                  onClick={() => handleAction('save')}
                  className="btn-bouncy py-3 rounded-2xl bg-slate-900 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {busyMode === 'save' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderDown className="w-4 h-4" />
                  )}
                  {busyMode === 'save' ? `${pct}%` : 'Save APK'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {updateInfo && !updateInfo.hasUpdate && (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Up to date (v{updateInfo.latestVersion})
                  </div>
                  {updateInfo.apkUrl && (
                    <button
                      type="button"
                      disabled={Boolean(busyMode)}
                      onClick={() => handleAction('save')}
                      className="btn-bouncy px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                    >
                      <FolderDown className="w-3.5 h-3.5" /> Save APK
                    </button>
                  )}
                </div>
              )}
              {statusError && (
                <div className="text-[11px] font-semibold text-rose-600">{statusError}</div>
              )}
              <button
                type="button"
                disabled={checking}
                onClick={handleCheck}
                className="btn-bouncy w-full py-2.5 rounded-2xl bg-slate-100 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                {checking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {checking ? 'Checking GitHub...' : 'Check for Updates'}
              </button>
            </div>
          )}
        </div>

        {/* Contact Developer WhatsApp Button */}
        <button
          type="button"
          onClick={openWhatsAppChat}
          className="btn-bouncy w-full py-3.5 rounded-2xl bg-[#25D366] text-white font-extrabold text-sm shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          Contact Developer on WhatsApp
        </button>
      </div>
    </div>
  );
};
