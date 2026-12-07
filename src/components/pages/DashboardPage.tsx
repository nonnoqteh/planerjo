import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  ListTodo,
  MapPin,
  Pause,
  Play,
  Plus,
  Radio,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { TabId } from '../../types/navigation';
import type { StudentTask } from '../../types/tasks';
import { useAuth } from '../../hooks/useAuth';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import { getDaysUntil, useFocus } from '../../hooks/useFocus';
import {
  formatMinutesToTime,
  getCourseColorStyle,
  getTodayDayOfWeek,
} from '../../constants/timetable';
import {
  formatPersianDate,
  getPriorityMeta,
  getTodayDateInput,
} from '../../constants/tasks';
import { QuickAddBar } from '../tasks/QuickAddBar';
import { BlockModal } from '../timetable/BlockModal';

interface DashboardPageProps {
  onNavigate: (tab: TabId) => void;
  onOpenShareTemplates?: () => void;
}

function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'صبح بخیر ☀️';
  if (hour >= 12 && hour < 17) return 'ظهر بخیر 🌤️';
  if (hour >= 17 && hour < 21) return 'عصر بخیر 🌇';
  return 'شب بخیر 🌙';
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTimerClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenShareTemplates,
}) => {
  const { user } = useAuth();
  const { courses, getBlocksForDay } = useTimetable();
  const { tasks, toggleTask } = useTasks();
  const {
    exams,
    sessions,
    mode,
    secondsLeft,
    isRunning,
    toggleTimer,
  } = useFocus();

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleInitialTask, setScheduleInitialTask] = useState<StudentTask | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const todayBlocks = getBlocksForDay(getTodayDayOfWeek());
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const currentBlock =
    todayBlocks.find(
      (b) => b.startMinutes <= currentMinutes && b.endMinutes > currentMinutes
    ) ?? null;

  const upcomingBlocks = todayBlocks.filter(
    (b) => b.startMinutes > currentMinutes
  );
  const nextBlock = upcomingBlocks[0] ?? null;

  const todayDateStr = getTodayDateInput();
  const todayTasks = useMemo(
    () => tasks.filter((t) => t.dueDate === todayDateStr),
    [tasks, todayDateStr]
  );
  const completedToday = todayTasks.filter((t) => t.completed).length;
  const openTasksCount = tasks.filter((t) => !t.completed).length;

  const todayProgressPct =
    todayTasks.length > 0
      ? Math.round((completedToday / todayTasks.length) * 100)
      : tasks.length > 0
      ? Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100)
      : 0;

  const nextRecommendedTask = useMemo(() => {
    const priorityRank = { high: 0, medium: 1, low: 2 };
    return (
      [...tasks]
        .filter((t) => !t.completed)
        .sort((a, b) => {
          if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          if (a.priority !== b.priority) {
            return priorityRank[a.priority] - priorityRank[b.priority];
          }
          return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
        })[0] ?? null
    );
  }, [tasks]);

  const todayOpenList = useMemo(
    () =>
      todayTasks
        .filter((t) => !t.completed && t.id !== nextRecommendedTask?.id)
        .slice(0, 3),
    [todayTasks, nextRecommendedTask?.id]
  );

  const todayFocusSessions = useMemo(
    () => sessions.filter((s) => toLocalDateKey(s.completedAt) === todayDateStr),
    [sessions, todayDateStr]
  );
  const todayFocusMinutes = todayFocusSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  const upcomingExams = useMemo(
    () =>
      [...exams]
        .filter((e) => getDaysUntil(e.examDate) >= 0)
        .sort((a, b) => a.examDate.localeCompare(b.examDate))
        .slice(0, 3),
    [exams]
  );

  const activeOrNext = currentBlock ?? nextBlock;
  const activeCourse = activeOrNext
    ? courses.find((c) => c.id === activeOrNext.courseId)
    : undefined;
  const activeCourseStyle = activeCourse
    ? getCourseColorStyle(activeCourse.color)
    : null;

  const remainingListBlocks = (currentBlock
    ? upcomingBlocks
    : upcomingBlocks.slice(1)
  ).slice(0, 3);

  const currentProgressPct = currentBlock
    ? Math.min(
        100,
        Math.round(
          ((currentMinutes - currentBlock.startMinutes) /
            Math.max(1, currentBlock.endMinutes - currentBlock.startMinutes)) *
            100
        )
      )
    : 0;

  const ringR = 24;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - todayProgressPct / 100);

  const focusModeLabel =
    mode === 'focus'
      ? 'جلسه تمرکز ۲۵ دقیقه‌ای'
      : mode === 'shortBreak'
      ? 'استراحت کوتاه ۵ دقیقه‌ای'
      : 'استراحت طولانی ۱۵ دقیقه‌ای';

  return (
    <div className="space-y-5">
      {/* 1. Hero Header + Compact Daily KPIs */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0B0B0B] via-[#1A1A1A] to-[#333333] dark:border dark:border-[#333333] p-5 text-white shadow-lg shadow-black/20 dark:shadow-black/40">
        <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/12 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 right-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />

        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#D9D9D9]">
              <span>{getGreetingByHour(now.getHours())}</span>
              <span className="opacity-50">•</span>
              <span>{formatPersianDate(todayDateStr)}</span>
            </div>
            <h2 className="mt-1 truncate text-xl font-bold tracking-tight">
              سلام{' '}
              {user?.isGuest
                ? 'دانشجوی مهمان'
                : user?.firstName?.trim() || 'دانشجو'}
              ! 👋
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#D9D9D9]">
              {user ? `${user.major} • ترم ${user.semester}` : 'برنامه‌ریز دانشجویی'}
            </p>
          </div>

          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r={ringR}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="5"
              />
              <circle
                cx="30"
                cy="30"
                r={ringR}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums">
              {todayProgressPct}%
            </span>
          </div>
        </div>

        {/* 4 Summary KPI Tiles */}
        <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="flex items-center gap-2.5 rounded-2xl bg-white/15 px-3.5 py-2.5 text-right ring-1 ring-white/20 backdrop-blur-md transition duration-200 hover:bg-white/22 active:scale-[0.98]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <CalendarRange className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#D9D9D9]">برنامه امروز</p>
              <p className="text-sm font-extrabold tabular-nums text-white">
                {todayBlocks.length} مورد
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="flex items-center gap-2.5 rounded-2xl bg-white/15 px-3.5 py-2.5 text-right ring-1 ring-white/20 backdrop-blur-md transition duration-200 hover:bg-white/22 active:scale-[0.98]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <ListTodo className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#D9D9D9]">کارهای امروز</p>
              <p className="text-sm font-extrabold tabular-nums text-white">
                {completedToday} از {todayTasks.length}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('focus')}
            className="flex items-center gap-2.5 rounded-2xl bg-white/15 px-3.5 py-2.5 text-right ring-1 ring-white/20 backdrop-blur-md transition duration-200 hover:bg-white/22 active:scale-[0.98]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
              <Flame className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#D9D9D9]">مطالعه امروز</p>
              <p className="text-sm font-extrabold tabular-nums text-white">
                {todayFocusMinutes} دقیقه
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('university')}
            className="flex items-center gap-2.5 rounded-2xl bg-white/15 px-3.5 py-2.5 text-right ring-1 ring-white/20 backdrop-blur-md transition duration-200 hover:bg-white/22 active:scale-[0.98]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#D9D9D9]">درس‌های ترم</p>
              <p className="text-sm font-extrabold tabular-nums text-white">
                {courses.length} درس
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 1.5 Quick Access Strip */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#0B0B0B] dark:bg-white" />
            <h3 className="text-xs font-extrabold text-[#1A1A1A] dark:text-[#FFFFFF]">
              دسترسی سریع
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => {
                setScheduleInitialTask(null);
                setShowScheduleModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>برنامه جدید</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenShareTemplates ? onOpenShareTemplates() : onNavigate('timetable')
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2 text-xs font-bold text-[#333333] transition hover:border-[#D9D9D9] hover:bg-[#f4f4f4] hover:text-[#0B0B0B] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-white/[0.1] dark:hover:text-[#D9D9D9]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#1A1A1A] dark:text-[#FFFFFF]" />
              <span>قالب آماده / اشتراک</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('focus')}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2 text-xs font-bold text-[#333333] transition hover:border-[#6B6B6B] hover:bg-[#ebebeb] hover:text-[#0B0B0B] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-white/[0.1] dark:hover:text-[#FFFFFF]"
            >
              <Timer className="h-3.5 w-3.5 text-[#6B6B6B] dark:text-[#D9D9D9]" />
              <span>تایمر تمرکز</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('university')}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2 text-xs font-bold text-[#333333] transition hover:border-[#6B6B6B] hover:bg-[#ebebeb] hover:text-[#0B0B0B] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-white/[0.1] dark:hover:text-[#FFFFFF]"
            >
              <GraduationCap className="h-3.5 w-3.5 text-[#333333] dark:text-[#FFFFFF]" />
              <span>میز دانشگاه</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Quick Add */}
      <QuickAddBar />

      {/* First-Time Onboarding Quick Start */}
      {courses.length === 0 && todayBlocks.length === 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-4 py-3.5 dark:border-[#333333] dark:bg-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0B0B0B] dark:text-white">
              شروع سریع ترم جدید
            </p>
            <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
              درس‌های ترم را ثبت کنید یا برنامه آماده / لینک هم‌کلاسی‌ها را وارد کنید.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('university')}
              className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#ebebeb] active:scale-95 dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF] dark:hover:bg-[#262626]"
            >
              افزودن درس
            </button>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-3 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              قالب آماده و تایم‌تیبل
            </button>
          </div>
        </section>
      )}

      {/* 3. Main Action Cards: Now/Next Class + Today's Tasks */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card A: Now / Next Class + Rest of Today */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgba(11,11,11,0.08)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div>
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  currentBlock
                    ? 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                    : 'bg-[#333333]/10 text-[#333333] dark:text-[#FFFFFF]'
                }`}
              >
                {currentBlock ? (
                  <>
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    هم‌اکنون
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    برنامه بعدی
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-xs font-semibold text-[#0B0B0B] transition hover:text-[#0B0B0B] dark:text-[#FFFFFF] dark:hover:text-[#FFFFFF]"
              >
                مشاهده تایم‌تیبل
              </button>
            </div>

            {activeOrNext ? (
              <div className="mt-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    {activeCourseStyle && (
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${activeCourseStyle.dot}`}
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[#0B0B0B] dark:text-white">
                        {activeOrNext.title}
                      </h3>
                      <p className="mt-0.5 text-xs tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                        {formatMinutesToTime(activeOrNext.startMinutes)} تا{' '}
                        {formatMinutesToTime(activeOrNext.endMinutes)}
                      </p>
                    </div>
                  </div>
                  {activeOrNext.location && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#f4f4f4] px-2.5 py-1 text-[11px] font-medium text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                      <MapPin className="h-3 w-3" />
                      {activeOrNext.location}
                    </span>
                  )}
                </div>

                {currentBlock ? (
                  <div className="mt-3.5 space-y-1.5">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#D9D9D9]/80 dark:bg-[#262626]">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] transition-all dark:from-[#FFFFFF] dark:to-[#D9D9D9]"
                        style={{ width: `${currentProgressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                      {currentBlock.endMinutes - currentMinutes} دقیقه مانده تا پایان
                    </p>
                  </div>
                ) : (
                  nextBlock && (
                    <p className="mt-2.5 text-xs font-semibold tabular-nums text-[#0B0B0B] dark:text-[#FFFFFF]">
                      شروع تا {nextBlock.startMinutes - currentMinutes} دقیقه دیگر
                    </p>
                  )
                )}
              </div>
            ) : (
              <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-[#f4f4f4] px-3.5 py-3 dark:bg-[#262626]/70">
                <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                  امروز برنامه دیگری نداری
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setScheduleInitialTask(null);
                    setShowScheduleModal(true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0B0B0B]/[0.07] px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.12] active:scale-95 dark:bg-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.2]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن برنامه</span>
                </button>
              </div>
            )}
          </div>

          {remainingListBlocks.length > 0 && (
            <div className="mt-4 border-t border-[#D9D9D9] pt-3.5 dark:border-white/[0.07]">
              <p className="mb-2 text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                ادامه برنامه امروز
              </p>
              <div className="space-y-1.5">
                {remainingListBlocks.map((blk) => {
                  const crs = courses.find((c) => c.id === blk.courseId);
                  const dotClass = crs
                    ? getCourseColorStyle(crs.color).dot
                    : 'bg-[#0B0B0B] dark:bg-white';
                  return (
                    <div
                      key={blk.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#f4f4f4] px-3 py-2 text-xs transition hover:bg-[#f4f4f4] dark:bg-[#262626]/70 dark:hover:bg-[#262626]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                        <span className="truncate font-medium text-[#333333] dark:text-[#D9D9D9]">
                          {blk.title}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                        {formatMinutesToTime(blk.startMinutes)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Card B: Next Recommended Task + Today's Open Tasks */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgba(11,11,11,0.08)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f4] px-2.5 py-1 text-xs font-bold text-[#1A1A1A] dark:bg-white/[0.15] dark:text-[#FFFFFF]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                کار پیشنهادی بعدی
              </span>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-semibold tabular-nums text-[#0B0B0B] transition hover:text-[#0B0B0B] dark:text-[#FFFFFF] dark:hover:text-[#FFFFFF]"
              >
                همه کارها ({openTasksCount})
              </button>
            </div>

            {nextRecommendedTask ? (
              <div className="mt-3.5">
                <p className="truncate text-sm font-bold text-[#0B0B0B] dark:text-white">
                  {nextRecommendedTask.title}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                      getPriorityMeta(nextRecommendedTask.priority).badgeClass
                    }`}
                  >
                    {getPriorityMeta(nextRecommendedTask.priority).label}
                  </span>
                  <span className="text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                    {formatPersianDate(nextRecommendedTask.dueDate)}
                    {nextRecommendedTask.dueTime
                      ? ` • ${nextRecommendedTask.dueTime}`
                      : ''}
                  </span>
                </div>

                <div className="mt-3.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleTask(nextRecommendedTask.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] py-2.5 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] active:scale-95 dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
                  >
                    <Check className="h-4 w-4" />
                    <span>انجام شد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleInitialTask(nextRecommendedTask);
                      setShowScheduleModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-xs font-bold text-[#0B0B0B] transition hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#FFFFFF] dark:hover:bg-white/[0.08]"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    <span>زمان‌بندی</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-[#f4f4f4] px-3.5 py-3 dark:bg-[#262626]/70">
                <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                  کاری در انتظار انجام نیست
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0B0B0B]/[0.07] px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.12] active:scale-95 dark:bg-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.2]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ثبت کار جدید</span>
                </button>
              </div>
            )}
          </div>

          {todayOpenList.length > 0 && (
            <div className="mt-4 border-t border-[#D9D9D9] pt-3.5 dark:border-white/[0.07]">
              <p className="mb-2 text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                سایر کارهای امروز
              </p>
              <div className="space-y-1.5">
                {todayOpenList.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="group flex w-full items-center justify-between gap-2 rounded-xl bg-[#f4f4f4] px-3 py-2.5 text-right text-xs transition hover:bg-[#f4f4f4] dark:bg-[#262626]/70 dark:hover:bg-[#262626]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="h-4.5 w-4.5 shrink-0 rounded-md border-2 border-[#6B6B6B]/50 transition-colors group-hover:border-[#0B0B0B] dark:border-[#6B6B6B] dark:group-hover:border-white" />
                      <span className="truncate font-medium text-[#333333] dark:text-[#D9D9D9]">
                        {task.title}
                      </span>
                    </span>
                    {task.dueTime && (
                      <span className="shrink-0 text-[11px] tabular-nums text-[#6B6B6B]">
                        {task.dueTime}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 4. Practical Bottom Widgets: Quick Focus Launcher + Upcoming Exams */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Widget C: Live Mini Pomodoro */}
        <section className="flex items-center justify-between gap-3 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgba(11,11,11,0.08)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0B0B]/[0.07] px-2.5 py-1 text-xs font-bold text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <Timer className="h-3.5 w-3.5" />
              <span>تایمر تمرکز سریع</span>
            </div>
            <p className="mt-2 truncate text-xs text-[#6B6B6B] dark:text-[#6B6B6B]">
              {focusModeLabel}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-2xl font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                {formatTimerClock(secondsLeft)}
              </span>
              <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                {todayFocusSessions.length} جلسه امروز
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              type="button"
              onClick={toggleTimer}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold transition active:scale-95 ${
                isRunning
                  ? 'bg-[#333333] text-white dark:bg-[#6B6B6B] dark:text-white shadow-sm shadow-black/20 hover:bg-[#1A1A1A] dark:hover:bg-[#333333]'
                  : 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] text-white dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>توقف</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>شروع تمرکز</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('focus')}
              className="text-[11px] font-semibold text-[#6B6B6B] transition hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#D9D9D9]"
            >
              آمار و تنظیمات بیشتر
            </button>
          </div>
        </section>

        {/* Widget D: Upcoming Exams Countdown */}
        <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgba(11,11,11,0.08)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#333333]/10 px-2.5 py-1 text-xs font-bold text-[#333333] dark:text-[#FFFFFF]">
              <CalendarClock className="h-3.5 w-3.5" />
              امتحانات پیش‌رو
            </span>
            <button
              type="button"
              onClick={() => onNavigate('university')}
              className="text-xs font-semibold text-[#0B0B0B] transition hover:text-[#0B0B0B] dark:text-[#FFFFFF] dark:hover:text-[#FFFFFF]"
            >
              میز دانشگاه
            </button>
          </div>

          {upcomingExams.length > 0 ? (
            <div className="mt-3.5 space-y-2">
              {upcomingExams.map((exam) => {
                const days = getDaysUntil(exam.examDate);
                const badgeClass =
                  days === 0
                    ? 'bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 text-white dark:text-[#FFFFFF]'
                    : days <= 2
                    ? 'bg-[#333333]/12 text-[#0B0B0B] dark:bg-white/[0.14] dark:text-[#FFFFFF]'
                    : 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]';
                return (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => onNavigate('university')}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#f4f4f4] px-3 py-2.5 text-right transition hover:bg-[#f4f4f4] dark:bg-[#262626]/70 dark:hover:bg-[#262626]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                        {exam.title}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                        {formatPersianDate(exam.examDate)}
                        {exam.examTime ? ` • ساعت ${exam.examTime}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${badgeClass}`}
                    >
                      {days === 0
                        ? 'امروز!'
                        : days === 1
                        ? 'فردا'
                        : `${days} روز مانده`}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-[#f4f4f4] px-3.5 py-3 dark:bg-[#262626]/70">
              <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                فعلاً امتحانی ثبت نشده است
              </p>
              <button
                type="button"
                onClick={() => onNavigate('university')}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0B0B0B]/[0.07] px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.12] active:scale-95 dark:bg-white/[0.12] dark:text-[#FFFFFF] dark:hover:bg-white/[0.2]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن امتحان</span>
              </button>
            </div>
          )}
        </section>
      </div>

      <BlockModal
        isOpen={showScheduleModal}
        onClose={() => {
          setShowScheduleModal(false);
          setScheduleInitialTask(null);
        }}
        initialDay={getTodayDayOfWeek()}
        initialTask={scheduleInitialTask}
      />
    </div>
  );
};
