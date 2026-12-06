import type { DegreeLevel } from '../types/auth';

export const DEGREE_OPTIONS: DegreeLevel[] = [
  'کاردانی',
  'کارشناسی',
  'کارشناسی ارشد',
  'دکتری',
  'هیئت علمی / استاد',
];

export const AVATAR_COLORS: { id: string; label: string; className: string }[] = [
  { id: 'indigo', label: 'ذغالی', className: 'from-[#0B0B0B] to-[#333333]' },
  { id: 'emerald', label: 'زمردی', className: 'from-emerald-500 to-teal-600' },
  { id: 'rose', label: 'سرخابی', className: 'from-rose-500 to-pink-600' },
  { id: 'amber', label: 'کهربایی', className: 'from-amber-500 to-orange-600' },
  { id: 'sky', label: 'نقره‌ای', className: 'from-[#6B6B6B] to-[#333333]' },
];

export function getAvatarGradient(colorId?: string): string {
  return (
    AVATAR_COLORS.find((c) => c.id === colorId)?.className ??
    AVATAR_COLORS[0].className
  );
}

export function getInitials(firstName: string, lastName: string): string {
  const f = firstName.trim().charAt(0);
  const l = lastName.trim().charAt(0);
  return `${f}${l ? ` ${l}` : ''}`.trim() || 'د';
}

const FEMALE_NAMES = new Set([
  'سارا', 'مریم', 'فاطمه', 'زهرا', 'نازنین', 'نگار', 'مهسا', 'ریحانه', 'هانیه',
  'پریسا', 'الهام', 'نیلوفر', 'شیما', 'زینب', 'نرگس', 'آوا', 'باران', 'رها',
  'درسا', 'ستاره', 'عسل', 'کیانا', 'ملیکا', 'یاسمین', 'حنانه', 'محدثه', 'معصومه',
  'صبا', 'آیدا', 'سحر', 'بهار', 'ترانه', 'غزل', 'شقایق', 'سپیده', 'مینا', 'لیلا',
  'ندا', 'الناز', 'تینا', 'دیانا', 'آتنا', 'پردیس', 'ساناز', 'سمیرا', 'فرشته',
  'گلناز', 'مهتاب', 'هدیه', 'ثنا', 'آیلین', 'روژین', 'هلیا', 'پریا', 'سوگند',
  'مبینا', 'یکتا', 'النا', 'آنیتا', 'مهلا', 'نسترن', 'فائزه', 'طاهره', 'راضیه',
  'مرضیه', 'سمیه', 'آرزو', 'شبنم', 'سودابه', 'لاله', 'شیرین', 'نگین', 'مهشید',
  'آناهیتا', 'بنفشه', 'پگاه', 'دنیا', 'رویا', 'سمانه', 'مونا', 'هستی', 'یاسمن',
]);

const MALE_NAMES = new Set([
  'علی', 'محمد', 'حسین', 'رضا', 'مهدی', 'امیر', 'نوید', 'نیما', 'پویا', 'پارسا',
  'کیان', 'آرش', 'سهراب', 'دانیال', 'سعید', 'حمید', 'مجید', 'وحید', 'فرهاد',
  'بهرام', 'پدرام', 'سینا', 'مانی', 'شایان', 'عرفان', 'احسان', 'میثم', 'سجاد',
  'محسن', 'جواد', 'کاوه', 'کسری', 'رامین', 'مازیار', 'آرمان', 'اشکان', 'سامان',
  'میلاد', 'یوسف', 'ابوالفضل', 'طاها', 'یاسین', 'امید', 'بهمن', 'کامران', 'پیمان',
  'توحید', 'هادی', 'حامد', 'داوود', 'داود', 'بهزاد', 'فرزاد', 'شهرام', 'مسعود',
  'مصطفی', 'مرتضی', 'مجتبی', 'عباس', 'حسن', 'احمد', 'ابراهیم', 'اسماعیل', 'کیوان',
  'سپهر', 'آرتین', 'بردیا', 'رادین', 'آراد', 'شهاب', 'سهیل', 'امیرحسین', 'امیرعلی',
  'محمدرضا', 'علیرضا', 'محمدحسین', 'امیرمحمد',
]);

export function resolveStudentGender(
  firstName?: string,
  explicitGender?: 'male' | 'female'
): 'male' | 'female' | 'neutral' {
  if (explicitGender === 'male' || explicitGender === 'female') {
    return explicitGender;
  }
  const clean = (firstName || '')
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, '')
    .split(/\s+/)[0];
  if (!clean) return 'neutral';
  if (FEMALE_NAMES.has(clean)) return 'female';
  if (MALE_NAMES.has(clean)) return 'male';
  if (clean.startsWith('امیر') || clean.startsWith('محمد') || clean.startsWith('سید')) {
    return 'male';
  }
  return 'neutral';
}
