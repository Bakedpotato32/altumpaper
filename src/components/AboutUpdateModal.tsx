import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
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
  checkForAppUpdate,
  installAppUpdate,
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
  const [installing, setInstalling] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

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

  const handleInstall = async () => {
    if (!updateInfo) return;
    setInstalling(true);
    onToast('Downloading APK update...');
    try {
      await installAppUpdate(updateInfo);
      onToast('Opening Android installer...');
    } catch (err: any) {
      onToast(`Update failed: ${err?.message || 'Try again'}`);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[60] bg-slate-900/35 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-md rounded-[32px] p-5 space-y-4 animate-sheet-up"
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

        {/* Karan & Altumcore Corp. Signature Watermark Card */}
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/12 via-sky-500/12 to-pink-500/12 border border-white p-4 text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <span>made by karan with love</span>
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
          </div>
          <div className="text-xs font-bold tracking-wide text-slate-600">
            a product of Altumcore Corp.
          </div>
        </div>

        {/* In-App GitHub Self-Updater Box */}
        <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" />
              <span className="text-xs font-extrabold text-slate-800">In-App Updates</span>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              Current: v{APP_VERSION}
            </span>
          </div>

          {updateInfo?.hasUpdate ? (
            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                New update available: <span className="font-extrabold">v{updateInfo.latestVersion}</span>
              </div>
              <button
                type="button"
                disabled={installing}
                onClick={handleInstall}
                className="btn-bouncy w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
              >
                {installing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {installing ? 'Downloading APK...' : `Download & Install v${updateInfo.latestVersion}`}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {updateInfo && !updateInfo.hasUpdate && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Up to date (v{updateInfo.latestVersion})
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
