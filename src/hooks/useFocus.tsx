import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import type { ExamItem, PomodoroMode, StudySession } from '../types/focus';
import type { SharedExamDTO } from '../utils/scheduleShare';
import { apiRequest, syncResourceToServer } from '../utils/api';
import {
  cancelNativePomodoroNotification,
  scheduleNativePomodoroNotification,
} from '../utils/nativeNotifications';

export const POMODORO_DURATIONS: Record<PomodoroMode, number> = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

interface FocusContextValue {
  exams: ExamItem[];
  sessions: StudySession[];
  mode: PomodoroMode;
  focusMinutes: number;
  secondsLeft: number;
  isRunning: boolean;
  selectedCourseId: string;
  selectedTaskId: string;
  setFocusDuration: (minutes: number) => void;
  setSelectedCourseId: (id: string) => void;
  setSelectedTaskId: (id: string) => void;
  switchMode: (nextMode: PomodoroMode) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  addExam: (exam: Omit<ExamItem, 'id'>) => void;
  deleteExam: (id: string) => void;
  importSharedExams: (
    sharedExams: SharedExamDTO[],
    courseIdMap: Record<number, string>,
    mode: 'merge' | 'replace'
  ) => number;
}

const FocusContext = createContext<FocusContextValue | null>(null);

function readList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function playCompleteChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.14);
    osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.28);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Ignore audio restrictions
  }
}

