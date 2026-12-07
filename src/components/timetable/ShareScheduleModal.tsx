import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  Link2,
  BookOpen,
  CalendarRange,
  CalendarClock,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { READY_SCHEDULE_TEMPLATES } from '../../constants/templates';
import { useAuth } from '../../hooks/useAuth';
import { useTimetable } from '../../hooks/useTimetable';
import { useFocus } from '../../hooks/useFocus';
import {
  buildShareUrl,
  decodeScheduleShare,
  encodeScheduleShare,
  type SharedSchedulePayload,
} from '../../utils/scheduleShare';

interface ShareScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialImportCode?: string | null;
  initialTab?: 'export' | 'import';
}

export const ShareScheduleModal: React.FC<ShareScheduleModalProps> = ({
  isOpen,
  onClose,
  initialImportCode,
  initialTab = 'export',
}) => {
  const { user } = useAuth();
  const { courses, blocks, importSharedSchedule } = useTimetable();
  const { exams, importSharedExams } = useFocus();

  const [tab, setTab] = useState<'export' | 'import'>(initialTab);
  const [onlyClasses, setOnlyClasses] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [selectedShareCourseId, setSelectedShareCourseId] = useState<string>('all');
  const [copiedType, setCopiedType] = useState<'link' | 'code' | null>(null);

  const [importInput, setImportInput] = useState('');
  const [importResult, setImportResult] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCopiedType(null);
    setImportResult(null);
    setSelectedShareCourseId('all');
    if (initialImportCode) {
      setTab('import');
      setImportInput(initialImportCode);
    } else {
      setTab(initialTab);
      setImportInput('');
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, initialImportCode, initialTab, onClose]);

  const shareCourses = useMemo(
    () =>
      selectedShareCourseId === 'all'
        ? courses
        : courses.filter((c) => c.id === selectedShareCourseId),
    [courses, selectedShareCourseId]
  );

  const shareBlocks = useMemo(
    () =>
      selectedShareCourseId === 'all'
        ? blocks
        : blocks.filter((b) => b.courseId === selectedShareCourseId),
    [blocks, selectedShareCourseId]
  );

  const shareExams = useMemo(
    () =>
      selectedShareCourseId === 'all'
        ? exams
        : exams.filter((e) => e.courseId === selectedShareCourseId),
    [exams, selectedShareCourseId]
  );

  const encodedCode = useMemo(
    () =>
      encodeScheduleShare({
        author: user ? `${user.firstName} ${user.lastName}` : undefined,
        university: user?.university,
        major: user?.major,
        semester: user?.semester,
        courses: shareCourses,
        blocks: shareBlocks,
        exams: shareExams,
        onlyClasses,
        includeExams,
      }),
    [user, shareCourses, shareBlocks, shareExams, onlyClasses, includeExams]
  );

  const shareUrl = useMemo(() => buildShareUrl(encodedCode), [encodedCode]);

  const parsedImport: SharedSchedulePayload | null = useMemo(
    () => decodeScheduleShare(importInput),
    [importInput]
  );

  if (!isOpen) return null;

  const handleCopy = async (value: string, type: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) {
      await handleCopy(shareUrl, 'link');
      return;
    }
    try {
      await navigator.share({
        title: 'برنامه درسی ترم در پلنرجو (PlanerJo)',
        text: `برنامه کلاس‌ها و امتحانات ${user?.major ?? 'ترم'} رو با یک کلیک توی پلنرجو وارد کن:`,
        url: shareUrl,
      });
    } catch {
      // User cancelled share
    }
  };

  const handleImportPayload = (payload: SharedSchedulePayload, mode: 'merge' | 'replace') => {
    const { courseIdMap, addedCourses, addedBlocks, skippedConflicts } = importSharedSchedule(
      payload.courses,
      payload.blocks,
      mode
    );
    const addedExams = importSharedExams(payload.exams, courseIdMap, mode);

    const parts = [
      `${addedCourses} درس`,
      `${addedBlocks} برنامه کلاسی`,
      `${addedExams} امتحان`,
    ];
    let msg = `با موفقیت وارد شد: ${parts.join('، ')}.`;
    if (skippedConflicts > 0) {
      msg += ` (${skippedConflicts} مورد به دلیل تداخل زمانی رد شد.)`;
    }
    setImportResult(msg);
  };

  const handleImport = (mode: 'merge' | 'replace') => {
    if (!parsedImport) return;
    handleImportPayload(parsedImport, mode);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="اشتراک‌گذاری برنامه با هم‌کلاسی‌ها"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-modal-pop max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3.5 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <Share2 className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-[#0B0B0B] dark:text-white">
              اشتراک‌گذاری برنامه با هم‌کلاسی‌ها
            </h3>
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

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-1 dark:border-white/[0.07] dark:bg-[#262626]/70">
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              tab === 'export'
                ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-[#FFFFFF] dark:ring-white/10'
                : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>ارسال برنامه من</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              tab === 'import'
                ? 'bg-white/95 text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-[#FFFFFF] dark:ring-white/10'
                : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>دریافت برنامه هم‌کلاسی</span>
          </button>
        </div>

        {tab === 'export' ? (
          <div className="mt-4 space-y-3.5">
            <p className="text-xs leading-relaxed text-[#6B6B6B] dark:text-[#6B6B6B]">
              لینک یا کد زیر را در گروه تلگرام یا واتساپ کلاس بفرستید تا هم‌کلاسی‌هایتان با ۱ کلیک کل برنامه ترم را وارد کنند.
            </p>

            {/* Export Options */}
            <div className="space-y-2.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
              {courses.length > 0 && (
                <label className="block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                  <span className="mb-1 block text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    محدوده اشتراک‌گذاری
                  </span>
                  <select
                    value={selectedShareCourseId}
                    onChange={(e) => setSelectedShareCourseId(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-2.5 text-base font-semibold text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  >
                    <option value="all">کل برنامه و همه درس‌ها ({courses.length})</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        فقط درس: {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                <span>فقط کلاس‌های درسی (بدون کارهای شخصی)</span>
                <input
                  type="checkbox"
                  checked={onlyClasses}
                  onChange={(e) => setOnlyClasses(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#0B0B0B] dark:accent-white"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                <span>شامل تاریخ امتحانات ({shareExams.length})</span>
                <input
                  type="checkbox"
                  checked={includeExams}
                  onChange={(e) => setIncludeExams(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#0B0B0B] dark:accent-white"
                />
              </label>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
                <p className="text-sm font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                  {shareCourses.length}
                </p>
                <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">درس</p>
              </div>
              <div className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
                <p className="text-sm font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                  {onlyClasses
                    ? shareBlocks.filter((b) => b.category === 'class').length
                    : shareBlocks.length}
                </p>
                <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">ساعت برنامه</p>
              </div>
              <div className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
                <p className="text-sm font-extrabold tabular-nums text-[#0B0B0B] dark:text-white">
                  {includeExams ? shareExams.length : 0}
                </p>
                <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">امتحان</p>
              </div>
            </div>

            {/* Share Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
              >
                <Share2 className="h-4 w-4" />
                <span>ارسال مستقیم لینک به گروه کلاس</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(shareUrl, 'link')}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#0B0B0B]/[0.07] py-2.5 text-xs font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.1] active:scale-95 dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]"
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="h-4 w-4 text-[#0B0B0B] dark:text-white" />
                      <span>لینک کپی شد!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4" />
                      <span>کپی لینک دعوت</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(encodedCode, 'code')}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] py-2.5 text-xs font-bold text-[#333333] transition hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9]"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="h-4 w-4 text-[#0B0B0B] dark:text-white" />
                      <span>کپی شد!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>کپی کد اشتراک</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            {importResult ? (
              <div className="space-y-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-4 text-center dark:border-[#333333] dark:bg-white/[0.10]">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                <p className="text-xs font-bold leading-relaxed text-[#0B0B0B] dark:text-[#FFFFFF]">
                  {importResult}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition hover:bg-[#1A1A1A] dark:hover:bg-[#D9D9D9]"
                >
                  مشاهده تایم‌تیبل
                </button>
              </div>
            ) : (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                    لینک یا کد اشتراک هم‌کلاسی را اینجا جای‌گذاری کنید:
                  </span>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={importInput}
                    onChange={(e) => setImportInput(e.target.value)}
                    placeholder="SP1:... یا https://.../?share=..."
                    className="w-full rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626] dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                  />
                </label>

                {importInput.trim() && !parsedImport && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2.5 text-xs font-medium text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>کد یا لینک اشتراک معتبر نیست.</span>
                  </div>
                )}

                {parsedImport && (
                  <div className="space-y-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-[#333333] dark:bg-white/[0.08]">
                    <div>
                      <p className="text-xs font-bold text-[#0B0B0B] dark:text-white">
                        {parsedImport.author
                          ? `برنامه ارسالی از ${parsedImport.author}`
                          : 'برنامه اشتراکی هم‌کلاسی'}
                      </p>
                      {(parsedImport.major || parsedImport.university) && (
                        <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                          {[
                            parsedImport.major,
                            parsedImport.university,
                            parsedImport.semester ? `ترم ${parsedImport.semester}` : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[#0B0B0B] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]">
                        <BookOpen className="h-3.5 w-3.5" />
                        {parsedImport.courses.length} درس
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]">
                        <CalendarRange className="h-3.5 w-3.5" />
                        {parsedImport.blocks.length} کلاس
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {parsedImport.exams.length} امتحان
                      </span>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleImport('merge')}
                        className="flex-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                      >
                        افزودن به برنامه
                      </button>
                      <button
                        type="button"
                        onClick={() => handleImport('replace')}
                        className="rounded-xl border border-[#D9D9D9] bg-white px-3 py-2.5 text-xs font-bold text-[#333333] transition hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                      >
                        جایگزینی کامل
                      </button>
                    </div>
                  </div>
                )}

                {/* Ready-Made Term Templates (for Newcomers & Scientific Associations) */}
                <div className="space-y-2 border-t border-[#D9D9D9] pt-3 dark:border-white/[0.07]">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#333333] dark:text-[#D9D9D9]">
                    <Sparkles className="h-3.5 w-3.5 text-[#6B6B6B] dark:text-[#D9D9D9]" />
                    <span>قالب‌های آماده ترم (انجمن علمی و رشته‌ها)</span>
                  </div>
                  <div className="space-y-2">
                    {READY_SCHEDULE_TEMPLATES.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 dark:border-white/[0.07] dark:bg-[#262626]/70"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#0B0B0B] dark:text-white">
                            {tpl.title}
                          </p>
                          <p className="truncate text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                            {tpl.subtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleImportPayload(tpl.payload, 'merge')}
                          className="shrink-0 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-2.5 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
                        >
                          وارد کردن
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
