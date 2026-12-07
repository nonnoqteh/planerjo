import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import type { Course, DayOfWeek, TimetableBlock } from '../types/timetable';
import type { SharedBlockDTO, SharedCourseDTO } from '../utils/scheduleShare';
import { MAX_TIMETABLE_MINUTES, MIN_TIMETABLE_MINUTES } from '../constants/timetable';
import { apiRequest, syncResourceToServer } from '../utils/api';

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface TimetableContextValue {
  courses: Course[];
  blocks: TimetableBlock[];
  addCourse: (course: Omit<Course, 'id'>) => Course;
  updateCourse: (id: string, updates: Omit<Course, 'id'>) => void;
  patchCourse: (id: string, patch: Partial<Omit<Course, 'id'>>) => void;
  deleteCourse: (id: string) => void;
  adjustCourseAbsence: (id: string, delta: 1 | -1) => void;
  addBlock: (block: Omit<TimetableBlock, 'id'>) => ActionResult;
  updateBlock: (id: string, updates: Omit<TimetableBlock, 'id'>) => ActionResult;
  deleteBlock: (id: string) => void;
  getBlocksForDay: (day: DayOfWeek) => TimetableBlock[];
  importSharedSchedule: (
    sharedCourses: SharedCourseDTO[],
    sharedBlocks: SharedBlockDTO[],
    mode: 'merge' | 'replace'
  ) => {
    courseIdMap: Record<number, string>;
    addedCourses: number;
    addedBlocks: number;
    skippedConflicts: number;
  };
}

const VALID_DAYS = new Set<DayOfWeek>([
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
]);

const VALID_CATEGORIES = new Set<TimetableBlock['category']>([
  'class',
  'study',
  'office_hours',
  'personal',
  'rest',
]);

const TimetableContext = createContext<TimetableContextValue | null>(null);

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

