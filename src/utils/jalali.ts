export const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export interface JalaliDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

export interface CalendarDayCell {
  jy: number;
  jm: number;
  jd: number;
  gregorianStr: string; // YYYY-MM-DD
  weekdayIndex: number; // 0=Saturday .. 6=Friday
  isFriday: boolean;
}

/** Standard Gregorian to Jalali conversion */
export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm =
    days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

/** Standard Jalali to Gregorian conversion */
export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  jy += 1595;
  let days =
    -355668 +
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days += 1;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 0;
  for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm += 1) {
    gd -= sal_a[gm];
  }
  return { gy, gm, gd };
}

export function isJalaliLeapYear(jy: number): boolean {
  const start = jalaliToGregorian(jy, 1, 1);
  const nextStart = jalaliToGregorian(jy + 1, 1, 1);
  const diffDays = Math.round(
    (Date.UTC(nextStart.gy, nextStart.gm - 1, nextStart.gd) -
      Date.UTC(start.gy, start.gm - 1, start.gd)) /
      86_400_000
  );
  return diffDays === 366;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function getTodayJalali(): JalaliDate {
  const now = new Date();
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function getJalaliMonthDays(jy: number, jm: number): CalendarDayCell[] {
  const length = getJalaliMonthLength(jy, jm);
  const result: CalendarDayCell[] = [];

  for (let jd = 1; jd <= length; jd += 1) {
    const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
    const gDate = new Date(gy, gm - 1, gd);
    const jsDay = gDate.getDay(); // 0=Sun..6=Sat
    const weekdayIndex = (jsDay + 1) % 7; // 0=Sat..6=Fri
    const gregorianStr = `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
    result.push({
      jy,
      jm,
      jd,
      gregorianStr,
      weekdayIndex,
      isFriday: weekdayIndex === 6,
    });
  }

  return result;
}

export function toPersianDigits(val: number | string): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(val).replace(/\d/g, (d) => map[Number(d)] ?? d);
}
