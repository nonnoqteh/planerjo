import type { BlockCategory, Course, DayOfWeek } from '../types/timetable';

export function calculateTermGPA(courses: Course[]): {
  totalUnits: number;
  gradedUnits: number;
  gpa: number | null;
} {
  let totalUnits = 0;
  let gradedUnits = 0;
  let weightedSum = 0;

  for (const c of courses) {
    const u = c.units ?? 0;
    totalUnits += u;
    if (u > 0 && typeof c.targetGrade === 'number' && !Number.isNaN(c.targetGrade)) {
      gradedUnits += u;
      weightedSum += u * c.targetGrade;
    }
  }

  return {
    totalUnits,
    gradedUnits,
    gpa: gradedUnits > 0 ? Number((weightedSum / gradedUnits).toFixed(2)) : null,
  };
}

export const MIN_TIMETABLE_MINUTES = 8 * 60; // 08:00
export const MAX_TIMETABLE_MINUTES = 24 * 60; // 24:00 (12 AM)

export const DAYS_OF_WEEK: {
  id: DayOfWeek;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'saturday', label: 'شنبه', shortLabel: 'ش' },
  { id: 'sunday', label: 'یکشنبه', shortLabel: 'ی' },
  { id: 'monday', label: 'دوشنبه', shortLabel: 'د' },
  { id: 'tuesday', label: 'سه‌شنبه', shortLabel: 'س' },
  { id: 'wednesday', label: 'چهارشنبه', shortLabel: 'چ' },
  { id: 'thursday', label: 'پنج‌شنبه', shortLabel: 'پ' },
  { id: 'friday', label: 'جمعه', shortLabel: 'ج' },
];

export const TIMETABLE_HOURS = Array.from({ length: 17 }, (_, i) => 8 + i); // 8..24

export const COURSE_COLORS: {
  id: string;
  label: string;
  bg: string;
  border: string;
  text: string;
  dot: string;
}[] = [
  {
    id: 'indigo',
    label: 'ذغالی',
    bg: 'bg-[#f4f4f4] dark:bg-[#242424]',
    border: 'border-[#D9D9D9] dark:border-[#333333]',
    text: 'text-[#0B0B0B] dark:text-white',
    dot: 'bg-[#0B0B0B] dark:bg-white',
  },
  {
    id: 'emerald',
    label: 'زمردی',
    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    border: 'border-emerald-300 dark:border-emerald-500/40',
    text: 'text-emerald-800 dark:text-emerald-200',
    dot: 'bg-emerald-500',
  },
  {
    id: 'rose',
    label: 'سرخابی',
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    border: 'border-rose-300 dark:border-rose-500/40',
    text: 'text-rose-800 dark:text-rose-200',
    dot: 'bg-rose-500',
  },
  {
    id: 'amber',
    label: 'کهربایی',
    bg: 'bg-amber-50 dark:bg-amber-500/15',
    border: 'border-amber-300 dark:border-amber-500/40',
    text: 'text-amber-800 dark:text-amber-200',
    dot: 'bg-amber-500',
  },
  {
    id: 'sky',
    label: 'نقره‌ای',
    bg: 'bg-[#ececec] dark:bg-[#2c2c2c]',
    border: 'border-[#D9D9D9] dark:border-[#6B6B6B]/50',
    text: 'text-[#333333] dark:text-[#D9D9D9]',
    dot: 'bg-[#6B6B6B] dark:bg-[#D9D9D9]',
  },
  {
    id: 'violet',
    label: 'گرافیت',
    bg: 'bg-[#e8e8e8] dark:bg-[#333333]/80',
    border: 'border-[#6B6B6B]/35 dark:border-[#6B6B6B]/60',
    text: 'text-[#1A1A1A] dark:text-white',
    dot: 'bg-[#333333] dark:bg-[#D9D9D9]',
  },
];

export const CATEGORY_OPTIONS: {
  id: BlockCategory;
  label: string;
  defaultColor: string;
}[] = [
  { id: 'class', label: 'کلاس درسی', defaultColor: 'indigo' },
  { id: 'study', label: 'مطالعه / تمرین', defaultColor: 'emerald' },
  { id: 'office_hours', label: 'ساعت رفع اشکال / دفتر', defaultColor: 'violet' },
  { id: 'personal', label: 'برنامه شخصی', defaultColor: 'amber' },
  { id: 'rest', label: 'استراحت / تفریح', defaultColor: 'sky' },
];

export function getCourseColorStyle(colorId?: string) {
  return COURSE_COLORS.find((c) => c.id === colorId) ?? COURSE_COLORS[0];
}

export function formatMinutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTodayDayOfWeek(): DayOfWeek {
  const jsDay = new Date().getDay(); // 0=Sun .. 6=Sat
  const map: Record<number, DayOfWeek> = {
    6: 'saturday',
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
  };
  return map[jsDay] ?? 'saturday';
}

export function dateStrToDayOfWeek(dateStr: string): DayOfWeek {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const map: Record<number, DayOfWeek> = {
    6: 'saturday',
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
  };
  return map[date.getDay()] ?? 'saturday';
}

export function getTimeSelectOptions(startMin = MIN_TIMETABLE_MINUTES, endMin = MAX_TIMETABLE_MINUTES): number[] {
  const opts: number[] = [];
  for (let m = startMin; m <= endMin; m += 30) {
    opts.push(m);
  }
  return opts;
}
