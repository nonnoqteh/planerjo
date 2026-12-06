import { getTodayDateInput } from '../constants/tasks';
import { getTodayDayOfWeek } from '../constants/timetable';
import type { ExamItem } from '../types/focus';
import type { StudentTask } from '../types/tasks';
import type { Course, TimetableBlock } from '../types/timetable';

function addDays(baseStr: string, days: number): string {
  const [y, m, d] = baseStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function seedGuestDemoData(guestUserId: string) {
  const coursesKey = `student-planner-courses-${guestUserId}`;
  const blocksKey = `student-planner-blocks-${guestUserId}`;
  const tasksKey = `student-planner-tasks-${guestUserId}`;
  const examsKey = `student-planner-exams-${guestUserId}`;

  try {
    if (window.localStorage.getItem(coursesKey)) {
      return;
    }
  } catch {
    return;
  }

  const courses: Course[] = [
    {
      id: 'demo_crs_1',
      name: 'ساختمان داده',
      professor: 'دکتر رضایی',
      location: 'کلاس ۲۰۱',
      units: 3,
      color: 'indigo',
      absences: 1,
      maxAbsences: 3,
      targetGrade: 18,
    },
    {
      id: 'demo_crs_2',
      name: 'ریاضی مهندسی',
      professor: 'دکتر کریمی',
      location: 'تالار ۲',
      units: 3,
      color: 'sky',
      absences: 0,
      maxAbsences: 3,
      targetGrade: 16.5,
    },
    {
      id: 'demo_crs_3',
      name: 'هوش مصنوعی',
      professor: 'دکتر احمدی',
      location: 'سایت کامپیوتر',
      units: 3,
      color: 'emerald',
      absences: 2,
      maxAbsences: 3,
      targetGrade: 19,
    },
  ];

  const todayDay = getTodayDayOfWeek();
  const blocks: TimetableBlock[] = [
    {
      id: 'demo_blk_1',
      day: todayDay,
      startMinutes: 10 * 60,
      endMinutes: 12 * 60,
      title: 'کلاس ساختمان داده',
      category: 'class',
      courseId: 'demo_crs_1',
      location: 'کلاس ۲۰۱',
    },
    {
      id: 'demo_blk_2',
      day: todayDay,
      startMinutes: 14 * 60,
      endMinutes: 15 * 60 + 30,
      title: 'حل تمرین ریاضی مهندسی',
      category: 'study',
      courseId: 'demo_crs_2',
      location: 'کتابخانه مرکزی',
    },
    {
      id: 'demo_blk_3',
      day: todayDay === 'saturday' ? 'monday' : 'saturday',
      startMinutes: 8 * 60 + 30,
      endMinutes: 10 * 60 + 30,
      title: 'کلاس هوش مصنوعی',
      category: 'class',
      courseId: 'demo_crs_3',
      location: 'سایت کامپیوتر',
    },
  ];

  const todayStr = getTodayDateInput();
  const tasks: StudentTask[] = [
    {
      id: 'demo_tsk_1',
      title: 'تحویل پروژه درخت‌های جستجو',
      courseId: 'demo_crs_1',
      priority: 'high',
      dueDate: todayStr,
      dueTime: '20:00',
      reminderEnabled: true,
      reminderMinutesBefore: 30,
      completed: false,
      subtasks: [
        { id: 'demo_sub_1', title: 'پیاده‌سازی AVL Tree', completed: true },
        { id: 'demo_sub_2', title: 'نوشتن گزارش آزمایش', completed: false },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo_tsk_2',
      title: 'مرور جزوه تبدیل لاپلاس',
      courseId: 'demo_crs_2',
      priority: 'medium',
      dueDate: addDays(todayStr, 1),
      reminderEnabled: false,
      reminderMinutesBefore: 10,
      recurrence: 'even_days',
      completed: false,
      createdAt: new Date().toISOString(),
    },
  ];

  const exams: ExamItem[] = [
    {
      id: 'demo_exm_1',
      title: 'میان‌ترم ساختمان داده',
      courseId: 'demo_crs_1',
      examDate: addDays(todayStr, 6),
      examTime: '09:30',
      location: 'سالن امتحانات مرکزی',
    },
  ];

  try {
    window.localStorage.setItem(coursesKey, JSON.stringify(courses));
    window.localStorage.setItem(blocksKey, JSON.stringify(blocks));
    window.localStorage.setItem(tasksKey, JSON.stringify(tasks));
    window.localStorage.setItem(examsKey, JSON.stringify(exams));
  } catch {
    // Ignore storage errors
  }
}

export function migrateGuestData(guestUserId: string, newUserId: string) {
  const prefixes = [
    'student-planner-courses',
    'student-planner-blocks',
    'student-planner-tasks',
    'student-planner-exams',
    'student-planner-sessions',
    'planerjo-research',
  ];

  for (const prefix of prefixes) {
    try {
      const src = window.localStorage.getItem(`${prefix}-${guestUserId}`);
      if (src) {
        window.localStorage.setItem(`${prefix}-${newUserId}`, src);
        window.localStorage.removeItem(`${prefix}-${guestUserId}`);
      }
    } catch {
      // Ignore storage errors
    }
  }
}