export const TimetableProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  const coursesKey = `student-planner-courses-${userId}`;
  const blocksKey = `student-planner-blocks-${userId}`;

  const [courses, setCourses] = useState<Course[]>(() => readList<Course>(coursesKey));
  const [blocks, setBlocks] = useState<TimetableBlock[]>(() =>
    readList<TimetableBlock>(blocksKey)
  );
  const activeCoursesKeyRef = useRef(coursesKey);
  const activeBlocksKeyRef = useRef(blocksKey);
  const lastCoursesSnapshotRef = useRef(JSON.stringify(courses));
  const lastBlocksSnapshotRef = useRef(JSON.stringify(blocks));
  const awaitingSyncRef = useRef(Boolean(user && !user.isGuest));
  const dirtyBeforeSyncRef = useRef({ courses: false, blocks: false });

  // Reload when user changes & hydrate from server if authenticated
  useEffect(() => {
    let cancelled = false;
    const localCourses = readList<Course>(coursesKey);
    const localBlocks = readList<TimetableBlock>(blocksKey);
    lastCoursesSnapshotRef.current = JSON.stringify(localCourses);
    lastBlocksSnapshotRef.current = JSON.stringify(localBlocks);
    dirtyBeforeSyncRef.current = { courses: false, blocks: false };
    awaitingSyncRef.current = Boolean(user && !user.isGuest);
    setCourses(localCourses);
    setBlocks(localBlocks);

    if (user && !user.isGuest) {
      void apiRequest<{ courses: Course[]; blocks: TimetableBlock[] }>('/api/sync').then(
        (res) => {
          if (cancelled) return;
          awaitingSyncRef.current = false;
          if (res.ok && res.data) {
            if (!dirtyBeforeSyncRef.current.courses) {
              lastCoursesSnapshotRef.current = JSON.stringify(res.data.courses);
              setCourses(res.data.courses);
            } else {
              void syncResourceToServer('courses', readList<Course>(coursesKey));
            }
            if (!dirtyBeforeSyncRef.current.blocks) {
              lastBlocksSnapshotRef.current = JSON.stringify(res.data.blocks);
              setBlocks(res.data.blocks);
            } else {
              void syncResourceToServer('blocks', readList<TimetableBlock>(blocksKey));
            }
          }
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [coursesKey, blocksKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (activeCoursesKeyRef.current !== coursesKey) {
      activeCoursesKeyRef.current = coursesKey;
      return;
    }
    const serialized = JSON.stringify(courses);
    try {
      window.localStorage.setItem(coursesKey, serialized);
    } catch {
      // Ignore storage errors
    }
    if (serialized === lastCoursesSnapshotRef.current) return;
    lastCoursesSnapshotRef.current = serialized;
    if (user && !user.isGuest) {
      if (awaitingSyncRef.current) {
        dirtyBeforeSyncRef.current.courses = true;
        return;
      }
      void syncResourceToServer('courses', courses);
    }
  }, [courses, coursesKey, user?.id, user?.isGuest]);

  useEffect(() => {
    if (activeBlocksKeyRef.current !== blocksKey) {
      activeBlocksKeyRef.current = blocksKey;
      return;
    }
    const serialized = JSON.stringify(blocks);
    try {
      window.localStorage.setItem(blocksKey, serialized);
    } catch {
      // Ignore storage errors
    }
    if (serialized === lastBlocksSnapshotRef.current) return;
    lastBlocksSnapshotRef.current = serialized;
    if (user && !user.isGuest) {
      if (awaitingSyncRef.current) {
        dirtyBeforeSyncRef.current.blocks = true;
        return;
      }
      void syncResourceToServer('blocks', blocks);
    }
  }, [blocks, blocksKey, user?.id, user?.isGuest]);

  const addCourse = (course: Omit<Course, 'id'>): Course => {
    const newCourse: Course = {
      ...course,
      id: `crs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setCourses((prev) => [...prev, newCourse]);
    return newCourse;
  };

  const updateCourse = (id: string, updates: Omit<Course, 'id'>) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...updates, id } : c)));
  };

  const patchCourse = (id: string, patch: Partial<Omit<Course, 'id'>>) => {
    setCourses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const deleteCourse = (id: string) => {
    setCourses((prev) => prev.filter((c) => c.id !== id));
    // Detach courseId from existing blocks rather than deleting user's schedule
    setBlocks((prev) =>
      prev.map((b) => (b.courseId === id ? { ...b, courseId: undefined } : b))
    );
  };

  const adjustCourseAbsence = (id: string, delta: 1 | -1) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const current = c.absences ?? 0;
        return { ...c, absences: Math.max(0, current + delta) };
      })
    );
  };

  const validateBlock = (
    candidate: Omit<TimetableBlock, 'id'>,
    ignoreId?: string
  ): ActionResult => {
    if (!candidate.title.trim()) {
      return { ok: false, error: 'عنوان برنامه الزامی است.' };
    }
    if (
      !Number.isFinite(candidate.startMinutes) ||
      !Number.isFinite(candidate.endMinutes)
    ) {
      return { ok: false, error: 'بازه زمانی نامعتبر است.' };
    }
    if (
      candidate.startMinutes < MIN_TIMETABLE_MINUTES ||
      candidate.endMinutes > MAX_TIMETABLE_MINUTES
    ) {
      return { ok: false, error: 'بازه زمانی باید بین ۰۸:۰۰ تا ۲۴:۰۰ باشد.' };
    }
    if (candidate.endMinutes <= candidate.startMinutes) {
      return { ok: false, error: 'ساعت پایان باید بعد از ساعت شروع باشد.' };
    }

    const conflict = blocks.find(
      (b) =>
        b.id !== ignoreId &&
        b.day === candidate.day &&
        candidate.startMinutes < b.endMinutes &&
        candidate.endMinutes > b.startMinutes
    );

    if (conflict) {
      return {
        ok: false,
        error: `تداخل زمانی با «${conflict.title}» در این روز وجود دارد.`,
      };
    }

    return { ok: true };
  };

  const addBlock = (block: Omit<TimetableBlock, 'id'>): ActionResult => {
    const check = validateBlock(block);
    if (!check.ok) return check;

    const newBlock: TimetableBlock = {
      ...block,
      title: block.title.trim(),
      location: block.location?.trim() || undefined,
      notes: block.notes?.trim() || undefined,
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setBlocks((prev) => [...prev, newBlock]);
    return { ok: true };
  };

  const updateBlock = (
    id: string,
    updates: Omit<TimetableBlock, 'id'>
  ): ActionResult => {
    const check = validateBlock(updates, id);
    if (!check.ok) return check;

    setBlocks((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...updates,
              id,
              title: updates.title.trim(),
              location: updates.location?.trim() || undefined,
              notes: updates.notes?.trim() || undefined,
            }
          : b
      )
    );
    return { ok: true };
  };

  const deleteBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const getBlocksForDay = (day: DayOfWeek) =>
    blocks
      .filter((b) => b.day === day)
      .sort((a, b) => a.startMinutes - b.startMinutes);

  const importSharedSchedule = (
    sharedCourses: SharedCourseDTO[],
    sharedBlocks: SharedBlockDTO[],
    mode: 'merge' | 'replace'
  ) => {
    const courseIdMap: Record<number, string> = {};
    const baseCourses = mode === 'replace' ? [] : [...courses];
    const nextCourses = [...baseCourses];
    let addedCourses = 0;

    sharedCourses.forEach((sc, idx) => {
      if (!sc || typeof sc.name !== 'string' || !sc.name.trim()) return;
      const trimmedName = sc.name.trim();
      const existing = nextCourses.find(
        (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (existing) {
        courseIdMap[idx] = existing.id;
      } else {
        const created: Course = {
          id: `crs_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          name: trimmedName,
          professor:
            typeof sc.professor === 'string' ? sc.professor.trim() || undefined : undefined,
          location:
            typeof sc.location === 'string' ? sc.location.trim() || undefined : undefined,
          units:
            typeof sc.units === 'number' && Number.isFinite(sc.units)
              ? sc.units
              : undefined,
          maxAbsences:
            typeof sc.maxAbsences === 'number' && Number.isFinite(sc.maxAbsences)
              ? Math.max(1, sc.maxAbsences)
              : 3,
          absences: 0,
          color: typeof sc.color === 'string' && sc.color ? sc.color : 'indigo',
        };
        nextCourses.push(created);
        courseIdMap[idx] = created.id;
        addedCourses += 1;
      }
    });

    const nextBlocks = mode === 'replace' ? [] : [...blocks];
    let addedBlocks = 0;
    let skippedConflicts = 0;

    sharedBlocks.forEach((sb, idx) => {
      if (
        !sb ||
        !VALID_DAYS.has(sb.day) ||
        typeof sb.title !== 'string' ||
        !sb.title.trim() ||
        !Number.isFinite(sb.startMinutes) ||
        !Number.isFinite(sb.endMinutes) ||
        sb.startMinutes < MIN_TIMETABLE_MINUTES ||
        sb.endMinutes > MAX_TIMETABLE_MINUTES ||
        sb.endMinutes <= sb.startMinutes
      ) {
        return;
      }
      const hasConflict = nextBlocks.some(
        (b) =>
          b.day === sb.day &&
          sb.startMinutes < b.endMinutes &&
          sb.endMinutes > b.startMinutes
      );
      if (hasConflict) {
        skippedConflicts += 1;
        return;
      }
      nextBlocks.push({
        id: `blk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        day: sb.day,
        startMinutes: sb.startMinutes,
        endMinutes: sb.endMinutes,
        title: sb.title.trim(),
        category: VALID_CATEGORIES.has(sb.category) ? sb.category : 'class',
        courseId:
          typeof sb.courseIndex === 'number' ? courseIdMap[sb.courseIndex] : undefined,
        location:
          typeof sb.location === 'string' ? sb.location.trim() || undefined : undefined,
      });
      addedBlocks += 1;
    });

    setCourses(nextCourses);
    setBlocks(nextBlocks);
    return { courseIdMap, addedCourses, addedBlocks, skippedConflicts };
  };

  return (
    <TimetableContext.Provider
      value={{
        courses,
        blocks,
        addCourse,
        updateCourse,
        patchCourse,
        deleteCourse,
        adjustCourseAbsence,
        addBlock,
        updateBlock,
        deleteBlock,
        getBlocksForDay,
        importSharedSchedule,
      }}
    >
      {children}
    </TimetableContext.Provider>
  );
};

export function useTimetable(): TimetableContextValue {
  const ctx = useContext(TimetableContext);
  if (!ctx) {
    throw new Error('useTimetable must be used inside TimetableProvider');
  }
  return ctx;
}
