export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export interface ExamItem {
  id: string;
  title: string;
  courseId?: string;
  examDate: string; // YYYY-MM-DD
  examTime?: string; // HH:mm
  location?: string;
}

export interface StudySession {
  id: string;
  durationMinutes: number;
  courseId?: string;
  taskId?: string;
  completedAt: string; // ISO
}
