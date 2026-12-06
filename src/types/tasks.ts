export type TaskPriority = 'low' | 'medium' | 'high';

export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'even_days' | 'odd_days';

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface StudentTask {
  id: string;
  title: string;
  description?: string;
  courseId?: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  reminderFired?: boolean;
  recurrence?: RecurrenceRule;
  subtasks?: SubtaskItem[];
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface InAppReminder {
  id: string;
  taskId: string;
  title: string;
  timeLabel: string;
}
