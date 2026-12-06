import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Mail,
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
type DialogKind = 'terms' | 'forgot' | null;

const REMEMBER_ID_KEY = 'planerjo-remembered-id';
const AUTH_LANG_KEY = 'deep-ocean-language';

const DEGREE_EN: Record<DegreeLevel, string> = {
  'کاردانی': 'Associate',
  'کارشناسی': "Bachelor's",
  'کارشناسی ارشد': "Master's",
  'دکتری': 'PhD',
  'هیئت علمی / استاد': 'Faculty / Professor',
};

const COPY = {
  fa: {
    brandLabel: 'پلنرجو',
    signIn: 'ورود',
    signUp: 'ثبت‌نام',
    welcome: 'خوش برگشتی',
    welcomeText: 'برای ورود، اطلاعات حسابت رو وارد کن.',
    join: 'به ما بپیوند',
    joinText: 'ساخت حساب فقط چند لحظه طول می‌کشه.',
    step2Hero: 'اطلاعات تحصیلی',
    step2HeroText: 'دانشگاه و رشته‌ات رو وارد کن تا محیط برات شخصی‌سازی بشه.',
    terms: 'شرایط و قوانین',
    pendingShare:
      'برنامه درسی هم‌کلاسی آماده است! پس از ورود یا ثبت‌نام، با یک کلیک به تایم‌تیبل شما اضافه می‌شود.',
    noAccount: 'هنوز حساب نداری؟',
    signUpLink: 'ثبت‌نام',
    hasAccount: 'حساب کاربری داری؟',
    signInLink: 'ورود',
    identifierLabel: 'ایمیل یا شماره موبایل',
    identifierPlaceholder: 'you@example.com یا 0912...',
    passwordLabel: 'رمز عبور',
    passwordPlaceholder: 'رمز عبور شما',
    passwordPlaceholderMin: 'حداقل ۶ کاراکتر',
    confirmPasswordLabel: 'تکرار رمز عبور',
    confirmPasswordPlaceholder: 'تکرار رمز',
    rememberMe: 'مرا به خاطر بسپار',
    forgotPass: 'رمز عبور رو فراموش کردی؟',
    showPass: 'نمایش رمز عبور',
    hidePass: 'پنهان کردن رمز عبور',
    signInBtn: 'ورود',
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
    phoneLabel: 'موبایل',
    min6Chars: 'حداقل ۶ کاراکتر',
    passMatch: 'تطابق رمز',
    nextBtn: 'ادامه: اطلاعات تحصیلی',
    university: 'نام دانشگاه / موسسه',
    universityPlaceholder: 'مثلاً دانشگاه تهران',
    major: 'رشته تحصیلی',
    majorPlaceholder: 'مثلاً مهندسی کامپیوتر',
    degree: 'مقطع',
    semester: 'ترم',
    semesterPrefix: 'ترم',
    studentId: 'شماره دانشجویی (اختیاری)',
    avatarShade: 'طیف پروفایل',
    prevBtn: 'قبلی',
    createBtn: 'ثبت‌نام و ورود',
    creatingBtn: 'در حال ثبت‌نام...',
    guestBtn: 'ورود سریع به عنوان مهمان (تست دمو)',
    socialHeading: 'شبکه‌های اجتماعی پروژه',
    socialComing: 'لینک هنوز اضافه نشده',
    telegram: 'تلگرام',
    instagram: 'اینستاگرام',
    x: 'ایکس',
    termsTitle: 'دربارهٔ پلنرجو',
    termsNote:
      'پلنرجو دستیار هوشمند دانشجویی برای تایم‌تیبل هفتگی، اتصال کار به کلاس، شمارنده غیبت، محاسبه معدل و تایمر تمرکز است که با سرور امن همگام‌سازی می‌شود.',
    forgotTitle: 'بازیابی رمز عبور',
    forgotNote:
      'در حال حاضر برای بازیابی رمز عبور می‌توانید از مدیر سیستم یا حساب مهمان (دمو) استفاده کنید.',
    close: 'متوجه شدم',
    errMissingLogin: 'لطفاً ایمیل یا شماره موبایل و رمز عبور را وارد کنید.',
    errLoginFailed: 'خطا در ورود به حساب کاربری.',
    errNameRequired: 'نام و نام خانوادگی الزامی است.',
    errInvalidEmail: 'لطفاً یک ایمیل معتبر وارد کنید.',
    errInvalidPhone: 'شماره موبایل باید ۱۱ رقم و با 09 شروع شود.',
    errPassShort: 'رمز عبور باید حداقل ۶ کاراکتر باشد.',
    errPassMismatch: 'رمز عبور و تکرار آن یکسان نیستند.',
    errUniRequired: 'نام دانشگاه و رشته تحصیلی الزامی است.',
    errSignupFailed: 'خطا در ثبت‌نام.',
    regionLabel: 'ورود و ثبت‌نام پلنرجو',
    tabsLabel: 'گزینه‌های حساب کاربری',
    nightLabel: 'حالت شب',
    dayLabel: 'حالت روز',
    langGroupLabel: 'زبان صفحه',
    closeModalLabel: 'بستن',
  },
  en: {
    brandLabel: 'Planerjo',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    welcome: 'Welcome back',
    welcomeText: 'Please enter your credentials',
    join: 'Join us today',
    joinText: 'Creating an account is quick',
    step2Hero: 'Academic profile',
    step2HeroText: 'Complete your university details to get started',
    terms: 'Terms & Conditions',
    pendingShare:
      "A classmate's schedule is ready! Sign in or sign up to add it with one click.",
    noAccount: 'Don’t have an account?',
    signUpLink: 'Sign Up',
    hasAccount: 'Already have an account?',
    signInLink: 'Sign In',
    identifierLabel: 'Email or Phone',
    identifierPlaceholder: 'you@example.com or 0912...',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Your password',
    passwordPlaceholderMin: 'At least 6 characters',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Repeat password',
    rememberMe: 'Remember me',
    forgotPass: 'Forgot password?',
    showPass: 'Show password',
    hidePass: 'Hide password',
    signInBtn: 'Sign In',
    signingInBtn: 'Signing in...',
    step1Title: 'Account Info',
    step2Title: 'Academic Info',
    genderLabel: 'Gender (Avatar)',
    male: 'Male',
    female: 'Female',
    firstName: 'First Name',
    firstNamePlaceholder: 'Nawid',
    lastName: 'Last Name',
    lastNamePlaceholder: 'Mohammadi',
    emailLabel: 'Email',
    phoneLabel: 'Phone',
    min6Chars: 'At least 6 chars',
    passMatch: 'Matches',
    nextBtn: 'Continue: Academic Info',
    university: 'University / Institute',
    universityPlaceholder: 'e.g. University of Tehran',
    major: 'Major',
    majorPlaceholder: 'e.g. Computer Engineering',
    degree: 'Degree',
    semester: 'Term',
    semesterPrefix: 'Term',
    studentId: 'Student ID (Optional)',
    avatarShade: 'Profile Shade',
    prevBtn: 'Back',
    createBtn: 'Sign Up & Enter',
    creatingBtn: 'Creating account...',
    guestBtn: 'Quick Guest Demo Access',
    socialHeading: 'Project social media',
    socialComing: 'Link not set yet',
    telegram: 'Telegram',
    instagram: 'Instagram',
    x: 'X',
    termsTitle: 'About Planerjo',
    termsNote:
      'Planerjo is a student planner for weekly timetables, class-linked tasks, absence tracking, GPA calculation, and focus timers synced securely with the server.',
    forgotTitle: 'Reset your password',
    forgotNote:
      'Password recovery email isn’t configured here yet. You can use Guest Demo mode or contact support.',
    close: 'Got it',
    errMissingLogin: 'Please enter your email/phone and password.',
    errLoginFailed: 'Failed to sign in.',
    errNameRequired: 'First and last name are required.',
    errInvalidEmail: 'Please enter a valid email address.',
    errInvalidPhone: 'Phone number must be 11 digits starting with 09.',
    errPassShort: 'Password must be at least 6 characters.',
    errPassMismatch: 'Password and confirmation do not match.',
    errUniRequired: 'University and major are required.',
    errSignupFailed: 'Failed to sign up.',
    regionLabel: 'Account access',
    tabsLabel: 'Account options',
    nightLabel: 'Night mode',
    dayLabel: 'Day mode',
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
  const saved = window.localStorage.getItem(AUTH_LANG_KEY);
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
  const [showSignInPass, setShowSignInPass] = useState(false);
  const [showSignUpPass, setShowSignUpPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDialog, setActiveDialog] = useState<DialogKind>(null);
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 561px)').matches : true,
  );

  // Sign In state
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.localStorage.getItem(REMEMBER_ID_KEY));
  });
  const [identifier, setIdentifier] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(REMEMBER_ID_KEY) ?? '';
  });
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

  const shellRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const heroDepthRef = useRef<HTMLDivElement | null>(null);
  const signinTabRef = useRef<HTMLButtonElement | null>(null);
  const signupTabRef = useRef<HTMLButtonElement | null>(null);
  const signinPanelRef = useRef<HTMLElement | null>(null);
  const signupPanelRef = useRef<HTMLElement | null>(null);

  const layoutAnimationsRef = useRef<Animation[]>([]);
  const activeViewTransitionRef = useRef<{
    transition: ViewTransition;
    commit: () => void;
  } | null>(null);

  const t = COPY[locale];
  const isFa = locale === 'fa';

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 561px)');
    const onChange = (e: MediaQueryListEvent) => setIsWide(e.matches);
    setIsWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep native `inert` synchronized on panels (matching template line 970)
  useEffect(() => {
    if (signinPanelRef.current) {
      signinPanelRef.current.inert = mode !== 'signin';
    }
    if (signupPanelRef.current) {
      signupPanelRef.current.inert = mode !== 'signup';
    }
  }, [mode]);

  const stopLayoutAnimations = () => {
    const previous = layoutAnimationsRef.current;
    layoutAnimationsRef.current = [];
    previous.forEach((anim) => anim.cancel());
    cardRef.current?.classList.remove('is-language-moving');
  };

  const finishThemeTransition = () => {
    const active = activeViewTransitionRef.current;
    if (!active) return;
    activeViewTransitionRef.current = null;
    active.transition.skipTransition();
    active.commit();
    delete document.documentElement.dataset.uiTransition;
  };

  const runUiSwitch = (kind: 'theme' | 'language', mutate: () => void, nextIsFa?: boolean) => {
    const root = document.documentElement;
    const shell = shellRef.current;
    const card = cardRef.current;
    if (!shell || !card) {
      mutate();
      return;
    }

    const switchMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lightMotion = window.matchMedia(
      '(max-width:740px), (hover:none) and (pointer:coarse)',
    ).matches;
    const wide = window.matchMedia('(min-width:561px)').matches;

    finishThemeTransition();
    const animate = typeof shell.animate === 'function' && !switchMotion;
    const travel = kind === 'language' && animate;
    const panels = travel
      ? Array.from(card.querySelectorAll<HTMLElement>(wide ? '.pj-rail, .pj-form-area, .pj-hero' : '.pj-hero'))
      : [];
    const start = panels.map((el) => el.getBoundingClientRect());
    stopLayoutAnimations();

    if (!animate || (kind === 'theme' && lightMotion)) {
      mutate();
      return;
    }

    if (kind === 'theme' && typeof document.startViewTransition === 'function') {
      let applied = false;
      const commit = () => {
        if (!applied) {
          applied = true;
          mutate();
        }
      };
      root.dataset.uiTransition = 'theme';
      try {
        const transition = document.startViewTransition(commit);
        const state = { transition, commit };
        activeViewTransitionRef.current = state;
        transition.ready.catch(() => {});
        transition.finished
          .catch(() => commit())
          .finally(() => {
            if (activeViewTransitionRef.current !== state) return;
            activeViewTransitionRef.current = null;
            delete root.dataset.uiTransition;
          });
        return;
      } catch {
        delete root.dataset.uiTransition;
        commit();
        return;
      }
    }

    // FLIP language animation: measure before -> flushSync mutate -> measure after -> animate!
    mutate();
    let animations: Animation[] = [];
    if (travel) {
      const end = panels.map((el) => el.getBoundingClientRect());
      card.classList.add('is-language-moving');
      animations = panels.map((el, i) => {
        const dx = start[i].left - end[i].left;
        const dy = start[i].top - end[i].top;
        if (!wide && el.classList.contains('pj-hero')) {
          const nudge = nextIsFa ? 8 : -8;
          return el.animate(
            [
              { transform: `translate3d(${dx}px,${dy}px,0)`, easing: 'ease-out' },
              {
                transform: `translateX(${nudge}px)`,
                offset: 0.34,
                easing: 'cubic-bezier(.2,.7,.3,1)',
              },
              { transform: 'translateX(0)' },
            ],
            { duration: 330, fill: 'backwards' },
          );
        }
        return el.animate(
          [
            {
              transform: `translate3d(${dx}px,${dy}px,0)`,
              opacity: el.classList.contains('pj-hero') ? 1 : 0.83,
            },
            { transform: 'translate3d(0,0,0)', opacity: 1 },
          ],
          {
            duration: lightMotion ? 380 : 565,
            easing: 'cubic-bezier(.22,.69,.28,1)',
            fill: 'backwards',
          },
        );
      });
    } else {
      animations = [
        shell.animate([{ opacity: 0.83 }, { opacity: 1 }], {
          duration: 260,
          easing: 'ease-out',
          fill: 'backwards',
        }),
      ];
    }

    layoutAnimationsRef.current = animations;
    Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      if (layoutAnimationsRef.current !== animations) return;
      layoutAnimationsRef.current = [];
      card.classList.remove('is-language-moving');
    });
  };

  const handleLanguageChange = (nextLocale: Locale) => {
    if (nextLocale === locale && !activeViewTransitionRef.current) return;
    runUiSwitch(
      'language',
      () => {
        flushSync(() => {
          setLocale(nextLocale);
          setError(null);
        });
        try {
          window.localStorage.setItem(AUTH_LANG_KEY, nextLocale);
        } catch {}
      },
      nextLocale === 'fa',
    );
  };

  const handleThemeToggle = () => {
    const nextDark = theme !== 'dark';
    runUiSwitch('theme', () => {
      document.documentElement.classList.toggle('dark', nextDark);
      flushSync(() => {
        onToggleTheme();
      });
    });
  };

  const switchMode = (nextMode: AuthMode, focusTab = false) => {
    if (mode === nextMode) {
      if (focusTab) {
        (nextMode === 'signin' ? signinTabRef.current : signupTabRef.current)?.focus();
      }
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const light = window.matchMedia('(max-width:740px), (hover:none) and (pointer:coarse)').matches;
    if (!reduced && !light && heroDepthRef.current?.animate) {
      heroDepthRef.current.animate(
        [{ scale: '1' }, { scale: '1.025', offset: 0.38 }, { scale: '1' }],
        { duration: 620, easing: 'cubic-bezier(.2,.65,.26,1)' },
      );
    }

    setMode(nextMode);
    setSignUpStep(1);
    setError(null);
    setShowSignInPass(false);
    setShowSignUpPass(false);

    if (focusTab) {
      (nextMode === 'signin' ? signinTabRef.current : signupTabRef.current)?.focus();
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
    switchMode(current === 'signin' ? 'signup' : 'signin', true);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !loginPassword) {
      setError(t.errMissingLogin);
      return;
    }

    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_ID_KEY, identifier.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_ID_KEY);
      }
    } catch {}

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
    <div className="pj-auth-root">
      {/* Header matching SignIn-SignUp-web top bar */}
      <header className="pj-theme-bar">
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
            onClick={() => handleLanguageChange('en')}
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
            onClick={() => handleLanguageChange('fa')}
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
          onClick={handleThemeToggle}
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

            {/* Original Golden Sun Day Scene */}
            <svg className="pj-theme-scene day" viewBox="0 0 240 110" preserveAspectRatio="none">
              <defs>
                <linearGradient id="pj-switch-dawn-sky" x2="0" y2="1">
                  <stop stopColor="#FFDD64" />
                  <stop offset="1" stopColor="#FFEFA9" />
                </linearGradient>
              </defs>
              <path fill="url(#pj-switch-dawn-sky)" d="M0 0h240v110H0z" />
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
      </header>

      {/* Main Card Shell (direction flips cleanly here for FLIP) */}
      <main ref={shellRef} className="pj-shell" dir={isFa ? 'rtl' : 'ltr'} lang={locale}>
        <section
          ref={cardRef}
          className="pj-card"
          data-mode={mode}
          aria-label={t.regionLabel}
        >
          {/* Column 1: Rail */}
          <div className="pj-rail">
            <div className="pj-brand" aria-label={t.brandLabel}>
              <PlanerjoLogo className="h-9 w-9 rounded-xl shadow-xs ring-1 ring-[#D9D9D9] dark:ring-[#333333]" />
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
                aria-controls="pj-signin-panel"
                aria-selected={mode === 'signin'}
                tabIndex={mode === 'signin' ? 0 : -1}
                onClick={() => switchMode('signin')}
                onPointerMove={handleTabPointerMove}
                onPointerLeave={handleTabPointerLeave}
                onKeyDown={(e) => handleTabKeyDown(e, 'signin')}
              >
                <User className="pj-tab-icon h-5 w-5" />
                <span>{t.signIn}</span>
              </button>

              <button
                ref={signupTabRef}
                type="button"
                className="pj-tab"
                role="tab"
                id="pj-signup-tab"
                aria-controls="pj-signup-panel"
                aria-selected={mode === 'signup'}
                tabIndex={mode === 'signup' ? 0 : -1}
                onClick={() => switchMode('signup')}
                onPointerMove={handleTabPointerMove}
                onPointerLeave={handleTabPointerLeave}
                onKeyDown={(e) => handleTabKeyDown(e, 'signup')}
              >
                <UserPlus className="pj-tab-icon h-5 w-5" />
                <span>{t.signUp}</span>
              </button>
            </div>
          </div>

          {/* Column 2: Overlapping Mountain Hero */}
          <div className="pj-hero">
            <div ref={heroDepthRef} className="pj-hero-depth" aria-hidden="true">
              <svg
                className="pj-landscape"
                viewBox={isWide ? '0 0 300 610' : '0 76 300 205'}
                preserveAspectRatio={isWide ? 'xMidYMid slice' : 'xMidYMin slice'}
              >
                <defs>
                  <linearGradient id="pj-sky" x2=".12" y2="1" gradientUnits="objectBoundingBox">
                    <stop className="pj-sky-stop1" />
                    <stop offset=".26" className="pj-sky-stop2" />
                    <stop offset=".60" stopColor="#1A1A1A" />
                    <stop offset="1" stopColor="#0B0B0B" />
                  </linearGradient>
                  <linearGradient id="pj-far" x2=".25" y2="1">
                    <stop stopColor="#1A1A1A" />
                    <stop offset=".85" stopColor="#434343" />
                  </linearGradient>
                  <linearGradient id="pj-middle" x2="0" y2="1">
                    <stop stopColor="#393939" />
                    <stop offset="1" stopColor="#2E2E2E" />
                  </linearGradient>
                  <linearGradient id="pj-near" x2=".1" y2="1">
                    <stop stopColor="#2C2C2C" />
                    <stop offset="1" stopColor="#181818" />
                  </linearGradient>
                  <radialGradient id="pj-glow">
                    <stop stopColor="#FFFFFF" stopOpacity=".53" />
                    <stop offset="1" stopColor="#D9D9D9" stopOpacity="0" />
                  </radialGradient>
                  <filter id="pj-blur">
                    <feGaussianBlur stdDeviation="6" />
                  </filter>
                  <filter id="pj-grain">
                    <feTurbulence baseFrequency=".67" numOctaves="3" stitchTiles="stitch" />
                  </filter>
                </defs>

                <path fill="url(#pj-sky)" d="M0 0h300v610H0z" />
                <ellipse cx="160" cy="58" rx="190" ry="95" fill="url(#pj-glow)" />
                <g fill="none" strokeLinecap="round" filter="url(#pj-blur)" opacity=".32">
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
                <path
                  fill="url(#pj-far)"
                  d="m0 146 29-7 15 4 21-9 15 4 19-15 14-6 22-18 13 4 11 10 16 6 9 11 13 1 16 12 13-16 18-8 14-2 17 5 25-7v495H0z"
                />
                <path
                  fill="#333333"
                  opacity=".49"
                  d="m0 196 26-13 13 4 28-16 29 4 33-21 23 5 26-14 27 2 15-12 22 7 25-10 14 5 19-5v311H0z"
                />
                <path
                  fill="#505050"
                  d="m0 237 26-4 22 13 34-10 18 5 26-11 24 6 24-13 34 11 25-13 31 5 36-9v393H0z"
                />
                <path
                  fill="#474747"
                  d="m0 277 23 4 32-7 32 7 22-3 26-14 15 7 22-13 28 5 17-6 24 3 24-12 35 7v355H0z"
                />
                <path
                  fill="#6B6B6B"
                  opacity=".16"
                  filter="url(#pj-blur)"
                  d="M-22 317q104-46 194-3t145 13v58H-22z"
                />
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
                  opacity=".64"
                  d="m0 492 31-8 27-12 17 4 29-13 24 8 34 6 31 18 29-4 27 11 51-2v110H0z"
                />
                <path
                  opacity=".1"
                  filter="url(#pj-grain)"
                  style={{ mixBlendMode: 'soft-light' }}
                  d="M0 0h300v610H0z"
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
                  className="pj-terms"
                  onClick={() => setActiveDialog('terms')}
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
                  className="pj-terms"
                  onClick={() => setActiveDialog('terms')}
                >
                  {t.terms}
                </button>
              </div>
            </div>
          </div>

          {/* Column 3: Simultaneously Mounted Cross-Sliding Panels */}
          <div className="pj-form-area">
            {hasPendingShare && (
              <div className="mb-3 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
                {t.pendingShare}
              </div>
            )}

            {error && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#0B0B0B]/70 bg-[#D9D9D9]/45 px-3 py-2 text-xs font-medium text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="pj-forms">
              {/* Sign In Panel */}
              <section
                ref={signinPanelRef}
                className="pj-panel pj-signin-panel"
                id="pj-signin-panel"
                role="tabpanel"
                aria-labelledby="pj-signin-tab"
                aria-hidden={mode !== 'signin'}
              >
                <p className="pj-intro">
                  <span>{t.noAccount}</span>{' '}
                  <button
                    type="button"
                    className="pj-link"
                    onClick={() => switchMode('signup', true)}
                  >
                    {t.signUpLink}
                  </button>
                </p>

                <form onSubmit={handleSignInSubmit}>
                  <div className="grid gap-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        {t.identifierLabel}
                      </label>
                      <div className="pj-input-box">
                        <input
                          type="text"
                          dir="ltr"
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={t.identifierPlaceholder}
                        />
                        <Mail className="mx-3 h-4 w-4 shrink-0" />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        {t.passwordLabel}
                      </label>
                      <div className="pj-input-box">
                        <input
                          type={showSignInPass ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={t.passwordPlaceholder}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignInPass((v) => !v)}
                          aria-label={showSignInPass ? t.hidePass : t.showPass}
                          className="flex h-full min-w-[44px] items-center justify-center text-inherit"
                        >
                          {showSignInPass ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pj-form-extra">
                    <label className="pj-remember">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <span>{t.rememberMe}</span>
                    </label>
                    <button
                      type="button"
                      className="pj-link"
                      onClick={() => setActiveDialog('forgot')}
                    >
                      {t.forgotPass}
                    </button>
                  </div>

                  <button type="submit" disabled={isSubmitting} className="pj-submit mt-4">
                    {isSubmitting ? t.signingInBtn : t.signInBtn}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={signInAsGuest}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF]/80 py-2.5 text-xs font-semibold text-[#333333] transition hover:border-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A]/80 dark:text-[#D9D9D9]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.guestBtn}</span>
                </button>

                <p className="pj-divider">{t.socialHeading}</p>
                <div className="pj-project-social" role="group" aria-label={t.socialHeading}>
                  <button
                    type="button"
                    className="pj-project-social-tile"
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
                    className="pj-project-social-tile"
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
                    className="pj-project-social-tile"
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
              </section>

              {/* Sign Up Panel */}
              <section
                ref={signupPanelRef}
                className="pj-panel"
                id="pj-signup-panel"
                role="tabpanel"
                aria-labelledby="pj-signup-tab"
                aria-hidden={mode !== 'signup'}
              >
                <p className="pj-intro">
                  <span>{t.hasAccount}</span>{' '}
                  <button
                    type="button"
                    className="pj-link"
                    onClick={() => switchMode('signin', true)}
                  >
                    {t.signInLink}
                  </button>
                </p>

                <div className="mb-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSignUpStep(1);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                      signUpStep === 1
                        ? 'border-[#333333] bg-[#0B0B0B]/8 text-[#0B0B0B] dark:border-[#D9D9D9] dark:bg-[#FFFFFF]/12 dark:text-[#FFFFFF]'
                        : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]'
                    }`}
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0B0B0B] text-[10px] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]">
                      {signUpStep > 1 ? <Check className="h-2.5 w-2.5" /> : isFa ? '۱' : '1'}
                    </span>
                    <span>{t.step1Title}</span>
                  </button>
                  <div
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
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

                <form onSubmit={handleSignUpSubmit} className="space-y-2.5">
                  {signUpStep === 1 ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'male' as const, label: t.male },
                          { id: 'female' as const, label: t.female },
                        ].map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setGender(g.id)}
                            className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                              gender === g.id
                                ? 'border-[#0B0B0B] bg-[#0B0B0B] text-[#FFFFFF] dark:border-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]'
                                : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.firstName}</label>
                          <div className="pj-input-box">
                            <input
                              type="text"
                              autoComplete="given-name"
                              value={firstName}
                              onChange={(e) => setFirstName(e.target.value)}
                              placeholder={t.firstNamePlaceholder}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.lastName}</label>
                          <div className="pj-input-box">
                            <input
                              type="text"
                              autoComplete="family-name"
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              placeholder={t.lastNamePlaceholder}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.emailLabel}</label>
                          <div className="pj-input-box">
                            <input
                              type="email"
                              dir="ltr"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@example.com"
                            />
                            <Mail className="mx-2 h-3.5 w-3.5 shrink-0" />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.phoneLabel}</label>
                          <div className="pj-input-box">
                            <input
                              type="tel"
                              inputMode="tel"
                              dir="ltr"
                              autoComplete="tel"
                              value={phone}
                              onChange={(e) => setPhone(normalizeDigits(e.target.value))}
                              placeholder="09123456789"
                            />
                            <Phone className="mx-2 h-3.5 w-3.5 shrink-0" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            {t.passwordLabel}
                          </label>
                          <div className="pj-input-box">
                            <input
                              type={showSignUpPass ? 'text' : 'password'}
                              dir="ltr"
                              autoComplete="new-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={t.passwordPlaceholderMin}
                            />
                            <button
                              type="button"
                              onClick={() => setShowSignUpPass((v) => !v)}
                              aria-label={showSignUpPass ? t.hidePass : t.showPass}
                              className="flex h-full min-w-[36px] items-center justify-center text-inherit"
                            >
                              {showSignUpPass ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">
                            {t.confirmPasswordLabel}
                          </label>
                          <div className="pj-input-box">
                            <input
                              type={showSignUpPass ? 'text' : 'password'}
                              dir="ltr"
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder={t.confirmPasswordPlaceholder}
                            />
                          </div>
                        </div>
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
                        className="pj-submit flex items-center justify-center gap-2"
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
                      <div>
                        <label className="mb-1 block text-xs font-semibold">{t.university}</label>
                        <div className="pj-input-box">
                          <input
                            type="text"
                            value={university}
                            onChange={(e) => setUniversity(e.target.value)}
                            placeholder={t.universityPlaceholder}
                          />
                          <Building2 className="mx-2.5 h-4 w-4 shrink-0" />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold">{t.major}</label>
                        <div className="pj-input-box">
                          <input
                            type="text"
                            value={major}
                            onChange={(e) => setMajor(e.target.value)}
                            placeholder={t.majorPlaceholder}
                          />
                          <BookOpen className="mx-2.5 h-4 w-4 shrink-0" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.degree}</label>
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
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.semester}</label>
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
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold">{t.studentId}</label>
                        <div className="pj-input-box">
                          <input
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={studentId}
                            onChange={(e) => setStudentId(normalizeDigits(e.target.value))}
                            placeholder="401123456"
                          />
                          <Hash className="mx-2.5 h-4 w-4 shrink-0" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-xs font-semibold">{t.avatarShade}</span>
                        <div className="flex items-center gap-2">
                          {AVATAR_COLORS.map((color) => (
                            <button
                              key={color.id}
                              type="button"
                              onClick={() => setAvatarColor(color.id)}
                              aria-label={color.label}
                              className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${color.className} text-[#FFFFFF] transition-all duration-200 ${
                                avatarColor === color.id
                                  ? 'scale-105 ring-2 ring-[#0B0B0B] ring-offset-2 dark:ring-[#FFFFFF] dark:ring-offset-[#1A1A1A]'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                            >
                              {avatarColor === color.id && <Check className="h-3.5 w-3.5" />}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setSignUpStep(1);
                          }}
                          className="flex items-center justify-center gap-1 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#333333] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]"
                        >
                          {isFa ? (
                            <ArrowRight className="h-4 w-4" />
                          ) : (
                            <ArrowLeft className="h-4 w-4" />
                          )}
                          <span>{t.prevBtn}</span>
                        </button>

                        <button type="submit" disabled={isSubmitting} className="pj-submit flex-1">
                          {isSubmitting ? t.creatingBtn : t.createBtn}
                        </button>
                      </div>
                    </>
                  )}
                </form>

                <p className="pj-divider">{t.socialHeading}</p>
                <div className="pj-project-social" role="group" aria-label={t.socialHeading}>
                  <button
                    type="button"
                    className="pj-project-social-tile"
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
                    className="pj-project-social-tile"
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
                    className="pj-project-social-tile"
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
              </section>
            </div>
          </div>
        </section>

        <footer className="pj-project-signature">
          <a
            dir="rtl"
            lang="fa"
            href="https://portfolio.nonnoqteh.workers.dev/"
            target="_blank"
            rel="noreferrer"
          >
            ن.نُقطه
          </a>
        </footer>
      </main>

      {/* Dialog Modal */}
      {activeDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0B]/60 p-4 backdrop-blur-xs"
          onClick={() => setActiveDialog(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pj-dialog-title"
          dir={isFa ? 'rtl' : 'ltr'}
        >
          <div
            className="w-full max-w-[420px] rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 text-[#0B0B0B] shadow-2xl dark:border-[#333333] dark:bg-[#2E2E2E] dark:text-[#FFFFFF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 id="pj-dialog-title" className="text-lg font-bold">
                {activeDialog === 'terms' ? t.termsTitle : t.forgotTitle}
              </h2>
              <button
                type="button"
                onClick={() => setActiveDialog(null)}
                aria-label={t.closeModalLabel}
                className="rounded-lg p-1 text-[#6B6B6B] hover:bg-[#D9D9D9]/40 dark:text-[#D9D9D9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-[#525252] dark:text-[#D9D9D9]">
              {activeDialog === 'terms' ? t.termsNote : t.forgotNote}
            </p>
            <button
              type="button"
              onClick={() => setActiveDialog(null)}
              className="rounded-lg bg-[#0B0B0B] px-4 py-2 text-sm font-semibold text-[#FFFFFF] dark:bg-[#D9D9D9] dark:text-[#0B0B0B]"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
