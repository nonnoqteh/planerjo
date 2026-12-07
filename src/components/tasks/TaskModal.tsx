import React, { useEffect, useState } from 'react';
import { X, Bell, Trash2, AlertCircle, Plus, Repeat, ListChecks } from 'lucide-react';
import {
  PRIORITY_OPTIONS,
  RECURRENCE_OPTIONS,
  REMINDER_OFFSET_OPTIONS,
  getTodayDateInput,
} from '../../constants/tasks';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import { JalaliDatePicker } from '../common/JalaliDatePicker';
import type {
  RecurrenceRule,
  StudentTask,
  SubtaskItem,
  TaskPriority,
} from '../../types/tasks';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTask?: StudentTask | null;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  editingTask,
}) => {
  const { courses } = useTimetable();
  const {
    addTask,
    updateTask,
    deleteTask,
    notificationPermission,
    requestNotificationPermission,
  } = useTasks();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(getTodayDateInput());
  const [dueTime, setDueTime] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(-1);
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNewSubtaskText('');
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setCourseId(editingTask.courseId ?? '');
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime ?? '');
      setReminderEnabled(editingTask.reminderEnabled);
      setReminderMinutesBefore(editingTask.reminderMinutesBefore);
      setRecurrence(editingTask.recurrence ?? 'none');
      setSubtasks(editingTask.subtasks ?? []);
    } else {
      setTitle('');
      setDescription('');
      setCourseId('');
      setPriority('medium');
      setDueDate(getTodayDateInput());
      setDueTime('');
      setReminderEnabled(false);
      setReminderMinutesBefore(-1);
      setRecurrence('none');
      setSubtasks([]);
    }
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleToggleReminder = async () => {
    const next = !reminderEnabled;
    setReminderEnabled(next);
    if (next && !dueTime) {
      setDueTime('18:00');
    }
    if (next && notificationPermission === 'default') {
      await requestNotificationPermission();
    }
  };

  const handleAddSubtask = () => {
    const clean = newSubtaskText.trim();
    if (!clean) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: clean,
        completed: false,
      },
    ]);
    setNewSubtaskText('');
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('عنوان کار الزامی است.');
      return;
    }
    if (!dueDate) {
      setError('تاریخ انجام کار الزامی است.');
      return;
    }
    if (reminderEnabled && !dueTime) {
      setError('برای فعال‌سازی یادآور، ساعت انجام کار را مشخص کنید.');
      return;
    }

    const payload = {
      title,
      description,
      courseId: courseId || undefined,
      priority,
      dueDate,
      dueTime: dueTime || undefined,
      reminderEnabled,
      reminderMinutesBefore,
      recurrence,
      subtasks: subtasks.length > 0 ? subtasks : undefined,
    };

    if (editingTask) {
      updateTask(editingTask.id, payload);
    } else {
      addTask(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingTask) return;
    deleteTask(editingTask.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTask ? 'ویرایش کار' : 'تعریف کار جدید'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-modal-pop max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3.5 dark:border-white/[0.07]">
          <h3 className="text-base font-extrabold text-[#0B0B0B] dark:text-white">
            {editingTask ? 'ویرایش کار' : 'تعریف کار جدید'}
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
          <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-3.5 py-2.5 text-xs font-medium text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              عنوان کار
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً حل تمرین سری ۳ معادلات"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              توضیحات (اختیاری)
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="جزئیات بیشتر یا شماره صفحات..."
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          {/* Subtasks Editor */}
          <div className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#333333] dark:text-[#D9D9D9]">
              <ListChecks className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
              <span>زیروظایف / مراحل انجام ({subtasks.length})</span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtaskText}
                onChange={(e) => setNewSubtaskText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="افزودن مرحله کوچک‌تر..."
                className="min-w-0 flex-1 rounded-xl border border-[#D9D9D9] bg-white px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                aria-label="افزودن زیروظیفه"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95 sm:h-9 sm:w-9"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {subtasks.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {subtasks.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs dark:bg-[#1A1A1A]"
                  >
                    <span className="truncate text-[#333333] dark:text-[#D9D9D9]">
                      {sub.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubtask(sub.id)}
                      aria-label="حذف زیروظیفه"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#333333] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Priority */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              اولویت
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPriority(opt.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                    priority === opt.id
                      ? `${opt.badgeClass} ring-2 ring-[#0B0B0B]/25 dark:ring-white/30`
                      : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] hover:bg-[#ebebeb] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:text-[#D9D9D9] dark:hover:bg-[#262626]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Course & Recurrence */}
          <div className="grid grid-cols-2 gap-2.5">
            {courses.length > 0 && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                  درس مرتبط
                </span>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                >
                  <option value="">عمومی</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className={`block ${courses.length === 0 ? 'col-span-2' : ''}`}>
              <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                <Repeat className="h-3.5 w-3.5 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                تکرار خودکار
              </span>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              >
                {RECURRENCE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                تاریخ انجام
              </span>
              <JalaliDatePicker value={dueDate} onChange={setDueDate} />
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                ساعت (اختیاری)
              </span>
              <input
                type="time"
                dir="ltr"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              />
            </label>
          </div>

          {/* Reminder Toggle */}
          <div className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                <span className="text-xs font-bold text-[#1A1A1A] dark:text-[#D9D9D9]">
                  یادآوری هوشمند
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                onClick={handleToggleReminder}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  reminderEnabled ? 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9]' : 'bg-[#D9D9D9] dark:bg-[#333333]'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full shadow transition-transform ${
                    reminderEnabled
                      ? 'rtl:-translate-x-5.5 ltr:translate-x-5.5 bg-white dark:bg-[#0B0B0B]'
                      : 'rtl:-translate-x-0.5 ltr:translate-x-0.5 bg-white'
                  }`}
                />
              </button>
            </div>

            {reminderEnabled && (
              <div className="mt-2.5">
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2 text-base font-semibold outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                >
                  {REMINDER_OFFSET_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex gap-2.5 pt-2">
            {editingTask && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="حذف کار"
                className="flex items-center justify-center rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-4 py-3 text-[#1A1A1A] transition hover:bg-[#D9D9D9] active:scale-95 dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#D9D9D9]"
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
              className="flex-1 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
            >
              {editingTask ? 'ذخیره تغییرات' : 'ثبت کار'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
