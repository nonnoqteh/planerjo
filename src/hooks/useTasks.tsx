import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import type { InAppReminder, StudentTask } from '../types/tasks';
import { getNextOccurrenceDate } from '../constants/tasks';
import { apiRequest, syncResourceToServer } from '../utils/api';

type TaskPayload = Omit<StudentTask, 'id' | 'completed' | 'completedAt' | 'createdAt' | 'reminderFired'>;

interface TasksContextValue {
  tasks: StudentTask[];
  activeReminders: InAppReminder[];
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotificationPermission: () => Promise<void>;
  addTask: (payload: TaskPayload) => void;
  updateTask: (id: string, payload: TaskPayload) => void;
  toggleTask: (id: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  deleteTask: (id: string) => void;
  dismissReminder: (id: string) => void;
}

const TasksContext = createContext<TasksContextValue | null>(null);

function readTasks(key: string): StudentTask[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function playReminderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio restrictions
  }
}

async function sendSystemNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
          dir: 'rtl',
          lang: 'fa',
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icon.svg', dir: 'rtl', lang: 'fa' });
  } catch {
    // Fallback ignored if blocked by browser
  }
}

export const TasksProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const tasksKey = `student-planner-tasks-${userId}`;

  const [tasks, setTasks] = useState<StudentTask[]>(() => readTasks(tasksKey));
  const [activeReminders, setActiveReminders] = useState<InAppReminder[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(getPermissionState);
  const activeTasksKeyRef = useRef(tasksKey);
  const lastTasksSnapshotRef = useRef(JSON.stringify(tasks));
  const awaitingSyncRef = useRef(Boolean(user && !user.isGuest));
  const dirtyBeforeSyncRef = useRef(false);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  useEffect(() => {
    let cancelled = false;
    const localTasks = readTasks(tasksKey);
    lastTasksSnapshotRef.current = JSON.stringify(localTasks);
    dirtyBeforeSyncRef.current = false;
    awaitingSyncRef.current = Boolean(user && !user.isGuest);
    setActiveReminders([]);
    setTasks(localTasks);

    if (user && !user.isGuest) {
      void apiRequest<{ tasks: StudentTask[] }>('/api/sync').then((res) => {
        if (cancelled) return;
        awaitingSyncRef.current = false;
        if (res.ok && res.data) {
          if (!dirtyBeforeSyncRef.current) {
            lastTasksSnapshotRef.current = JSON.stringify(res.data.tasks);
            setTasks(res.data.tasks);
          } else {
            void syncResourceToServer('tasks', readTasks(tasksKey));
          }
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [tasksKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (activeTasksKeyRef.current !== tasksKey) {
      activeTasksKeyRef.current = tasksKey;
      return;
    }
    const serialized = JSON.stringify(tasks);
    try {
      window.localStorage.setItem(tasksKey, serialized);
    } catch {
      // Ignore storage errors
    }
    if (serialized === lastTasksSnapshotRef.current) return;
    lastTasksSnapshotRef.current = serialized;
    if (user && !user.isGuest) {
      if (awaitingSyncRef.current) {
        dirtyBeforeSyncRef.current = true;
        return;
      }
      void syncResourceToServer('tasks', tasks);
    }
  }, [tasks, tasksKey, user?.id, user?.isGuest]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
  };

  // Reminder polling engine (checks every 15s, supports multi-stage -1: 24h, 60m, 15m)
  useEffect(() => {
    const firedKey = `planerjo-task-stages-${userId}`;
    const readFired = (): Set<string> => {
      try {
        const raw = window.localStorage.getItem(firedKey);
        return raw ? new Set(JSON.parse(raw)) : new Set();
      } catch {
        return new Set();
      }
    };

    const checkReminders = () => {
      const nowMs = Date.now();
      const triggeredIds: string[] = [];
      const firedStages = readFired();
      let stagesChanged = false;

      tasksRef.current.forEach((task) => {
        if (task.completed || !task.reminderEnabled || !task.dueDate || !task.dueTime) {
          return;
        }

        const [y, m, d] = task.dueDate.split('-').map(Number);
        const [hh, mm] = task.dueTime.split(':').map(Number);
        const dueDateObj = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
        const dueMs = dueDateObj.getTime();
        const diffMinutes = (dueMs - nowMs) / 60_000;

        if (task.reminderMinutesBefore === -1) {
          // Multi-stage smart reminder: 1 day (1440m), 1 hour (60m), 15 min (15m)
          if (diffMinutes < -10) return;
          const nowDateObj = new Date(nowMs);
          const isSameDay =
            nowDateObj.getFullYear() === dueDateObj.getFullYear() &&
            nowDateObj.getMonth() === dueDateObj.getMonth() &&
            nowDateObj.getDate() === dueDateObj.getDate();
          const dayWord = isSameDay ? 'امروز' : 'فردا';
          const stages = [
            { key: '1day', min: 60, max: 1440, label: `${dayWord} ساعت ${task.dueTime}` },
            { key: '1hour', min: 15, max: 60, label: `۱ ساعت تا ساعت ${task.dueTime}` },
            { key: '15min', min: 0, max: 15, label: `فقط ۱۵ دقیقه تا ${task.dueTime}` },
          ];
          for (const st of stages) {
            const stageId = `${task.id}_${task.dueDate}_${task.dueTime || ''}_${st.key}`;
            if (diffMinutes <= st.max && diffMinutes > st.min && !firedStages.has(stageId)) {
              firedStages.add(stageId);
              stagesChanged = true;
              setActiveReminders((prev) => [
                {
                  id: `rem_${stageId}_${nowMs}`,
                  taskId: task.id,
                  title: task.title,
                  timeLabel: st.label,
                },
                ...prev.filter((r) => r.taskId !== task.id),
              ]);
              playReminderChime();
              void sendSystemNotification(
                'یادآوری هوشمند پلنرجو',
                `${task.title} (${st.label})`
              );
            }
          }
          return;
        }

        if (task.reminderFired) return;
        const triggerMs = dueMs - task.reminderMinutesBefore * 60_000;

        // Fire if due within the last 12 hours and now >= triggerMs
        if (nowMs >= triggerMs && nowMs - dueMs < 12 * 3600_000) {
          triggeredIds.push(task.id);
          const timeLabel = task.dueTime;

          setActiveReminders((prev) => [
            {
              id: `rem_${task.id}_${nowMs}`,
              taskId: task.id,
              title: task.title,
              timeLabel,
            },
            ...prev.filter((r) => r.taskId !== task.id),
          ]);

          playReminderChime();
          void sendSystemNotification(
            'یادآوری کار پلنرجو (PlanerJo)',
            `${task.title} (ساعت ${timeLabel})`
          );
        }
      });

      if (stagesChanged) {
        try {
          window.localStorage.setItem(firedKey, JSON.stringify(Array.from(firedStages).slice(-200)));
        } catch {
          // Ignore storage error
        }
      }

      if (triggeredIds.length > 0) {
        setTasks((prev) =>
          prev.map((t) =>
            triggeredIds.includes(t.id) ? { ...t, reminderFired: true } : t
          )
        );
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [userId]);

  const addTask = (payload: TaskPayload) => {
    const newTask: StudentTask = {
      ...payload,
      title: payload.title.trim(),
      description: payload.description?.trim() || undefined,
      id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      completed: false,
      reminderFired: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const updateTask = (id: string, payload: TaskPayload) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              ...payload,
              title: payload.title.trim(),
              description: payload.description?.trim() || undefined,
              reminderFired: false,
            }
          : t
      )
    );
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (!target) return prev;

      const becomingCompleted = !target.completed;
      const updated = prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: becomingCompleted,
              completedAt: becomingCompleted ? new Date().toISOString() : undefined,
            }
          : t
      );

      // Spawn next occurrence if recurring task just completed
      if (becomingCompleted && target.recurrence && target.recurrence !== 'none') {
        const nextDueDate = getNextOccurrenceDate(target.dueDate, target.recurrence);
        const alreadyExists = updated.some(
          (t) =>
            !t.completed &&
            t.title === target.title &&
            t.dueDate === nextDueDate &&
            t.recurrence === target.recurrence
        );
        if (!alreadyExists) {
          const nextTask: StudentTask = {
            ...target,
            id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dueDate: nextDueDate,
            completed: false,
            completedAt: undefined,
            reminderFired: false,
            subtasks: target.subtasks?.map((s) => ({
              ...s,
              id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              completed: false,
            })),
            createdAt: new Date().toISOString(),
          };
          return [nextTask, ...updated];
        }
      }

      return updated;
    });
    setActiveReminders((prev) => prev.filter((r) => r.taskId !== id));
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId || !t.subtasks) return t;
        return {
          ...t,
          subtasks: t.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, completed: !s.completed } : s
          ),
        };
      })
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setActiveReminders((prev) => prev.filter((r) => r.taskId !== id));
  };

  const dismissReminder = (id: string) => {
    setActiveReminders((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <TasksContext.Provider
      value={{
        tasks,
        activeReminders,
        notificationPermission,
        requestNotificationPermission,
        addTask,
        updateTask,
        toggleTask,
        toggleSubtask,
        deleteTask,
        dismissReminder,
      }}
    >
      {children}
    </TasksContext.Provider>
  );
};

export function useTasks(): TasksContextValue {
  const ctx = useContext(TasksContext);
  if (!ctx) {
    throw new Error('useTasks must be used inside TasksProvider');
  }
  return ctx;
}