export const FocusProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  const examsKey = `student-planner-exams-${userId}`;
  const sessionsKey = `student-planner-sessions-${userId}`;

  const [exams, setExams] = useState<ExamItem[]>(() => readList<ExamItem>(examsKey));
  const [sessions, setSessions] = useState<StudySession[]>(() =>
    readList<StudySession>(sessionsKey)
  );

  const focusDurKey = `planerjo-focus-minutes-${userId}`;
  const [focusMinutes, setFocusMinutesState] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(focusDurKey));
      return Number.isFinite(saved) && saved >= 5 && saved <= 180 ? saved : 25;
    } catch {
      return 25;
    }
  });

  const [mode, setMode] = useState<PomodoroMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const activeExamsKeyRef = useRef(examsKey);
  const activeSessionsKeyRef = useRef(sessionsKey);
  const lastExamsSnapshotRef = useRef(JSON.stringify(exams));
  const lastSessionsSnapshotRef = useRef(JSON.stringify(sessions));
  const awaitingSyncRef = useRef(Boolean(user && !user.isGuest));
  const dirtyBeforeSyncRef = useRef({ exams: false, sessions: false });
  const targetEndTimeRef = useRef<number | null>(null);
  const completedGuardRef = useRef(false);
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(focusDurKey));
      const nextMinutes = Number.isFinite(saved) && saved >= 5 && saved <= 180 ? saved : 25;
      setFocusMinutesState(nextMinutes);
      if (!isRunning && mode === 'focus') {
        setSecondsLeft(nextMinutes * 60);
      }
    } catch {
      // Ignore storage errors
    }
  }, [focusDurKey]);

  useEffect(() => {
    let cancelled = false;
    const localExams = readList<ExamItem>(examsKey);
    const localSessions = readList<StudySession>(sessionsKey);
    lastExamsSnapshotRef.current = JSON.stringify(localExams);
    lastSessionsSnapshotRef.current = JSON.stringify(localSessions);
    dirtyBeforeSyncRef.current = { exams: false, sessions: false };
    awaitingSyncRef.current = Boolean(user && !user.isGuest);
    setExams(localExams);
    setSessions(localSessions);

    if (user && !user.isGuest) {
      void apiRequest<{ exams: ExamItem[]; sessions: StudySession[] }>('/api/sync').then(
        (res) => {
          if (cancelled) return;
          awaitingSyncRef.current = false;
          if (res.ok && res.data) {
            if (!dirtyBeforeSyncRef.current.exams) {
              lastExamsSnapshotRef.current = JSON.stringify(res.data.exams);
              setExams(res.data.exams);
            } else {
              void syncResourceToServer('exams', readList<ExamItem>(examsKey));
            }
            if (!dirtyBeforeSyncRef.current.sessions) {
              lastSessionsSnapshotRef.current = JSON.stringify(res.data.sessions);
              setSessions(res.data.sessions);
            } else {
              void syncResourceToServer('sessions', readList<StudySession>(sessionsKey));
            }
          }
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [examsKey, sessionsKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (activeExamsKeyRef.current !== examsKey) {
      activeExamsKeyRef.current = examsKey;
      return;
    }
    const serialized = JSON.stringify(exams);
    try {
      window.localStorage.setItem(examsKey, serialized);
    } catch {
      // Ignore storage errors
    }
    if (serialized === lastExamsSnapshotRef.current) return;
    lastExamsSnapshotRef.current = serialized;
    if (user && !user.isGuest) {
      if (awaitingSyncRef.current) {
        dirtyBeforeSyncRef.current.exams = true;
        return;
      }
      void syncResourceToServer('exams', exams);
    }
  }, [exams, examsKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (activeSessionsKeyRef.current !== sessionsKey) {
      activeSessionsKeyRef.current = sessionsKey;
      return;
    }
    const serialized = JSON.stringify(sessions);
    try {
      window.localStorage.setItem(sessionsKey, serialized);
    } catch {
      // Ignore storage errors
    }
    if (serialized === lastSessionsSnapshotRef.current) return;
    lastSessionsSnapshotRef.current = serialized;
    if (user && !user.isGuest) {
      if (awaitingSyncRef.current) {
        dirtyBeforeSyncRef.current.sessions = true;
        return;
      }
      void syncResourceToServer('sessions', sessions);
    }
  }, [sessions, sessionsKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (!isRunning) {
      targetEndTimeRef.current = null;
      void cancelNativePomodoroNotification();
      return;
    }

    completedGuardRef.current = false;
    const endMs = Date.now() + secondsLeftRef.current * 1000;
    targetEndTimeRef.current = endMs;
    void scheduleNativePomodoroNotification(endMs, mode === 'focus');

    const updateRemaining = () => {
      if (targetEndTimeRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((targetEndTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };

    const interval = window.setInterval(updateRemaining, 500);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateRemaining();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRunning]);

  useEffect(() => {
    if (secondsLeft === 0 && isRunning && !completedGuardRef.current) {
      completedGuardRef.current = true;
      setIsRunning(false);
      playCompleteChime();

      if (mode === 'focus') {
        const newSession: StudySession = {
          id: `ses_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          durationMinutes: focusMinutes,
          courseId: selectedCourseId || undefined,
          taskId: selectedTaskId || undefined,
          completedAt: new Date().toISOString(),
        };
        setSessions((s) => [newSession, ...s]);
      }
      setSecondsLeft(mode === 'focus' ? focusMinutes * 60 : POMODORO_DURATIONS[mode]);
    }
  }, [secondsLeft, isRunning, mode, focusMinutes, selectedCourseId, selectedTaskId]);

  const setFocusDuration = (minutes: number) => {
    const clamped = Math.min(180, Math.max(5, Math.round(minutes)));
    setFocusMinutesState(clamped);
    try {
      window.localStorage.setItem(focusDurKey, String(clamped));
    } catch {
      // Ignore storage failure
    }
    if (!isRunning && mode === 'focus') {
      setSecondsLeft(clamped * 60);
    }
  };

  const switchMode = (nextMode: PomodoroMode) => {
    setIsRunning(false);
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? focusMinutes * 60 : POMODORO_DURATIONS[nextMode]);
  };

  const toggleTimer = () => {
    setIsRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setSecondsLeft(mode === 'focus' ? focusMinutes * 60 : POMODORO_DURATIONS[mode]);
  };

  const addExam = (exam: Omit<ExamItem, 'id'>) => {
    const newExam: ExamItem = {
      ...exam,
      title: exam.title.trim(),
      location: exam.location?.trim() || undefined,
      id: `exm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setExams((prev) => [...prev, newExam]);
  };

  const deleteExam = (id: string) => {
    setExams((prev) => prev.filter((e) => e.id !== id));
  };

  const importSharedExams = (
    sharedExams: SharedExamDTO[],
    courseIdMap: Record<number, string>,
    mode: 'merge' | 'replace'
  ): number => {
    const base = mode === 'replace' ? [] : [...exams];
    let added = 0;

    sharedExams.forEach((se, idx) => {
      const duplicate = base.some(
        (e) =>
          e.title.trim().toLowerCase() === se.title.trim().toLowerCase() &&
          e.examDate === se.examDate
      );
      if (duplicate) return;
      base.push({
        id: `exm_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        title: se.title,
        examDate: se.examDate,
        examTime: se.examTime,
        location: se.location,
        courseId:
          typeof se.courseIndex === 'number' ? courseIdMap[se.courseIndex] : undefined,
      });
      added += 1;
    });

    setExams(base);
    return added;
  };

  return (
    <FocusContext.Provider
      value={{
        exams,
        sessions,
        mode,
        focusMinutes,
        secondsLeft,
        isRunning,
        selectedCourseId,
        selectedTaskId,
        setFocusDuration,
        setSelectedCourseId,
        setSelectedTaskId,
        switchMode,
        toggleTimer,
        resetTimer,
        addExam,
        deleteExam,
        importSharedExams,
      }}
    >
      {children}
    </FocusContext.Provider>
  );
};

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) {
    throw new Error('useFocus must be used inside FocusProvider');
  }
  return ctx;
}

export function getDaysUntil(dateStr: string): number {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return 0;
  const target = new Date(y, m - 1, d);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (24 * 3600_000));
}
