import { describe, expect, it } from 'vitest';
import { decodeScheduleShare, encodeScheduleShare } from '../src/utils/scheduleShare';
import type { Course, TimetableBlock } from '../src/types/timetable';
import type { ExamItem } from '../src/types/focus';

const sampleCourses: Course[] = [
  {
    id: 'crs_1',
    name: 'هوش مصنوعی',
    professor: 'دکتر رضایی',
    location: 'کلاس ۱۰۲',
    units: 3,
    maxAbsences: 3,
    color: '#111111',
  },
];

const sampleBlocks: TimetableBlock[] = [
  {
    id: 'blk_1',
    day: 'saturday',
    startMinutes: 480,
    endMinutes: 570,
    title: 'هوش مصنوعی',
    category: 'class',
    courseId: 'crs_1',
    location: 'کلاس ۱۰۲',
  },
  {
    id: 'blk_2',
    day: 'sunday',
    startMinutes: 600,
    endMinutes: 690,
    title: 'مطالعه آزاد',
    category: 'study',
  },
];

const sampleExams: ExamItem[] = [
  {
    id: 'exm_1',
    title: 'پایان‌ترم هوش مصنوعی',
    courseId: 'crs_1',
    examDate: '2026-06-15',
    examTime: '09:00',
    location: 'سالن ۱',
  },
];

describe('scheduleShare encode/decode', () => {
  it('round-trips Persian courses, blocks, and exams via SP1 code', () => {
    const code = encodeScheduleShare({
      author: 'نوید',
      university: 'تهران',
      major: 'کامپیوتر',
      semester: 4,
      courses: sampleCourses,
      blocks: sampleBlocks,
      exams: sampleExams,
    });

    expect(code.startsWith('SP1:')).toBe(true);

    const decoded = decodeScheduleShare(code);
    expect(decoded).toEqual({
      v: 1,
      author: 'نوید',
      university: 'تهران',
      major: 'کامپیوتر',
      semester: 4,
      courses: [
        {
          name: 'هوش مصنوعی',
          professor: 'دکتر رضایی',
          location: 'کلاس ۱۰۲',
          units: 3,
          maxAbsences: 3,
          color: '#111111',
        },
      ],
      blocks: [
        {
          day: 'saturday',
          startMinutes: 480,
          endMinutes: 570,
          title: 'هوش مصنوعی',
          category: 'class',
          courseIndex: 0,
          location: 'کلاس ۱۰۲',
        },
        {
          day: 'sunday',
          startMinutes: 600,
          endMinutes: 690,
          title: 'مطالعه آزاد',
          category: 'study',
          courseIndex: undefined,
          location: undefined,
        },
      ],
      exams: [
        {
          title: 'پایان‌ترم هوش مصنوعی',
          examDate: '2026-06-15',
          examTime: '09:00',
          location: 'سالن ۱',
          courseIndex: 0,
        },
      ],
    });
  });

  it('filters out non-class blocks and exams when options are disabled', () => {
    const code = encodeScheduleShare({
      courses: sampleCourses,
      blocks: sampleBlocks,
      exams: sampleExams,
      onlyClasses: true,
      includeExams: false,
    });

    const decoded = decodeScheduleShare(code);
    expect(decoded?.blocks).toHaveLength(1);
    expect(decoded?.blocks[0]?.category).toBe('class');
    expect(decoded?.exams).toEqual([]);
  });

  it('extracts and decodes ?share= parameter from full URLs', () => {
    const code = encodeScheduleShare({
      courses: sampleCourses,
      blocks: sampleBlocks,
      exams: [],
    });
    const url = `https://planerjo.ir/?share=${encodeURIComponent(code)}`;

    const decoded = decodeScheduleShare(url);
    expect(decoded?.courses[0]?.name).toBe('هوش مصنوعی');
  });

  it('returns null for empty, malformed, or unsupported payloads', () => {
    expect(decodeScheduleShare('')).toBeNull();
    expect(decodeScheduleShare('SP1:not-valid-base64!!!')).toBeNull();
  });
});
