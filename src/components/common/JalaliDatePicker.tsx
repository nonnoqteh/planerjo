import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PERSIAN_MONTHS,
  getJalaliMonthDays,
  getTodayJalali,
  gregorianToJalali,
  toPersianDigits,
} from '../../utils/jalali';
import { formatPersianDate, getTodayDateInput } from '../../constants/tasks';

interface JalaliDatePickerProps {
  value: string; // YYYY-MM-DD (Gregorian)
  onChange: (nextDate: string) => void;
  className?: string;
}

const WEEKDAY_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialJalali = useMemo(() => {
    const [y, m, d] = (value || '').split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d) && y > 1900) {
      return gregorianToJalali(y, m, d);
    }
    return getTodayJalali();
  }, [value]);

  const [viewYear, setViewYear] = useState(initialJalali.jy);
  const [viewMonth, setViewMonth] = useState(initialJalali.jm);

  useEffect(() => {
    if (open) {
      setViewYear(initialJalali.jy);
      setViewMonth(initialJalali.jm);
    }
  }, [open, initialJalali.jy, initialJalali.jm]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const monthDays = useMemo(
    () => getJalaliMonthDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const firstOffset = monthDays[0]?.weekdayIndex ?? 0;
  const todayStr = getTodayDateInput();

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-2.5 text-base font-semibold text-[#1A1A1A] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition hover:border-[#6B6B6B]/50 focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-[#FFFFFF] dark:hover:border-white/15 dark:focus:border-[#D9D9D9] sm:text-xs"
      >
        <span className="truncate">
          {value ? formatPersianDate(value) : 'انتخاب تاریخ شمسی'}
        </span>
        <Calendar className="h-4 w-4 shrink-0 text-[#1A1A1A] dark:text-[#FFFFFF]" />
      </button>

      {open && (
        <div className="animate-modal-pop absolute start-0 top-full z-50 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-3.5 shadow-[0_12px_36px_-8px_rgba(11,11,11,0.16)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.65)]">
          {/* Header */}
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="ماه قبل"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#1A1A1A] dark:text-[#D9D9D9] dark:hover:bg-white/[0.08]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-[#0B0B0B] dark:text-white">
              {PERSIAN_MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="ماه بعد"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#f4f4f4] hover:text-[#1A1A1A] dark:text-[#D9D9D9] dark:hover:bg-white/[0.08]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday labels */}
          <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold text-[#6B6B6B] dark:text-[#6B6B6B]">
            {WEEKDAY_SHORT.map((w) => (
              <span key={w} className="py-0.5">
                {w}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstOffset }).map((_, idx) => (
              <span key={`empty-${idx}`} />
            ))}
            {monthDays.map((cell) => {
              const isSelected = cell.gregorianStr === value;
              const isToday = cell.gregorianStr === todayStr;
              return (
                <button
                  key={cell.gregorianStr}
                  type="button"
                  onClick={() => {
                    onChange(cell.gregorianStr);
                    setOpen(false);
                  }}
                  className={`flex h-8 w-full items-center justify-center rounded-xl font-bold tabular-nums transition ${
                    isSelected
                      ? 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40'
                      : isToday
                      ? 'ring-1 ring-[#0B0B0B] text-[#0B0B0B] dark:ring-white dark:text-[#FFFFFF]'
                      : cell.isFriday
                      ? 'text-[#333333] hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10'
                      : 'text-[#333333] hover:bg-[#f4f4f4] dark:text-[#D9D9D9] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {toPersianDigits(cell.jd)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#D9D9D9] pt-2.5 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                onChange(todayStr);
                setOpen(false);
              }}
              className="rounded-xl bg-[#0B0B0B]/[0.07] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.12] dark:bg-white/[0.1] dark:text-[#FFFFFF] dark:hover:bg-white/[0.16]"
            >
              برو به امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#333333] dark:text-[#6B6B6B] dark:hover:bg-white/[0.06] dark:hover:text-[#FFFFFF]"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
