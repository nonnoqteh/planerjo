import type { RecurrenceRule, TaskPriority } from '../types/tasks';

export const RECURRENCE_OPTIONS: { id: RecurrenceRule; label: string }[] = [
  { id: 'none', label: 'بدون تکرار' },
  { id: 'daily', label: 'هر روز' },
  { id: 'weekly', label: 'هفتگی' },
  { id: 'even_days', label: 'روزهای زوج (ش/د/چ)' },
  { id: 'odd_days', label: 'روزهای فرد (ی/س/پ)' },
];

export function getRecurrenceLabel(rule?: RecurrenceRule): string | null {
  if (!rule || rule === 'none') return null;
  return RECURRENCE_OPTIONS.find((r) => r.id === rule)?.label ?? null;
}

export function getNextOccurrenceDate(
  currentDateStr: string,
  rule: RecurrenceRule
): string {
  const [y, m, d] = currentDateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);

  const format = (dt: Date) => {
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  if (rule === 'daily') {
    date.setDate(date.getDate() + 1);
    return format(date);
  }
  if (rule === 'weekly') {
    date.setDate(date.getDate() + 7);
    return format(date);
  }
  if (rule === 'even_days') {
    // Saturday=6, Monday=1, Wednesday=3
    for (let i = 1; i <= 7; i += 1) {
      const next = new Date(date);
      next.setDate(date.getDate() + i);
      if ([6, 1, 3].includes(next.getDay())) return format(next);
    }
  }
  if (rule === 'odd_days') {
    // Sunday=0, Tuesday=2, Thursday=4
    for (let i = 1; i <= 7; i += 1) {
      const next = new Date(date);
      next.setDate(date.getDate() + i);
      if ([0, 2, 4].includes(next.getDay())) return format(next);
    }
  }
  return currentDateStr;
}

export const PRIORITY_OPTIONS: {
  id: TaskPriority;
  label: string;
  badgeClass: string;
  dotClass: string;
}[] = [
  {
    id: 'high',
    label: 'زیاد',
    badgeClass:
      'bg-[#1A1A1A]/10 text-[#0B0B0B] border-[#0B0B0B] dark:bg-white/15 dark:text-[#FFFFFF] dark:border-[#FFFFFF]',
    dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF]',
  },
  {
    id: 'medium',
    label: 'متوسط',
    badgeClass:
      'bg-[#D9D9D9]/55 text-[#1A1A1A] border-[#6B6B6B] dark:bg-[#333333] dark:text-[#D9D9D9] dark:border-[#6B6B6B]',
    dotClass: 'bg-[#333333] dark:bg-[#D9D9D9]',
  },
  {
    id: 'low',
    label: 'کم',
    badgeClass:
      'bg-[#f4f4f4] text-[#6B6B6B] border-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-[#D9D9D9] dark:border-[#333333]',
    dotClass: 'bg-[#6B6B6B] dark:bg-[#6B6B6B]',
  },
];

export const REMINDER_OFFSET_OPTIONS: { value: number; label: string }[] = [
  { value: -1, label: 'هوشمند (۱ روز قبل + ۱ ساعت قبل + ۱۵ دقیقه قبل)' },
  { value: 0, label: 'دقیقاً سر وقت' },
  { value: 15, label: '۱۵ دقیقه قبل' },
  { value: 60, label: '۱ ساعت قبل' },
  { value: 1440, label: '۱ روز قبل' },
];

export function getTodayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatPersianDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = getTodayDateInput();
  if (dateStr === today) return 'امروز';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, (m || 1) - 1, d || 1);
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric',
      month: 'long',
    }).format(date);
  } catch {
    return dateStr;
  }
}

export function getPriorityMeta(priority: TaskPriority) {
  return PRIORITY_OPTIONS.find((p) => p.id === priority) ?? PRIORITY_OPTIONS[1];
}
