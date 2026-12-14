import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  CalendarRange,
  CheckSquare,
  UserCircle2,
  Timer,
  GraduationCap,
  Bell,
  BellRing,
  Megaphone,
  X,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Smartphone,
  Download,
} from 'lucide-react';
import type { TabId } from '../../types/navigation';
import type { Theme } from '../../hooks/useTheme';
import { useLocale, type AppLocale } from '../../hooks/useLocale';
import { useTasks } from '../../hooks/useTasks';
import { useAuth } from '../../hooks/useAuth';
import { useSmartAlerts } from '../../hooks/useSmartAlerts';
import { PlanerjoLogo } from '../common/PlanerjoLogo';
import { StudentAvatar } from '../common/StudentAvatar';
import { LanguagePill, ThemeRocker, runThemeViewTransition } from '../common/HeaderToggles';
import { AppUpdateModal } from '../common/AppUpdateModal';
import { ExpandingDock } from './ExpandingDock';
import { resolveApiUrl } from '../../utils/api';
import {
  fetchLatestAndroidRelease,
  getInstalledAndroidInfo,
  isAndroidNativeApp,
  isNewerAndroidRelease,
  resolveAndroidDownloadUrl,
  type AndroidReleaseMeta,
} from '../../utils/androidUpdate';
import { notifyNewAndroidUpdateAvailable } from '../../utils/nativeNotifications';

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  theme: Theme;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; labelFa: string; labelEn: string; icon: React.ElementType }[] = [
  { id: 'dashboard', labelFa: 'امروز', labelEn: 'Today', icon: LayoutDashboard },
  { id: 'timetable', labelFa: 'تایم‌تیبل', labelEn: 'Timetable', icon: CalendarRange },
  { id: 'tasks', labelFa: 'کارها', labelEn: 'Tasks', icon: CheckSquare },
  { id: 'focus', labelFa: 'تمرکز', labelEn: 'Focus', icon: Timer },
  { id: 'university', labelFa: 'دانشگاه', labelEn: 'University', icon: GraduationCap },
];

