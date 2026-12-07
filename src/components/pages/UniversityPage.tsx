import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  AlertTriangle,
  Plus,
  Minus,
  ArrowRight,
  BookOpen,
  Award,
  Link2,
  ExternalLink,
  Edit3,
  Check,
  CalendarClock,
  Trash2,
  MapPin,
  FileText,
  Search,
  Sparkles,
  Copy,
  FlaskConical,
  Share2,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTimetable } from '../../hooks/useTimetable';
import { getDaysUntil, useFocus } from '../../hooks/useFocus';
import { calculateTermGPA, getCourseColorStyle } from '../../constants/timetable';
import { formatPersianDate, getTodayDateInput } from '../../constants/tasks';
import { JalaliDatePicker } from '../common/JalaliDatePicker';
import {
  CourseGradeInput,
  CoursesModal,
  sanitizeCourseUrl,
} from '../timetable/CoursesModal';
import { ShareScheduleModal } from '../timetable/ShareScheduleModal';

interface UniversityPageProps {
  onBack: () => void;
}

type UniTab = 'absences' | 'gpa' | 'research' | 'notes' | 'links' | 'exams';

interface ResearchMilestone {
  id: string;
  title: string;
  kind: 'proposal' | 'thesis' | 'paper' | 'conference';
  status: 'todo' | 'submitted' | 'done';
  dueDate: string;
}

