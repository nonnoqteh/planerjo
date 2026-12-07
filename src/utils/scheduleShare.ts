import type { ExamItem } from '../types/focus';
import type { Course, TimetableBlock } from '../types/timetable';

export interface SharedCourseDTO {
  name: string;
  professor?: string;
  location?: string;
  units?: number;
  maxAbsences?: number;
  color: string;
}

export interface SharedBlockDTO {
  day: TimetableBlock['day'];
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: TimetableBlock['category'];
  courseIndex?: number;
  location?: string;
}

export interface SharedExamDTO {
  title: string;
  examDate: string;
  examTime?: string;
  location?: string;
  courseIndex?: number;
}

export interface SharedSchedulePayload {
  v: 1;
  author?: string;
  university?: string;
  major?: string;
  semester?: number;
  courses: SharedCourseDTO[];
  blocks: SharedBlockDTO[];
  exams: SharedExamDTO[];
}

const CODE_PREFIX = 'SP1:';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) {
    b64 += '=';
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeScheduleShare(params: {
  author?: string;
  university?: string;
  major?: string;
  semester?: number;
  courses: Course[];
  blocks: TimetableBlock[];
  exams: ExamItem[];
  onlyClasses?: boolean;
  includeExams?: boolean;
}): string {
  const courseIdToIndex = new Map<string, number>();
  const sharedCourses: SharedCourseDTO[] = params.courses.map((c, idx) => {
    courseIdToIndex.set(c.id, idx);
    return {
      name: c.name,
      professor: c.professor,
      location: c.location,
      units: c.units,
      maxAbsences: c.maxAbsences,
      color: c.color,
    };
  });

  const filteredBlocks = params.onlyClasses
    ? params.blocks.filter((b) => b.category === 'class')
    : params.blocks;

  const sharedBlocks: SharedBlockDTO[] = filteredBlocks.map((b) => ({
    day: b.day,
    startMinutes: b.startMinutes,
    endMinutes: b.endMinutes,
    title: b.title,
    category: b.category,
    courseIndex: b.courseId ? courseIdToIndex.get(b.courseId) : undefined,
    location: b.location,
  }));

  const sharedExams: SharedExamDTO[] =
    params.includeExams === false
      ? []
      : params.exams.map((e) => ({
          title: e.title,
          examDate: e.examDate,
          examTime: e.examTime,
          location: e.location,
          courseIndex: e.courseId ? courseIdToIndex.get(e.courseId) : undefined,
        }));

  const payload: SharedSchedulePayload = {
    v: 1,
    author: params.author,
    university: params.university,
    major: params.major,
    semester: params.semester,
    courses: sharedCourses,
    blocks: sharedBlocks,
    exams: sharedExams,
  };

  return `${CODE_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeScheduleShare(rawInput: string): SharedSchedulePayload | null {
  try {
    let trimmed = rawInput.trim();
    if (!trimmed) return null;

    // Extract ?share= param if user pasted a full or schemeless URL / query string
    if (trimmed.includes('share=')) {
      let param: string | null = null;
      if (/^https?:\/\//i.test(trimmed)) {
        param = new URL(trimmed).searchParams.get('share');
      } else {
        const qIndex = trimmed.indexOf('?');
        const query = qIndex >= 0 ? trimmed.slice(qIndex + 1) : trimmed;
        param = new URLSearchParams(query).get('share');
      }
      if (param) trimmed = param.trim();
    }

    if (trimmed.startsWith(CODE_PREFIX)) {
      trimmed = trimmed.slice(CODE_PREFIX.length);
    }

    const json = fromBase64Url(trimmed);
    const parsed = JSON.parse(json) as SharedSchedulePayload;
    if (
      !parsed ||
      parsed.v !== 1 ||
      !Array.isArray(parsed.courses) ||
      !Array.isArray(parsed.blocks) ||
      !Array.isArray(parsed.exams)
    ) {
      return null;
    }

    const validCourses: SharedCourseDTO[] = [];
    const indexMap = new Map<number, number>();
    parsed.courses.forEach((c, origIdx) => {
      if (
        c &&
        typeof c === 'object' &&
        typeof c.name === 'string' &&
        c.name.trim().length > 0
      ) {
        indexMap.set(origIdx, validCourses.length);
        validCourses.push(c);
      }
    });

    const validBlocks = parsed.blocks
      .filter(
        (b): b is SharedBlockDTO =>
          Boolean(b) &&
          typeof b === 'object' &&
          typeof b.title === 'string' &&
          b.title.trim().length > 0 &&
          typeof b.day === 'string' &&
          typeof b.startMinutes === 'number' &&
          Number.isFinite(b.startMinutes) &&
          typeof b.endMinutes === 'number' &&
          Number.isFinite(b.endMinutes) &&
          b.startMinutes >= 480 &&
          b.endMinutes <= 1440 &&
          b.endMinutes > b.startMinutes
      )
      .map((b) => ({
        ...b,
        courseIndex:
          typeof b.courseIndex === 'number' ? indexMap.get(b.courseIndex) : undefined,
      }));

    const validExams = parsed.exams
      .filter(
        (ex): ex is SharedExamDTO =>
          Boolean(ex) &&
          typeof ex === 'object' &&
          typeof ex.title === 'string' &&
          ex.title.trim().length > 0 &&
          typeof ex.examDate === 'string' &&
          ex.examDate.trim().length > 0
      )
      .map((ex) => ({
        ...ex,
        courseIndex:
          typeof ex.courseIndex === 'number' ? indexMap.get(ex.courseIndex) : undefined,
      }));

    return {
      ...parsed,
      courses: validCourses,
      blocks: validBlocks,
      exams: validExams,
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(encodedCode: string): string {
  const cleanCode = encodedCode.startsWith(CODE_PREFIX)
    ? encodedCode.slice(CODE_PREFIX.length)
    : encodedCode;
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '/';
  return `${base}?share=${encodeURIComponent(cleanCode)}`;
}
