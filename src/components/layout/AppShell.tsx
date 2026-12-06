import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  CalendarRange,
  CheckSquare,
  UserCircle2,
  Timer,
  GraduationCap,
  Sun,
  Moon,
  Bell,
  BellRing,
  Megaphone,
  X,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import type { TabId } from '../../types/navigation';
import type { Theme } from '../../hooks/useTheme';
import { useTasks } from '../../hooks/useTasks';
import { useAuth } from '../../hooks/useAuth';
import { useSmartAlerts } from '../../hooks/useSmartAlerts';
import { PlanerjoLogo } from '../common/PlanerjoLogo';
import { StudentAvatar } from '../common/StudentAvatar';
import { ExpandingDock } from './ExpandingDock';
import { resolveApiUrl } from '../../utils/api';

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  theme: Theme;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

const MOBILE_NAV_ITEMS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'امروز', icon: LayoutDashboard },
  { id: 'timetable', label: 'تایم‌تیبل', icon: CalendarRange },
  { id: 'tasks', label: 'کارها', icon: CheckSquare },
  { id: 'focus', label: 'تمرکز', icon: Timer },
  { id: 'university', label: 'دانشگاه', icon: GraduationCap },
];

function getPersianToday(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
  } catch {
    return 'امروز';
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  children,
}) => {
  const todayLabel = getPersianToday();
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
      <header className="pt-safe sticky top-0 z-40 w-full border-b border-[#D9D9D9] bg-[#FFFFFF]/92 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#1A1A1A]/92">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-6">
          {/* Right Side (RTL): Brand */}
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="group flex shrink-0 items-center gap-2.5 rounded-2xl text-right transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30"
            >
              <PlanerjoLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm ring-1 ring-[#D9D9D9] transition-transform duration-200 group-hover:scale-[1.03] dark:ring-white/10" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold tracking-tight text-[#0B0B0B] dark:text-white">
                    پلنرجو
                  </span>
                  <span className="hidden rounded-md border border-[#0B0B0B]/15 bg-[#0B0B0B]/[0.07] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0B0B0B] sm:inline-block dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    planerjo
                  </span>
                </div>
                <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                  {todayLabel}
                </p>
              </div>
            </button>
          </div>

          {/* Left Side (RTL): Quick Utility Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Reminders & Alerts Bell Dropdown */}
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((prev) => !prev)}
                aria-expanded={alertsOpen}
                aria-haspopup="true"
                aria-label="یادآورها و هشدارها"
                className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95 sm:px-3 ${
                  alertsOpen
                    ? 'border-[#6B6B6B] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#D9D9D9]/50 dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                    : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#333333] hover:border-[#6B6B6B]/50 hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-[#D9D9D9] dark:hover:border-white/15 dark:hover:bg-[#262626]'
                }`}
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">یادآورها</span>
                {totalAlertsCount > 0 && (
                  <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#0B0B0B] px-1 text-[10px] font-bold leading-none tabular-nums text-white dark:bg-white dark:text-[#0B0B0B]">
                    {totalAlertsCount}
                  </span>
                )}
              </button>

              {/* Alerts Popover */}
              {alertsOpen && (
                <div
                  role="dialog"
                  aria-label="فهرست یادآورها و هشدارها"
                  className="animate-fade-up absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] shadow-xl shadow-black/10 dark:border-white/[0.08] dark:bg-[#1A1A1A] dark:shadow-black/50 sm:w-96"
                >
                  <div className="flex items-center justify-between border-b border-[#D9D9D9] px-4 py-3 dark:border-white/[0.07]">
                    <div className="flex items-center gap-2">
                      <BellRing className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                      <span className="text-xs font-bold text-[#0B0B0B] dark:text-white">
                        یادآورها و هشدارهای فعال
                      </span>
                      {totalAlertsCount > 0 && (
                        <span className="rounded-full bg-[#0B0B0B]/[0.07] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                          {totalAlertsCount} مورد
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlertsOpen(false)}
                      aria-label="بستن پنل یادآورها"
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
                          همه‌چیز مرتب است!
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                          در حال حاضر یادآور یا هشدار فعالی ندارید.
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
                              aria-label="بستن هشدار"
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
                                ساعت {rem.timeLabel}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleTask(rem.taskId)}
                                className="rounded-lg bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1 text-[10px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
                              >
                                انجام شد
                              </button>
                              <button
                                type="button"
                                onClick={() => dismissReminder(rem.id)}
                                aria-label="بستن یادآور"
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
                      <span>رفتن به بخش کارها و یادآورها</span>
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روز' : 'تغییر به حالت شب'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] text-[#333333] transition-all duration-200 hover:border-[#6B6B6B]/50 hover:bg-[#f4f4f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-[#FFFFFF] dark:hover:border-white/15 dark:hover:bg-[#262626]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#D9D9D9]" />
              ) : (
                <Moon className="h-4 w-4 text-[#1A1A1A]" />
              )}
            </button>

            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => onTabChange('profile')}
              aria-label="پروفایل کاربری"
              className={`flex h-9 items-center gap-2 rounded-full border p-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95 sm:pl-2.5 sm:pr-1 ${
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
                  <span className="hidden items-center gap-1.5 sm:flex">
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
                      {user.isGuest ? 'مهمان' : `ترم ${user.semester}`}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D9D9D9] text-[#6B6B6B] dark:bg-white/10 dark:text-[#D9D9D9]">
                    <UserCircle2 className="h-4 w-4" />
                  </span>
                  <span className="hidden text-xs font-bold sm:inline">پروفایل</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Spacious Main Workspace */}
      <main
        key={activeTab}
        className="animate-fade-up mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 md:px-6 md:py-6 md:pb-28"
      >
        {/* Top Banners: Announcements, Guest Mode, Smart Alerts & Active Reminders */}
        {(announcements.length > 0 ||
          (user?.isGuest && activeTab !== 'profile') ||
          smartAlerts.length > 0 ||
          activeReminders.length > 0) && (
          <div className="mb-5 space-y-2.5">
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

        {children}
      </main>

      {/* Unified Expanding-Label Bottom Dock (Label-Dock) */}
      <ExpandingDock
        items={MOBILE_NAV_ITEMS.map((item) => ({
          ...item,
          badgeCount: item.id === 'tasks' ? pendingTasksCount : 0,
        }))}
        activeTab={activeTab}
        onSelect={onTabChange}
      />
    </div>
  );
};
