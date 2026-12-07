import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  BookOpen,
  Check,
  AlertTriangle,
  Award,
  Link2,
  ExternalLink,
  StickyNote,
  ChevronDown,
} from 'lucide-react';
import {
  COURSE_COLORS,
  calculateTermGPA,
  getCourseColorStyle,
} from '../../constants/timetable';
import { useTimetable } from '../../hooks/useTimetable';

interface CoursesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function sanitizeCourseUrl(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return undefined;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

interface CourseGradeInputProps {
  value?: number;
  onChangeValue: (next: number | undefined) => void;
  placeholder?: string;
  className?: string;
}

function normalizeGradeInput(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\/،,]/g, '.');
}

export const CourseGradeInput: React.FC<CourseGradeInputProps> = ({
  value,
  onChangeValue,
  placeholder = '—',
  className = '',
}) => {
  const [draft, setDraft] = useState(value !== undefined ? String(value) : '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(value !== undefined ? String(value) : '');
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    const trimmed = normalizeGradeInput(raw).trim();
    if (!trimmed) {
      onChangeValue(undefined);
      return;
    }
    if (!/[.\-]$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isFinite(num)) {
        onChangeValue(Math.min(20, Math.max(0, num)));
      }
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const trimmed = normalizeGradeInput(draft).trim();
    if (!trimmed) {
      setDraft('');
      onChangeValue(undefined);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      setDraft(value !== undefined ? String(value) : '');
      return;
    }
    const clamped = Math.min(20, Math.max(0, num));
    setDraft(String(clamped));
    onChangeValue(clamped);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      dir="ltr"
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
    />
  );
};

