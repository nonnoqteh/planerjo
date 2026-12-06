import { Capacitor } from '@capacitor/core';
import { apiRequest, resolveApiUrl } from './api';
import releaseInfo from '../config/releaseInfo.json';

export interface AndroidReleaseMeta {
  available: boolean;
  versionCode?: number;
  versionName?: string;
  releaseNotes?: string;
  fileName?: string;
  fileSize?: number;
  updatedAt?: string;
  downloadPath?: string;
}

export interface InstalledAndroidInfo {
  versionCode: number;
  versionName: string;
}

export interface ApkUpdateProgressDetail {
  state: 'idle' | 'downloading' | 'installing' | 'permission_required' | 'error';
  progress: number;
  message: string;
}

interface PlanerjoNativeBridge {
  getAppVersionJson?: () => string;
  canInstallPackages?: () => boolean;
  downloadAndInstallApk?: (url: string) => void;
}

function getBridge(): PlanerjoNativeBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { PlanerjoNative?: PlanerjoNativeBridge }).PlanerjoNative;
}

export function isAndroidNativeApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getInstalledAndroidInfo(): InstalledAndroidInfo | null {
  if (!isAndroidNativeApp()) return null;
  const bridge = getBridge();
  if (!bridge?.getAppVersionJson) {
    return {
      versionCode: Number(releaseInfo.versionCode || 1),
      versionName: String(releaseInfo.versionName || '1.0'),
    };
  }
  try {
    const parsed = JSON.parse(bridge.getAppVersionJson()) as Partial<InstalledAndroidInfo>;
    return {
      versionCode: Number(parsed.versionCode || 1),
      versionName: String(parsed.versionName || '1.0'),
    };
  } catch {
    return { versionCode: 1, versionName: '1.0' };
  }
}

export async function fetchLatestAndroidRelease(): Promise<AndroidReleaseMeta> {
  const res = await apiRequest<AndroidReleaseMeta>('/api/app/android/latest');
  if (!res.ok || !res.data) {
    return { available: false };
  }
  return res.data;
}

export function resolveAndroidDownloadUrl(downloadPath = '/api/app/android/download'): string {
  const resolved = resolveApiUrl(downloadPath);
  if (/^https?:\/\//i.test(resolved)) return resolved;
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
  }
  return resolved;
}

export function triggerNativeApkInstall(downloadPath = '/api/app/android/download'): boolean {
  const bridge = getBridge();
  if (!bridge?.downloadAndInstallApk) return false;
  const fullUrl = resolveAndroidDownloadUrl(downloadPath);
  bridge.downloadAndInstallApk(fullUrl);
  return true;
}

export function formatApkSizeMb(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
