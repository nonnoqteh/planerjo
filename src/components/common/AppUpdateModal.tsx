import React, { useEffect, useState } from 'react';
import { Download, Smartphone, Sparkles, X } from 'lucide-react';
import {
  formatApkSizeMb,
  getInstalledAndroidInfo,
  isAndroidNativeApp,
  resolveAndroidDownloadUrl,
  triggerNativeApkInstall,
  type AndroidReleaseMeta,
  type ApkUpdateProgressDetail,
} from '../../utils/androidUpdate';

interface AppUpdateModalProps {
  release: AndroidReleaseMeta;
  onClose: () => void;
}

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({ release, onClose }) => {
  const isNativeAndroid = isAndroidNativeApp();
  const installed = getInstalledAndroidInfo();
  const [apkState, setApkState] = useState<ApkUpdateProgressDetail>({
    state: 'idle',
    progress: 0,
    message: '',
  });

  useEffect(() => {
    const onApkEvent = (e: Event) => {
      const detail = (e as CustomEvent<ApkUpdateProgressDetail>).detail;
      if (detail) {
        setApkState(detail);
      }
    };
    window.addEventListener('planerjo-apk-update', onApkEvent);
    return () => window.removeEventListener('planerjo-apk-update', onApkEvent);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && apkState.state !== 'downloading') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [apkState.state, onClose]);

  const handleInstallClick = () => {
    setApkState({ state: 'downloading', progress: 0, message: '' });
    const started = triggerNativeApkInstall(release.downloadPath);
    if (!started) {
      window.open(resolveAndroidDownloadUrl(release.downloadPath), '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="به‌روزرسانی اپلیکیشن اندروید"
      onClick={(e) => {
        if (e.target === e.currentTarget && apkState.state !== 'downloading') {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#D9D9D9]/80 pb-3.5 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0B0B0B] text-white dark:bg-white dark:text-[#0B0B0B]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#6B6B6B] dark:text-[#D9D9D9]">
                <Sparkles className="h-3 w-3" />
                نسخه جدید منتشر شد
              </span>
              <h3 className="text-sm font-extrabold text-[#0B0B0B] dark:text-white">
                به‌روزرسانی پلنرجو (نسخه {release.versionName})
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={apkState.state === 'downloading'}
            onClick={onClose}
            aria-label="بستن اعلان آپدیت"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] disabled:opacity-40 dark:hover:bg-[#262626] dark:text-[#D9D9D9]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-xs dark:border-white/[0.07] dark:bg-[#262626]/70">
            <div className="flex items-center gap-2 tabular-nums">
              {installed && (
                <>
                  <span className="text-[#6B6B6B] dark:text-[#D9D9D9]">
                    فعلی: {installed.versionName}
                  </span>
                  <span className="text-[#6B6B6B]">←</span>
                </>
              )}
              <span className="font-extrabold text-[#0B0B0B] dark:text-white">
                جدید: {release.versionName}
              </span>
            </div>
            <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
              {formatApkSizeMb(release.fileSize)}
            </span>
          </div>

          {release.releaseNotes && (
            <div className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3 dark:border-white/[0.07] dark:bg-[#262626]/50">
              <p className="mb-1 text-[11px] font-bold text-[#6B6B6B] dark:text-[#D9D9D9]">
                تغییرات این نسخه:
              </p>
              <p className="text-xs leading-relaxed text-[#1A1A1A] dark:text-[#FFFFFF]">
                {release.releaseNotes}
              </p>
            </div>
          )}

          {apkState.state === 'downloading' && (
            <div className="space-y-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3 dark:border-white/[0.07] dark:bg-[#262626]/70">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#D9D9D9] dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#0B0B0B] transition-all duration-200 dark:bg-white"
                  style={{ width: `${Math.max(5, apkState.progress)}%` }}
                />
              </div>
              <p className="text-[11px] font-bold tabular-nums text-[#1A1A1A] dark:text-[#D9D9D9]">
                در حال دانلود مستقیم فایل نصبی... ({apkState.progress}%)
              </p>
            </div>
          )}

          {apkState.state === 'installing' && (
            <p className="rounded-xl bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              دانلود کامل شد! پنجرهٔ نصب اندروید در حال باز شدن است...
            </p>
          )}

          {apkState.state === 'permission_required' && (
            <p className="rounded-xl bg-[#f4f4f4] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:bg-[#262626] dark:text-white">
              لطفاً در صفحهٔ تنظیمات بازشده اجازهٔ «نصب از این منبع / Install unknown apps» را روشن کنید و دوباره روی «دانلود و نصب مستقیم» بزنید.
            </p>
          )}

          {apkState.state === 'error' && apkState.message && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {apkState.message}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {isNativeAndroid ? (
              <button
                type="button"
                disabled={apkState.state === 'downloading'}
                onClick={handleInstallClick}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] disabled:opacity-60 dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
              >
                <Download className="h-4 w-4" />
                <span>
                  {apkState.state === 'downloading'
                    ? `در حال دانلود (${apkState.progress}%)`
                    : 'دانلود و نصب مستقیم'}
                </span>
              </button>
            ) : (
              <a
                href={resolveAndroidDownloadUrl(release.downloadPath)}
                download={release.fileName || 'planerjo.apk'}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
              >
                <Download className="h-4 w-4" />
                <span>دانلود آخرین نسخه (.apk)</span>
              </a>
            )}

            <button
              type="button"
              disabled={apkState.state === 'downloading'}
              onClick={onClose}
              className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-4 py-2.5 text-xs font-bold text-[#333333] transition hover:bg-[#ebebeb] disabled:opacity-50 dark:border-white/[0.08] dark:bg-[#262626] dark:text-[#D9D9D9]"
            >
              بعداً
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
