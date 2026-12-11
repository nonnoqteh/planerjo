import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseQuickAddText, toEnglishDigits } from '../src/utils/quickAddParser';
import type { Course } from '../src/types/timetable';

describe('toEnglishDigits', () => {
  it('converts Persian and Arabic-Indic digits to ASCII digits', () => {
    expect(toEnglishDigits('۱۴۰۵/۰۹/۱۷ ساعت ١٨:٣٠')).toBe('1405/09/17 ساعت 18:30');
  });
});

describe('parseQuickAddText', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2024-03-20 (1403/01/01)
    vi.setSystemTime(new Date(2024, 2, 20, 10, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses Persian title, relative date, time, priority, and matching course', () => {
    const courses: Course[] = [
      { id: 'crs_math', name: 'ریاضی عمومی', color: '#111111' },
    ];

    const result = parseQuickAddText('تمرین ریاضی عمومی فردا ۱۸:۰۰ !فوری', courses);

    expect(result).toEqual({
      title: 'تمرین ریاضی عمومی',
      dueDate: '2024-03-21',
      dueTime: '18:00',
      priority: 'high',
      courseId: 'crs_math',
      reminderEnabled: true,
    });
  });

  it('parses "پس‌فردا", "ساعت H", and normalizes Arabic characters for course match', () => {
    const courses: Course[] = [
      { id: 'crs_algo', name: 'ساختمان داده', color: '#222222' },
    ];

    const result = parseQuickAddText('مرور ساختمان داده پس‌فردا ساعت 9', courses);

    expect(result).toEqual({
      title: 'مرور ساختمان داده',
      dueDate: '2024-03-22',
      dueTime: '09:00',
      priority: 'medium',
      courseId: 'crs_algo',
      reminderEnabled: true,
    });
  });

  it('defaults to today, medium priority, and reminderEnabled=false when no time is given', () => {
    const result = parseQuickAddText('خرید کتاب درسی', []);

    expect(result).toEqual({
      title: 'خرید کتاب درسی',
      dueDate: '2024-03-20',
      dueTime: undefined,
      priority: 'medium',
      courseId: undefined,
      reminderEnabled: false,
    });
  });

  it('parses explicit Jalali month date in the current or next year', () => {
    // System time is 1403-01-01; 20 فروردین is 1403-01-20 = 2024-04-08
    const result = parseQuickAddText('تحویل پروژه ۲۰ فروردین', []);

    expect(result.title).toBe('تحویل پروژه');
    expect(result.dueDate).toBe('2024-04-08');
  });
});
