import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  BookOpen,
  MapPin,
  Clock,
  CalendarDays,
  Columns3,
  Calendar,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import {
  CATEGORY_OPTIONS,
  DAYS_OF_WEEK,
  MIN_TIMETABLE_MINUTES,
  TIMETABLE_HOURS,
  formatMinutesToTime,
  getCourseColorStyle,
  getTodayDayOfWeek,
} from '../../constants/timetable';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import type { DayOfWeek, TimetableBlock } from '../../types/timetable';
import { BlockModal } from '../timetable/BlockModal';
import { CoursesModal } from '../timetable/CoursesModal';
import { PersianCalendarView } from '../timetable/PersianCalendarView';
import { ShareScheduleModal } from '../timetable/ShareScheduleModal';

const HOUR_HEIGHT_PX = 60;
const TOTAL_TIMETABLE_MINUTES = 16 * 60; // 08:00 to 24:00 = 960 mins

interface TimetablePageProps {
  autoOpenShare?: boolean;
  onAutoOpenShareHandled?: () => void;
}

export const TimetablePage: React.FC<TimetablePageProps> = ({
  autoOpenShare = false,
  onAutoOpenShareHandled,
}) => {
  const { courses, blocks, getBlocksForDay } = useTimetable();
  const { tasks } = useTasks();
  const todayId = useMemo(() => getTodayDayOfWeek(), []);

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayId);
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [modalInitialStart, setModalInitialStart] = useState<number>(8 * 60);
  const [editingBlock, setEditingBlock] = useState<TimetableBlock | null>(null);
  const [isCoursesOpen, setIsCoursesOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(autoOpenShare);
  const [shareInitialTab, setShareInitialTab] = useState<'export' | 'import'>(
    autoOpenShare ? 'import' : 'export',
  );

  useEffect(() => {
    if (!autoOpenShare) return;
    setShareInitialTab('import');
    setIsShareOpen(true);
    onAutoOpenShareHandled?.();
  }, [autoOpenShare, onAutoOpenShareHandled]);

  const dayBlocks = getBlocksForDay(selectedDay);

  const getBlockVisual = (block: TimetableBlock) => {
    const course = courses.find((c) => c.id === block.courseId);
    const categoryDefault =
      CATEGORY_OPTIONS.find((c) => c.id === block.category)?.defaultColor ?? 'indigo';
    const style = getCourseColorStyle(course?.color ?? categoryDefault);
    const categoryLabel =
      CATEGORY_OPTIONS.find((c) => c.id === block.category)?.label ?? '';
    return { course, style, categoryLabel };
  };

  const openAddAtHour = (day: DayOfWeek, hour: number) => {
    setSelectedDay(day);
    setEditingBlock(null);
    setModalInitialStart(hour * 60);
    setIsBlockModalOpen(true);
  };

  const openEditBlock = (block: TimetableBlock) => {
    setSelectedDay(block.day);
    setEditingBlock(block);
    setIsBlockModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-1 dark:border-white/[0.07] dark:bg-[#1A1A1A]">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'daily'
                ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#262626] dark:text-[#FFFFFF] dark:ring-white/10'
                : 'text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>روزانه</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'weekly'
                ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#262626] dark:text-[#FFFFFF] dark:ring-white/10'
                : 'text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>هفتگی</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('monthly')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              viewMode === 'monthly'
                ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#262626] dark:text-[#FFFFFF] dark:ring-white/10'
                : 'text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>ماهانه</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingBlock(null);
              setModalInitialStart(8 * 60);
              setIsBlockModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>برنامه جدید</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCoursesOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-white/95 px-3 py-2 text-xs font-bold text-[#333333] shadow-2xs transition hover:border-[#6B6B6B]/45 hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#262626]"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#0B0B0B] dark:text-[#FFFFFF]" />
            <span className="tabular-nums">مدیریت درس‌ها ({courses.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsShareOpen(true)}
            title="قالب آماده و اشتراک‌گذاری با هم‌کلاسی‌ها"
            className="flex items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-[#0B0B0B]/[0.07] px-3 py-2 text-xs font-bold text-[#0B0B0B] shadow-2xs transition hover:border-[#6B6B6B] hover:bg-[#0B0B0B]/[0.1] active:scale-95 dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:hover:border-[#6B6B6B] dark:hover:bg-white/[0.16]"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">قالب آماده و اشتراک</span>
            <span className="sm:hidden">قالب و اشتراک</span>
          </button>
        </div>
      </div>

      {viewMode === 'monthly' ? (
        <PersianCalendarView />
      ) : viewMode === 'daily' ? (
        <>
          {/* Saturday to Friday Day Selector */}
          <div className="grid grid-cols-7 gap-1 rounded-2xl border border-[#D9D9D9] bg-white/95 p-1.5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
            {DAYS_OF_WEEK.map((d) => {
              const isSelected = selectedDay === d.id;
              const isToday = todayId === d.id;
              const count = blocks.filter((b) => b.day === d.id).length;

              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDay(d.id)}
                  className={`relative flex flex-col items-center justify-center rounded-xl py-2 transition ${
                    isSelected
                      ? 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]'
                      : isToday
                      ? 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] ring-1 ring-[#0B0B0B]/20 hover:bg-[#0B0B0B]/[0.1] dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:ring-white/25 dark:hover:bg-white/[0.16]'
                      : 'text-[#6B6B6B] hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#262626]'
                  }`}
                >
                  <span className="text-[11px] font-bold sm:hidden">{d.shortLabel}</span>
                  <span className="hidden text-[11px] font-bold sm:inline">{d.label}</span>
                  <span
                    className={`mt-1 h-1.5 w-1.5 rounded-full ${
                      count > 0
                        ? isSelected
                          ? 'bg-white dark:bg-[#0B0B0B]'
                          : 'bg-[#0B0B0B] dark:bg-white'
                        : isToday
                        ? isSelected
                          ? 'bg-[#D9D9D9] dark:bg-[#333333]'
                          : 'bg-[#0B0B0B] dark:bg-white'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Selected Day Title */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#1A1A1A] dark:text-white">
              برنامه {DAYS_OF_WEEK.find((d) => d.id === selectedDay)?.label}
              {selectedDay === todayId && (
                <span className="mr-2 rounded-full border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.15] dark:text-[#D9D9D9]">
                  امروز
                </span>
              )}
            </h2>
            <span className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
              روی هر ساعت بزنید تا برنامه اضافه شود
            </span>
          </div>

          {/* 08:00 to 24:00 Vertical Timeline */}
          <div className="relative overflow-hidden rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] pt-4 pb-2 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
            <div
              className="relative"
              style={{ height: `${16 * HOUR_HEIGHT_PX + 24}px` }}
            >
              {/* Hour Grid Rows */}
              {TIMETABLE_HOURS.map((hour, index) => {
                const isLast = hour === 24;
                const isEven = index % 2 === 0;
                return (
                  <div
                    key={hour}
                    style={{
                      top: `${index * HOUR_HEIGHT_PX}px`,
                      height: isLast ? '24px' : `${HOUR_HEIGHT_PX}px`,
                    }}
                    className="absolute inset-x-0 flex items-start"
                  >
                    <div
                      dir="ltr"
                      className="w-14 shrink-0 -mt-2 text-center text-[11px] font-semibold tabular-nums text-[#6B6B6B] dark:text-[#D9D9D9]/80"
                    >
                      {String(hour).padStart(2, '0')}:00
                    </div>
                    {!isLast ? (
                      <button
                        type="button"
                        onClick={() => openAddAtHour(selectedDay, hour)}
                        aria-label={`افزودن برنامه در ساعت ${hour}`}
                        className={`group flex h-full flex-1 items-center justify-end border-t border-r border-[#D9D9D9] px-3 text-right transition hover:bg-[#0B0B0B]/[0.04] dark:border-white/[0.06] dark:hover:bg-white/[0.08] ${
                          isEven ? 'bg-[#f4f4f4] dark:bg-[#262626]/35' : 'bg-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B0B0B]/[0.07] px-2 py-0.5 text-[10px] font-semibold text-[#0B0B0B] opacity-0 transition group-hover:opacity-100 dark:bg-white/[0.12] dark:text-[#FFFFFF]">
                          <Plus className="h-3 w-3" />
                          افزودن
                        </span>
                      </button>
                    ) : (
                      <div className="flex-1 border-t border-[#D9D9D9] dark:border-white/[0.06]" />
                    )}
                  </div>
                );
              })}

              {/* Current Time Line for Today */}
              {selectedDay === todayId && (() => {
                const now = new Date();
                const nowMinutes = now.getHours() * 60 + now.getMinutes();
                if (
                  nowMinutes < MIN_TIMETABLE_MINUTES ||
                  nowMinutes > MIN_TIMETABLE_MINUTES + TOTAL_TIMETABLE_MINUTES
                ) {
                  return null;
                }
                const nowTopPx =
                  ((nowMinutes - MIN_TIMETABLE_MINUTES) / 60) * HOUR_HEIGHT_PX;
                return (
                  <div
                    style={{ top: `${nowTopPx}px` }}
                    className="pointer-events-none absolute right-14 left-0 z-10 flex items-center"
                  >
                    <span className="-mr-1.5 h-3 w-3 rounded-full bg-[#333333] dark:bg-[#6B6B6B] ring-2 ring-white dark:ring-[#1A1A1A]" />
                    <div className="h-[2px] flex-1 bg-[#333333] dark:bg-[#6B6B6B]/80" />
                  </div>
                );
              })()}

              {/* Empty Day Subtle Helper */}
              {dayBlocks.length === 0 && (
                <div className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center px-4">
                  <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#D9D9D9] bg-white/95 px-4 py-2.5 text-xs shadow-sm backdrop-blur-md dark:border-white/[0.07] dark:bg-[#262626]/95">
                    <span className="text-[#6B6B6B] dark:text-[#D9D9D9]">
                      {blocks.length === 0
                        ? 'برنامه هفتگی خالی است — از قالب آماده شروع کنید یا برنامه بسازید'
                        : 'هنوز برنامه‌ای برای این روز ثبت نشده است'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddAtHour(selectedDay, 9)}
                      className="rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                    >
                      + افزودن برنامه
                    </button>
                    {blocks.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShareInitialTab('import');
                          setIsShareOpen(true);
                        }}
                        className="rounded-xl border border-[#D9D9D9] bg-[#0B0B0B]/[0.07] px-2.5 py-1 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.1] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]"
                      >
                        قالب آماده / لینک هم‌کلاسی
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Placed Blocks */}
              {dayBlocks.map((block) => {
                const topPx =
                  ((block.startMinutes - MIN_TIMETABLE_MINUTES) / 60) *
                  HOUR_HEIGHT_PX;
                const heightPx = Math.max(
                  27,
                  ((block.endMinutes - block.startMinutes) / 60) * HOUR_HEIGHT_PX - 3
                );
                const { course, style, categoryLabel } = getBlockVisual(block);
                const linkedTask = block.taskId
                  ? tasks.find((t) => t.id === block.taskId)
                  : undefined;

                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => openEditBlock(block)}
                    style={{
                      top: `${topPx + 2}px`,
                      height: `${heightPx}px`,
                    }}
                    className={`absolute left-2 right-14 z-10 flex flex-col justify-between overflow-hidden rounded-2xl border ${
                      heightPx < 36 ? 'px-2.5 py-1' : 'p-2.5'
                    } text-right shadow-xs transition hover:shadow-md hover:brightness-[0.99] active:scale-[0.99] dark:hover:brightness-110 ${style.bg} ${style.border} ${
                      linkedTask?.completed ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p
                          className={`flex items-center gap-1 truncate text-xs font-bold leading-snug ${style.text} ${
                            linkedTask?.completed ? 'line-through' : ''
                          }`}
                        >
                          {linkedTask && (
                            <CheckCircle2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                linkedTask.completed
                                  ? 'text-[#1A1A1A] dark:text-[#FFFFFF]'
                                  : 'opacity-70'
                              }`}
                            />
                          )}
                          <span className="truncate">{block.title}</span>
                        </p>
                        {course && (
                          <p className="truncate text-[10px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                            {course.name}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#333333] ring-1 ring-black/5 backdrop-blur-xs dark:bg-[#1A1A1A]/60 dark:text-[#D9D9D9] dark:ring-white/10">
                        {categoryLabel}
                      </span>
                    </div>

                    {heightPx >= 48 && (
                      <div className="flex items-center gap-3 text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                        <span dir="ltr" className="inline-flex items-center gap-1 font-medium tabular-nums">
                          <Clock className="h-3 w-3 opacity-75" />
                          {formatMinutesToTime(block.startMinutes)} -{' '}
                          {formatMinutesToTime(block.endMinutes)}
                        </span>
                        {block.location && (
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                            {block.location}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        /* Weekly Overview: Days in Right Column, 1-hour blocks (08:00 to 24:00) in Rows */
        <div className="overflow-x-auto rounded-3xl border border-[#D9D9D9] bg-white/95 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="min-w-[1100px]">
            {/* Top Header Row: Days Label + 16 Hourly Columns (08-09 ... 23-24) */}
            <div className="grid grid-cols-[84px_1fr] border-b border-[#D9D9D9] bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]">
              <div className="sticky right-0 z-20 flex items-center justify-center border-l border-[#D9D9D9] bg-[#f4f4f4] py-2.5 text-[11px] font-bold text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#6B6B6B]">
                روز / ساعت
              </div>
              <div className="grid grid-cols-16">
                {TIMETABLE_HOURS.slice(0, 16).map((hour) => (
                  <div
                    key={hour}
                    dir="ltr"
                    className="border-l border-[#D9D9D9] py-2.5 text-center text-[10px] font-bold tabular-nums text-[#6B6B6B] last:border-l-0 dark:border-white/[0.06] dark:text-[#6B6B6B]"
                  >
                    {String(hour).padStart(2, '0')}-{String(hour + 1).padStart(2, '0')}
                  </div>
                ))}
              </div>
            </div>

            {/* 7 Day Rows */}
            <div className="divide-y divide-[#D9D9D9] dark:divide-white/[0.06]">
              {DAYS_OF_WEEK.map((d) => {
                const rowBlocks = getBlocksForDay(d.id);
                const isToday = d.id === todayId;

                return (
                  <div
                    key={d.id}
                    className="grid grid-cols-[84px_1fr]"
                  >
                    {/* Sticky Right-Hand Day Cell */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDay(d.id);
                        setViewMode('daily');
                      }}
                      className={`sticky right-0 z-20 flex flex-col items-center justify-center border-l border-[#D9D9D9] px-2 py-3 text-xs font-bold transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:hover:bg-[#262626] ${
                        isToday
                          ? 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                          : 'bg-white/95 text-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]'
                      }`}
                    >
                      <span>{d.label}</span>
                      {isToday && (
                        <span className="mt-0.5 text-[9px] font-semibold text-[#1A1A1A] dark:text-[#FFFFFF]">
                          امروز
                        </span>
                      )}
                    </button>

                    {/* 16 One-Hour Slots + Placed Blocks */}
                    <div className="relative grid h-14 grid-cols-16">
                      {TIMETABLE_HOURS.slice(0, 16).map((hour, idx) => (
                        <button
                          key={hour}
                          type="button"
                          onClick={() => openAddAtHour(d.id, hour)}
                          aria-label={`${d.label} ساعت ${hour}`}
                          className={`group flex h-full items-center justify-center border-l border-[#D9D9D9] transition hover:bg-[#0B0B0B]/[0.05] last:border-l-0 dark:border-white/[0.06] dark:hover:bg-white/[0.08] ${
                            idx % 2 === 0 ? 'bg-[#f4f4f4] dark:bg-[#262626]/30' : ''
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5 text-[#1A1A1A] opacity-0 transition group-hover:opacity-100 dark:text-[#FFFFFF]" />
                        </button>
                      ))}

                      {rowBlocks.map((block) => {
                        const rightPct =
                          ((block.startMinutes - MIN_TIMETABLE_MINUTES) /
                            TOTAL_TIMETABLE_MINUTES) *
                          100;
                        const widthPct =
                          ((block.endMinutes - block.startMinutes) /
                            TOTAL_TIMETABLE_MINUTES) *
                          100;
                        const { style } = getBlockVisual(block);
                        const linkedTask = block.taskId
                          ? tasks.find((t) => t.id === block.taskId)
                          : undefined;

                        return (
                          <button
                            key={block.id}
                            type="button"
                            onClick={() => openEditBlock(block)}
                            style={{
                              right: `calc(${rightPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                            }}
                            className={`absolute inset-y-1 z-10 flex flex-col justify-center overflow-hidden rounded-xl border px-2 text-right shadow-xs transition hover:shadow-sm hover:brightness-[0.99] active:scale-[0.98] dark:hover:brightness-110 ${style.bg} ${style.border} ${
                              linkedTask?.completed ? 'opacity-60' : ''
                            }`}
                          >
                            <p
                              className={`truncate text-[11px] font-bold ${style.text} ${
                                linkedTask?.completed ? 'line-through' : ''
                              }`}
                            >
                              {block.title}
                            </p>
                            <span
                              dir="ltr"
                              className="truncate text-[9px] font-medium tabular-nums text-[#6B6B6B] dark:text-[#D9D9D9]"
                            >
                              {formatMinutesToTime(block.startMinutes)}–
                              {formatMinutesToTime(block.endMinutes)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <BlockModal
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        initialDay={selectedDay}
        initialStartMinutes={modalInitialStart}
        editingBlock={editingBlock}
      />

      <CoursesModal
        isOpen={isCoursesOpen}
        onClose={() => setIsCoursesOpen(false)}
      />

      <ShareScheduleModal
        isOpen={isShareOpen}
        onClose={() => {
          setIsShareOpen(false);
          setShareInitialTab('export');
        }}
        initialTab={shareInitialTab}
      />
    </div>
  );
};
