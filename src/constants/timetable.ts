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
    label: 'ابسیدین',
    bg: 'bg-[#FFFFFF] dark:bg-[#1A1A1A]',
    border: 'border-[#0B0B0B] dark:border-[#FFFFFF]/80',
    text: 'text-[#0B0B0B] dark:text-[#FFFFFF]',
    dot: 'bg-[#0B0B0B] dark:bg-[#FFFFFF]',
  },
  {
    id: 'emerald',
    label: 'ذغالی',
    bg: 'bg-[#f4f4f4] dark:bg-[#262626]',
    border: 'border-[#333333] dark:border-[#D9D9D9]/70',
    text: 'text-[#1A1A1A] dark:text-[#FFFFFF]',
    dot: 'bg-[#1A1A1A] dark:bg-[#D9D9D9]',
  },
  {
    id: 'rose',
    label: 'گرافیت',
    bg: 'bg-[#ebebeb] dark:bg-[#333333]',
    border: 'border-[#333333]/75 dark:border-[#D9D9D9]/50',
    text: 'text-[#0B0B0B] dark:text-[#FFFFFF]',
    dot: 'bg-[#333333] dark:bg-[#FFFFFF]',
  },
  {
    id: 'amber',
    label: 'دودی',
    bg: 'bg-[#D9D9D9]/55 dark:bg-[#242424]',
    border: 'border-[#6B6B6B] dark:border-[#6B6B6B]',
    text: 'text-[#1A1A1A] dark:text-[#D9D9D9]',
    dot: 'bg-[#6B6B6B] dark:bg-[#D9D9D9]',
  },
  {
    id: 'sky',
    label: 'نقره‌ای',
    bg: 'bg-[#D9D9D9]/35 dark:bg-[#1A1A1A]',
    border: 'border-[#D9D9D9] dark:border-[#333333]',
    text: 'text-[#333333] dark:text-[#D9D9D9]',
    dot: 'bg-[#6B6B6B]',
  },
  {
    id: 'violet',
    label: 'مرواریدی',
    bg: 'bg-[#FFFFFF] dark:bg-[#333333]/60',
    border: 'border-[#6B6B6B]/60 dark:border-[#6B6B6B]/70',
    text: 'text-[#1A1A1A] dark:text-[#FFFFFF]',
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