export const CoursesModal: React.FC<CoursesModalProps> = ({ isOpen, onClose }) => {
  const {
    courses,
    addCourse,
    patchCourse,
    deleteCourse,
    adjustCourseAbsence,
  } = useTimetable();

  const [name, setName] = useState('');
  const [professor, setProfessor] = useState('');
  const [location, setLocation] = useState('');
  const [units, setUnits] = useState<string>('3');
  const [maxAbsences, setMaxAbsences] = useState<string>('3');
  const [targetGrade, setTargetGrade] = useState<string>('');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [color, setColor] = useState<string>('indigo');
  const [error, setError] = useState<string | null>(null);
  const [expandedNotesId, setExpandedNotesId] = useState<string | null>(null);
  const [showExtraFields, setShowExtraFields] = useState(false);

  const gpaStats = useMemo(() => calculateTermGPA(courses), [courses]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('نام درس الزامی است.');
      return;
    }

    const parsedGrade = targetGrade.trim()
      ? Math.min(20, Math.max(0, Number(targetGrade)))
      : undefined;

    addCourse({
      name: name.trim(),
      professor: professor.trim() || undefined,
      location: location.trim() || undefined,
      units: units ? Number(units) : undefined,
      absences: 0,
      maxAbsences: maxAbsences ? Math.max(1, Number(maxAbsences)) : 3,
      targetGrade: parsedGrade !== undefined && !Number.isNaN(parsedGrade) ? parsedGrade : undefined,
      link: sanitizeCourseUrl(link),
      notes: notes.trim() || undefined,
      color,
    });

    setName('');
    setProfessor('');
    setLocation('');
    setUnits('3');
    setMaxAbsences('3');
    setTargetGrade('');
    setLink('');
    setNotes('');
    setShowExtraFields(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مدیریت درس‌های ترم"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-modal-pop max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3.5 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0B0B0B] dark:text-white">
                مدیریت درس‌های ترم
              </h3>
              <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                افزودن، رنگ‌بندی و تنظیم واحدهای هر درس
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#333333] dark:hover:bg-[#262626] dark:hover:text-[#FFFFFF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live GPA & Units Banner */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-gradient-to-l from-[#0B0B0B] via-[#1A1A1A] to-[#333333] dark:border dark:border-[#333333] px-4 py-3 text-white shadow-sm shadow-black/20 dark:shadow-black/40">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Award className="h-5 w-5 text-[#FFFFFF]" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#D9D9D9]">معدل تخمینی ترم</p>
              <p className="text-sm font-extrabold tabular-nums text-white">
                {gpaStats.gpa !== null ? `${gpaStats.gpa} از ۲۰` : 'نمره هدف وارد نشده'}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-white/15 px-3 py-1.5 text-center backdrop-blur-xs">
            <p className="text-[11px] font-medium text-[#D9D9D9]">جمع واحدها</p>
            <p className="text-xs font-extrabold tabular-nums text-white">{gpaStats.totalUnits} واحد</p>
          </div>
        </div>

        {/* Add Course Form */}
        <form
          onSubmit={handleAdd}
          className="mt-4 space-y-3.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-4 dark:border-white/[0.07] dark:bg-[#262626]/70"
        >
          <p className="text-xs font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
            افزودن درس جدید
          </p>

          {error && (
            <p className="rounded-xl bg-[#f4f4f4] px-3 py-2 text-xs font-medium text-[#1A1A1A] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]">
              {error}
            </p>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
              نام درس
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: ریاضی عمومی ۱"
              className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base text-[#0B0B0B] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                تعداد واحد
              </label>
              <select
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2.5 text-[13px] font-semibold text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              >
                {[1, 2, 3, 4, 5].map((u) => (
                  <option key={u} value={u}>
                    {u} واحد
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                سقف غیبت مجاز
              </label>
              <select
                value={maxAbsences}
                onChange={(e) => setMaxAbsences(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2.5 text-[13px] font-semibold text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    حداکثر {n} غیبت
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-[11px] font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                طیف کارت درس در برنامه
              </label>
              <span className="text-[11px] font-bold text-[#333333] dark:text-[#FFFFFF]">
                {COURSE_COLORS.find((x) => x.id === color)?.label ?? ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COURSE_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  aria-label={c.label}
                  title={c.label}
                  aria-pressed={color === c.id}
                  className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition ${c.bg} ${c.border} ${c.text} ${
                    color === c.id
                      ? 'ring-2 ring-[#0B0B0B] ring-offset-1 dark:ring-white dark:ring-offset-[#262626]'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <span className={`h-3 w-3 shrink-0 rounded-full ${c.dot} ring-1 ring-black/15 dark:ring-white/25`} />
                  <span>{c.label}</span>
                  {color === c.id && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowExtraFields((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl border border-[#D9D9D9] bg-white/95 px-3 py-2.5 text-xs font-semibold text-[#6B6B6B] transition hover:bg-white dark:border-white/[0.07] dark:bg-[#1A1A1A]/80 dark:text-[#D9D9D9]"
          >
            <span>جزئیات تکمیلی (استاد، مکان، لینک، نمره هدف و جزوه)</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showExtraFields ? 'rotate-180' : ''}`}
            />
          </button>

          {showExtraFields && (
            <div className="animate-fade-up space-y-2.5 pt-1">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    نام استاد
                  </label>
                  <input
                    type="text"
                    value={professor}
                    onChange={(e) => setProfessor(e.target.value)}
                    placeholder="مثلاً: دکتر احمدی"
                    className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    مکان کلاس
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="مثلاً: دانشکده فنی ۳۰۲"
                    className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    لینک کلاس یا گروه
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://t.me/..."
                    className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    نمره هدف (۰ تا ۲۰)
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    min="0"
                    max="20"
                    step="0.25"
                    value={targetGrade}
                    onChange={(e) => setTargetGrade(e.target.value)}
                    placeholder="مثلاً: 18.5"
                    className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                  یادداشت یا سرفصل‌های درس
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="منابع امتحان، شماره جزوه و..."
                  className="w-full rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت درس</span>
          </button>
        </form>

        {/* Existing Courses List */}
        <div className="mt-4 space-y-2">
          <p className="text-xs font-bold text-[#6B6B6B] dark:text-[#6B6B6B]">
            درس‌های ثبت‌شده ({courses.length})
          </p>

          {courses.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#D9D9D9] py-6 text-center text-xs text-[#6B6B6B] dark:border-white/[0.07]">
              هنوز درسی ثبت نکرده‌اید.
            </p>
          ) : (
            <div className="space-y-2.5">
              {courses.map((course) => {
                const style = getCourseColorStyle(course.color);
                const absences = course.absences ?? 0;
                const limit = course.maxAbsences ?? 3;
                const isDanger = absences >= limit;
                const isWarning = !isDanger && absences === limit - 1;
                const isExpanded = expandedNotesId === course.id;

                return (
                  <div
                    key={course.id}
                    className={`rounded-2xl border p-3.5 ${style.bg} ${style.border}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`h-3 w-3 shrink-0 rounded-full ${style.dot}`} />
                        <div className="min-w-0">
                          <p className={`truncate text-sm font-bold ${style.text}`}>
                            {course.name}
                          </p>
                          <p className="truncate text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                            {[
                              course.units ? `${course.units} واحد` : null,
                              course.professor ? `استاد ${course.professor}` : null,
                              course.location ?? null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'بدون جزئیات اضافه'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {(() => {
                          const safeLink = sanitizeCourseUrl(course.link);
                          return safeLink ? (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="باز کردن لینک درس"
                              className="rounded-xl p-1.5 text-[#0B0B0B] hover:bg-white/70 dark:text-[#FFFFFF] dark:hover:bg-[#1A1A1A]/50"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : null;
                        })()}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNotesId(isExpanded ? null : course.id)
                          }
                          title="یادداشت و لینک درس"
                          className="rounded-xl p-1.5 text-[#6B6B6B] hover:bg-white/70 dark:text-[#D9D9D9] dark:hover:bg-[#1A1A1A]/50"
                        >
                          <StickyNote className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCourse(course.id)}
                          aria-label="حذف درس"
                          className="rounded-xl p-1.5 text-[#333333] hover:bg-[#D9D9D9] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Absence + Target Grade Row */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-black/5 pt-2 dark:border-white/10">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                            isDanger
                              ? 'bg-[#D9D9D9] text-[#0B0B0B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/25 dark:text-[#FFFFFF]'
                              : isWarning
                              ? 'bg-[#D9D9D9]/65 text-[#333333] dark:bg-[#333333] dark:bg-[#6B6B6B]/25 dark:text-[#D9D9D9]'
                              : 'bg-white/75 text-[#333333] dark:bg-[#1A1A1A]/60 dark:text-[#D9D9D9]'
                          }`}
                        >
                          {(isDanger || isWarning) && (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          غیبت: {absences}/{limit}
                        </span>

                        <button
                          type="button"
                          onClick={() => adjustCourseAbsence(course.id, -1)}
                          disabled={absences <= 0}
                          aria-label="کاهش غیبت"
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 text-[#333333] shadow-2xs transition hover:bg-white active:scale-95 disabled:opacity-40 dark:bg-[#1A1A1A]/75 dark:text-[#D9D9D9]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCourseAbsence(course.id, 1)}
                          aria-label="ثبت غیبت"
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 text-[#333333] shadow-2xs transition hover:bg-white active:scale-95 dark:bg-[#1A1A1A]/75 dark:text-[#D9D9D9]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#333333] dark:text-[#D9D9D9]">
                        <span>نمره:</span>
                        <CourseGradeInput
                          value={course.targetGrade}
                          onChangeValue={(next) =>
                            patchCourse(course.id, { targetGrade: next })
                          }
                          placeholder="—"
                          className="w-16 rounded-lg bg-white/90 px-2 py-1 text-center text-base font-bold tabular-nums text-[#0B0B0B] outline-none focus:ring-2 focus:ring-[#0B0B0B]/15 dark:bg-[#1A1A1A]/80 dark:text-white sm:text-xs"
                        />
                      </label>
                    </div>

                    {/* Expandable Notes & Quick Link Editor */}
                    {(isExpanded || course.notes) && (
                      <div className="mt-2 space-y-1.5 border-t border-black/5 pt-2 dark:border-white/10">
                        {isExpanded ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <Link2 className="h-3.5 w-3.5 shrink-0 text-[#6B6B6B]" />
                              <input
                                type="url"
                                dir="ltr"
                                value={course.link ?? ''}
                                onChange={(e) =>
                                  patchCourse(course.id, {
                                    link: e.target.value || undefined,
                                  })
                                }
                                onBlur={(e) =>
                                  patchCourse(course.id, {
                                    link: sanitizeCourseUrl(e.target.value),
                                  })
                                }
                                placeholder="لینک کلاس آنلاین یا گروه..."
                                className="w-full rounded-lg bg-white/90 px-2.5 py-2 text-base outline-none focus:ring-2 focus:ring-[#0B0B0B]/15 dark:bg-[#1A1A1A]/75 dark:text-white sm:text-xs"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={course.notes ?? ''}
                              onChange={(e) =>
                                patchCourse(course.id, {
                                  notes: e.target.value || undefined,
                                })
                              }
                              placeholder="یادداشت‌ها و سرفصل‌های درس..."
                              className="w-full rounded-lg bg-white/90 px-2.5 py-2 text-base outline-none focus:ring-2 focus:ring-[#0B0B0B]/15 dark:bg-[#1A1A1A]/75 dark:text-white sm:text-xs"
                            />
                          </>
                        ) : (
                          course.notes && (
                            <p className="text-[11px] leading-relaxed text-[#333333] dark:text-[#D9D9D9]">
                              {course.notes}
                            </p>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
