import React, { useMemo, useState } from 'react';
import {
  Plus,
  Check,
  Bell,
  BellRing,
  Clock,
  Trash2,
  CheckCircle2,
  CalendarPlus,
  CalendarCheck2,
  Repeat,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  formatPersianDate,
  getPriorityMeta,
  getRecurrenceLabel,
  getTodayDateInput,
} from '../../constants/tasks';
import {
  DAYS_OF_WEEK,
  formatMinutesToTime,
  getCourseColorStyle,
  getTodayDayOfWeek,
} from '../../constants/timetable';
import { useTasks } from '../../hooks/useTasks';
import { useTimetable } from '../../hooks/useTimetable';
import type { StudentTask } from '../../types/tasks';
import { TaskModal } from '../tasks/TaskModal';
import { QuickAddBar } from '../tasks/QuickAddBar';
import { BlockModal } from '../timetable/BlockModal';

type TaskFilter = 'all' | 'today' | 'pending' | 'completed';
type TaskSort = 'deadline' | 'priority';

export const TasksPage: React.FC = () => {
  const {
    tasks,
    toggleTask,
    toggleSubtask,
    deleteTask,
    notificationPermission,
    requestNotificationPermission,
  } = useTasks();
  const { courses, blocks } = useTimetable();

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('deadline');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudentTask | null>(null);
  const [schedulingTask, setSchedulingTask] = useState<StudentTask | null>(null);

  const todayStr = getTodayDateInput();
  const completedCount = tasks.filter((t) => t.completed).length;
  const progressPercent =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const filteredTasks = useMemo(() => {
    const priorityRank = { high: 0, medium: 1, low: 2 };
    return tasks
      .filter((t) => {
        if (courseFilter !== 'all' && t.courseId !== courseFilter) return false;
        if (filter === 'today') return t.dueDate === todayStr;
        if (filter === 'pending') return !t.completed;
        if (filter === 'completed') return t.completed;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortBy === 'deadline') {
          if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          const timeCmp = (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
          if (timeCmp !== 0) return timeCmp;
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        const prioCmp = priorityRank[a.priority] - priorityRank[b.priority];
        if (prioCmp !== 0) return prioCmp;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [tasks, filter, courseFilter, sortBy, todayStr]);

  const openCreate = () => {
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const openEdit = (task: StudentTask) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Right Column (RTL first): Progress Summary, Filters, Sort & Quick-Add Tips */}
      <aside className="order-2 space-y-4 lg:order-1 lg:sticky lg:top-5 lg:col-span-4">
        {/* Progress Card */}
        <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[#0B0B0B] dark:text-white">
                  کارهای من
                </h2>
                <span className="rounded-full bg-[#0B0B0B]/[0.07] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                  {progressPercent}%
                </span>
              </div>
              <p className="mt-1 text-xs font-medium tabular-nums text-[#6B6B6B] dark:text-[#6B6B6B]">
                {completedCount} از {tasks.length} کار انجام شده
              </p>
            </div>

            <button
              type="button"
              onClick={openCreate}
              className="flex shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-3.5 py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0B]/30 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>کار با جزئیات</span>
            </button>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ebebeb] dark:bg-[#262626]">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#0B0B0B] via-[#333333] to-[#6B6B6B] dark:from-[#FFFFFF] dark:via-[#D9D9D9] dark:to-[#6B6B6B] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </section>

        {/* Notification Permission Banner */}
        {notificationPermission === 'default' && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-4 py-3 dark:border-[#333333] dark:bg-white/[0.08]">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#1A1A1A] dark:text-[#D9D9D9]">
              <BellRing className="h-4 w-4 shrink-0 text-[#1A1A1A] dark:text-[#FFFFFF]" />
              <span>برای دریافت نوتیفیکیشن یادآورها، دسترسی را فعال کنید.</span>
            </div>
            <button
              type="button"
              onClick={requestNotificationPermission}
              className="shrink-0 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-3.5 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              فعال‌سازی
            </button>
          </div>
        )}

        {/* Filters & Sort Card */}
        <section className="space-y-4 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
              <h3 className="text-xs font-extrabold text-[#0B0B0B] dark:text-white">
                فیلتر و مرتب‌سازی
              </h3>
            </div>
            <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
              {filteredTasks.length} مورد
            </span>
          </div>

          {/* Status Filter Pills */}
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#f4f4f4] p-1.5 dark:border dark:border-white/[0.07] dark:bg-[#262626]">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'today', label: 'امروز' },
                { id: 'pending', label: 'مانده' },
                { id: 'completed', label: 'تکمیل' },
              ] as { id: TaskFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  filter === tab.id
                    ? 'bg-white text-[#1A1A1A] shadow-sm dark:bg-[#1A1A1A] dark:text-[#FFFFFF]'
                    : 'text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Course Filter */}
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
              فیلتر بر اساس درس
            </span>
            <select
              aria-label="فیلتر بر اساس درس"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base font-semibold text-[#333333] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:focus:border-[#D9D9D9] sm:text-xs"
            >
              <option value="all">همه درس‌ها</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {/* Sort Controls */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
              مرتب‌سازی
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#f4f4f4] p-1 text-[11px] font-bold dark:border dark:border-white/[0.07] dark:bg-[#262626]">
              <button
                type="button"
                onClick={() => setSortBy('deadline')}
                className={`rounded-lg px-3 py-2 transition ${
                  sortBy === 'deadline'
                    ? 'bg-white text-[#1A1A1A] shadow-xs dark:bg-[#1A1A1A] dark:text-[#FFFFFF]'
                    : 'text-[#6B6B6B] hover:text-[#1A1A1A] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
                }`}
              >
                نزدیک‌ترین ددلاین
              </button>
              <button
                type="button"
                onClick={() => setSortBy('priority')}
                className={`rounded-lg px-3 py-2 transition ${
                  sortBy === 'priority'
                    ? 'bg-white text-[#1A1A1A] shadow-xs dark:bg-[#1A1A1A] dark:text-[#FFFFFF]'
                    : 'text-[#6B6B6B] hover:text-[#1A1A1A] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
                }`}
              >
                اولویت
              </button>
            </div>
          </div>
        </section>

        {/* Quick Add Info / Tips Card */}
        <section className="rounded-3xl border border-[#D9D9D9] bg-[#f4f4f4] p-4 dark:border-[#333333] dark:bg-white/[0.08]">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B0B0B] dark:text-[#FFFFFF]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#6B6B6B] dark:text-[#D9D9D9]" />
            <span>نکته ثبت سریع</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#6B6B6B] dark:text-[#D9D9D9]">
            می‌توانی در کادر ثبت سریع، زمان و اولویت را مستقیم بنویسی؛ مثلاً:{' '}
            <span className="font-bold text-[#1A1A1A] dark:text-white">
              «تمرین ریاضی فردا 18:00 !فوری»
            </span>
          </p>
        </section>
      </aside>

      {/* Left Column (RTL second): QuickAddBar + Spacious Task Cards List */}
      <div className="order-1 space-y-5 lg:order-2 lg:col-span-8">
        {/* Quick Add Bar */}
        <QuickAddBar />

        {/* Tasks List */}
        {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#D9D9D9] bg-[#FFFFFF] p-10 text-center shadow-xs dark:border-[#333333] dark:bg-[#1A1A1A]/60">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ebebeb] text-[#1A1A1A] dark:bg-white/[0.15] dark:text-[#FFFFFF]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-[#1A1A1A] dark:text-white">
            کاری در این بخش ثبت نشده
          </p>
          <p className="mt-1 text-xs text-[#6B6B6B] dark:text-[#6B6B6B]">
            از کادر ثبت سریع بالا اولین تسک خودت را بساز یا با جزئیات کامل ثبت کن.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-4 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>افزودن کار جدید</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const priorityMeta = getPriorityMeta(task.priority);
            const course = courses.find((c) => c.id === task.courseId);
            const courseStyle = course ? getCourseColorStyle(course.color) : null;
            const scheduledBlock = blocks.find((b) => b.taskId === task.id);
            const scheduledDayLabel = scheduledBlock
              ? DAYS_OF_WEEK.find((d) => d.id === scheduledBlock.day)?.label
              : null;

            return (
              <div
                key={task.id}
                className={`relative flex items-start gap-3.5 overflow-hidden rounded-2xl border p-4 pr-5 transition-all ${
                  task.completed
                    ? 'border-[#D9D9D9]/80 bg-[#f4f4f4] opacity-70 dark:border-white/[0.05] dark:bg-[#1A1A1A]/50'
                    : 'border-[#D9D9D9] bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] hover:border-[#D9D9D9] hover:shadow-md dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none dark:hover:border-[#6B6B6B]'
                }`}
              >
                {/* Priority Accent Bar (RTL start edge) */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-3 right-0 w-1 rounded-l-full transition-colors ${
                    task.completed ? 'bg-[#D9D9D9] dark:bg-[#333333]' : priorityMeta.dotClass
                  }`}
                />

                {/* Check button */}
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  aria-label={task.completed ? 'لغو انجام کار' : 'تیک زدن کار'}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 ${
                    task.completed
                      ? 'border-[#0B0B0B] bg-[#0B0B0B] text-white dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] shadow-xs shadow-black/20'
                      : 'border-[#6B6B6B]/50 hover:border-[#0B0B0B] hover:bg-[#f4f4f4] dark:border-[#6B6B6B] dark:hover:border-white dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {task.completed && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </button>

                {/* Task body */}
                <div className="min-w-0 flex-1 text-right">
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    className="w-full text-right"
                  >
                    <p
                      className={`text-sm font-bold leading-snug ${
                        task.completed
                          ? 'line-through text-[#6B6B6B] dark:text-[#6B6B6B]'
                          : 'text-[#0B0B0B] dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>

                    {task.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6B6B6B] dark:text-[#6B6B6B]">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${priorityMeta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dotClass}`} />
                        {priorityMeta.label}
                      </span>

                      {course && courseStyle && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${courseStyle.bg} ${courseStyle.border} ${courseStyle.text}`}
                        >
                          {course.name}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-medium text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                        <Clock className="h-3 w-3 text-[#6B6B6B]" />
                        {formatPersianDate(task.dueDate)}
                        {task.dueTime ? ` • ${task.dueTime}` : ''}
                      </span>

                      {task.reminderEnabled && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#0B0B0B]/[0.07] px-2 py-0.5 text-[11px] font-semibold text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                          <Bell className="h-3 w-3" />
                          یادآور
                        </span>
                      )}

                      {scheduledBlock && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-semibold text-[#0B0B0B] dark:bg-white/[0.15] dark:text-[#D9D9D9]">
                          <CalendarCheck2 className="h-3 w-3" />
                          {scheduledDayLabel} {formatMinutesToTime(scheduledBlock.startMinutes)}
                        </span>
                      )}

                      {getRecurrenceLabel(task.recurrence) && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-semibold text-[#333333] dark:bg-[#333333]/12 dark:text-[#FFFFFF]">
                          <Repeat className="h-3 w-3" />
                          {getRecurrenceLabel(task.recurrence)}
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Interactive Subtasks Checklist */}
                  {task.subtasks && task.subtasks.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-[#D9D9D9]/70 pt-2.5 dark:border-white/[0.06]">
                      {task.subtasks.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => toggleSubtask(task.id, sub.id)}
                          className="-mx-1.5 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-right text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/70"
                        >
                          <span
                            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                              sub.completed
                                ? 'border-[#0B0B0B] bg-[#0B0B0B] text-white dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]'
                                : 'border-[#6B6B6B]/50 dark:border-[#6B6B6B]'
                            }`}
                          >
                            {sub.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                          <span
                            className={
                              sub.completed
                                ? 'line-through text-[#6B6B6B] dark:text-[#6B6B6B]'
                                : 'text-[#333333] dark:text-[#D9D9D9]'
                            }
                          >
                            {sub.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  {!task.completed && !scheduledBlock && (
                    <button
                      type="button"
                      onClick={() => setSchedulingTask(task)}
                      aria-label="زمان‌بندی در تایم‌تیبل"
                      title="قرار دادن در تایم‌تیبل"
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-[#1A1A1A] transition hover:bg-[#f4f4f4] dark:text-[#FFFFFF] dark:hover:bg-white/[0.1]"
                    >
                      <CalendarPlus className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label="حذف کار"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#333333] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingTask={editingTask}
      />

      <BlockModal
        isOpen={Boolean(schedulingTask)}
        onClose={() => setSchedulingTask(null)}
        initialDay={getTodayDayOfWeek()}
        initialTask={schedulingTask}
      />
    </div>
  );
};
