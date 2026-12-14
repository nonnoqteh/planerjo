import { Capacitor } from '@capacitor/core';
import { resolveApiUrl } from './api';
import releaseInfo from '../config/releaseInfo.json';

const GITHUB_LATEST_RELEASE_URL =
  'https://api.github.com/repos/nonnoqteh/planerjo/releases/latest';

interface GitHubReleaseAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
  updated_at?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  body?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

function parseSemverToVersionCode(versionName: string): number | undefined {
  const match = versionName.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return undefined;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3] || 0);
  return major * 10000 + minor * 100 + patch;
}

export function parseGitHubReleaseToAndroidMeta(
  raw: GitHubReleasePayload | null | undefined
): AndroidReleaseMeta {
  if (!raw || raw.draft || raw.prerelease || !raw.tag_name) {
    return { available: false };
  }

  const assets = Array.isArray(raw.assets) ? raw.assets : [];
  const apkAsset = assets.find(
    (a) =>
      typeof a?.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      typeof a.browser_download_url === 'string' &&
      a.browser_download_url.length > 0
  );
  if (!apkAsset) {
    return { available: false };
  }

  const versionName = raw.tag_name.replace(/^v/i, '').trim();
  const rawBody = String(raw.body || '');
  const codeMatch = rawBody.match(/^\s*versionCode\s*:\s*(\d+)\s*$/im);
  const versionCode = codeMatch
    ? Number(codeMatch[1])
    : parseSemverToVersionCode(versionName);
  const releaseNotes = rawBody
    .replace(/^\s*versionCode\s*:\s*\d+\s*\r?\n?/im, '')
    .trim();

  return {
    available: true,
    versionCode,
    versionName,
    releaseNotes: releaseNotes || undefined,
    fileName: apkAsset.name,
    fileSize: apkAsset.size,
    updatedAt: apkAsset.updated_at || raw.published_at,
    downloadPath: apkAsset.browser_download_url,
  };
}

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
  try {
    const res = await fetch(GITHUB_LATEST_RELEASE_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      return { available: false };
    }
    const json = (await res.json()) as GitHubReleasePayload;
    return parseGitHubReleaseToAndroidMeta(json);
  } catch {
    return { available: false };
  }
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
