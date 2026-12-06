import type { SharedSchedulePayload } from '../utils/scheduleShare';

export interface ReadyScheduleTemplate {
  id: string;
  title: string;
  subtitle: string;
  payload: SharedSchedulePayload;
}

export const READY_SCHEDULE_TEMPLATES: ReadyScheduleTemplate[] = [
  {
    id: 'ce_term1',
    title: 'مهندسی کامپیوتر — ترم ۱',
    subtitle: 'مبانی برنامه‌نویسی، ریاضی ۱، فیزیک ۱، کارگاه',
    payload: {
      v: 1,
      author: 'انجمن علمی کامپیوتر',
      major: 'مهندسی کامپیوتر',
      semester: 1,
      courses: [
        { name: 'مبانی برنامه‌نویسی', units: 3, maxAbsences: 3, color: 'indigo' },
        { name: 'ریاضی عمومی ۱', units: 3, maxAbsences: 3, color: 'sky' },
        { name: 'فیزیک ۱', units: 3, maxAbsences: 3, color: 'emerald' },
        { name: 'کارگاه کامپیوتر', units: 1, maxAbsences: 2, color: 'amber' },
      ],
      blocks: [
        { day: 'saturday', startMinutes: 8 * 60, endMinutes: 10 * 60, title: 'مبانی برنامه‌نویسی', category: 'class', courseIndex: 0, location: 'کلاس ۱۰۱' },
        { day: 'saturday', startMinutes: 10 * 60 + 30, endMinutes: 12 * 60, title: 'ریاضی عمومی ۱', category: 'class', courseIndex: 1, location: 'تالار ۱' },
        { day: 'monday', startMinutes: 8 * 60, endMinutes: 10 * 60, title: 'مبانی برنامه‌نویسی', category: 'class', courseIndex: 0, location: 'کلاس ۱۰۱' },
        { day: 'monday', startMinutes: 14 * 60, endMinutes: 16 * 60, title: 'کارگاه کامپیوتر', category: 'class', courseIndex: 3, location: 'سایت ۱' },
        { day: 'tuesday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'فیزیک ۱', category: 'class', courseIndex: 2, location: 'کلاس ۲۰۴' },
      ],
      exams: [],
    },
  },
  {
    id: 'ce_term3',
    title: 'مهندسی کامپیوتر — ترم ۳',
    subtitle: 'ساختمان داده، مدار منطقی، ریاضی مهندسی، آمار',
    payload: {
      v: 1,
      author: 'انجمن علمی کامپیوتر',
      major: 'مهندسی کامپیوتر',
      semester: 3,
      courses: [
        { name: 'ساختمان داده', units: 3, maxAbsences: 3, color: 'indigo' },
        { name: 'مدار منطقی', units: 3, maxAbsences: 3, color: 'rose' },
        { name: 'ریاضی مهندسی', units: 3, maxAbsences: 3, color: 'sky' },
        { name: 'آمار و احتمال مهندسی', units: 3, maxAbsences: 3, color: 'emerald' },
      ],
      blocks: [
        { day: 'saturday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'ساختمان داده', category: 'class', courseIndex: 0, location: 'کلاس ۲۰۱' },
        { day: 'sunday', startMinutes: 8 * 60 + 30, endMinutes: 10 * 60 + 30, title: 'مدار منطقی', category: 'class', courseIndex: 1, location: 'کلاس ۱۰۵' },
        { day: 'monday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'ساختمان داده', category: 'class', courseIndex: 0, location: 'کلاس ۲۰۱' },
        { day: 'tuesday', startMinutes: 13 * 60 + 30, endMinutes: 15 * 60 + 30, title: 'ریاضی مهندسی', category: 'class', courseIndex: 2, location: 'تالار ۲' },
        { day: 'wednesday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'آمار و احتمال مهندسی', category: 'class', courseIndex: 3, location: 'کلاس ۱۰۸' },
      ],
      exams: [],
    },
  },
  {
    id: 'general_stem',
    title: 'علوم پایه و فنی — قالب عمومی',
    subtitle: 'ریاضی ۲، معادلات دیفرانسیل، زبان تخصصی',
    payload: {
      v: 1,
      author: 'قالب استاندارد پلنرجو (planerjo)',
      major: 'فنی و مهندسی',
      semester: 2,
      courses: [
        { name: 'ریاضی عمومی ۲', units: 3, maxAbsences: 3, color: 'sky' },
        { name: 'معادلات دیفرانسیل', units: 3, maxAbsences: 3, color: 'indigo' },
        { name: 'زبان تخصصی', units: 2, maxAbsences: 3, color: 'amber' },
      ],
      blocks: [
        { day: 'sunday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'ریاضی عمومی ۲', category: 'class', courseIndex: 0 },
        { day: 'tuesday', startMinutes: 10 * 60, endMinutes: 12 * 60, title: 'معادلات دیفرانسیل', category: 'class', courseIndex: 1 },
        { day: 'wednesday', startMinutes: 14 * 60, endMinutes: 16 * 60, title: 'زبان تخصصی', category: 'class', courseIndex: 2 },
      ],
      exams: [],
    },
  },
];
