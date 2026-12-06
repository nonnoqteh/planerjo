export type DayOfWeek =
  | 'saturday'
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday';

export type BlockCategory = 'class' | 'study' | 'personal' | 'rest' | 'office_hours';

export interface Course {
  id: string;
  name: string;
  professor?: string;
  location?: string;
  units?: number;
  color: string;
  absences?: number;
  maxAbsences?: number;
  targetGrade?: number;
  notes?: string;
  link?: string;
}

export interface TimetableBlock {
  id: string;
  day: DayOfWeek;
  /** Minutes from midnight: 480 (08:00) to 1440 (24:00) */
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: BlockCategory;
  courseId?: string;
  taskId?: string;
  location?: string;
  notes?: string;
  isRecurringWeekly?: boolean;
  reminderEnabled?: boolean;
}
