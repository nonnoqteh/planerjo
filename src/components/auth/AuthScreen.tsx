import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Lock,
  User,
  UserPlus,
  Phone,
  Building2,
  BookOpen,
  Hash,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import type { Theme } from '../../hooks/useTheme';
import type { DegreeLevel, StudentGender } from '../../types/auth';
import { AVATAR_COLORS, DEGREE_OPTIONS } from '../../constants/student';
import { PlanerjoLogo } from '../common/PlanerjoLogo';
import './auth-template.css';

interface AuthScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  hasPendingShare?: boolean;
}

type AuthMode = 'signin' | 'signup';
type Locale = 'fa' | 'en';

const DEGREE_EN: Record<DegreeLevel, string> = {
  'کاردانی': 'Associate',
  'کارشناسی': "Bachelor's",
  'کارشناسی ارشد': "Master's",
  'دکتری': 'PhD',
  'هیئت علمی / استاد': 'Faculty / Professor',
};

const COPY = {
  fa: {
    brandName: 'پلنرجو',
    brandSub: 'دستیار هوشمند برنامه‌ریزی دانشجویی',
    signIn: 'ورود',
    signUp: 'ثبت‌نام',
    welcome: 'خوش برگشتی',
    welcomeText: 'برای دسترسی به تایم‌تیبل، کارها و برنامه درسی وارد حسابت شو.',
    join: 'به پلنرجو بپیوند',
    joinText: 'ساخت حساب دانشجویی فقط یک دقیقه طول می‌کشه.',
    step2Hero: 'اطلاعات تحصیلی',
    step2HeroText: 'دانشگاه و رشته خودت رو وارد کن تا محیط برات شخصی‌سازی بشه.',
    terms: 'امکانات و راهنما',
    pendingShare:
      'برنامه درسی هم‌کلاسی آماده است! پس از ورود یا ثبت‌نام، با یک کلیک به تایم‌تیبل شما اضافه می‌شود.',
    noAccount: 'هنوز حساب نداری؟',
    signUpLink: 'ثبت‌نام کن',
    hasAccount: 'حساب کاربری داری؟',
    signInLink: 'وارد شو',
    identifierLabel: 'ایمیل یا شماره موبایل',
    identifierPlaceholder: 'student@uni.ac.ir یا 0912...',
    passwordLabel: 'رمز عبور',
    passwordPlaceholder: '••••••••',
    passwordPlaceholderMin: 'حداقل ۶ کاراکتر',
    confirmPasswordLabel: 'تکرار رمز عبور',
    confirmPasswordPlaceholder: 'تکرار رمز',
    showPass: 'نمایش رمز عبور',
    hidePass: 'مخفی کردن رمز عبور',
    signInBtn: 'ورود به حساب',
    signingInBtn: 'در حال ورود...',
    step1Title: 'اطلاعات حساب',
    step2Title: 'اطلاعات تحصیلی',
    genderLabel: 'جنسیت (آواتار پروفایل)',
    male: 'آقا',
    female: 'خانم',
    firstName: 'نام',
    firstNamePlaceholder: 'نوید',
    lastName: 'نام خانوادگی',
    lastNamePlaceholder: 'محمدی',
    emailLabel: 'ایمیل',
    phoneLabel: 'شماره موبایل',
    min6Chars: 'حداقل ۶ کاراکتر',
    passMatch: 'تطابق تکرار رمز',
    nextBtn: 'ادامه: اطلاعات تحصیلی',
    university: 'نام دانشگاه / موسسه',
    universityPlaceholder: 'مثلاً دانشگاه تهران',
    major: 'رشته تحصیلی',
    majorPlaceholder: 'مثلاً مهندسی کامپیوتر',
    degree: 'مقطع تحصیلی',
    semester: 'ترم جاری',
    semesterPrefix: 'ترم',
    studentId: 'شماره دانشجویی (اختیاری)',
    avatarShade: 'طیف پروفایل',
    prevBtn: 'قبلی',
    createBtn: 'ساخت حساب و ورود',
    creatingBtn: 'در حال ثبت‌نام...',
    orDivider: 'یا بدون ثبت‌نام امتحان کنید',
    guestBtn: 'ورود سریع به عنوان مهمان (تست دمو)',
    socialHeading: 'شبکه‌های اجتماعی پروژه',
    socialComing: 'لینک هنوز اضافه نشده',
    telegram: 'تلگرام',
    instagram: 'اینستاگرام',
    x: 'ایکس',
    syncFooter: 'همگام‌سازی امن با سرور و ذخیره آفلاین روی دستگاه',
    modalTitle: 'امکانات و شرایط استفاده از پلنرجو',
    modalItems: [
      'تایم‌تیبل هفتگی شنبه تا جمعه (۸ تا ۲۴) با تقویم شمسی و شمارنده غیبت‌ها',
      'ثبت سریع کارها، محاسبه معدل ترم و تایمر تمرکز (پومودورو)',
      'اشتراک‌گذاری یک‌کلیکی برنامه با هم‌کلاسی‌ها و ذخیره امن در سرور اختصاصی',
    ],
    modalClose: 'متوجه شدم',
    errMissingLogin: 'لطفاً ایمیل یا شماره موبایل و رمز عبور را وارد کنید.',
    errLoginFailed: 'خطا در ورود به حساب کاربری.',
    errNameRequired: 'نام و نام خانوادگی الزامی است.',
    errInvalidEmail: 'لطفاً یک ایمیل معتبر وارد کنید.',
    errInvalidPhone: 'شماره موبایل باید ۱۱ رقم و با 09 شروع شود.',
    errPassShort: 'رمز عبور باید حداقل ۶ کاراکتر باشد.',
    errPassMismatch: 'رمز عبور و تکرار آن یکسان نیستند.',
    errUniRequired: 'نام دانشگاه و رشته تحصیلی الزامی است.',
    errSignupFailed: 'خطا در ثبت‌نام.',
    regionLabel: 'ورود و ثبت‌نام حساب پلنرجو',
    tabsLabel: 'انتخاب حالت ورود یا ثبت‌نام',
    nightLabel: 'حالت شب (تغییر به روز)',
    dayLabel: 'حالت روز (تغییر به شب)',
    langGroupLabel: 'زبان صفحه',
    closeModalLabel: 'بستن',
  },
  en: {
    brandName: 'Planerjo',
    brandSub: 'Smart Student Schedule Planner',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    welcome: 'Welcome back',
    welcomeText: 'Enter your credentials to access your timetable and tasks.',
    join: 'Join Planerjo',
    joinText: 'Creating your student account takes less than a minute.',
    step2Hero: 'Academic profile',
    step2HeroText: 'Add your university and major so your planner adapts to you.',
    terms: 'Features & Guide',
    pendingShare:
      "A classmate's schedule is ready! Sign in or create an account to import it with one click.",
    noAccount: "Don't have an account?",
    signUpLink: 'Sign Up',
    hasAccount: 'Already have an account?',
    signInLink: 'Sign In',
    identifierLabel: 'Email or Mobile Number',
    identifierPlaceholder: 'student@uni.ac.ir or 0912...',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    passwordPlaceholderMin: 'At least 6 characters',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Repeat password',
    showPass: 'Show password',
    hidePass: 'Hide password',
    signInBtn: 'Sign In',
    signingInBtn: 'Signing in...',
    step1Title: 'Account Info',
    step2Title: 'Academic Info',
    genderLabel: 'Gender (Profile Avatar)',
    male: 'Male',
    female: 'Female',
    firstName: 'First Name',
    firstNamePlaceholder: 'Nawid',
    lastName: 'Last Name',
    lastNamePlaceholder: 'Mohammadi',
    emailLabel: 'Email',
    phoneLabel: 'Mobile Number',
    min6Chars: 'At least 6 characters',
    passMatch: 'Passwords match',
    nextBtn: 'Continue: Academic Info',
    university: 'University / Institute',
    universityPlaceholder: 'e.g. University of Tehran',
    major: 'Field of Study',
    majorPlaceholder: 'e.g. Computer Engineering',
    degree: 'Degree',
    semester: 'Current Term',
    semesterPrefix: 'Term',
    studentId: 'Student ID (Optional)',
    avatarShade: 'Profile Shade',
    prevBtn: 'Back',
    createBtn: 'Create Account & Sign In',
    creatingBtn: 'Creating account...',
    orDivider: 'Or try without an account',
    guestBtn: 'Quick Guest Access (Live Demo)',
    socialHeading: 'Project social media',
    socialComing: 'Link not set yet',
    telegram: 'Telegram',
    instagram: 'Instagram',
    x: 'X',
    syncFooter: 'Secure server sync with offline device storage',
    modalTitle: 'Planerjo Features & Guide',
    modalItems: [
      'Weekly Saturday–Friday timetable (08:00–24:00) with Persian calendar & absence tracker',
      'Smart quick-add tasks linked to class hours, GPA calculator & Pomodoro focus timer',
      'One-click schedule sharing with classmates and encrypted server synchronization',
    ],
    modalClose: 'Got it',
    errMissingLogin: 'Please enter your email/mobile number and password.',
    errLoginFailed: 'Failed to sign in to your account.',
    errNameRequired: 'First and last name are required.',
    errInvalidEmail: 'Please enter a valid email address.',
    errInvalidPhone: 'Mobile number must be 11 digits starting with 09.',
    errPassShort: 'Password must be at least 6 characters.',
    errPassMismatch: 'Password and confirmation do not match.',
    errUniRequired: 'University and major are required.',
    errSignupFailed: 'Failed to create account.',
    regionLabel: 'Planerjo account access',
    tabsLabel: 'Account options',
    nightLabel: 'Night mode (switch to day)',
    dayLabel: 'Day mode (switch to night)',
    langGroupLabel: 'Page language',
    closeModalLabel: 'Close',
  },
} as const;

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'fa';
  const saved = window.localStorage.getItem('planerjo-auth-lang');
  return saved === 'en' ? 'en' : 'fa';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  theme,
  onToggleTheme,
  hasPendingShare,
}) => {
  const { signIn, signUp, signInAsGuest } = useAuth();

  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 581px)').matches : true,
  );

  // Sign In state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign Up state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [degree, setDegree] = useState<DegreeLevel>('کارشناسی');
  const [semester, setSemester] = useState<number>(1);
  const [studentId, setStudentId] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>('indigo');
  const [gender, setGender] = useState<StudentGender>('male');

  const cardRef = useRef<HTMLElement | null>(null);
  const heroDepthRef = useRef<HTMLDivElement | null>(null);
  const signinTabRef = useRef<HTMLButtonElement | null>(null);
  const signupTabRef = useRef<HTMLButtonElement | null>(null);

  const t = COPY[locale];
  const isFa = locale === 'fa';

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 581px)');
    const onChange = (e: MediaQueryListEvent) => setIsWide(e.matches);
    setIsWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const changeLocale = (nextLocale: Locale) => {
    setLocale(nextLocale);
    setError(null);
    window.localStorage.setItem('planerjo-auth-lang', nextLocale);
  };

  const switchMode = (nextMode: AuthMode, focusTab = false) => {
    if (mode !== nextMode) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced && isWide && heroDepthRef.current?.animate) {
        heroDepthRef.current.animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.028)', offset: 0.38 }, { transform: 'scale(1)' }],
          { duration: 600, easing: 'cubic-bezier(.2,.65,.26,1)' },
        );
      }
      setMode(nextMode);
      setSignUpStep(1);
      setError(null);
      setShowPassword(false);
    }
    if (focusTab) {
      const target = nextMode === 'signin' ? signinTabRef.current : signupTabRef.current;
      target?.focus();
    }
  };

  const handleTabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const btn = e.currentTarget;
    const bounds = btn.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = Math.min(100, Math.max(0, (100 * (e.clientX - bounds.left)) / bounds.width));
    const y = Math.min(100, Math.max(0, (100 * (e.clientY - bounds.top)) / bounds.height));
    btn.style.setProperty('--light-x', `${x.toFixed(1)}%`);
    btn.style.setProperty('--light-y', `${y.toFixed(1)}%`);
    cardRef.current?.style.setProperty('--hill-x', `${((x - 50) / 8).toFixed(2)}px`);
    cardRef.current?.style.setProperty('--hill-y', `${((y - 50) / 7).toFixed(2)}px`);
  };

  const handleTabPointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.style.removeProperty('--light-x');
    e.currentTarget.style.removeProperty('--light-y');
    cardRef.current?.style.removeProperty('--hill-x');
    cardRef.current?.style.removeProperty('--hill-y');
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: AuthMode) => {
    const keys = isWide ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    if (e.key !== 'Home' && e.key !== 'End' && !keys.includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') {
      switchMode('signin', true);
      return;
    }
    if (e.key === 'End') {
      switchMode('signup', true);
      return;
    }
    const next: AuthMode = current === 'signin' ? 'signup' : 'signin';
    switchMode(next, true);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !loginPassword) {
      setError(t.errMissingLogin);
      return;
    }

    setIsSubmitting(true);
    const res = await signIn(identifier, loginPassword);
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? t.errLoginFailed);
    }
  };

  const validateStep1 = (): boolean => {
    if (!firstName.trim() || !lastName.trim()) {
      setError(t.errNameRequired);
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError(t.errInvalidEmail);
      return false;
    }
    const cleanPhone = normalizeDigits(phone).trim();
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setError(t.errInvalidPhone);
      return false;
    }
    if (password.length < 6) {
      setError(t.errPassShort);
      return false;
    }
    if (password !== confirmPassword) {
      setError(t.errPassMismatch);
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    setError(null);
    if (validateStep1()) {
      setSignUpStep(2);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!university.trim() || !major.trim()) {
      setError(t.errUniRequired);
      return;
    }

    setIsSubmitting(true);
    const res = await signUp({
      firstName,
      lastName,
      email,
      phone: normalizeDigits(phone).trim(),
      password,
      university,
      major,
      degree,
      semester,
      studentId: normalizeDigits(studentId).trim(),
      avatarColor,
      gender,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? t.errSignupFailed);
    }
  };

  return (
    <div className="pj-auth-root" dir={isFa ? 'rtl' : 'ltr'} lang={locale}>
      {/* Top Bar: Planerjo Brand + EN/فا Toggle + Illustrated Day/Night Rocker */}
      <header className="pj-auth-bar">
        <div className="flex items-center gap-2.5">
          <PlanerjoLogo className="h-9 w-9 rounded-xl shadow-xs ring-1 ring-[#D9D9D9] dark:ring-[#333333]" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-[#0B0B0B] dark:text-[#FFFFFF]">
                {t.brandName}
              </span>
              <span className="rounded-md border border-[#D9D9D9] bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#333333] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
                planerjo
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]/75">
              {t.brandSub}
            </p>
          </div>
        </div>

        <div className="pj-bar-controls">
          <div
            className="pj-language-pill"
            role="group"
            aria-label={t.langGroupLabel}
            data-active={locale}
          >
            <span className="pj-language-indicator" aria-hidden="true" />
            <button
              type="button"
              className="pj-language-choice"
              data-locale="en"
              lang="en"
              aria-label="English"
              aria-pressed={locale === 'en'}
              onClick={() => changeLocale('en')}
            >
              EN
            </button>
            <button
              type="button"
              className="pj-language-choice"
              data-locale="fa"
              lang="fa"
              dir="rtl"
              aria-label="فارسی"
              aria-pressed={locale === 'fa'}
              onClick={() => changeLocale('fa')}
            >
              فا
            </button>
          </div>

          <button
            type="button"
            className="pj-theme-rocker"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={theme === 'dark' ? t.nightLabel : t.dayLabel}
            onClick={onToggleTheme}
          >
            <span className="pj-theme-track" aria-hidden="true">
              {/* Night Scene */}
              <svg className="pj-theme-scene night" viewBox="0 0 240 110" preserveAspectRatio="none">
                <path fill="#1A1A1A" d="M0 0h240v110H0z" />
                <g fill="#F9F9F9">
                  <circle cx="109" cy="8" r="1.1" />
                  <circle cx="121" cy="27" r="1.5" />
                  <circle cx="138" cy="51" r="1.4" />
                  <circle cx="147" cy="11" r="1.4" />
                  <circle cx="156" cy="30" r="1.1" />
                  <circle cx="178" cy="17" r="1.1" />
                  <circle cx="178" cy="37" r="1.15" />
                  <circle cx="183" cy="77" r="1.15" />
                  <circle cx="215" cy="34" r="1" />
                  <circle cx="218" cy="56" r="1.7" />
                </g>
                <path
                  fill="#FFFFFF"
                  d="M190 10c14 8 21 22 16 36-5 15-22 23-37 17-3-1-7-3-9-5 15 5 29-2 35-14 6-11 4-23-5-34z"
                />
                <path
                  fill="#9A9A9A"
                  d="m72 92 27-15 14 10 24-18 7 5 13 2 12 8 14 1 10 7 20-8 10-8 7 1 10-5v38H72z"
                />
                <path
                  fill="#6B6B6B"
                  d="m0 98 22-8 15 8 19-13 20 10 21-25 13 9 15 5 18 16 17 1 12 7 13 2H0z"
                />
                <path
                  fill="#333333"
                  d="m0 101 35 4 20-9 13 7 15 2 13-9 17 14H0zm130 9 25-4 16 2 15-11 15 4 14-3 25-4v16z"
                />
              </svg>

              {/* Original Golden Sun Day Scene from SignIn-SignUp-web */}
              <svg className="pj-theme-scene day" viewBox="0 0 240 110" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="pj-day-sky" x2="0" y2="1">
                    <stop stopColor="#FFDD64" />
                    <stop offset="1" stopColor="#FFEFA9" />
                  </linearGradient>
                </defs>
                <path fill="url(#pj-day-sky)" d="M0 0h240v110H0z" />
                <circle cx="53" cy="37" r="18" fill="#FFF6BE" />
                <g fill="none" stroke="#FFDD64" strokeWidth="2.6" strokeLinecap="round">
                  <path d="M53 11v-5m0 57v5M27 37h-5m57 0h5M34 18l-4-4m42 42 4 4m-42-4-4 4m42-42 4-4" />
                </g>
                <path
                  fill="#FFF7D4"
                  opacity="0.9"
                  d="M98 30c2-6 12-6 15 0 4 0 8 1 9 5H92c1-3 3-4 6-5zm32 17c3-8 12-9 17-2 7-3 12 1 14 7h-39c1-3 4-5 8-5z"
                />
                <path
                  fill="#ECB64A"
                  d="m0 85 24-11 12 5 13 4 29-19 18 9 12-4 34 17 20-10 35 8 43-8v34H0z"
                />
                <path
                  fill="#BB772B"
                  d="m0 101 25-15 16 6 21-8 21 14 15-4 20-10 21 10 28-8 19 11 18-4 36-10v27H0z"
                />
              </svg>

              <span className="pj-theme-thumb" />
            </span>
          </button>
        </div>
      </header>

      {/* Main Card Container */}
      <main className="pj-auth-shell">
        <section
          ref={cardRef}
          className="pj-auth-card"
          data-mode={mode}
          aria-label={t.regionLabel}
        >
          {/* Column 1: Vertical Navigation Rail */}
          <div className="pj-rail">
            <div className="pj-brand">
              <PlanerjoLogo className="h-9 w-9 rounded-xl shadow-xs ring-1 ring-[#D9D9D9] dark:ring-[#333333]" />
              <span className="hidden text-[11px] font-bold tracking-tight text-[#333333] sm:inline dark:text-[#D9D9D9]">
                planerjo
              </span>
            </div>

            <div
              className="pj-switch"
              role="tablist"
              aria-label={t.tabsLabel}
              aria-orientation={isWide ? 'vertical' : 'horizontal'}
            >
              <button
                ref={signinTabRef}
                type="button"
                className="pj-tab"
                role="tab"
                id="pj-signin-tab"
                aria-selected={mode === 'signin'}
                tabIndex={mode === 'signin' ? 0 : -1}
                onClick={() => switchMode('signin')}
                onPointerMove={handleTabPointerMove}
                onPointerLeave={handleTabPointerLeave}
                onKeyDown={(e) => handleTabKeyDown(e, 'signin')}
              >
                <User className="h-5 w-5" />
                <span>{t.signIn}</span>
              </button>

              <button
                ref={signupTabRef}
                type="button"
                className="pj-tab"
                role="tab"
                id="pj-signup-tab"
                aria-selected={mode === 'signup'}
                tabIndex={mode === 'signup' ? 0 : -1}
                onClick={() => switchMode('signup')}
                onPointerMove={handleTabPointerMove}
                onPointerLeave={handleTabPointerLeave}
                onKeyDown={(e) => handleTabKeyDown(e, 'signup')}
              >
                <UserPlus className="h-5 w-5" />
                <span>{t.signUp}</span>
              </button>
            </div>
          </div>

          {/* Column 2: Overlapping Monochrome Mountain Hero */}
          <div className="pj-hero">
            <div ref={heroDepthRef} className="pj-hero-depth" aria-hidden="true">
              <svg
                className="pj-landscape"
                viewBox={isWide ? '0 0 300 610' : '0 76 300 205'}
                preserveAspectRatio={isWide ? 'xMidYMid slice' : 'xMidYMin slice'}
              >
                <defs>
                  <linearGradient id="pj-sky" x2=".12" y2="1" gradientUnits="objectBoundingBox">
                    <stop className="pj-sky-top" />
                    <stop offset=".26" className="pj-sky-mid" />
                    <stop offset=".60" stopColor="#1A1A1A" />
                    <stop offset="1" stopColor="#0B0B0B" />
                  </linearGradient>
                  <linearGradient id="pj-far" x2=".25" y2="1">
                    <stop stopColor="#1A1A1A" />
                    <stop offset=".85" stopColor="#333333" />
                  </linearGradient>
                  <linearGradient id="pj-middle" x2="0" y2="1">
                    <stop stopColor="#333333" />
                    <stop offset="1" stopColor="#1A1A1A" />
                  </linearGradient>
                  <linearGradient id="pj-near" x2=".1" y2="1">
                    <stop stopColor="#1A1A1A" />
                    <stop offset="1" stopColor="#0B0B0B" />
                  </linearGradient>
                  <radialGradient id="pj-glow">
                    <stop stopColor="#FFFFFF" stopOpacity=".53" />
                    <stop offset="1" stopColor="#D9D9D9" stopOpacity="0" />
                  </radialGradient>
                  <filter id="pj-blur">
                    <feGaussianBlur stdDeviation="6" />
                  </filter>
                </defs>

                <path fill="url(#pj-sky)" d="M0 0h300v610H0z" />
                <ellipse cx="160" cy="58" rx="190" ry="95" fill="url(#pj-glow)" />
                {isWide && (
                  <g fill="none" strokeLinecap="round" filter="url(#pj-blur)" opacity=".3">
                    <path
                      d="M-15 50Q110 64 323 39M-45 78q152-4 368-8M12 112q106-10 218-6M-12 139q103-21 274-15"
                      stroke="#FFFFFF"
                      strokeWidth="8"
                    />
                    <path
                      d="M-6 32Q115 43 292 13M54 91q108 6 274-7"
                      stroke="#333333"
                      strokeWidth="12"
                    />
                  </g>
                )}
                <path
                  fill="url(#pj-far)"
                  d="m0 146 29-7 15 4 21-9 15 4 19-15 14-6 22-18 13 4 11 10 16 6 9 11 13 1 16 12 13-16 18-8 14-2 17 5 25-7v495H0z"
                />
                <path
                  fill="#333333"
                  opacity=".52"
                  d="m0 196 26-13 13 4 28-16 29 4 33-21 23 5 26-14 27 2 15-12 22 7 25-10 14 5 19-5v311H0z"
                />
                <path
                  fill="#6B6B6B"
                  opacity=".48"
                  d="m0 237 26-4 22 13 34-10 18 5 26-11 24 6 24-13 34 11 25-13 31 5 36-9v393H0z"
                />
                <path
                  fill="#333333"
                  opacity=".82"
                  d="m0 277 23 4 32-7 32 7 22-3 26-14 15 7 22-13 28 5 17-6 24 3 24-12 35 7v355H0z"
                />
                {isWide && (
                  <path
                    fill="#6B6B6B"
                    opacity=".16"
                    filter="url(#pj-blur)"
                    d="M-22 317q104-46 194-3t145 13v58H-22z"
                  />
                )}
                <path
                  fill="url(#pj-middle)"
                  d="m0 363 26 3 26-13 26 5 23-8 29-18 26 5 18 9 25-3 17 10 20-4 28 12 36-3v252H0z"
                />
                <path
                  fill="#333333"
                  d="m0 405 25-7 20 2 28-17 32 5 20-6 23 6 25-1 27 15 22-11 26 6 24-4 28 9v208H0z"
                />
                <path
                  fill="url(#pj-near)"
                  d="m0 421 21 2 23-10 23 12 22-3 22 10 27-4 29 14 22-2 31 11 19-4 36 7 25-7v163H0z"
                />
                <path
                  fill="#0B0B0B"
                  opacity=".75"
                  d="m0 492 31-8 27-12 17 4 29-13 24 8 34 6 31 18 29-4 27 11 51-2v110H0z"
                />
              </svg>
            </div>
            <div className="pj-hero-aurora" aria-hidden="true" />

            <div className="pj-hero-slides">
              <div
                className={`pj-hero-copy ${mode === 'signin' ? 'active' : ''}`}
                aria-hidden={mode !== 'signin'}
              >
                <h1>{t.welcome}</h1>
                <p>{t.welcomeText}</p>
                <button
                  type="button"
                  className="pj-terms-btn"
                  onClick={() => setShowInfoModal(true)}
                >
                  {t.terms}
                </button>
              </div>

              <div
                className={`pj-hero-copy ${mode === 'signup' ? 'active' : ''}`}
                aria-hidden={mode !== 'signup'}
              >
                <h2>{signUpStep === 1 ? t.join : t.step2Hero}</h2>
                <p>{signUpStep === 1 ? t.joinText : t.step2HeroText}</p>
                <button
                  type="button"
                  className="pj-terms-btn"
                  onClick={() => setShowInfoModal(true)}
                >
                  {t.terms}
                </button>
              </div>
            </div>
          </div>

          {/* Column 3: Sign In & 2-Step Sign Up Forms */}
          <div className="pj-form-area">
            {hasPendingShare && (
              <div className="mb-4 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
                {t.pendingShare}
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#0B0B0B]/70 bg-[#D9D9D9]/45 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'signin' ? (
              <div className="animate-fade-up">
                <p className="mb-5 text-center text-xs text-[#6B6B6B] dark:text-[#D9D9D9]">
                  {t.noAccount}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-bold text-[#0B0B0B] hover:underline dark:text-[#FFFFFF]"
                  >
                    {t.signUpLink}
                  </button>
                </p>

                <form onSubmit={handleSignInSubmit} className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                      {t.identifierLabel}
                    </span>
                    <div className="pj-input-box">
                      <Mail className="mx-3 h-4 w-4 shrink-0" />
                      <input
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={t.identifierPlaceholder}
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                      {t.passwordLabel}
                    </span>
                    <div className="pj-input-box">
                      <Lock className="mx-3 h-4 w-4 shrink-0" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder={t.passwordPlaceholder}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? t.hidePass : t.showPass}
                        className="flex h-full min-w-[42px] items-center justify-center text-[#6B6B6B] transition-colors hover:text-[#0B0B0B] dark:text-[#D9D9D9] dark:hover:text-[#FFFFFF]"
                      >
                        {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>

                  <button type="submit" disabled={isSubmitting} className="pj-submit-btn mt-2">
                    {isSubmitting ? t.signingInBtn : t.signInBtn}
                  </button>
                </form>
              </div>
            ) : (
              <div className="animate-fade-up">
                <p className="mb-3.5 text-center text-xs text-[#6B6B6B] dark:text-[#D9D9D9]">
                  {t.hasAccount}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-bold text-[#0B0B0B] hover:underline dark:text-[#FFFFFF]"
                  >
                    {t.signInLink}
                  </button>
                </p>

                {/* 2-Step Navigation */}
                <div className="mb-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSignUpStep(1);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                      signUpStep === 1
                        ? 'border-[#333333] bg-[#0B0B0B]/8 text-[#0B0B0B] dark:border-[#D9D9D9] dark:bg-[#FFFFFF]/12 dark:text-[#FFFFFF]'
                        : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#6B6B6B] hover:border-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]'
                    }`}
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0B0B0B] text-[10px] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]">
                      {signUpStep > 1 ? <Check className="h-2.5 w-2.5" /> : isFa ? '۱' : '1'}
                    </span>
                    <span>{t.step1Title}</span>
                  </button>
                  <div
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                      signUpStep === 2
                        ? 'border-[#333333] bg-[#0B0B0B]/8 text-[#0B0B0B] dark:border-[#D9D9D9] dark:bg-[#FFFFFF]/12 dark:text-[#FFFFFF]'
                        : 'border-[#D9D9D9] bg-[#D9D9D9]/35 text-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A]/50 dark:text-[#6B6B6B]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                        signUpStep === 2
                          ? 'bg-[#0B0B0B] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]'
                          : 'bg-[#D9D9D9] text-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]'
                      }`}
                    >
                      {isFa ? '۲' : '2'}
                    </span>
                    <span>{t.step2Title}</span>
                  </div>
                </div>

                <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                  {signUpStep === 1 ? (
                    <>
                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                          {t.genderLabel}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: 'male' as const, label: t.male },
                            { id: 'female' as const, label: t.female },
                          ].map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setGender(g.id)}
                              className={`rounded-xl border py-2 text-xs font-bold transition ${
                                gender === g.id
                                  ? 'border-[#0B0B0B] bg-[#0B0B0B] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]'
                                  : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#6B6B6B] hover:border-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]'
                              }`}
                            >
                              {g.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.firstName}
                          </span>
                          <div className="pj-input-box">
                            <User className="mx-2.5 h-4 w-4 shrink-0" />
                            <input
                              type="text"
                              autoComplete="given-name"
                              value={firstName}
                              onChange={(e) => setFirstName(e.target.value)}
                              placeholder={t.firstNamePlaceholder}
                            />
                          </div>
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.lastName}
                          </span>
                          <div className="pj-input-box">
                            <input
                              type="text"
                              autoComplete="family-name"
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              placeholder={t.lastNamePlaceholder}
                            />
                          </div>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.emailLabel}
                          </span>
                          <div className="pj-input-box">
                            <Mail className="mx-2.5 h-4 w-4 shrink-0" />
                            <input
                              type="email"
                              dir="ltr"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@example.com"
                            />
                          </div>
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.phoneLabel}
                          </span>
                          <div className="pj-input-box">
                            <Phone className="mx-2.5 h-4 w-4 shrink-0" />
                            <input
                              type="tel"
                              inputMode="tel"
                              dir="ltr"
                              autoComplete="tel"
                              value={phone}
                              onChange={(e) => setPhone(normalizeDigits(e.target.value))}
                              placeholder="09123456789"
                            />
                          </div>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.passwordLabel}
                          </span>
                          <div className="pj-input-box">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              dir="ltr"
                              autoComplete="new-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={t.passwordPlaceholderMin}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={showPassword ? t.hidePass : t.showPass}
                              className="flex h-full min-w-[38px] items-center justify-center text-[#6B6B6B] hover:text-[#0B0B0B] dark:text-[#D9D9D9] dark:hover:text-[#FFFFFF]"
                            >
                              {showPassword ? (
                                <Eye className="h-4 w-4" />
                              ) : (
                                <EyeOff className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.confirmPasswordLabel}
                          </span>
                          <div className="pj-input-box">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              dir="ltr"
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder={t.confirmPasswordPlaceholder}
                            />
                          </div>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            password.length >= 6
                              ? 'text-[#0B0B0B] dark:text-[#FFFFFF]'
                              : 'text-[#6B6B6B]'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {t.min6Chars}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            confirmPassword.length > 0 && password === confirmPassword
                              ? 'text-[#0B0B0B] dark:text-[#FFFFFF]'
                              : 'text-[#6B6B6B]'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {t.passMatch}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="pj-submit-btn flex items-center justify-center gap-2"
                      >
                        <span>{t.nextBtn}</span>
                        {isFa ? (
                          <ArrowLeft className="h-4 w-4" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                          {t.university}
                        </span>
                        <div className="pj-input-box">
                          <Building2 className="mx-2.5 h-4 w-4 shrink-0" />
                          <input
                            type="text"
                            value={university}
                            onChange={(e) => setUniversity(e.target.value)}
                            placeholder={t.universityPlaceholder}
                          />
                        </div>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                          {t.major}
                        </span>
                        <div className="pj-input-box">
                          <BookOpen className="mx-2.5 h-4 w-4 shrink-0" />
                          <input
                            type="text"
                            value={major}
                            onChange={(e) => setMajor(e.target.value)}
                            placeholder={t.majorPlaceholder}
                          />
                        </div>
                      </label>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.degree}
                          </span>
                          <div className="pj-input-box">
                            <select
                              value={degree}
                              onChange={(e) => setDegree(e.target.value as DegreeLevel)}
                            >
                              {DEGREE_OPTIONS.map((item) => (
                                <option key={item} value={item}>
                                  {isFa ? item : DEGREE_EN[item]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                            {t.semester}
                          </span>
                          <div className="pj-input-box">
                            <select
                              value={semester}
                              onChange={(e) => setSemester(Number(e.target.value))}
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                <option key={num} value={num}>
                                  {t.semesterPrefix} {num}
                                </option>
                              ))}
                            </select>
                          </div>
                        </label>
                      </div>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                          {t.studentId}
                        </span>
                        <div className="pj-input-box">
                          <Hash className="mx-2.5 h-4 w-4 shrink-0" />
                          <input
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={studentId}
                            onChange={(e) => setStudentId(normalizeDigits(e.target.value))}
                            placeholder="401123456"
                          />
                        </div>
                      </label>

                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-[#333333] dark:text-[#D9D9D9]">
                          {t.avatarShade}
                        </span>
                        <div className="flex items-center gap-2.5">
                          {AVATAR_COLORS.map((color) => (
                            <button
                              key={color.id}
                              type="button"
                              onClick={() => setAvatarColor(color.id)}
                              aria-label={color.label}
                              className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${color.className} text-[#FFFFFF] transition-all duration-200 ${
                                avatarColor === color.id
                                  ? 'scale-105 ring-2 ring-[#0B0B0B] ring-offset-2 dark:ring-[#FFFFFF] dark:ring-offset-[#1A1A1A]'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                            >
                              {avatarColor === color.id && <Check className="h-4 w-4" />}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setSignUpStep(1);
                          }}
                          className="flex items-center justify-center gap-1 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#333333] transition hover:border-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                        >
                          {isFa ? (
                            <ArrowRight className="h-4 w-4" />
                          ) : (
                            <ArrowLeft className="h-4 w-4" />
                          )}
                          <span>{t.prevBtn}</span>
                        </button>

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="pj-submit-btn flex-1"
                        >
                          {isSubmitting ? t.creatingBtn : t.createBtn}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </div>
            )}

            {/* Divider & Guest Demo Access */}
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="h-px flex-1 bg-[#D9D9D9] dark:bg-[#333333]" />
                <span className="shrink-0 text-[11px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]/80">
                  {t.orDivider}
                </span>
                <div className="h-px flex-1 bg-[#D9D9D9] dark:bg-[#333333]" />
              </div>

              <button
                type="button"
                onClick={signInAsGuest}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF]/85 py-2.5 text-xs font-bold text-[#333333] transition hover:border-[#6B6B6B] hover:bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#1A1A1A]/80 dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#1A1A1A]"
              >
                <Sparkles className="h-4 w-4 text-[#6B6B6B] dark:text-[#D9D9D9]" />
                <span>{t.guestBtn}</span>
              </button>

              {/* External Project Social Tiles (Original template colors preserved) */}
              <div className="pt-1">
                <div className="mb-2 flex items-center gap-2.5">
                  <div className="h-px flex-1 bg-[#D9D9D9] dark:bg-[#333333]" />
                  <span className="shrink-0 text-[11px] font-medium text-[#6B6B6B] dark:text-[#D9D9D9]">
                    {t.socialHeading}
                  </span>
                  <div className="h-px flex-1 bg-[#D9D9D9] dark:bg-[#333333]" />
                </div>

                <div className="pj-social" role="group" aria-label={t.socialHeading}>
                  <button
                    type="button"
                    className="pj-social-tile"
                    data-social="telegram"
                    disabled
                    aria-label={`${t.telegram} · ${t.socialComing}`}
                    title={`${t.telegram} · ${t.socialComing}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.7 3.5 18.5 20c-.15.8-.65 1-1.35.62l-5.14-3.8-2.48 2.38c-.27.28-.5.53-1.02.53l.36-5.25 9.58-8.65c.42-.38-.1-.58-.65-.24L5.98 13.05l-5.08-1.6c-1.1-.34-1.13-1.08.23-1.62l19.8-7.64c.92-.34 1.73.22.77 1.31z"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="pj-social-tile"
                    data-social="instagram"
                    disabled
                    aria-label={`${t.instagram} · ${t.socialComing}`}
                    title={`${t.instagram} · ${t.socialComing}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <g stroke="currentColor" strokeWidth="1.9" fill="none">
                        <rect x="3" y="3" width="18" height="18" rx="5.2" />
                        <circle cx="12" cy="12" r="4" />
                      </g>
                      <circle cx="17.45" cy="6.65" r="1.18" fill="currentColor" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="pj-social-tile"
                    data-social="x"
                    disabled
                    aria-label={`${t.x} · ${t.socialComing}`}
                    title={`${t.x} · ${t.socialComing}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M18.9 2H22l-6.77 7.75L23.2 22h-6.24l-4.89-7.16L5.83 22H2.7l7.25-8.3L2.3 2h6.4l4.42 6.54L18.9 2Zm-1.1 18h1.73L7.75 3.9H5.88L17.8 20Z"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="pj-signature">
          <a
            dir="rtl"
            lang="fa"
            href="https://portfolio.nonnoqteh.workers.dev/"
            target="_blank"
            rel="noreferrer"
          >
            ن.نُقطه
          </a>
          <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]/70">{t.syncFooter}</p>
        </footer>
      </main>

      {/* Info / Features Modal */}
      {showInfoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0B]/65 p-4 backdrop-blur-xs"
          onClick={() => setShowInfoModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pj-auth-dialog-title"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 text-[#0B0B0B] shadow-2xl dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="pj-auth-dialog-title" className="text-base font-bold">
                {t.modalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                aria-label={t.closeModalLabel}
                className="rounded-lg p-1.5 text-[#6B6B6B] hover:bg-[#D9D9D9]/40 hover:text-[#0B0B0B] dark:text-[#D9D9D9] dark:hover:bg-[#333333]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="mb-5 space-y-2.5 text-xs leading-relaxed text-[#333333] dark:text-[#D9D9D9]">
              {t.modalItems.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B0B0B] dark:text-[#FFFFFF]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => setShowInfoModal(false)}
              className="pj-submit-btn"
            >
              {t.modalClose}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
