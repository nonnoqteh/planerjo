import React, { useId } from 'react';

interface PlanerjoLogoProps {
  className?: string;
}

export const PlanerjoLogo: React.FC<PlanerjoLogoProps> = ({
  className = 'h-10 w-10',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `pj_bg_${uid}`;
  const cardId = `pj_card_${uid}`;
  const rimId = `pj_rim_${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="لوگوی پلنرجو"
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2E2E2E" />
          <stop offset="48%" stopColor="#171717" />
          <stop offset="100%" stopColor="#0B0B0B" />
        </linearGradient>
        <linearGradient id={cardId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
        </linearGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#D9D9D9" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <rect width="512" height="512" rx="124" fill={`url(#${bgId})`} />
      <rect
        x="14"
        y="14"
        width="484"
        height="484"
        rx="112"
        fill="none"
        stroke={`url(#${rimId})`}
        strokeWidth="2.5"
      />

      <rect
        x="86"
        y="76"
        width="340"
        height="264"
        rx="48"
        fill={`url(#${cardId})`}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="4"
      />
      <path d="M88 128 H424" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
      <rect x="164" y="52" width="18" height="46" rx="9" fill="#FFFFFF" />
      <rect x="330" y="52" width="18" height="46" rx="9" fill="#FFFFFF" />
      <path
        d="M118 103 L129 113 L148 93"
        fill="none"
        stroke="#D9D9D9"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="386" cy="103" r="6" fill="#FFFFFF" opacity="0.85" />

      {/* Centered Persian Monogram: پ */}
      <g
        fill="#FFFFFF"
        transform="translate(256.00, 232.00) scale(0.087240, -0.087240) translate(-926.50, -86.00)"
      >
        <path d="M949 -350 783 -516 949 -682 1115 -516ZM1125 -94 959 -260 1125 -426 1291 -260ZM774 -94 608 -260 774 -426 940 -260ZM1116 0Q1253 0 1372.0 18.5Q1491 37 1581.5 87.0Q1672 137 1723.0 232.0Q1774 327 1774 480Q1774 567 1762.5 661.0Q1751 755 1731 852L1451 782Q1471 706 1487.5 621.0Q1504 536 1504 468Q1504 423 1480.0 392.5Q1456 362 1408.0 344.0Q1360 326 1288.0 318.0Q1216 310 1119 310H885Q782 310 687.0 316.5Q592 323 517.0 343.5Q442 364 398.0 407.0Q354 450 354 522Q354 581 373.0 645.5Q392 710 409 758L152 854Q121 779 100.0 690.0Q79 601 79 506Q79 349 140.5 250.0Q202 151 312.0 96.5Q422 42 568.5 21.0Q715 0 885 0Z" />
      </g>

      {/* Crisp Persian Wordmark: پلنرجو */}
      <g
        fill="#FFFFFF"
        transform="translate(256.00, 412.00) scale(0.058191, -0.058191) translate(-2577.00, -362.50)"
      >
        <g transform="translate(4497.00, 0)">
          <path d="M-22 310V0H192Q344 0 430.5 63.0Q517 126 553.0 234.0Q589 342 589 478Q589 565 577.5 660.0Q566 755 546 852L267 780Q285 702 302.0 620.0Q319 538 319 470Q319 400 292.0 355.0Q265 310 194 310ZM169 -350 3 -516 169 -682 335 -516ZM-6 -94 -172 -260 -6 -426 160 -260ZM345 -94 179 -260 345 -426 511 -260Z" />
        </g>
        <g transform="translate(3846.00, 0)">
          <path d="M208 486Q208 422 189.5 383.5Q171 345 131.5 327.5Q92 310 28 310H-20V0H36Q112 0 169.5 15.0Q227 30 271.0 58.0Q315 86 351 124Q386 83 426.5 55.5Q467 28 519.0 14.0Q571 0 641 0H671V310H639Q581 310 550.5 329.0Q520 348 508.5 387.0Q497 426 497 486V1407H208Z" />
        </g>
        <g transform="translate(3156.00, 0)">
          <path d="M250 706Q255 651 258.0 592.5Q261 534 261 474Q261 377 222.0 343.5Q183 310 76 310H-20V0H76Q170 0 253.0 34.0Q336 68 397 125Q429 89 471.5 61.0Q514 33 568.0 16.5Q622 0 687 0H710V310H689Q637 310 604.5 323.0Q572 336 556.0 365.5Q540 395 537 442L516 738ZM312 1242 126 1055 312 869 499 1055Z" />
        </g>
        <g transform="translate(2334.00, 0)">
          <path d="M814 0H842V310H803Q739 310 709.0 355.0Q679 400 663 461L604 691L316 597Q349 499 379.5 381.5Q410 264 410 172Q410 33 351.0 -50.5Q292 -134 185.5 -181.0Q79 -228 -62 -259L45 -547Q216 -514 346.5 -438.5Q477 -363 560.0 -245.0Q643 -127 671 30Q699 15 737.0 7.5Q775 0 814 0Z" />
        </g>
        <g transform="translate(932.00, 0)">
          <path d="M666 -111 480 -298 666 -484 853 -298ZM-20 310V0H147Q296 0 416.5 26.0Q537 52 651.5 101.0Q766 150 894 218Q984 266 1053.0 302.5Q1122 339 1188.0 363.5Q1254 388 1336 399V681Q1254 682 1164.0 708.5Q1074 735 982.5 774.0Q891 813 804.0 852.0Q717 891 642.0 917.0Q567 943 510 943Q374 943 272.0 864.0Q170 785 99 668L49 586L286 470L344 543Q370 577 413.0 610.5Q456 644 509 644Q526 644 555.0 635.0Q584 626 627.5 610.0Q671 594 730.0 571.0Q789 548 867 519Q758 465 666.5 425.5Q575 386 492.0 360.5Q409 335 326.0 322.5Q243 310 150 310Z" />
        </g>
        <g transform="translate(0.00, 0)">
          <path d="M467 846Q367 846 293.5 800.0Q220 754 172.5 681.0Q125 608 102.0 525.0Q79 442 79 368Q79 172 187.5 86.0Q296 0 500 0H581Q556 -60 480.0 -110.0Q404 -160 296.5 -197.5Q189 -235 68 -259L175 -547Q364 -510 503.5 -442.5Q643 -375 734.0 -267.0Q825 -159 866 0H952V310H886Q877 411 847.0 507.0Q817 603 765.5 679.5Q714 756 639.5 801.0Q565 846 467 846ZM500 310Q436 310 392.0 320.0Q348 330 348 380Q348 412 359.0 449.5Q370 487 396.0 514.0Q422 541 465 541Q505 541 532.5 517.5Q560 494 577.5 457.0Q595 420 605.0 381.0Q615 342 619 310Z" />
        </g>
      </g>
    </svg>
  );
};
