import React, { useEffect, useMemo, useState } from 'react';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  CalendarClock,
  BarChart3,
  Plus,
  Trash2,
  MapPin,
  Flame,
  CheckCircle2,
  BookOpen,
  Award,
} from 'lucide-react';
import {
  POMODORO_DURATIONS,
  getDaysUntil,
  useFocus,
} from '../../hooks/useFocus';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import { DAYS_OF_WEEK, calculateTermGPA } from '../../constants/timetable';
import { getCourseColorStyle } from '../../constants/timetable';
import { formatPersianDate, getTodayDateInput } from '../../constants/tasks';
import type { PomodoroMode } from '../../types/focus';
import { DonutChart, type DonutSegment } from '../common/DonutChart';
import { JalaliDatePicker } from '../common/JalaliDatePicker';

type FocusSubTab = 'pomodoro' | 'exams' | 'stats';

export const FocusPage: React.FC = () => {
  const {
    exams,
    sessions,
    mode,
    focusMinutes,
    secondsLeft,
    isRunning,
    selectedCourseId,
    selectedTaskId,
    setFocusDuration,
    setSelectedCourseId,
    setSelectedTaskId,
    switchMode,
    toggleTimer,
    resetTimer,
    addExam,
    deleteExam,
  } = useFocus();

  const { courses, blocks, getBlocksForDay } = useTimetable();
  const { tasks } = useTasks();

  const [subTab, setSubTab] = useState<FocusSubTab>('pomodoro');
  const [customMinutesDraft, setCustomMinutesDraft] = useState(() => String(focusMinutes));

  useEffect(() => {
    setCustomMinutesDraft(String(focusMinutes));
  }, [focusMinutes]);

  // Exam form state
  const [showExamForm, setShowExamForm] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(getTodayDateInput());
  const [examTime, setExamTime] = useState('09:00');
  const [examCourseId, setExamCourseId] = useState('');
  const [examLocation, setExamLocation] = useState('');
  const [examError, setExamError] = useState<string | null>(null);

  // Pomodoro calculations
  const totalSeconds =
    mode === 'focus' ? focusMinutes * 60 : POMODORO_DURATIONS[mode];
  const progress = (totalSeconds - secondsLeft) / totalSeconds;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const todayLocalDate = getTodayDateInput();
  const todaySessions = sessions.filter((s) => {
    const d = new Date(s.completedAt);
    if (Number.isNaN(d.getTime())) return false;
    const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return localDate === todayLocalDate;
  });
  const todayFocusMinutes = todaySessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  // Sorted exams
  const sortedExams = useMemo(
    () =>
      [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [exams]
  );

  // Weekly stats
  const weeklyHoursByDay = useMemo(
    () =>
      DAYS_OF_WEEK.map((d) => {
        const dayMinutes = getBlocksForDay(d.id).reduce(
          (sum, b) => sum + (b.endMinutes - b.startMinutes),
          0
        );
        return {
          ...d,
          hours: Number((dayMinutes / 60).toFixed(1)),
        };
      }),
    [getBlocksForDay]
  );
  const maxDayHours = Math.max(4, ...weeklyHoursByDay.map((d) => d.hours));
  const totalWeeklyHours = weeklyHoursByDay.reduce((s, d) => s + d.hours, 0);
  const completedTasks = tasks.filter((t) => t.completed).length;
  const highPendingTasks = tasks.filter((t) => !t.completed && t.priority === 'high').length;
  const otherPendingTasks = tasks.filter((t) => !t.completed && t.priority !== 'high').length;
  const taskRate =
    tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const gpaStats = useMemo(() => calculateTermGPA(courses), [courses]);

  const taskDonutSegments: DonutSegment[] = [
    {
      label: 'تکمیل‌شده',
      value: completedTasks,
      color: '#333333',
      dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]',
    },
    {
      label: 'فوری / اولویت زیاد',
      value: highPendingTasks,
      color: '#0B0B0B',
      dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF]',
    },
    {
      label: 'سایر کارهای مانده',
      value: otherPendingTasks,
      color: '#6B6B6B',
      dotClass: 'bg-[#6B6B6B]',
    },
  ];

  const scheduleCategorySegments: DonutSegment[] = useMemo(() => {
    const sumHours = (cat: 'class' | 'study' | 'personal' | 'rest') =>
      Number(
        (
          blocks
            .filter((b) => b.category === cat)
            .reduce((s, b) => s + (b.endMinutes - b.startMinutes), 0) / 60
        ).toFixed(1)
      );

    return [
      { label: 'کلاس درسی', value: sumHours('class'), color: '#1A1A1A', dotClass: 'bg-[#0B0B0B] dark:bg-white' },
      { label: 'مطالعه / تمرین', value: sumHours('study'), color: '#333333', dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]' },
      { label: 'برنامه شخصی', value: sumHours('personal'), color: '#6B6B6B', dotClass: 'bg-[#333333] dark:bg-[#6B6B6B]' },
      { label: 'استراحت', value: sumHours('rest'), color: '#6B6B6B', dotClass: 'bg-[#6B6B6B]' },
    ];
  }, [blocks]);

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    setExamError(null);
    if (!examTitle.trim()) {
      setExamError('عنوان امتحان یا پروژه الزامی است.');
      return;
    }
    addExam({
      title: examTitle,
      examDate,
      examTime: examTime || undefined,
      courseId: examCourseId || undefined,
      location: examLocation,
    });
    setExamTitle('');
    setExamLocation('');
    setShowExamForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-1.5 shadow-xs dark:border-white/[0.07] dark:bg-[#1A1A1A]">
        {(
          [
            { id: 'pomodoro', label: 'تایمر تمرکز', icon: Timer },
            { id: 'exams', label: 'امتحانات پیش‌رو', icon: CalendarClock },
            { id: 'stats', label: 'آمار مطالعه', icon: BarChart3 },
          ] as { id: FocusSubTab; label: string; icon: React.ElementType }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:gap-2 sm:text-xs ${
                active
                  ? 'bg-white text-[#1A1A1A] shadow-sm dark:bg-[#262626] dark:text-[#FFFFFF]'
                  : 'text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. POMODORO TAB */}
      {subTab === 'pomodoro' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 text-center shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none lg:col-span-7">
            {/* Mode Pills */}
            <div className="inline-flex rounded-2xl bg-[#f4f4f4] p-1 dark:bg-[#262626]">
              {(
                [
                  { id: 'focus', label: `تمرکز ${focusMinutes}د` },
                  { id: 'shortBreak', label: 'استراحت ۵د' },
                  { id: 'longBreak', label: 'استراحت ۱۵د' },
                ] as { id: PomodoroMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchMode(m.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    mode === m.id
                      ? 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40'
                      : 'text-[#6B6B6B] hover:text-[#1A1A1A] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Flexible Focus Duration Selector (25 / 50 / 90 + Custom) */}
            {mode === 'focus' && (
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                {[
                  { mins: 25, label: '۲۵د کلاسیک' },
                  { mins: 50, label: '۵۰د عمیق' },
                  { mins: 90, label: '۹۰د پژوهشی' },
                ].map((preset) => (
                  <button
                    key={preset.mins}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setFocusDuration(preset.mins)}
                    className={`rounded-xl px-3 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                      focusMinutes === preset.mins
                        ? 'bg-[#0B0B0B]/[0.07] text-[#1A1A1A] ring-1 ring-[#0B0B0B]/25 dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:ring-white/30'
                        : 'bg-[#f4f4f4] text-[#6B6B6B] hover:text-[#1A1A1A] dark:bg-[#262626] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1 rounded-xl bg-[#f4f4f4] px-2.5 py-1 text-[11px] font-semibold text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                  <span>دلخواه:</span>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    dir="ltr"
                    disabled={isRunning}
                    value={customMinutesDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setCustomMinutesDraft(raw);
                      if (!raw.trim()) return;
                      const val = Number(raw);
                      if (Number.isFinite(val) && val >= 5 && val <= 180) {
                        setFocusDuration(Math.round(val));
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number(customMinutesDraft);
                      if (!Number.isFinite(parsed) || customMinutesDraft.trim() === '') {
                        setCustomMinutesDraft(String(focusMinutes));
                        return;
                      }
                      const clamped = Math.min(180, Math.max(5, Math.round(parsed)));
                      setFocusDuration(clamped);
                      setCustomMinutesDraft(String(clamped));
                    }}
                    className="w-11 bg-transparent text-center text-base font-bold tabular-nums outline-none disabled:opacity-50 sm:text-xs"
                  />
                  <span>د</span>
                </label>
              </div>
            )}

            {/* Circular Timer */}
            <div className="relative mx-auto my-6 flex h-52 w-52 items-center justify-center">
              {/* Ambient Ring Glow */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-2 rounded-full blur-2xl transition-opacity duration-500 ${
                  isRunning ? 'opacity-60' : 'opacity-30'
                } ${
                  mode === 'focus'
                    ? 'bg-gradient-to-tr from-[#0B0B0B]/10 via-[#333333]/10 to-[#6B6B6B]/5 dark:from-white/15 dark:via-[#D9D9D9]/10 dark:to-[#6B6B6B]/10'
                    : 'bg-[#0B0B0B]/10 dark:bg-white/10'
                }`}
              />
              <svg className="relative h-full w-full -rotate-90" viewBox="0 0 192 192">
                <defs>
                  <linearGradient id="cobalt-timer-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
                    <stop offset="55%" stopColor="currentColor" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0.5" />
                  </linearGradient>
                </defs>
                <circle
                  cx="96"
                  cy="96"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-[#EBEBEB] dark:text-[#262626]"
                />
                <circle
                  cx="96"
                  cy="96"
                  r={radius}
                  fill="none"
                  stroke={mode === 'focus' ? 'url(#cobalt-timer-ring)' : 'currentColor'}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={`transition-all duration-500 ${
                    mode === 'focus'
                      ? 'text-[#0B0B0B] drop-shadow-[0_0_8px_rgba(11,11,11,0.18)] dark:text-white dark:drop-shadow-[0_0_10px_rgba(255,255,255,0.22)]'
                      : 'text-[#0B0B0B] drop-shadow-[0_0_8px_rgba(16,185,129,0.25)] dark:drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  dir="ltr"
                  className="text-4xl font-extrabold tracking-tight tabular-nums text-[#0B0B0B] dark:text-white"
                >
                  {mins}:{secs}
                </span>
                <span className="mt-1.5 rounded-full bg-[#f4f4f4] px-3 py-0.5 text-[11px] font-semibold text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                  {mode === 'focus'
                    ? 'زمان مطالعه عمیق'
                    : mode === 'longBreak'
                    ? 'استراحت طولانی'
                    : 'استراحت کوتاه'}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetTimer}
                aria-label="بازنشانی تایمر"
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] transition hover:border-[#D9D9D9] hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:bg-[#333333]"
              >
                <RotateCcw className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={toggleTimer}
                className="flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-8 text-sm font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95"
              >
                {isRunning ? (
                  <>
                    <Pause className="h-5 w-5" />
                    <span>توقف</span>
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5" />
                    <span>شروع</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Side Panel: Today's Summary & Course/Task Linking */}
          <div className="space-y-5 lg:col-span-5">
            {/* Today's Focus Summary */}
            <section className="flex items-center justify-between rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] px-5 py-4 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D9D9D9]/65 text-[#333333] dark:bg-[#333333]/12 dark:text-[#D9D9D9]">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#0B0B0B] dark:text-white">
                    مطالعه امروز
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                    {todaySessions.length} پومودوروی تکمیل‌شده
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-[#0B0B0B]/[0.07] px-3.5 py-1.5 text-sm font-extrabold tabular-nums text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                {todayFocusMinutes} دقیقه
              </span>
            </section>

            {/* Optional Course & Task selectors */}
            <section className="space-y-3.5 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
              <div>
                <h3 className="text-xs font-extrabold text-[#0B0B0B] dark:text-white">
                  اتصال جلسه به درس یا کار
                </h3>
                <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                  برای ثبت دقیق‌تر آمار مطالعه، درس یا کار هدف را انتخاب کن.
                </p>
              </div>

              {courses.length > 0 || tasks.filter((t) => !t.completed).length > 0 ? (
                <div className="space-y-3 text-right">
                  {courses.length > 0 && (
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                        درس مرتبط (اختیاری)
                      </span>
                      <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-medium text-[#333333] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                      >
                        <option value="">بدون انتخاب درس</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {tasks.filter((t) => !t.completed).length > 0 && (
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                        کار مرتبط (اختیاری)
                      </span>
                      <select
                        value={selectedTaskId}
                        onChange={(e) => setSelectedTaskId(e.target.value)}
                        className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-medium text-[#333333] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                      >
                        <option value="">بدون انتخاب کار</option>
                        {tasks
                          .filter((t) => !t.completed)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                </div>
              ) : (
                <p className="rounded-2xl bg-[#f4f4f4] px-3.5 py-3 text-[11px] text-[#6B6B6B] dark:bg-[#262626]/70 dark:text-[#6B6B6B]">
                  هنوز درس یا کار بازی ثبت نشده است.
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 2. EXAMS & DEADLINES TAB */}
      {subTab === 'exams' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-[#0B0B0B] dark:text-white">
                شمارش معکوس امتحانات و پروژه‌ها
              </h2>
              <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                تاریخ آزمون‌ها و تحویل تکالیف مهم را ثبت کن
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExamForm((v) => !v)}
              className="flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>افزودن</span>
            </button>
          </div>

          {showExamForm && (
            <form
              onSubmit={handleAddExam}
              className="space-y-3 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none"
            >
              {examError && (
                <p className="text-xs font-medium text-[#1A1A1A] dark:text-[#D9D9D9]">{examError}</p>
              )}
              <input
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="عنوان (مثلاً میان‌ترم فیزیک یا تحویل پروژه)"
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                    تاریخ امتحان
                  </span>
                  <JalaliDatePicker value={examDate} onChange={setExamDate} />
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                    ساعت (اختیاری)
                  </span>
                  <input
                    type="time"
                    dir="ltr"
                    value={examTime}
                    onChange={(e) => setExamTime(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {courses.length > 0 && (
                  <select
                    value={examCourseId}
                    onChange={(e) => setExamCourseId(e.target.value)}
                    className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  >
                    <option value="">درس مرتبط</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={examLocation}
                  onChange={(e) => setExamLocation(e.target.value)}
                  placeholder="محل برگزاری (اختیاری)"
                  className={`rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs ${
                    courses.length === 0 ? 'col-span-2' : ''
                  }`}
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
              >
                ثبت امتحان / ددلاین
              </button>
            </form>
          )}

          {sortedExams.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D9D9D9] bg-[#FFFFFF] p-10 text-center shadow-xs dark:border-[#333333] dark:bg-[#1A1A1A]/60">
              <CalendarClock className="mx-auto h-10 w-10 text-[#D9D9D9] dark:text-[#6B6B6B]" />
              <p className="mt-3 text-sm font-bold text-[#333333] dark:text-[#D9D9D9]">
                امتحان یا ددلاینی ثبت نشده
              </p>
              {!showExamForm && (
                <button
                  type="button"
                  onClick={() => setShowExamForm(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-4 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>افزودن امتحان یا ددلاین</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sortedExams.map((exam) => {
                const days = getDaysUntil(exam.examDate);
                const course = courses.find((c) => c.id === exam.courseId);
                const courseStyle = course
                  ? getCourseColorStyle(course.color)
                  : null;

                let badgeLabel = `${days} روز مانده`;
                let badgeClass =
                  'border border-[#D9D9D9] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]';
                if (days === 0) {
                  badgeLabel = 'امروز!';
                  badgeClass =
                    'border border-[#333333]/50 bg-[#D9D9D9] text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/20 dark:text-[#FFFFFF]';
                } else if (days === 1) {
                  badgeLabel = 'فردا';
                  badgeClass =
                    'border border-[#D9D9D9] bg-[#D9D9D9]/65 text-[#333333] dark:border-[#6B6B6B]/60 dark:bg-[#333333]/15 dark:text-[#FFFFFF]';
                } else if (days < 0) {
                  badgeLabel = 'گذشته';
                  badgeClass =
                    'border border-[#D9D9D9] bg-[#ebebeb] text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#6B6B6B]';
                }

                return (
                  <div
                    key={exam.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition hover:border-[#D9D9D9] hover:shadow-md dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none dark:hover:border-[#6B6B6B]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                        {course && courseStyle && (
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${courseStyle.bg} ${courseStyle.border} ${courseStyle.text}`}
                          >
                            {course.name}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-sm font-bold text-[#0B0B0B] dark:text-white">
                        {exam.title}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                        <span>
                          {formatPersianDate(exam.examDate)}
                          {exam.examTime ? ` • ${exam.examTime}` : ''}
                        </span>
                        {exam.location && (
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <MapPin className="h-3 w-3" />
                            {exam.location}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteExam(exam.id)}
                      aria-label="حذف امتحان"
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#333333] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. STATS TAB */}
      {subTab === 'stats' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Top KPI & GPA Row */}
          <div className="grid grid-cols-2 gap-4 lg:col-span-12 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 text-center shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4f4f4] text-[#1A1A1A] dark:bg-white/[0.15] dark:text-[#FFFFFF]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="mt-2 text-lg font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                {taskRate}%
              </p>
              <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                تکمیل کارها
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 text-center shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4f4f4] text-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="mt-2 text-lg font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                {totalWeeklyHours}
              </p>
              <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                ساعت برنامه هفته
              </p>
            </div>

            <div className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 text-center shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#f4f4f4] text-[#333333] dark:bg-[#333333]/12 dark:text-[#D9D9D9]">
                <Flame className="h-5 w-5" />
              </div>
              <p className="mt-2 text-lg font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                {sessions.length}
              </p>
              <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                کل پومودوروها
              </p>
            </div>

            {/* GPA & Units Summary Card */}
            <div className="rounded-2xl border border-[#D9D9D9] bg-gradient-to-br from-[#f4f4f4] to-[#FFFFFF] p-4 text-center dark:border-[#333333] dark:bg-[#333333]/10 dark:from-[#242424] dark:to-[#1A1A1A]">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#333333]/12 text-[#333333] dark:bg-[#333333]/15 dark:text-[#D9D9D9]">
                <Award className="h-5 w-5" />
              </div>
              <p className="mt-2 text-lg font-extrabold tabular-nums text-[#333333] dark:text-[#D9D9D9]">
                {gpaStats.gpa !== null ? gpaStats.gpa : '—'}
              </p>
              <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                معدل تخمینی ({gpaStats.totalUnits} واحد)
              </p>
            </div>
          </div>

          {/* Weekly Timetable Distribution Chart (Main Left/Right 7 cols) */}
          <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                ساعات برنامه‌ریزی‌شده در هفته
              </h3>
              <span className="rounded-full bg-[#f4f4f4] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#6B6B6B] dark:bg-[#262626] dark:text-[#6B6B6B]">
                {blocks.length} بلاک زمانی
              </span>
            </div>

            <div className="grid h-52 grid-cols-7 items-end gap-2 border-b border-[#D9D9D9]/70 pb-2 pt-4 dark:border-white/[0.07]">
              {weeklyHoursByDay.map((d) => {
                const heightPct = Math.round((d.hours / maxDayHours) * 100);
                return (
                  <div
                    key={d.id}
                    className="group flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[11px] font-bold tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                      {d.hours > 0 ? d.hours : ''}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        style={{ height: `${Math.max(8, heightPct)}%` }}
                        className={`w-full max-w-8 rounded-t-xl transition-all duration-300 ${
                          d.hours > 0
                            ? 'bg-gradient-to-t from-[#0B0B0B] via-[#333333] to-[#6B6B6B] dark:from-[#FFFFFF] dark:via-[#D9D9D9] dark:to-[#6B6B6B] shadow-xs shadow-black/15 group-hover:brightness-110'
                            : 'bg-[#ebebeb] dark:bg-[#262626]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-2 text-center">
              {weeklyHoursByDay.map((d) => (
                <span
                  key={d.id}
                  className="text-[11px] font-bold text-[#6B6B6B] dark:text-[#D9D9D9]"
                >
                  {d.shortLabel}
                </span>
              ))}
            </div>
          </section>

          {/* Donut Charts Column (5 cols) */}
          <div className="space-y-5 lg:col-span-5">
            {/* Task Status Donut Chart */}
            <DonutChart
              title="نمودار وضعیت کارها"
              centerValue={`${taskRate}%`}
              centerLabel="تکمیل"
              segments={taskDonutSegments}
              emptyText="هنوز کاری ثبت نشده است"
            />

            {/* Weekly Schedule Breakdown Donut Chart */}
            <DonutChart
              title="توزیع ساعات برنامه هفتگی"
              centerValue={`${totalWeeklyHours}س`}
              centerLabel="در هفته"
              segments={scheduleCategorySegments}
              emptyText="هنوز برنامه‌ای در تایم‌تیبل ثبت نشده است"
            />
          </div>
        </div>
      )}
    </div>
  );
};
