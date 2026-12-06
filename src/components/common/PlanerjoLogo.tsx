import React from 'react';

interface PlanerjoLogoProps {
  className?: string;
}

export const PlanerjoLogo: React.FC<PlanerjoLogoProps> = ({
  className = 'h-10 w-10',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-label="لوگوی پلنرجو"
    >
      <defs>
        <linearGradient id="pj_logo_bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#333333" />
          <stop offset="52%" stopColor="#1A1A1A" />
          <stop offset="100%" stopColor="#0B0B0B" />
        </linearGradient>
        <linearGradient id="pj_logo_card" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#d9d9d9" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="124" fill="url(#pj_logo_bg)" />
      <rect
        x="116"
        y="136"
        width="280"
        height="264"
        rx="44"
        fill="url(#pj_logo_card)"
        stroke="#ffffff"
        strokeWidth="18"
      />
      <line
        x1="186"
        y1="102"
        x2="186"
        y2="162"
        stroke="#ffffff"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <line
        x1="326"
        y1="102"
        x2="326"
        y2="162"
        stroke="#ffffff"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <path d="M256 188 L352 230 L256 272 L160 230 Z" fill="#ffffff" />
      <path
        d="M198 296 L242 340 L322 256"
        fill="none"
        stroke="#d9d9d9"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="368" cy="112" r="14" fill="#d9d9d9" />
    </svg>
  );
};
