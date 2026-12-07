import { getTodayDateInput } from '../constants/tasks';
import type { Course } from '../types/timetable';
import type { TaskPriority } from '../types/tasks';
import {
  PERSIAN_MONTHS,
  getJalaliMonthLength,
  getTodayJalali,
  jalaliToGregorian,
} from './jalali';

export interface ParsedQuickTask {
  title: string;
  dueDate: string;
  dueTime?: string;
  priority: TaskPriority;
  courseId?: string;
  reminderEnabled: boolean;
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

function addDaysToDateStr(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, (d || 1) + days);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const PERSIAN_WEEKDAY_MAP: { keyword: string; jsDay: number }[] = [
  { keyword: 'یک‌شنبه', jsDay: 0 },
  { keyword: 'یک شنبه', jsDay: 0 },
  { keyword: 'یکشنبه', jsDay: 0 },
  { keyword: 'دو‌شنبه', jsDay: 1 },
  { keyword: 'دو شنبه', jsDay: 1 },
  { keyword: 'دوشنبه', jsDay: 1 },
  { keyword: 'سه‌شنبه', jsDay: 2 },
  { keyword: 'سه شنبه', jsDay: 2 },
  { keyword: 'سهشنبه', jsDay: 2 },
  { keyword: 'چهار‌شنبه', jsDay: 3 },
  { keyword: 'چهار شنبه', jsDay: 3 },
  { keyword: 'چهارشنبه', jsDay: 3 },
  { keyword: 'پنج‌شنبه', jsDay: 4 },
  { keyword: 'پنج شنبه', jsDay: 4 },
  { keyword: 'پنجشنبه', jsDay: 4 },
  { keyword: 'جمعه', jsDay: 5 },
  { keyword: 'شنبه', jsDay: 6 },
];

export function parseQuickAddText(
  rawText: string,
  courses: Course[] = []
): ParsedQuickTask {
  let text = toEnglishDigits(rawText)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim();
  const todayStr = getTodayDateInput();
  let dueDate = todayStr;
  let dueTime: string | undefined;
  let priority: TaskPriority = 'medium';

  // 1. Detect priority keywords (with or without leading `!`)
  if (/(?:^|\s)!?(خیلی مهم|فوری|مهم)(?=\s|$)/.test(text)) {
    priority = 'high';
    text = text.replace(/(?:^|\s)!?(خیلی مهم|فوری|مهم)(?=\s|$)/g, ' ').trim();
  }

  // 2. Detect relative dates, Persian month dates (e.g. "20 آذر"), or weekdays
  const monthPattern = PERSIAN_MONTHS.join('|');
  const jalaliDateRegex = new RegExp(`(?:^|\\s)(\\d{1,2})\\s+(${monthPattern})(?=\\s|$)`);
  const jalaliMatch = text.match(jalaliDateRegex);

  if (/(?:^|\s)پس\s*‌?\s*فردا(?=\s|$)/.test(text)) {
    dueDate = addDaysToDateStr(todayStr, 2);
    text = text.replace(/(?:^|\s)پس\s*‌?\s*فردا(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)فردا(?=\s|$)/.test(text)) {
    dueDate = addDaysToDateStr(todayStr, 1);
    text = text.replace(/(?:^|\s)فردا(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)امروز(?=\s|$)/.test(text)) {
    dueDate = todayStr;
    text = text.replace(/(?:^|\s)امروز(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)هفته\s*(?:بعد|آینده)(?=\s|$)/.test(text)) {
    dueDate = addDaysToDateStr(todayStr, 7);
    text = text.replace(/(?:^|\s)هفته\s*(?:بعد|آینده)(?=\s|$)/g, ' ');
  } else if (jalaliMatch) {
    const dayNum = Number(jalaliMatch[1]);
    const monthIndex = PERSIAN_MONTHS.indexOf(jalaliMatch[2]) + 1;
    if (monthIndex >= 1 && dayNum >= 1 && dayNum <= 31) {
      const todayJ = getTodayJalali();
      let targetYear = todayJ.jy;
      if (
        monthIndex < todayJ.jm ||
        (monthIndex === todayJ.jm && dayNum < todayJ.jd)
      ) {
        targetYear += 1;
      }
      const maxDay = getJalaliMonthLength(targetYear, monthIndex);
      const clampedDay = Math.min(dayNum, maxDay);
      const g = jalaliToGregorian(targetYear, monthIndex, clampedDay);
      dueDate = `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
      text = text.replace(jalaliMatch[0], ' ');
    }
  } else {
    // Check weekday names (next occurrence)
    for (const item of PERSIAN_WEEKDAY_MAP) {
      const escaped = item.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const weekdayRegex = new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`);
      if (weekdayRegex.test(text)) {
        const nowDay = new Date().getDay();
        let diff = item.jsDay - nowDay;
        if (diff <= 0) diff += 7;
        dueDate = addDaysToDateStr(todayStr, diff);
        text = text.replace(new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`, 'g'), ' ');
        break;
      }
    }
  }

  // 3. Detect time: "ساعت 18:30", "ساعت 18", or standalone "18:30"
  const explicitHourMatch = text.match(/ساعت\s*(\d{1,2})(?::(\d{1,2}))?/);
  if (explicitHourMatch) {
    const h = Number(explicitHourMatch[1]);
    const m = explicitHourMatch[2] !== undefined ? Number(explicitHourMatch[2]) : 0;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      dueTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      text = text.replace(explicitHourMatch[0], ' ');
    }
  } else {
    const colonTimeMatch = text.match(/\b(\d{1,2}):(\d{1,2})\b/);
    if (colonTimeMatch) {
      const h = Number(colonTimeMatch[1]);
      const m = Number(colonTimeMatch[2]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        dueTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        text = text.replace(colonTimeMatch[0], ' ');
      }
    }
  }

  // 4. Clean up extra spaces
  const cleanTitle = text.replace(/\s+/g, ' ').trim();

  // 5. Match course name if mentioned in the text
  const normalizePersian = (s: string) =>
    toEnglishDigits(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
  const lowerTitle = cleanTitle.toLowerCase();
  const matchedCourse = courses.find((c) => lowerTitle.includes(normalizePersian(c.name)));

  return {
    title: cleanTitle,
    dueDate,
    dueTime,
    priority,
    courseId: matchedCourse?.id,
    reminderEnabled: Boolean(dueTime),
  };
}