export const UniversityPage: React.FC<UniversityPageProps> = ({ onBack }) => {
  const { user } = useAuth();
  const { courses, adjustCourseAbsence, patchCourse } = useTimetable();
  const { exams, addExam, deleteExam } = useFocus();

  const isProfessor = user?.degree === 'هیئت علمی / استاد';
  const isPostgrad =
    user?.degree === 'کارشناسی ارشد' || user?.degree === 'دکتری';

  const [activeSubTab, setActiveSubTab] = useState<UniTab>(() =>
    isProfessor ? 'links' : 'absences'
  );
  const [isCoursesOpen, setIsCoursesOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  // Research milestones (for Master's & PhD)
  const researchKey = `planerjo-research-${user?.id ?? 'guest'}`;
  const lastResearchKeyRef = useRef(researchKey);
  const [milestones, setMilestones] = useState<ResearchMilestone[]>(() => {
    try {
      const raw = window.localStorage.getItem(researchKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [resTitle, setResTitle] = useState('');
  const [resKind, setResKind] = useState<ResearchMilestone['kind']>('thesis');
  const [resDate, setResDate] = useState(getTodayDateInput());

  useEffect(() => {
    lastResearchKeyRef.current = researchKey;
    try {
      const raw = window.localStorage.getItem(researchKey);
      setMilestones(raw ? JSON.parse(raw) : []);
    } catch {
      setMilestones([]);
    }
  }, [researchKey]);

  useEffect(() => {
    if (lastResearchKeyRef.current !== researchKey) return;
    try {
      window.localStorage.setItem(researchKey, JSON.stringify(milestones));
    } catch {
      // Ignore storage error
    }
  }, [milestones, researchKey]);

  useEffect(() => {
    if (isProfessor && (activeSubTab === 'absences' || activeSubTab === 'gpa' || activeSubTab === 'research')) {
      setActiveSubTab('links');
    } else if (!isPostgrad && activeSubTab === 'research') {
      setActiveSubTab('absences');
    }
  }, [isProfessor, isPostgrad, activeSubTab]);

  // Links state
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [linkDraft, setLinkDraft] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Notes / Handouts state
  const [notesQuery, setNotesQuery] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // GPA What-If Target
  const [desiredGpaInput, setDesiredGpaInput] = useState('17');

  // Quick Exam Form
  const [showExamForm, setShowExamForm] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(getTodayDateInput());
  const [examTime, setExamTime] = useState('09:00');
  const [examCourseId, setExamCourseId] = useState('');
  const [examLocation, setExamLocation] = useState('');

  const gpaStats = useMemo(() => calculateTermGPA(courses), [courses]);

  const gpaDetails = useMemo(() => {
    let gradedUnits = 0;
    let weightedSum = 0;
    let ungradedUnits = 0;

    for (const c of courses) {
      const u = c.units ?? 0;
      if (u <= 0) continue;
      if (typeof c.targetGrade === 'number' && !Number.isNaN(c.targetGrade)) {
        gradedUnits += u;
        weightedSum += u * c.targetGrade;
      } else {
        ungradedUnits += u;
      }
    }

    const totalUnits = gradedUnits + ungradedUnits;
    const trimmedTarget = desiredGpaInput.trim();
    const targetGpa = trimmedTarget ? Number(trimmedTarget) : NaN;
    let requiredAvgForRemaining: number | null = null;
    if (
      ungradedUnits > 0 &&
      Number.isFinite(targetGpa) &&
      targetGpa >= 0 &&
      targetGpa <= 20
    ) {
      requiredAvgForRemaining =
        (targetGpa * totalUnits - weightedSum) / ungradedUnits;
    }

    return {
      gradedUnits,
      ungradedUnits,
      totalUnits,
      requiredAvgForRemaining,
    };
  }, [courses, desiredGpaInput]);

  const absenceSummary = useMemo(() => {
    let danger = 0;
    let warning = 0;
    let safe = 0;
    for (const c of courses) {
      const abs = c.absences ?? 0;
      const limit = Math.max(1, c.maxAbsences ?? 3);
      if (abs >= limit) danger += 1;
      else if (abs === limit - 1) warning += 1;
      else safe += 1;
    }
    return { danger, warning, safe };
  }, [courses]);

  const filteredNotesCourses = useMemo(() => {
    const q = notesQuery.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.notes ?? '').toLowerCase().includes(q) ||
        (c.professor ?? '').toLowerCase().includes(q)
    );
  }, [courses, notesQuery]);

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [exams]
  );

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate.trim()) return;
    addExam({
      title: examTitle.trim(),
      examDate: examDate.trim(),
      examTime: examTime || undefined,
      courseId: examCourseId || undefined,
      location: examLocation,
    });
    setExamTitle('');
    setExamLocation('');
    setExamCourseId('');
    setExamTime('09:00');
    setShowExamForm(false);
  };

  const handleCopyLink = (courseId: string, url: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopiedLinkId(courseId);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedLinkId(null);
          copyTimerRef.current = null;
        }, 1500);
      })
      .catch(() => {
        // Ignore clipboard permission errors
      });
  };

  const gpaStatusMeta =
    gpaStats.gpa === null
      ? null
      : gpaStats.gpa >= 17
      ? { label: 'ممتاز (الف)', cls: 'bg-[#FFFFFF] text-[#0B0B0B]' }
      : gpaStats.gpa >= 14
      ? {
          label: isPostgrad ? 'وضعیت قابل قبول (ارشد/دکتری)' : 'وضعیت خوب',
          cls: 'bg-white/20 text-[#FFFFFF]',
        }
      : !isPostgrad && gpaStats.gpa >= 12
      ? { label: 'مرز قبولی', cls: 'bg-[#D9D9D9]/25 text-[#FFFFFF]' }
      : {
          label: isPostgrad ? 'پایین‌تر از حدنصاب ۱۴' : 'هشدار مشروطی',
          cls: 'border border-white/40 bg-[#0B0B0B]/50 text-[#FFFFFF]',
        };

  const uniTabs = useMemo(() => {
    const all: { id: UniTab; label: string; icon: React.ElementType }[] = [];
    if (!isProfessor) {
      all.push({ id: 'absences', label: 'غیبت‌ها', icon: GraduationCap });
      all.push({ id: 'gpa', label: 'معدل', icon: Award });
    }
    if (isPostgrad) {
      all.push({ id: 'research', label: 'پژوهش', icon: FlaskConical });
    }
    all.push({ id: 'notes', label: 'جزوه‌ها', icon: FileText });
    all.push({ id: 'links', label: 'لینک‌ها', icon: Link2 });
    all.push({ id: 'exams', label: 'امتحانات', icon: CalendarClock });
    return all;
  }, [isProfessor, isPostgrad]);

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim() || !resDate.trim()) return;
    setMilestones((prev) => [
      {
        id: `res_${Date.now()}`,
        title: resTitle.trim(),
        kind: resKind,
        status: 'todo',
        dueDate: resDate,
      },
      ...prev,
    ]);
    setResTitle('');
  };

  const cycleMilestoneStatus = (id: string) => {
    const nextMap: Record<ResearchMilestone['status'], ResearchMilestone['status']> = {
      todo: 'submitted',
      submitted: 'done',
      done: 'todo',
    };
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: nextMap[m.status] } : m))
    );
  };

  return (
    <div className="space-y-4">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9D9D9] bg-white/95 text-[#6B6B6B] shadow-2xs transition hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9] md:hidden"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-[#0B0B0B] dark:text-white">
              {isProfessor ? 'میز تدریس استاد' : 'میز دانشگاه'}
            </h2>
            <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
              {isProfessor
                ? 'مدیریت سرفصل درس‌ها، لینک‌ها، امتحانات و اشتراک تک‌درس'
                : isPostgrad
                ? 'پیگیری پژوهش و پایان‌نامه، معدل، جزوه‌ها و امتحانات'
                : 'پیگیری غیبت، شبیه‌ساز معدل، جزوه‌ها و امتحانات'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsShareOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-[#0B0B0B]/[0.07] px-3 py-2 text-xs font-bold text-[#0B0B0B] shadow-2xs transition hover:border-[#6B6B6B] hover:bg-[#0B0B0B]/[0.1] active:scale-95 dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:hover:bg-white/[0.16]"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span>اشتراک‌گذاری</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCoursesOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>درس جدید</span>
            <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {courses.length}
            </span>
          </button>
        </div>
      </div>

      {/* Dynamic Role-Aware Tab Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-1.5 dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:grid-cols-none sm:grid-flow-col sm:auto-cols-fr">
        {uniTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#262626] dark:text-[#FFFFFF] dark:ring-white/10'
                  : 'text-[#6B6B6B] hover:bg-white/60 hover:text-[#0B0B0B] dark:text-[#6B6B6B] dark:hover:bg-white/[0.04] dark:hover:text-[#FFFFFF]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ABSENCES */}
      {activeSubTab === 'absences' && (
        <section className="animate-fade-up space-y-4 rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              پیگیری غیبت‌های هر درس
            </h3>
            {courses.length > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold tabular-nums">
                <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[#0B0B0B] dark:bg-white/[0.15] dark:text-[#D9D9D9]">
                  {absenceSummary.safe} امن
                </span>
                {absenceSummary.warning > 0 && (
                  <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[#333333] dark:bg-[#333333]/12 dark:text-[#FFFFFF]">
                    {absenceSummary.warning} نزدیک سقف
                  </span>
                )}
                {absenceSummary.danger > 0 && (
                  <span className="rounded-lg bg-[#f4f4f4] px-2 py-0.5 text-[#0B0B0B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]">
                    {absenceSummary.danger} هشدار
                  </span>
                )}
              </div>
            )}
          </div>

          {courses.length === 0 ? (
            <EmptyCoursesPrompt onAdd={() => setIsCoursesOpen(true)} />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {courses.map((course) => {
                const style = getCourseColorStyle(course.color);
                const absences = course.absences ?? 0;
                const limit = Math.max(1, course.maxAbsences ?? 3);
                const ratio = Math.min(100, Math.round((absences / limit) * 100));
                const isDanger = absences >= limit;
                const isWarning = !isDanger && absences === limit - 1;

                return (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                            {course.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px]">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                                isDanger
                                  ? 'text-[#1A1A1A] dark:text-[#D9D9D9]'
                                  : isWarning
                                  ? 'text-[#333333] dark:text-[#D9D9D9]'
                                  : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
                              }`}
                            >
                              {(isDanger || isWarning) && (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {isDanger
                                ? `هشدار سقف غیبت! (${absences} از ${limit})`
                                : `${absences} از ${limit} غیبت مجاز`}
                            </span>
                            {course.professor && (
                              <span className="text-[#6B6B6B]">
                                • {course.professor}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <select
                          aria-label="سقف غیبت مجاز"
                          value={limit}
                          onChange={(e) =>
                            patchCourse(course.id, {
                              maxAbsences: Number(e.target.value),
                            })
                          }
                          className="h-8 rounded-lg border border-[#D9D9D9] bg-white px-2 text-base font-bold text-[#6B6B6B] outline-none focus:border-[#333333] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9] sm:text-[11px]"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              سقف {n}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => adjustCourseAbsence(course.id, -1)}
                          disabled={absences <= 0}
                          aria-label="کاهش غیبت"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9D9D9] bg-white text-[#333333] transition hover:bg-[#f4f4f4] active:scale-95 disabled:opacity-40 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCourseAbsence(course.id, 1)}
                          aria-label="ثبت غیبت"
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-2xs transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#D9D9D9]/80 dark:bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDanger
                            ? 'bg-[#0B0B0B] dark:bg-[#FFFFFF]'
                            : isWarning
                            ? 'bg-[#333333] dark:bg-[#6B6B6B]'
                            : 'bg-[#0B0B0B] dark:bg-white'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: GPA CALCULATOR & SIMULATOR */}
      {activeSubTab === 'gpa' && (
        <section className="animate-fade-up space-y-4 rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-l from-[#0B0B0B] via-[#1A1A1A] to-[#333333] dark:border dark:border-[#333333] p-4 text-white shadow-sm shadow-black/20 dark:shadow-black/40">
            <div>
              <h3 className="text-sm font-bold">محاسبه و شبیه‌ساز معدل ترم</h3>
              <p className="mt-0.5 text-[11px] font-medium tabular-nums text-[#D9D9D9]">
                جمع کل: {gpaDetails.totalUnits} واحد • نمره‌دار:{' '}
                {gpaDetails.gradedUnits} واحد
              </p>
              {gpaStatusMeta && (
                <span
                  className={`mt-1.5 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${gpaStatusMeta.cls}`}
                >
                  {gpaStatusMeta.label}
                </span>
              )}
            </div>
            <div className="rounded-2xl bg-white/15 px-4 py-2 text-center backdrop-blur-sm">
              <span className="block text-[11px] font-medium text-[#D9D9D9]">معدل تخمینی</span>
              <span className="text-xl font-extrabold tabular-nums">
                {gpaStats.gpa !== null ? gpaStats.gpa.toFixed(2) : '—'}
              </span>
            </div>
          </div>

          {courses.length === 0 ? (
            <EmptyCoursesPrompt onAdd={() => setIsCoursesOpen(true)} />
          ) : (
            <>
              {/* What-If Target GPA helper */}
              {gpaDetails.ungradedUnits > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 dark:border-[#333333] dark:bg-white/[0.08]">
                  <div className="flex items-center gap-2 text-xs">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#6B6B6B] dark:text-[#D9D9D9]" />
                    <span className="font-semibold text-[#333333] dark:text-[#D9D9D9]">
                      معدل هدف:
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.25"
                      dir="ltr"
                      value={desiredGpaInput}
                      onChange={(e) => setDesiredGpaInput(e.target.value)}
                      className="w-16 rounded-xl border border-[#D9D9D9] bg-white px-2 py-1.5 text-center text-base font-bold tabular-nums text-[#0B0B0B] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                    />
                  </div>
                  {gpaDetails.requiredAvgForRemaining !== null ? (
                    <span className="text-[11px] font-bold tabular-nums text-[#0B0B0B] dark:text-[#FFFFFF]">
                      {gpaDetails.requiredAvgForRemaining > 20
                        ? `نیاز به ${gpaDetails.requiredAvgForRemaining.toFixed(1)} (بالاتر از ۲۰)`
                        : gpaDetails.requiredAvgForRemaining <= 0
                        ? 'معدل هدف از الان تضمین شده! 🎉'
                        : `میانگین لازم در ${gpaDetails.ungradedUnits} واحد مانده: ${gpaDetails.requiredAvgForRemaining.toFixed(2)}`}
                    </span>
                  ) : desiredGpaInput.trim() !== '' &&
                    (!Number.isFinite(Number(desiredGpaInput)) ||
                      Number(desiredGpaInput) < 0 ||
                      Number(desiredGpaInput) > 20) ? (
                    <span className="text-[11px] font-bold text-[#333333] dark:text-[#D9D9D9]">
                      معدل هدف باید بین ۰ تا ۲۰ باشد.
                    </span>
                  ) : null}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {courses.map((course) => {
                  const style = getCourseColorStyle(course.color);
                  const units = course.units ?? 0;
                  const grade = course.targetGrade;
                  const gradePct =
                    typeof grade === 'number'
                      ? Math.min(100, Math.max(0, Math.round((grade / 20) * 100)))
                      : 0;

                  return (
                    <div
                      key={course.id}
                      className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#262626]/70"
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                              {course.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                              <select
                                aria-label="تعداد واحد"
                                value={units}
                                onChange={(e) =>
                                  patchCourse(course.id, {
                                    units: Number(e.target.value),
                                  })
                                }
                                className="rounded-md border border-[#D9D9D9] bg-white px-1.5 py-0.5 text-base font-bold text-[#333333] outline-none dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9] sm:text-[11px]"
                              >
                                {[0, 1, 2, 3, 4, 5].map((u) => (
                                  <option key={u} value={u}>
                                    {u} واحد
                                  </option>
                                ))}
                              </select>
                              {typeof grade === 'number' && units > 0 && (
                                <span className="tabular-nums text-[#6B6B6B]">
                                  • امتیاز: {(grade * units).toFixed(1)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <CourseGradeInput
                          value={course.targetGrade}
                          onChangeValue={(next) =>
                            patchCourse(course.id, { targetGrade: next })
                          }
                          placeholder="۰-۲۰"
                          className="w-16 rounded-xl border border-[#D9D9D9] bg-white px-2 py-1.5 text-center text-base font-bold tabular-nums text-[#0B0B0B] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                        />
                      </div>

                      {typeof grade === 'number' && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#D9D9D9]/80 dark:bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              grade >= 17
                                ? 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]'
                                : grade >= 12
                                ? 'bg-[#0B0B0B] dark:bg-white'
                                : 'bg-[#0B0B0B] dark:bg-[#FFFFFF]'
                            }`}
                            style={{ width: `${gradePct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB: RESEARCH & THESIS (Postgrad) */}
      {activeSubTab === 'research' && isPostgrad && (
        <section className="animate-fade-up space-y-4 rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div>
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              پژوهش، پایان‌نامه و مقالات
            </h3>
            <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
              مایلستون‌های پروپوزال، فصل‌های رساله، سابمیت ژورنال و کنفرانس
            </p>
          </div>

          <form
            onSubmit={handleAddMilestone}
            className="space-y-2.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
          >
            <input
              type="text"
              required
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="عنوان مایلستون (مثلاً: نگارش فصل ۳ یا سابمیت مقاله IEEE)"
              className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={resKind}
                onChange={(e) =>
                  setResKind(e.target.value as ResearchMilestone['kind'])
                }
                className="rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2.5 text-base font-semibold shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#333333] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
              >
                <option value="proposal">پروپوزال</option>
                <option value="thesis">فصل پایان‌نامه / رساله</option>
                <option value="paper">مقاله ژورنال</option>
                <option value="conference">کنفرانس / سمینار</option>
              </select>
              <JalaliDatePicker value={resDate} onChange={setResDate} />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-4 py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
              >
                + ثبت مایلستون
              </button>
            </div>
          </form>

          {milestones.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9D9D9] bg-[#f4f4f4] px-4 py-8 text-center text-xs text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626]/50">
              هنوز مایلستون پژوهشی ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {milestones.map((m) => {
                const kindLabel =
                  m.kind === 'proposal'
                    ? 'پروپوزال'
                    : m.kind === 'thesis'
                    ? 'پایان‌نامه/رساله'
                    : m.kind === 'paper'
                    ? 'مقاله ژورنال'
                    : 'کنفرانس';
                const statusBadge =
                  m.status === 'done'
                    ? { label: 'تکمیل‌شده', cls: 'bg-[#0B0B0B]/10 text-[#0B0B0B] dark:text-[#D9D9D9]' }
                    : m.status === 'submitted'
                    ? { label: 'ارسال / داوری', cls: 'bg-[#333333]/12 text-[#333333] dark:text-[#FFFFFF]' }
                    : { label: 'در حال انجام', cls: 'bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]' };
                const days = getDaysUntil(m.dueDate);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#262626]/70"
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-xs font-bold ${
                          m.status === 'done'
                            ? 'text-[#6B6B6B] line-through'
                            : 'text-[#0B0B0B] dark:text-white'
                        }`}
                      >
                        {m.title}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                        {kindLabel} • {formatPersianDate(m.dueDate)}{' '}
                        {days >= 0
                          ? `(${days === 0 ? 'امروز' : `${days} روز مانده`})`
                          : m.status !== 'done'
                          ? '(گذشته)'
                          : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cycleMilestoneStatus(m.id)}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMilestones((prev) => prev.filter((x) => x.id !== m.id))
                        }
                        aria-label="حذف مایلستون"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#1A1A1A] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: NOTES & HANDOUTS */}
      {activeSubTab === 'notes' && (
        <section className="animate-fade-up space-y-4 rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                مدیریت جزوه‌ها و سرفصل درس‌ها
              </h3>
              <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                منابع امتحانی، شماره صفحات جزوه و نکات هر درس
              </p>
            </div>
          </div>

          {courses.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6B6B]" />
              <input
                type="text"
                value={notesQuery}
                onChange={(e) => setNotesQuery(e.target.value)}
                placeholder="جستجو در نام درس یا متن جزوه..."
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-2.5 pr-9 pl-3 text-base text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              />
            </div>
          )}

          {courses.length === 0 ? (
            <EmptyCoursesPrompt onAdd={() => setIsCoursesOpen(true)} />
          ) : filteredNotesCourses.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B6B6B]">
              موردی با این عبارت پیدا نشد.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredNotesCourses.map((course) => {
                const style = getCourseColorStyle(course.color);
                const isEditing = editingNoteId === course.id;
                const safeLink = sanitizeCourseUrl(course.link);

                return (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                        />
                        <span className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                          {course.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#0B0B0B]/[0.07] px-2.5 py-1 text-[10px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.1] dark:bg-white/[0.1] dark:text-[#FFFFFF]"
                          >
                            <span>لینک جزوه</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              patchCourse(course.id, { notes: noteDraft.trim() });
                              setEditingNoteId(null);
                            } else {
                              setEditingNoteId(course.id);
                              setNoteDraft(course.notes ?? '');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                        >
                          {isEditing ? (
                            <>
                              <Check className="h-3 w-3 text-[#0B0B0B] dark:text-white" />
                              <span>ذخیره</span>
                            </>
                          ) : (
                            <>
                              <Edit3 className="h-3 w-3" />
                              <span>{course.notes ? 'ویرایش' : 'افزودن'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="مثلاً: جزوه استاد تا فصل ۴، کتاب مرجع ص ۱۲۰ تا ۱۸۵، تمرین سری سوم..."
                        className="mt-2.5 w-full rounded-xl border border-[#D9D9D9] bg-white p-2.5 text-base leading-relaxed text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                      />
                    ) : course.notes ? (
                      <p className="mt-2 whitespace-pre-line rounded-xl bg-white/95 px-3 py-2 text-xs leading-relaxed text-[#333333] dark:bg-[#1A1A1A]/80 dark:text-[#D9D9D9]">
                        {course.notes}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                        هنوز یادداشت یا منبع جزوه‌ای ثبت نشده است.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: QUICK LINKS */}
      {activeSubTab === 'links' && (
        <section className="animate-fade-up rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <h3 className="mb-3.5 text-sm font-bold text-[#0B0B0B] dark:text-white">
            لینک سریع کلاس‌ها و گروه‌ها
          </h3>
          {courses.length === 0 ? (
            <EmptyCoursesPrompt onAdd={() => setIsCoursesOpen(true)} />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {courses.map((course) => {
                const style = getCourseColorStyle(course.color);
                const isEditing = editingLinkId === course.id;
                const safeLink = sanitizeCourseUrl(course.link);
                return (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#262626]/70"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                        />
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                            {course.name}
                          </span>
                          {course.professor && (
                            <span className="block truncate text-[10px] text-[#6B6B6B]">
                              {course.professor}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {safeLink && !isEditing && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(course.id, safeLink)}
                              aria-label="کپی لینک"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-[#D9D9D9] bg-white text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                            >
                              {copiedLinkId === course.id ? (
                                <Check className="h-3.5 w-3.5 text-[#0B0B0B] dark:text-white" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-2xs transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
                            >
                              <span>ورود</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              patchCourse(course.id, {
                                link: sanitizeCourseUrl(linkDraft),
                              });
                              setEditingLinkId(null);
                            } else {
                              setEditingLinkId(course.id);
                              setLinkDraft(course.link ?? '');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                        >
                          {isEditing ? (
                            <>
                              <Check className="h-3 w-3 text-[#0B0B0B] dark:text-white" />
                              <span>ذخیره</span>
                            </>
                          ) : course.link ? (
                            <>
                              <Edit3 className="h-3 w-3" />
                              <span>ویرایش</span>
                            </>
                          ) : (
                            <span>+ لینک</span>
                          )}
                        </button>
                      </div>
                    </div>
                    {isEditing && (
                      <input
                        type="url"
                        dir="ltr"
                        value={linkDraft}
                        onChange={(e) => setLinkDraft(e.target.value)}
                        placeholder="https://t.me/... یا لینک کلاس مجازی"
                        className="mt-2.5 w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: EXAMS */}
      {activeSubTab === 'exams' && (
        <section className="animate-fade-up rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              شمارش معکوس امتحانات
            </h3>
            <button
              type="button"
              onClick={() => setShowExamForm((v) => !v)}
              className="flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-3 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>امتحان جدید</span>
            </button>
          </div>

          {showExamForm && (
            <form
              onSubmit={handleAddExam}
              className="mb-3.5 space-y-2.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
            >
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="عنوان امتحان (مثلاً میان‌ترم ساختمان داده)"
                className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <JalaliDatePicker value={examDate} onChange={setExamDate} />
                <input
                  type="time"
                  dir="ltr"
                  value={examTime}
                  onChange={(e) => setExamTime(e.target.value)}
                  className="rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#333333] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={examCourseId}
                  onChange={(e) => setExamCourseId(e.target.value)}
                  className="rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#333333] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
                >
                  <option value="">درس مرتبط (اختیاری)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={examLocation}
                  onChange={(e) => setExamLocation(e.target.value)}
                  placeholder="محل برگزاری (اختیاری)"
                  className="rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#333333] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExamForm(false)}
                  className="rounded-xl px-3 py-1.5 text-xs text-[#6B6B6B] hover:bg-[#f4f4f4] dark:hover:bg-[#1A1A1A]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-4 py-1.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
                >
                  ذخیره
                </button>
              </div>
            </form>
          )}

          {sortedExams.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9D9D9] bg-[#f4f4f4] px-4 py-8 text-center dark:border-white/[0.07] dark:bg-[#262626]/50">
              <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                امتحانی ثبت نشده است.
              </p>
              {!showExamForm && (
                <button
                  type="button"
                  onClick={() => setShowExamForm(true)}
                  className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#0B0B0B]/[0.07] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.12] active:scale-95 dark:bg-white/[0.12] dark:text-[#FFFFFF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن اولین امتحان</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {sortedExams.map((exam) => {
                const days = getDaysUntil(exam.examDate);
                const linkedCourse = exam.courseId
                  ? courses.find((c) => c.id === exam.courseId)
                  : undefined;
                const courseStyle = linkedCourse
                  ? getCourseColorStyle(linkedCourse.color)
                  : null;
                return (
                  <div
                    key={exam.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#262626]/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {courseStyle && (
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${courseStyle.dot}`}
                          />
                        )}
                        <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                          {exam.title}
                        </p>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                        <span>{formatPersianDate(exam.examDate)}</span>
                        {exam.examTime && (
                          <span className="tabular-nums">• {exam.examTime}</span>
                        )}
                        {exam.location && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="h-3 w-3" />
                            {exam.location}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          days < 0
                            ? 'bg-[#D9D9D9] text-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#6B6B6B]'
                            : days <= 2
                            ? 'bg-[#0B0B0B] text-white dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]'
                            : 'bg-[#333333]/12 text-[#333333] dark:text-[#FFFFFF]'
                        }`}
                      >
                        {days < 0
                          ? 'گذشته'
                          : days === 0
                          ? 'امروز!'
                          : days === 1
                          ? 'فردا'
                          : `${days} روز مانده`}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteExam(exam.id)}
                        aria-label="حذف امتحان"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#1A1A1A] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <CoursesModal
        isOpen={isCoursesOpen}
        onClose={() => setIsCoursesOpen(false)}
      />

      <ShareScheduleModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
      />
    </div>
  );
};

function EmptyCoursesPrompt({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D9D9D9] bg-[#f4f4f4] px-4 py-8 text-center dark:border-white/[0.07] dark:bg-[#262626]/50">
      <BookOpen className="mx-auto h-7 w-7 text-[#333333] dark:text-[#6B6B6B]" />
      <p className="mt-2 text-xs text-[#6B6B6B] dark:text-[#6B6B6B]">
        هنوز درسی اضافه نکرده‌اید.
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-3 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]"
      >
        + افزودن اولین درس
      </button>
    </div>
  );
}