function getFormattedToday(locale: AppLocale): string {
  try {
    if (locale === 'en') {
      return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(new Date());
    }
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
  } catch {
    return locale === 'en' ? 'Today' : 'امروز';
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  children,
}) => {
  const { locale, setLocale } = useLocale(true);
  const isFa = locale === 'fa';
  const todayLabel = getFormattedToday(locale);
  const { tasks, activeReminders, dismissReminder, toggleTask } = useTasks();
  const { smartAlerts, dismissSmartAlert } = useSmartAlerts();
  const { user } = useAuth();
  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const totalAlertsCount = activeReminders.length + smartAlerts.length;

  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement | null>(null);

  const [announcements, setAnnouncements] = useState<
    { id: string; title: string; message: string; type: string }[]
  >([]);
  const [androidUpdateBanner, setAndroidUpdateBanner] = useState<AndroidReleaseMeta | null>(null);
  const [updateModalRelease, setUpdateModalRelease] = useState<AndroidReleaseMeta | null>(null);
  const [webApkBanner, setWebApkBanner] = useState<AndroidReleaseMeta | null>(null);

  useEffect(() => {
    let active = true;

    const checkUpdates = () => {
      void fetchLatestAndroidRelease().then((meta) => {
        if (!active || !meta.available || !meta.versionCode) return;

        if (isAndroidNativeApp()) {
          const installed = getInstalledAndroidInfo();
          if (!isNewerAndroidRelease(meta, installed)) return;

          setAndroidUpdateBanner(meta);
          void notifyNewAndroidUpdateAvailable(
            meta.versionCode,
            meta.versionName || String(meta.versionCode),
          );

          try {
            const dismissed = sessionStorage.getItem('planerjo-dismissed-apk-modal');
            if (dismissed !== String(meta.versionCode)) {
              setUpdateModalRelease((prev) =>
                prev && prev.versionCode === meta.versionCode ? prev : meta,
              );
            }
          } catch {
            setUpdateModalRelease((prev) =>
              prev && prev.versionCode === meta.versionCode ? prev : meta,
            );
          }
          return;
        }

        if (/Android/i.test(navigator.userAgent || '')) {
          try {
            const dismissedWeb = localStorage.getItem('planerjo-dismissed-web-apk');
            if (dismissedWeb !== String(meta.versionCode)) {
              setWebApkBanner(meta);
            }
          } catch {
            setWebApkBanner(meta);
          }
        }
      });
    };

    checkUpdates();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkUpdates();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(checkUpdates, 10 * 60 * 1000);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch(resolveApiUrl('/api/announcements'))
      .then((r) => (r.ok ? r.json() : { announcements: [] }))
      .then((d) => {
        if (cancelled) return;
        let dismissed: string[] = [];
        try {
          const dismissedRaw = window.localStorage.getItem('planerjo-dismissed-ann');
          const parsed = dismissedRaw ? JSON.parse(dismissedRaw) : [];
          dismissed = Array.isArray(parsed) ? parsed : [];
        } catch {
          dismissed = [];
        }
        const list = Array.isArray(d?.announcements) ? d.announcements : [];
        setAnnouncements(list.filter((a: { id: string }) => !dismissed.includes(a.id)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  useEffect(() => {
    if (!alertsOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAlertsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [alertsOpen]);

  const dismissAnnouncement = (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    try {
      const raw = window.localStorage.getItem('planerjo-dismissed-ann');
      const parsed = raw ? JSON.parse(raw) : [];
      const prev: string[] = Array.isArray(parsed) ? parsed : [];
      if (!prev.includes(id)) {
        window.localStorage.setItem('planerjo-dismissed-ann', JSON.stringify([...prev, id]));
      }
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#f4f4f4] text-[#0B0B0B] dark:bg-[#0B0B0B] dark:text-[#FFFFFF]">
      {/* Unified Sticky Top Header */}
      <header className="pt-safe sticky top-0 z-40 w-full border-b border-[#D9D9D9] bg-[#FFFFFF] dark:border-white/[0.07] dark:bg-[#1A1A1A]">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-6">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="group flex shrink-0 items-center gap-2 rounded-2xl text-start transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 sm:gap-2.5"
            >
              <PlanerjoLogo className="h-8 w-8 shrink-0 rounded-xl shadow-sm ring-1 ring-[#D9D9D9] transition-transform duration-200 group-hover:scale-[1.03] sm:h-9 sm:w-9 dark:ring-white/10" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tracking-tight text-[#0B0B0B] sm:text-base dark:text-white">
                    {isFa ? 'پلنرجو' : 'PlanerJo'}
                  </span>
                  <span className="hidden rounded-md border border-[#0B0B0B]/15 bg-[#0B0B0B]/[0.07] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0B0B0B] sm:inline-block dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    PlanerJo
                  </span>
                </div>
                <p className="hidden text-[11px] font-medium text-[#6B6B6B] min-[400px]:block dark:text-[#6B6B6B]">
                  {todayLabel}
                </p>
              </div>
            </button>
          </div>

          {/* Quick Utility Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Reminders & Alerts Bell Dropdown */}
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((prev) => !prev)}
                aria-expanded={alertsOpen}
                aria-haspopup="true"
                aria-label={isFa ? 'یادآورها و هشدارها' : 'Reminders and alerts'}
                className={`relative flex h-8 items-center gap-1 rounded-xl border px-2 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95 sm:h-9 sm:gap-1.5 sm:px-3 ${
                  alertsOpen
                    ? 'border-[#6B6B6B] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#D9D9D9]/50 dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                    : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#333333] hover:border-[#6B6B6B]/50 hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-[#D9D9D9] dark:hover:border-white/15 dark:hover:bg-[#262626]'
                }`}
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{isFa ? 'یادآورها' : 'Alerts'}</span>
                {totalAlertsCount > 0 && (
                  <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#0B0B0B] px-1 text-[10px] font-bold leading-none tabular-nums text-white dark:bg-white dark:text-[#0B0B0B]">
                    {totalAlertsCount}
                  </span>
                )}
              </button>

              {/* Alerts Popover */}
              {alertsOpen && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setAlertsOpen(false)}
                    className="fixed inset-0 z-[65] bg-black/30 sm:hidden"
                  />
                  <div
                    role="dialog"
                    aria-label={isFa ? 'فهرست یادآورها و هشدارها' : 'Reminders list'}
                    className="animate-fade-up fixed inset-x-3 top-[calc(4.35rem+env(safe-area-inset-top,0px))] z-[70] w-auto overflow-hidden rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] shadow-2xl shadow-black/20 ring-1 ring-black/5 dark:border-white/[0.12] dark:bg-[#1A1A1A] dark:shadow-black/70 dark:ring-white/10 sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-96"
                  >
                  <div className="flex items-center justify-between border-b border-[#D9D9D9] px-4 py-3 dark:border-white/[0.07]">
                    <div className="flex items-center gap-2">
                      <BellRing className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                      <span className="text-xs font-bold text-[#0B0B0B] dark:text-white">
                        {isFa ? 'یادآورها و هشدارهای فعال' : 'Active Reminders & Alerts'}
                      </span>
                      {totalAlertsCount > 0 && (
                        <span className="rounded-full bg-[#0B0B0B]/[0.07] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                          {totalAlertsCount} {isFa ? 'مورد' : 'items'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlertsOpen(false)}
                      aria-label={isFa ? 'بستن پنل یادآورها' : 'Close alerts'}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#333333] dark:hover:bg-white/10 dark:hover:text-[#FFFFFF]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="max-h-80 space-y-2 overflow-y-auto p-3">
                    {totalAlertsCount === 0 ? (
                      <div className="flex flex-col items-center justify-center py-6 text-center">
                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f4f4f4] text-[#1A1A1A] dark:bg-white/[0.15] dark:text-[#FFFFFF]">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-bold text-[#1A1A1A] dark:text-[#D9D9D9]">
                          {isFa ? 'همه‌چیز مرتب است!' : 'All caught up!'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                          {isFa
                            ? 'در حال حاضر یادآور یا هشدار فعالی ندارید.'
                            : 'No active reminders or alerts right now.'}
                        </p>
                      </div>
                    ) : (
                      <>
                        {smartAlerts.map((al) => (
                          <div
                            key={al.id}
                            className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 ${
                              al.urgency === '15min'
                                ? 'border-[#0B0B0B]/70 bg-[#f4f4f4]/80 text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]'
                                : al.urgency === '1hour'
                                ? 'border-[#6B6B6B]/50 bg-[#f4f4f4]/80 text-[#0B0B0B] dark:border-[#6B6B6B]/60 dark:bg-[#333333]/12 dark:text-[#D9D9D9]'
                                : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#D9D9D9]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold">{al.title}</p>
                              <p className="mt-0.5 text-[11px] opacity-90">{al.subtitle}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => dismissSmartAlert(al.id)}
                              aria-label={isFa ? 'بستن هشدار' : 'Dismiss alert'}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-75 transition-colors hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}

                        {activeReminders.map((rem) => (
                          <div
                            key={rem.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] p-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                                {rem.title}
                              </p>
                              <p className="mt-0.5 text-[10px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                                {isFa ? `ساعت ${rem.timeLabel}` : rem.timeLabel}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleTask(rem.taskId)}
                                className="rounded-lg bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1 text-[10px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
                              >
                                {isFa ? 'انجام شد' : 'Done'}
                              </button>
                              <button
                                type="button"
                                onClick={() => dismissReminder(rem.id)}
                                aria-label={isFa ? 'بستن یادآور' : 'Dismiss reminder'}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] transition-colors hover:bg-[#D9D9D9]/80 hover:text-[#333333] dark:hover:bg-white/10 dark:hover:text-[#FFFFFF]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>

                  <div className="border-t border-[#D9D9D9] bg-[#f4f4f4] p-2.5 dark:border-white/[0.07] dark:bg-[#1A1A1A]/90">
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onTabChange('tasks');
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-bold text-[#0B0B0B] transition-colors hover:bg-[#f4f4f4] dark:text-[#FFFFFF] dark:hover:bg-white/[0.1]"
                    >
                      <span>{isFa ? 'رفتن به بخش کارها و یادآورها' : 'Go to Tasks & Reminders'}</span>
                      {isFa ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                </>
              )}
            </div>

            {/* Shared Compact Language Pill & Day/Night Rocker */}
            <LanguagePill
              locale={locale}
              onChange={setLocale}
              compact
              ariaLabel={isFa ? 'زبان برنامه' : 'App language'}
            />

            <ThemeRocker
              theme={theme}
              onToggle={() => runThemeViewTransition(theme !== 'dark', onToggleTheme)}
              compact
              ariaLabel={
                theme === 'dark'
                  ? isFa
                    ? 'حالت شب (تغییر به روز)'
                    : 'Night mode (switch to day)'
                  : isFa
                  ? 'حالت روز (تغییر به شب)'
                  : 'Day mode (switch to night)'
              }
            />

            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => onTabChange('profile')}
              aria-label={isFa ? 'پروفایل کاربری' : 'Profile'}
              className={`flex h-8 sm:h-9 items-center gap-1.5 sm:gap-2 rounded-full border p-0.5 sm:p-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95 sm:pl-2.5 sm:pr-1 ${
                activeTab === 'profile'
                  ? 'border-[#0B0B0B] bg-[#f4f4f4] text-[#0B0B0B] ring-2 ring-[#0B0B0B]/15 dark:border-white/70 dark:bg-white/[0.1] dark:text-[#D9D9D9] dark:ring-white/15'
                  : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#333333] hover:border-[#6B6B6B]/50 hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-[#D9D9D9] dark:hover:border-white/15 dark:hover:bg-[#262626]'
              }`}
            >
              {user ? (
                <>
                  <StudentAvatar
                    firstName={user.firstName}
                    lastName={user.lastName}
                    gender={user.gender}
                    avatarColor={user.avatarColor}
                    size="sm"
                    className="h-7 w-7 ring-1 ring-black/5 dark:ring-white/10"
                  />
                  <span className="hidden items-center gap-1.5 md:flex">
                    <span className="max-w-20 truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                      {user.firstName}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        user.isGuest
                          ? 'bg-[#333333]/10 text-[#333333] dark:text-[#FFFFFF]'
                          : 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                      }`}
                    >
                      {user.isGuest
                        ? isFa
                          ? 'مهمان'
                          : 'Guest'
                        : isFa
                        ? `ترم ${user.semester}`
                        : `Term ${user.semester}`}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D9D9D9] text-[#6B6B6B] dark:bg-white/10 dark:text-[#D9D9D9]">
                    <UserCircle2 className="h-4 w-4" />
                  </span>
                  <span className="hidden text-xs font-bold md:inline">
                    {isFa ? 'پروفایل' : 'Profile'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Spacious Main Workspace */}
      <main
        key={activeTab}
        className="animate-fade-soft mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-32 md:px-6 md:py-6 md:pb-28"
      >
        {/* Top Banners: Announcements, Android Update, Guest Mode, Smart Alerts & Active Reminders */}
        {(announcements.length > 0 ||
          androidUpdateBanner !== null ||
          webApkBanner !== null ||
          (user?.isGuest && activeTab !== 'profile') ||
          smartAlerts.length > 0 ||
          activeReminders.length > 0) && (
          <div className="mb-5 space-y-2.5">
            {androidUpdateBanner && (
              <div className="animate-fade-up flex items-center justify-between gap-2 rounded-2xl border border-[#0B0B0B] bg-[#FFFFFF] px-3.5 py-2.5 text-xs shadow-sm dark:border-white/25 dark:bg-[#1A1A1A]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0B0B0B] dark:text-white">
                      نسخه جدید {androidUpdateBanner.versionName} اپلیکیشن اندروید منتشر شد
                    </p>
                    <p className="truncate text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                      همین‌جا مستقیم دانلود و روی گوشی نصب کنید.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUpdateModalRelease(androidUpdateBanner)}
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>دانلود و نصب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAndroidUpdateBanner(null)}
                    aria-label="بستن اعلان آپدیت"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] hover:bg-[#ebebeb] dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            {!androidUpdateBanner && webApkBanner && (
              <div className="animate-fade-up flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] px-3.5 py-2.5 text-xs shadow-sm dark:border-white/15 dark:bg-[#1A1A1A]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0B0B0B] dark:text-white">
                      اپلیکیشن اندروید پلنرجو (نسخه {webApkBanner.versionName}) آماده دانلود است
                    </p>
                    <p className="truncate text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                      فایل APK را مستقیم دریافت و روی گوشی خود نصب کنید.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={resolveAndroidDownloadUrl(webApkBanner.downloadPath)}
                    download={webApkBanner.fileName || 'planerjo-latest.apk'}
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>دانلود APK</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.setItem(
                          'planerjo-dismissed-web-apk',
                          String(webApkBanner.versionCode),
                        );
                      } catch {
                        // ignore storage quota
                      }
                      setWebApkBanner(null);
                    }}
                    aria-label="بستن پیشنهاد اپلیکیشن"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] hover:bg-[#ebebeb] dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            {/* Admin Global Announcements */}
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className={`flex items-start justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs shadow-2xs backdrop-blur-sm ${
                  ann.type === 'warning'
                    ? 'border-[#333333] bg-[#ebebeb] text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#262626] dark:text-[#FFFFFF]'
                    : ann.type === 'success'
                    ? 'border-[#0B0B0B] bg-[#FFFFFF] text-[#0B0B0B] dark:border-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]'
                    : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#1A1A1A] dark:border-white/[0.07] dark:bg-[#1A1A1A]/95 dark:text-[#D9D9D9]'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                  <div className="min-w-0">
                    <p className="font-bold">{ann.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-90">{ann.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAnnouncement(ann.id)}
                  aria-label="بستن اطلاعیه"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-65 transition-all hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}

            {/* Guest Demo Mode Banner */}
            {user?.isGuest && activeTab !== 'profile' && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-white/95 px-3.5 py-2.5 text-xs shadow-2xs dark:border-white/[0.07] dark:bg-[#1A1A1A]/95">
                <span className="font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                  در حال تست نسخه مهمان هستید
                </span>
                <button
                  type="button"
                  onClick={() => onTabChange('profile')}
                  className="shrink-0 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-3 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all duration-200 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                >
                  ثبت حساب دائمی
                </button>
              </div>
            )}

            {/* Smart Exam & Timetable Multi-Stage Alerts */}
            {smartAlerts.map((al) => (
              <div
                key={al.id}
                className={`animate-fade-up flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-sm backdrop-blur-sm ${
                  al.urgency === '15min'
                    ? 'border-[#0B0B0B]/70 bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]'
                    : al.urgency === '1hour'
                    ? 'border-[#6B6B6B]/50 bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#6B6B6B]/60 dark:bg-[#333333]/12 dark:text-[#D9D9D9]'
                    : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#D9D9D9]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <BellRing className="h-4 w-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{al.title}</p>
                    <p className="text-[11px] opacity-90">{al.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissSmartAlert(al.id)}
                  aria-label="بستن هشدار"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-70 transition-all hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}

            {/* Active In-App Reminders */}
            {activeReminders.map((rem) => (
              <div
                key={rem.id}
                className="animate-fade-up flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-white/95 px-3.5 py-2.5 shadow-sm dark:border-white/[0.07] dark:bg-[#1A1A1A]/95"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                      یادآوری: {rem.title}
                    </p>
                    <p className="text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                      ساعت {rem.timeLabel}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleTask(rem.taskId)}
                    className="rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all duration-200 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                  >
                    انجام شد
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissReminder(rem.id)}
                    aria-label="بستن یادآور"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#6B6B6B] transition-colors hover:bg-[#ebebeb] hover:text-[#333333] dark:hover:bg-white/[0.08] dark:hover:text-[#FFFFFF]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div dir="rtl" lang="fa">
          {children}
        </div>
      </main>

      {/* Unified Expanding-Label Bottom Dock (Label-Dock) */}
      <ExpandingDock
        items={NAV_ITEMS.map((item) => ({
          id: item.id,
          label: isFa ? item.labelFa : item.labelEn,
          icon: item.icon,
          badgeCount: item.id === 'tasks' ? pendingTasksCount : 0,
        }))}
        activeTab={activeTab}
        onSelect={onTabChange}
        ariaLabel={isFa ? 'ناوبری اصلی' : 'Main navigation'}
      />

      {updateModalRelease && (
        <AppUpdateModal
          release={updateModalRelease}
          onClose={() => {
            try {
              sessionStorage.setItem(
                'planerjo-dismissed-apk-modal',
                String(updateModalRelease.versionCode),
              );
            } catch {
              // ignore storage quota
            }
            setUpdateModalRelease(null);
          }}
        />
      )}
    </div>
  );
};
