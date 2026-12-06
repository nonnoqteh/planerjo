import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  CalendarClock,
  CheckCircle2,
  CalendarRange,
  Check,
} from 'lucide-react';
import {
  PERSIAN_MONTHS,
  getJalaliMonthDays,
  getTodayJalali,
  toPersianDigits,
} from '../../utils/jalali';
import { formatPersianDate, getTodayDateInput } from '../../constants/tasks';
import {
  DAYS_OF_WEEK,
  dateStrToDayOfWeek,
  formatMinutesToTime,
} from '../../constants/timetable';
import { useFocus } from '../../hooks/useFocus';
import { useTasks } from '../../hooks/useTasks';
import { useTimetable } from '../../hooks/useTimetable';

export const PersianCalendarView: React.FC = () => {
  const todayJalali = useMemo(() => getTodayJalali(), []);
  const todayStr = getTodayDateInput();

  const [viewYear, setViewYear] = useState(todayJalali.jy);
  const [viewMonth, setViewMonth] = useState(todayJalali.jm);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const { exams } = useFocus();
  const { tasks, toggleTask } = useTasks();
  const { getBlocksForDay } = useTimetable();

  const days = useMemo(
    () => getJalaliMonthDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const leadingEmptyCount = days[0]?.weekdayIndex ?? 0;

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayJalali.jy);
    setViewMonth(todayJalali.jm);
    setSelectedDateStr(todayStr);
  };

  const selectedExams = exams.filter((e) => e.examDate === selectedDateStr);
  const selectedTasks = tasks.filter((t) => t.dueDate === selectedDateStr);
  const selectedDayOfWeek = dateStrToDayOfWeek(selectedDateStr);
  const selectedBlocks = getBlocksForDay(selectedDayOfWeek);
  const selectedDayLabel =
    DAYS_OF_WEEK.find((d) => d.id === selectedDayOfWeek)?.label ?? '';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      {/* Calendar Card */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none lg:col-span-7">
        {/* Month Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="ماه قبل"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] shadow-2xs transition hover:border-[#6B6B6B]/45 hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#333333]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <h2 className="min-w-28 text-center text-sm font-bold text-[#0B0B0B] dark:text-white">
              {PERSIAN_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
            </h2>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="ماه بعد"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] shadow-2xs transition hover:border-[#6B6B6B]/45 hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#333333]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="rounded-xl bg-[#0B0B0B]/[0.07] px-3 py-1.5 text-xs font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.1] active:scale-95 dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:hover:bg-white/[0.16]"
          >
            امروز
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="mb-1.5 grid grid-cols-7 text-center">
          {DAYS_OF_WEEK.map((d) => (
            <span
              key={d.id}
              className={`py-1 text-[11px] font-bold ${
                d.id === 'friday'
                  ? 'text-rose-500/90 dark:text-rose-400'
                  : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
              }`}
            >
              {d.shortLabel}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-11" />
          ))}

          {days.map((cell) => {
            const isSelected = cell.gregorianStr === selectedDateStr;
            const isToday = cell.gregorianStr === todayStr;
            const hasExam = exams.some((e) => e.examDate === cell.gregorianStr);
            const hasTask = tasks.some(
              (t) => t.dueDate === cell.gregorianStr && !t.completed
            );

            return (
              <button
                key={cell.gregorianStr}
                type="button"
                onClick={() => setSelectedDateStr(cell.gregorianStr)}
                className={`relative flex h-11 flex-col items-center justify-center rounded-2xl text-xs font-bold tabular-nums transition active:scale-95 ${
                  isSelected
                    ? 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]'
                    : isToday
                    ? 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] ring-1 ring-[#0B0B0B]/25 hover:bg-[#0B0B0B]/[0.1] dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:ring-white/30 dark:hover:bg-white/[0.16]'
                    : cell.isFriday
                    ? 'text-rose-500 hover:bg-rose-50/90 dark:text-rose-400 dark:hover:bg-rose-500/15'
                    : 'text-[#333333] hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#262626]'
                }`}
              >
                <span>{toPersianDigits(cell.jd)}</span>
                <div className="mt-0.5 flex items-center gap-0.5">
                  {hasExam && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-amber-300' : 'bg-amber-500'
                      }`}
                    />
                  )}
                  {hasTask && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-emerald-300' : 'bg-emerald-500'
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3.5 flex items-center justify-center gap-5 border-t border-[#D9D9D9] pt-3 text-[11px] font-medium text-[#6B6B6B] dark:border-white/[0.06] dark:text-[#D9D9D9]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            امتحان / ددلاین
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            کارهای مانده
          </span>
        </div>
      </section>

      {/* Selected Day Agenda */}
      <section className="space-y-2.5 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              برنامه {selectedDayLabel}
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
              {formatPersianDate(selectedDateStr)}
            </p>
          </div>
          {selectedDateStr === todayStr && (
            <span className="shrink-0 rounded-full border border-[#D9D9D9] bg-[#0B0B0B]/[0.07] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              امروز
            </span>
          )}
        </div>

        {selectedExams.length === 0 &&
          selectedTasks.length === 0 &&
          selectedBlocks.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#D9D9D9] bg-[#f4f4f4] px-4 py-6 text-center dark:border-white/[0.08] dark:bg-[#262626]/35">
              <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                برای این روز امتحان، کار یا کلاسی ثبت نشده است.
              </p>
              <p className="mt-1 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                می‌توانید از نمای روزانه یا بخش کارها برنامه اضافه کنید.
              </p>
            </div>
          )}

        {selectedExams.map((ex) => (
          <div
            key={ex.id}
            className="flex items-center justify-between rounded-2xl border border-amber-200/90 bg-amber-50/75 px-3.5 py-2.5 text-xs transition hover:bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10"
          >
            <span className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
              <CalendarClock className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
              {ex.title}
            </span>
            {ex.examTime && (
              <span dir="ltr" className="font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {ex.examTime}
              </span>
            )}
          </div>
        ))}

        {selectedTasks.map((task) => (
          <button
            key={task.id}
            type="button"
            onClick={() => toggleTask(task.id)}
            className="flex w-full items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-right text-xs transition hover:bg-emerald-50 active:scale-[0.99] dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/15"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                  task.completed
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-emerald-400 dark:border-emerald-500/60'
                }`}
              >
                {task.completed && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span
                className={`truncate font-semibold ${
                  task.completed
                    ? 'line-through text-[#6B6B6B] dark:text-[#6B6B6B]'
                    : 'text-[#1A1A1A] dark:text-[#D9D9D9]'
                }`}
              >
                {task.title}
              </span>
            </div>
            {task.dueTime ? (
              <span dir="ltr" className="text-[11px] font-medium tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                {task.dueTime}
              </span>
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            )}
          </button>
        ))}

        {selectedBlocks.map((blk) => (
          <div
            key={blk.id}
            className="flex items-center justify-between rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-xs transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:hover:bg-[#262626]"
          >
            <span className="flex items-center gap-1.5 font-semibold text-[#333333] dark:text-[#D9D9D9]">
              <CalendarRange className="h-3.5 w-3.5 text-[#0B0B0B] dark:text-[#FFFFFF]" />
              {blk.title}
            </span>
            <span dir="ltr" className="text-[11px] font-medium tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
              {formatMinutesToTime(blk.startMinutes)} -{' '}
              {formatMinutesToTime(blk.endMinutes)}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
};
