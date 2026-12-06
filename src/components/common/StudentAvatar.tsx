import React, { useId } from 'react';
import {
  getAvatarGradient,
  resolveStudentGender,
} from '../../constants/student';
import type { StudentGender } from '../../types/auth';

interface StudentAvatarProps {
  firstName?: string;
  lastName?: string;
  gender?: StudentGender;
  avatarColor?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  firstName = '',
  gender,
  avatarColor,
  size = 'lg',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const resolved = resolveStudentGender(firstName, gender);
  const bgGradient = getAvatarGradient(avatarColor);

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-full'
      : size === 'md'
      ? 'h-11 w-11 rounded-2xl'
      : 'h-20 w-20 rounded-3xl';

  if (resolved === 'female') {
    const scarfGradId = `fem_scarf_${uid}`;
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${bgGradient} shadow-md shadow-black/20 dark:shadow-black/40 ${sizeClass} ${className}`}
        aria-label="آواتار دانشجوی دختر"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <defs>
            <linearGradient id={scarfGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDF2F8" />
              <stop offset="100%" stopColor="#FBCFE8" />
            </linearGradient>
          </defs>
          {/* Shoulders / outfit */}
          <path
            d="M12 64c2-13 10-20 20-20s18 7 20 20z"
            fill="#312E81"
          />
          {/* Hijab / Scarf wrap */}
          <path
            d="M17 30c0-10 7-17 15-17s15 7 15 17v13c0 3-3 5-6 5H23c-3 0-6-2-6-5V30z"
            fill={`url(#${scarfGradId})`}
          />
          {/* Face */}
          <circle cx="32" cy="30" r="10.5" fill="#FDE0C8" />
          {/* Bangs */}
          <path
            d="M22.5 25c2.5-4.5 7-6 11.5-5.5 3.5.4 6 2 7.5 5-3-1.5-6.5-2-9.5-1.5-3.5.6-6.5 1.8-9.5 2z"
            fill="#3F2A22"
          />
          {/* Eyes */}
          <circle cx="28" cy="30.5" r="1.3" fill="#1E293B" />
          <circle cx="36" cy="30.5" r="1.3" fill="#1E293B" />
          {/* Soft blush */}
          <ellipse cx="25.5" cy="33" rx="2" ry="1" fill="#FB7185" opacity="0.45" />
          <ellipse cx="38.5" cy="33" rx="2" ry="1" fill="#FB7185" opacity="0.45" />
          {/* Friendly smile */}
          <path
            d="M29 34.5c1.5 1.5 4.5 1.5 6 0"
            fill="none"
            stroke="#9D174D"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Student accent */}
          <circle cx="44" cy="19" r="3" fill="#FDE047" />
        </svg>
      </div>
    );
  }

  if (resolved === 'male') {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${bgGradient} shadow-md shadow-black/20 dark:shadow-black/40 ${sizeClass} ${className}`}
        aria-label="آواتار دانشجوی پسر"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full">
          {/* Shoulders / collar */}
          <path
            d="M12 64c2-12 10-18 20-18s18 6 20 18z"
            fill="#1E3A8A"
          />
          <path d="M27 46l5 6 5-6z" fill="#E0F2FE" />
          {/* Neck */}
          <rect x="28" y="38" width="8" height="9" rx="3" fill="#F3C4A0" />
          {/* Face */}
          <circle cx="32" cy="29" r="11" fill="#FDE0C8" />
          {/* Modern hair */}
          <path
            d="M20.5 27c0-8 5-14 12-14 6.5 0 11 5 11 12.5 0 1-.2 2-.5 2.5-1.5-4-4.5-6-10.5-6-5 0-8.5 1.5-12 5z"
            fill="#27201C"
          />
          {/* Eyes */}
          <circle cx="28" cy="29.5" r="1.35" fill="#1E293B" />
          <circle cx="36" cy="29.5" r="1.35" fill="#1E293B" />
          {/* Glasses frame */}
          <rect
            x="24.5"
            y="27"
            width="6"
            height="5"
            rx="1.5"
            fill="none"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <rect
            x="33.5"
            y="27"
            width="6"
            height="5"
            rx="1.5"
            fill="none"
            stroke="#334155"
            strokeWidth="1.2"
          />
          <line x1="30.5" y1="29.5" x2="33.5" y2="29.5" stroke="#334155" strokeWidth="1.2" />
          {/* Smile */}
          <path
            d="M29 34.5c1.5 1.3 4.5 1.3 6 0"
            fill="none"
            stroke="#9A3412"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Student accent */}
          <circle cx="44" cy="19" r="3" fill="#FDE047" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${bgGradient} shadow-md shadow-black/20 dark:shadow-black/40 ${sizeClass} ${className}`}
      aria-label="آواتار دانشجو"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full">
        {/* Shoulders / hoodie */}
        <path
          d="M12 64c2-12 10-18 20-18s18 6 20 18z"
          fill="#312E81"
        />
        <path d="M26 46l6 7 6-7z" fill="#E0E7FF" />
        {/* Neck */}
        <rect x="28" y="38" width="8" height="9" rx="3" fill="#F3C4A0" />
        {/* Face */}
        <circle cx="32" cy="30" r="10.8" fill="#FDE0C8" />
        {/* Graduation cap */}
        <polygon points="32,12 15,19 32,25 49,19" fill="#1E293B" />
        <rect x="23" y="21" width="18" height="4.5" rx="1.5" fill="#334155" />
        <line x1="45" y1="20" x2="45" y2="27" stroke="#FDE047" strokeWidth="1.5" />
        <circle cx="45" cy="28" r="1.6" fill="#FDE047" />
        {/* Eyes */}
        <circle cx="28" cy="31" r="1.35" fill="#1E293B" />
        <circle cx="36" cy="31" r="1.35" fill="#1E293B" />
        {/* Blush */}
        <ellipse cx="25.5" cy="33.5" rx="1.8" ry="0.9" fill="#FB7185" opacity="0.35" />
        <ellipse cx="38.5" cy="33.5" rx="1.8" ry="0.9" fill="#FB7185" opacity="0.35" />
        {/* Smile */}
        <path
          d="M29 35.5c1.5 1.4 4.5 1.4 6 0"
          fill="none"
          stroke="#9A3412"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
