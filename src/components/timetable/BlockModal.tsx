import React, { useEffect, useMemo, useState } from 'react';
import { X, Trash2, AlertCircle, Repeat, Bell } from 'lucide-react';
import {
  CATEGORY_OPTIONS,
  DAYS_OF_WEEK,
  MAX_TIMETABLE_MINUTES,
  MIN_TIMETABLE_MINUTES,
  dateStrToDayOfWeek,
  formatMinutesToTime,
  getTimeSelectOptions,
} from '../../constants/timetable';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import type { BlockCategory, DayOfWeek, TimetableBlock } from '../../types/timetable';
import type { StudentTask } from '../../types/tasks';

interface BlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDay: DayOfWeek;
  initialStartMinutes?: number;
  editingBlock?: TimetableBlock | null;
  initialTask?: StudentTask | null;
}

const START_OPTIONS = getTimeSelectOptions(MIN_TIMETABLE_MINUTES, MAX_TIMETABLE_MINUTES - 30);
const END_OPTIONS = getTimeSelectOptions(MIN_TIMETABLE_MINUTES + 30, MAX_TIMETABLE_MINUTES);

export const BlockModal: React.FC<BlockModalProps> = ({
  isOpen,
  onClose,
  initialDay,
  initialStartMinutes = 8 * 60,
  editingBlock,
  initialTask,
}) => {
  const { courses, addBlock, updateBlock, deleteBlock } = useTimetable();
  const { tasks } = useTasks();

  const [day, setDay] = useState<DayOfWeek>(initialDay);
  const [startMinutes, setStartMinutes] = useState<number>(initialStartMinutes);
  const [endMinutes, setEndMinutes] = useState<number>(
    Math.min(MAX_TIMETABLE_MINUTES, initialStartMinutes + 60)
  );
  const [category, setCategory] = useState<BlockCategory>('class');
  const [courseId, setCourseId] = useState<string>('');
  const [taskId, setTaskId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [isRecurringWeekly, setIsRecurringWeekly] = useState(true);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pendingTasks = tasks.filter((t) => !t.completed || t.id === taskId);

  const startOptions = useMemo(() => {
    if (
      Number.isFinite(startMinutes) &&
      startMinutes >= MIN_TIMETABLE_MINUTES &&
      startMinutes <= MAX_TIMETABLE_MINUTES - 1 &&
      !START_OPTIONS.includes(startMinutes)
    ) {
      return [...START_OPTIONS, startMinutes].sort((a, b) => a - b);
    }
    return START_OPTIONS;
  }, [startMinutes]);

  const endOptions = useMemo(() => {
    const filtered = END_OPTIONS.filter((m) => m > startMinutes);
    if (
      Number.isFinite(endMinutes) &&
      endMinutes > startMinutes &&
      endMinutes <= MAX_TIMETABLE_MINUTES &&
      !filtered.includes(endMinutes)
    ) {
      return [...filtered, endMinutes].sort((a, b) => a - b);
    }
    return filtered;
  }, [startMinutes, endMinutes]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingBlock) {
      setDay(editingBlock.day);
      setStartMinutes(editingBlock.startMinutes);
      setEndMinutes(editingBlock.endMinutes);
      setCategory(editingBlock.category);
      setCourseId(editingBlock.courseId ?? '');
      setTaskId(editingBlock.taskId ?? '');
      setTitle(editingBlock.title);
      setLocation(editingBlock.location ?? '');
      setNotes(editingBlock.notes ?? '');
      setIsRecurringWeekly(editingBlock.isRecurringWeekly ?? true);
      setReminderEnabled(editingBlock.reminderEnabled ?? true);
    } else if (initialTask) {
      let defaultStart = Math.max(MIN_TIMETABLE_MINUTES, initialStartMinutes);
      if (initialTask.dueTime) {
        const [hh, mm] = initialTask.dueTime.split(':').map(Number);
        const mins = (Number.isFinite(hh) ? hh : 8) * 60 + (mm >= 30 ? 30 : 0);
        defaultStart = Math.min(
          MAX_TIMETABLE_MINUTES - 30,
          Math.max(MIN_TIMETABLE_MINUTES, mins)
        );
      }
      setDay(
        initialTask.dueDate ? dateStrToDayOfWeek(initialTask.dueDate) : initialDay
      );
      setStartMinutes(defaultStart);
      setEndMinutes(Math.min(MAX_TIMETABLE_MINUTES, defaultStart + 60));
      setCategory('study');
      setCourseId(initialTask.courseId ?? '');
      setTaskId(initialTask.id);
      setTitle(initialTask.title);
      setLocation('');
      setNotes(initialTask.description ?? '');
      setIsRecurringWeekly(false);
      setReminderEnabled(true);
    } else {
      const safeStart = Math.min(
        MAX_TIMETABLE_MINUTES - 30,
        Math.max(MIN_TIMETABLE_MINUTES, initialStartMinutes)
      );
      setDay(initialDay);
      setStartMinutes(safeStart);
      setEndMinutes(Math.min(MAX_TIMETABLE_MINUTES, safeStart + 60));
      setCategory('class');
      setCourseId('');
      setTaskId('');
      setTitle('');
      setLocation('');
      setNotes('');
      setIsRecurringWeekly(true);
      setReminderEnabled(true);
    }
  }, [isOpen, editingBlock, initialTask, initialDay, initialStartMinutes]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCourseSelect = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const selected = courses.find((c) => c.id === nextCourseId);
    if (selected) {
      if (!title.trim()) setTitle(selected.name);
      if (!location.trim() && selected.location) setLocation(selected.location);
    }
  };

  const handleTaskSelect = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    const selected = tasks.find((t) => t.id === nextTaskId);
    if (selected) {
      setTitle(selected.title);
      setCategory('study');
      if (selected.courseId) setCourseId(selected.courseId);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      day,
      startMinutes,
      endMinutes,
      category,
      courseId: courseId || undefined,
      taskId: taskId || undefined,
      title,
      location,
      notes,
      isRecurringWeekly,
      reminderEnabled,
    };

    const res = editingBlock
      ? updateBlock(editingBlock.id, payload)
      : addBlock(payload);

    if (!res.ok) {
      setError(res.error ?? 'خطا در ذخیره برنامه.');
      return;
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingBlock) return;
    deleteBlock(editingBlock.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingBlock ? 'ویرایش برنامه زمانی' : 'افزودن برنامه جدید'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-modal-pop max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3.5 dark:border-white/[0.07]">
          <h3 className="text-base font-bold text-[#0B0B0B] dark:text-white">
            {editingBlock
              ? 'ویرایش برنامه زمانی'
              : initialTask
              ? 'زمان‌بندی کار در تایم‌تیبل'
              : 'افزودن برنامه جدید'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#333333] dark:hover:bg-[#262626] dark:hover:text-[#FFFFFF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2.5 text-xs font-medium text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Category */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              نوع برنامه
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    category === opt.id
                      ? 'border-[#333333] bg-[#0B0B0B]/[0.07] text-[#0B0B0B] shadow-2xs dark:border-[#D9D9D9]/70 dark:bg-white/[0.1] dark:text-[#FFFFFF]'
                      : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] hover:border-[#6B6B6B]/45 hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#262626]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time-blocking: Task selector */}
          {pendingTasks.length > 0 && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                اتصال به کار (Time-Blocking)
              </span>
              <select
                value={taskId}
                onChange={(e) => handleTaskSelect(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-sm"
              >
                <option value="">بدون اتصال به کار</option>
                {pendingTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Course selector (optional) */}
          {courses.length > 0 && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                اتصال به درس (اختیاری)
              </span>
              <select
                value={courseId}
                onChange={(e) => handleCourseSelect(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-sm"
              >
                <option value="">بدون درس مرتبط</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Title */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              عنوان
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً کلاس ساختمان داده"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-sm"
            />
          </label>

          {/* Day & Time */}
          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                روز هفته
              </span>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayOfWeek)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-xs"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                شروع
              </span>
              <select
                dir="ltr"
                value={startMinutes}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setStartMinutes(nextStart);
                  if (endMinutes <= nextStart) {
                    setEndMinutes(Math.min(MAX_TIMETABLE_MINUTES, nextStart + 60));
                  }
                }}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-2.5 text-base font-semibold tabular-nums shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-xs"
              >
                {startOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMinutesToTime(m)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                پایان
              </span>
              <select
                dir="ltr"
                value={endMinutes}
                onChange={(e) => setEndMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-2.5 text-base font-semibold tabular-nums shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-xs"
              >
                {endOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMinutesToTime(m)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Location */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              مکان / شماره کلاس (اختیاری)
            </span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="مثلاً دانشکده فنی، کلاس ۲۰۲"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-sm"
            />
          </label>

          {/* Notes */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              یادداشت (اختیاری)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثلاً آوردن جزوه یا لپ‌تاپ"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] dark:focus:ring-white/15 sm:text-sm"
            />
          </label>

          {/* Weekly Recurring & Smart Alert Toggles */}
          <div className="space-y-1 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
            <label className="flex cursor-pointer items-center justify-between rounded-xl px-1.5 py-1.5 text-xs font-bold text-[#333333] transition hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#333333]">
              <span className="flex items-center gap-1.5">
                <Repeat className="h-3.5 w-3.5 text-[#0B0B0B] dark:text-[#FFFFFF]" />
                برنامه ثابت هفتگی (تکرار هر هفته)
              </span>
              <input
                type="checkbox"
                checked={isRecurringWeekly}
                onChange={(e) => setIsRecurringWeekly(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0B0B0B] dark:accent-white"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl px-1.5 py-1.5 text-xs font-bold text-[#333333] transition hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#333333]">
              <span className="flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5 text-[#6B6B6B] dark:text-[#D9D9D9]" />
                هشدار ۱ ساعت قبل و ۱۵ دقیقه قبل
              </span>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0B0B0B] dark:accent-white"
              />
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            {editingBlock && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="حذف برنامه"
                className="flex items-center justify-center rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-3.5 py-3 text-[#1A1A1A] transition hover:bg-[#D9D9D9] active:scale-95 dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#D9D9D9] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/20"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl border border-[#D9D9D9] py-3 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:text-[#D9D9D9] dark:hover:bg-[#262626]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              {editingBlock ? 'ذخیره تغییرات' : 'افزودن به تایم‌تیبل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
