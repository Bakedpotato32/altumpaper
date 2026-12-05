import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import pkg from '../../package.json';

export const APP_VERSION = pkg.version || '5.1.0';
export const GITHUB_REPO = 'Bakedpotato32/altumpaper';
export const WHATSAPP_URL =
  'https://wa.me/917054937918?text=Hi%20Karan!%20I%20am%20reaching%20out%20from%20AltumPaper.';

export interface UpdateProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  phase: 'connecting' | 'downloading' | 'saving' | 'installing' | 'done';
}

interface NativePrintPlugin {
  downloadAndInstallApk(options: {
    url: string;
    fileName?: string;
    saveToDownloads?: boolean;
    installAfter?: boolean;
  }): Promise<{ started?: boolean; needsPermission?: boolean; savedPath?: string }>;
  addListener(
    eventName: 'updateProgress',
    listenerFunc: (data: UpdateProgress) => void
  ): Promise<PluginListenerHandle>;
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint');

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  apkUrl: string | null;
  apkFileName: string;
  releaseUrl: string;
  notes: string;
}

function compareSemver(a: string, b: string): number {
  const cleanA = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length);
  for (let i = 0; i < len; i++) {
    const numA = cleanA[i] || 0;
    const numB = cleanB[i] || 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}

export function formatMB(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function addUpdateProgressListener(
  cb: (progress: UpdateProgress) => void
): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let handle: PluginListenerHandle | null = null;
  let disposed = false;

  NativePrint.addListener('updateProgress', (data) => {
    if (!disposed) cb(data);
  })
    .then((h) => {
      if (disposed) h.remove();
      else handle = h;
    })
    .catch(() => {});

  return () => {
    disposed = true;
    handle?.remove();
  };
}

export async function checkForAppUpdate(): Promise<UpdateInfo> {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? 'No GitHub Release published yet (or repo is private).'
        : `GitHub returned HTTP ${res.status}`
    );
  }

  const data = await res.json();
  const latestVersion = String(data.tag_name || data.name || APP_VERSION).replace(/^v/i, '');
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset = assets.find((a: any) =>
    String(a?.name || '').toLowerCase().endsWith('.apk')
  );

  return {
    currentVersion: APP_VERSION,
    latestVersion,
    hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
    apkUrl: apkAsset?.browser_download_url || null,
    apkFileName: String(apkAsset?.name || `AltumPaper-v${latestVersion}.apk`),
    releaseUrl: String(data.html_url || `https://github.com/${GITHUB_REPO}/releases`),
    notes: String(data.body || '').trim(),
  };
}

export async function downloadAppUpdate(
  info: UpdateInfo,
  options: { saveToDownloads?: boolean; installAfter?: boolean }
): Promise<{ started?: boolean; needsPermission?: boolean; savedPath?: string }> {
  if (!info.apkUrl) {
    window.open(info.releaseUrl, '_blank');
    return { started: false };
  }

  if (Capacitor.isNativePlatform()) {
    return await NativePrint.downloadAndInstallApk({
      url: info.apkUrl,
      fileName: info.apkFileName,
      saveToDownloads: Boolean(options.saveToDownloads),
      installAfter: options.installAfter !== false,
    });
  }

  window.open(info.apkUrl, '_blank');
  return { started: false, savedPath: info.apkFileName };
}

export function openWhatsAppChat(): void {
  window.open(WHATSAPP_URL, '_blank', 'noopener,noreferrer');
}
