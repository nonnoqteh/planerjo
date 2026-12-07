import React, { useMemo, useState } from 'react';
import { Sparkles, Plus, Clock, Bell, Calendar } from 'lucide-react';
import { parseQuickAddText } from '../../utils/quickAddParser';
import { formatPersianDate } from '../../constants/tasks';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';

interface QuickAddBarProps {
  placeholder?: string;
}

export const QuickAddBar: React.FC<QuickAddBarProps> = ({
  placeholder = 'ثبت سریع: مثلاً «فردا ساعت ۱۸ تمرین ریاضی»',
}) => {
  const { courses } = useTimetable();
  const { addTask } = useTasks();
  const [text, setText] = useState('');
  const [justAddedTitle, setJustAddedTitle] = useState<string | null>(null);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    return parseQuickAddText(text, courses);
  }, [text, courses]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed || !parsed.title.trim()) return;

    const addedTitle = parsed.title.trim();
    addTask({
      title: addedTitle,
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      priority: parsed.priority,
      courseId: parsed.courseId,
      reminderEnabled: parsed.reminderEnabled,
      reminderMinutesBefore: 10,
    });
    setText('');
    setJustAddedTitle(addedTitle);
    window.setTimeout(() => {
      setJustAddedTitle((prev) => (prev === addedTitle ? null : prev));
    }, 2800);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-3 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] transition-all focus-within:border-[#333333] focus-within:ring-2 focus-within:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none dark:focus-within:border-[#D9D9D9]"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B0B0B]/10 to-[#333333]/10 text-[#1A1A1A] dark:from-white/15 dark:to-[#D9D9D9]/10 dark:text-[#FFFFFF]">
          <Sparkles className="h-4 w-4" />
        </div>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-base font-medium text-[#0B0B0B] placeholder:font-normal placeholder:text-[#6B6B6B] outline-none sm:text-sm dark:text-[#FFFFFF] dark:placeholder:text-[#6B6B6B]"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="افزودن سریع کار"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Live Parsed Preview Chips */}
      {parsed && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#D9D9D9]/70 pt-2.5 text-[11px] dark:border-white/[0.07]">
          <span className="font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
            «{parsed.title}»
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#ebebeb] px-2 py-0.5 font-semibold text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
            <Calendar className="h-3 w-3" />
            {formatPersianDate(parsed.dueDate)}
          </span>
          {parsed.dueTime && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B0B0B]/[0.07] px-2 py-0.5 font-semibold text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <Clock className="h-3 w-3" />
              {parsed.dueTime}
            </span>
          )}
          {parsed.reminderEnabled && (
            <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#f4f4f4] px-2 py-0.5 font-semibold text-[#0B0B0B] dark:bg-white/[0.15] dark:text-[#D9D9D9]">
              <Bell className="h-3 w-3" />
              یادآور
            </span>
          )}
          {parsed.priority === 'high' && (
            <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 font-bold text-[#0B0B0B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]">
              اولویت زیاد
            </span>
          )}
        </div>
      )}

      {!parsed && justAddedTitle && (
        <div
          role="status"
          aria-live="polite"
          className="mt-2.5 flex items-center gap-1.5 border-t border-[#D9D9D9]/70 pt-2 text-[11px] font-bold text-[#0B0B0B] dark:border-white/[0.07] dark:text-[#FFFFFF]"
        >
          <span>✓</span>
          <span>کار «{justAddedTitle}» اضافه شد</span>
        </div>
      )}
    </form>
  );
};
