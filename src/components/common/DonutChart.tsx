import React from 'react';

export interface DonutSegment {
  label: string;
  value: number;
  color: string; // Tailwind stroke color class or hex
  dotClass: string;
}

interface DonutChartProps {
  title: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegment[];
  emptyText?: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  title,
  centerValue,
  centerLabel,
  segments,
  emptyText = 'داده‌ای برای نمایش وجود ندارد',
}) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:shadow-none">
      <h3 className="mb-3 text-sm font-bold text-[#0B0B0B] dark:text-[#FFFFFF]">
        {title}
      </h3>

      {total <= 0 ? (
        <p className="py-6 text-center text-xs text-[#6B6B6B] dark:text-[#D9D9D9]">{emptyText}</p>
      ) : (
        <div className="flex items-center gap-4">
          {/* SVG Donut */}
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-[#EBEBEB] dark:text-[#333333]"
              />
              {segments
                .filter((s) => s.value > 0)
                .map((seg) => {
                  const pct = seg.value / total;
                  const dashLength = pct * circumference;
                  const gapLength = circumference - dashLength;
                  const offset = -cumulativeOffset;
                  cumulativeOffset += dashLength;

                  return (
                    <circle
                      key={seg.label}
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeLinecap="butt"
                      strokeDasharray={`${dashLength} ${gapLength}`}
                      strokeDashoffset={offset}
                      className="transition-all duration-500"
                    />
                  );
                })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-base font-bold leading-none text-[#0B0B0B] dark:text-[#FFFFFF]">
                {centerValue}
              </span>
              <span className="mt-1 text-[10px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                {centerLabel}
              </span>
            </div>
          </div>

          {/* Legend */}
          <div className="min-w-0 flex-1 space-y-2">
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              return (
                <div
                  key={seg.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-1.5 truncate text-[#333333] dark:text-[#D9D9D9]">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.dotClass}`} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="shrink-0 font-bold text-[#0B0B0B] dark:text-[#FFFFFF]">
                    {seg.value} <span className="text-[10px] font-normal text-[#6B6B6B] dark:text-[#D9D9D9]">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
