import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Capacitor } from '@capacitor/core';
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
import { useLocale, type AppLocale } from '../../hooks/useLocale';
import type {
  DegreeLevel,
  OAuthPendingProfile,
  OAuthProvider,
  StudentGender,
  StudentUser,
} from '../../types/auth';
import { type ApiResult, apiRequest, resolveApiUrl } from '../../utils/api';
import { AVATAR_COLORS, DEGREE_OPTIONS } from '../../constants/student';
import { PlanerjoLogo } from '../common/PlanerjoLogo';
import { LanguagePill, ThemeRocker, runThemeViewTransition } from '../common/HeaderToggles';
import './auth-template.css';

interface AuthScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  hasPendingShare?: boolean;
}

type AuthMode = 'signin' | 'signup';
type DialogKind = 'terms' | 'forgot' | 'oauth-setup' | null;

type OAuthCallbackPayload =
  | { status: 'authenticated'; token: string; user: StudentUser }
  | {
      status: 'needs_completion';
      pendingToken: string;
      profile: {
        provider: OAuthProvider;
        email: string;
        firstName: string;
        lastName: string;
      };
    }
  | { status: 'error'; error: string };

const oauthTicketRequests = new Map<string, Promise<ApiResult<OAuthCallbackPayload>>>();
const REMEMBER_ID_KEY = 'planerjo-remembered-id';

const COLOR_EN: Record<string, string> = {
  indigo: 'Indigo',
  emerald: 'Emerald',
  rose: 'Rose',
  amber: 'Amber',
  sky: 'Sky',
};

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
    identifierPlaceholder: '0912... / you@email.com',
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
    avatarShade: 'رنگ پروفایل',
    prevBtn: 'قبلی',
    createBtn: 'ثبت‌نام و ورود',
    creatingBtn: 'در حال ثبت‌نام...',
    guestBtn: 'ورود سریع به عنوان مهمان (تست دمو)',
    oauthQuickLabel: 'ورود / ثبت‌نام سریع',
    oauthGoogle: 'گوگل',
    oauthGitHub: 'گیت‌هاب',
    oauthConnecting: 'در حال اتصال...',
    oauthCompleteTitle: 'تکمیل ثبت‌نام',
    oauthCompleteHero: 'حسابت تأیید شد! برای ساخت پروفایل دانشجویی، اطلاعات زیر رو کامل کن.',
    oauthVerifiedVia: 'تأیید شده با',
    oauthEmailFallback: 'ایمیل حساب گیت‌هاب عمومی نیست؛ ایمیل خود را وارد کنید.',
    oauthCancel: 'تغییر روش',
    oauthCompleteBtn: 'تکمیل ثبت‌نام و ورود',
    oauthSetupTitle: 'اتصال کلیدهای OAuth سرور',
    oauthSetupBody:
      'مسیرهای ورود واقعی با گوگل و گیت‌هاب روی سرور آماده هستند؛ فقط کافی است Client ID و Client Secret را در فایل .env پروژه قرار دهید و Callback URL زیر را در پنل ارائه‌دهنده ثبت کنید:',
    oauthSetupEnvLabel: 'متغیرهای فایل .env:',
    oauthSetupCallbackLabel: 'آدرس Callback برای پنل توسعه‌دهنده:',
    oauthErrPopup: 'ارتباط با پنجره ورود برقرار نشد.',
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
    brandLabel: 'PlanerJo',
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
    avatarShade: 'Profile Color',
    prevBtn: 'Back',
    createBtn: 'Sign Up & Enter',
    creatingBtn: 'Creating account...',
    guestBtn: 'Quick Guest Demo Access',
    oauthQuickLabel: 'Quick sign in / up',
    oauthGoogle: 'Google',
    oauthGitHub: 'GitHub',
    oauthConnecting: 'Connecting...',
    oauthCompleteTitle: 'Finish Sign Up',
    oauthCompleteHero:
      'Account verified! Complete your academic profile below to enter PlanerJo.',
    oauthVerifiedVia: 'Verified with',
    oauthEmailFallback: 'Your GitHub email is private; please enter an email.',
    oauthCancel: 'Change',
    oauthCompleteBtn: 'Finish Sign Up & Enter',
    oauthSetupTitle: 'Configure Server OAuth Keys',
    oauthSetupBody:
      'Real Google & GitHub OAuth routes are active on the server. Add your Client ID & Client Secret to .env and register the Callback URL below in your provider console:',
    oauthSetupEnvLabel: 'Required .env variables:',
    oauthSetupCallbackLabel: 'Authorized Callback URL:',
    oauthErrPopup: 'Could not complete sign-in from the OAuth window.',
    socialHeading: 'Project social media',
    socialComing: 'Link not set yet',
    telegram: 'Telegram',
    instagram: 'Instagram',
    x: 'X',
    termsTitle: 'About PlanerJo',
    termsNote:
      'PlanerJo is a student planner for weekly timetables, class-linked tasks, absence tracking, GPA calculation, and focus timers synced securely with the server.',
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

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.45c-.24 1.25-.96 2.31-2.05 3.02l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.5 0-.72-.06-1.42-.19-2.09H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.31-2.57c-.92.62-2.09.99-3.31.99-2.55 0-4.71-1.72-5.48-4.04H3.1v2.64A10 10 0 0 0 12 22z"
    />
    <path
      fill="#FBBC05"
      d="M6.52 13.95A5.98 5.98 0 0 1 6.2 12c0-.68.12-1.34.32-1.95V7.41H3.1A10 10 0 0 0 2 12c0 1.61.39 3.13 1.1 4.59l3.42-2.64z"
    />
    <path
      fill="#4285F4"
      d="M12 6.01c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.01 14.69 2 12 2a10 10 0 0 0-8.9 5.41l3.42 2.64C7.29 7.73 9.45 6.01 12 6.01z"
    />
  </svg>
);

const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 2C6.475 2 2 6.475 2 12a9.994 9.994 0 0 0 6.838 9.488c.5.087.687-.213.687-.476 0-.237-.013-1.024-.013-1.862-2.512.463-3.162-.612-3.362-1.175-.113-.287-.6-1.175-1.025-1.412-.35-.188-.85-.65-.013-.663.788-.012 1.35.725 1.538 1.025.9 1.512 2.337 1.087 2.912.825.088-.65.35-1.087.638-1.337-2.225-.25-4.55-1.113-4.55-4.938 0-1.088.387-1.987 1.025-2.688-.1-.25-.45-1.275.1-2.65 0 0 .837-.262 2.75 1.026a9.28 9.28 0 0 1 2.5-.338c.85 0 1.7.112 2.5.337 1.912-1.3 2.75-1.024 2.75-1.024.55 1.375.2 2.4.1 2.65.637.7 1.025 1.587 1.025 2.687 0 3.838-2.337 4.688-4.562 4.938.362.312.675.912.675 1.85 0 1.337-.013 2.412-.013 2.75 0 .262.188.574.688.474A10.016 10.016 0 0 0 22 12c0-5.525-4.475-10-10-10Z" />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  theme,
  onToggleTheme,
  hasPendingShare,
}) => {
  const { signIn, signUp, signInAsGuest, completeOAuthLogin, completeOAuthSignUp } = useAuth();
  const { locale, setLocale } = useLocale(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);
  const [showSignInPass, setShowSignInPass] = useState(false);
  const [showSignUpPass, setShowSignUpPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDialog, setActiveDialog] = useState<DialogKind>(null);
  const [oauthProviders, setOauthProviders] = useState<{ google: boolean; github: boolean } | null>(
    null,
  );
  const [oauthLoadingProvider, setOauthLoadingProvider] = useState<OAuthProvider | null>(null);
  const [oauthPending, setOauthPending] = useState<OAuthPendingProfile | null>(null);
  const [oauthSetupProvider, setOauthSetupProvider] = useState<OAuthProvider>('google');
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
  const oauthPopupTimerRef = useRef<number | null>(null);

  const t = COPY[locale];
  const isFa = locale === 'fa';

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const clearOAuthPopupTimer = () => {
    if (oauthPopupTimerRef.current !== null) {
      window.clearInterval(oauthPopupTimerRef.current);
      oauthPopupTimerRef.current = null;
    }
  };

  const applyOAuthResult = (payload: OAuthCallbackPayload) => {
    clearOAuthPopupTimer();
    setOauthLoadingProvider(null);
    setError(null);

    if (payload.status === 'authenticated') {
      completeOAuthLogin(payload.token, payload.user);
      return;
    }

    if (payload.status === 'needs_completion') {
      setOauthPending({
        pendingToken: payload.pendingToken,
        provider: payload.profile.provider,
        email: payload.profile.email,
        firstName: payload.profile.firstName,
        lastName: payload.profile.lastName,
      });
      setFirstName(payload.profile.firstName || '');
      setLastName(payload.profile.lastName || '');
      setEmail(payload.profile.email || '');
      setMode('signup');
      setSignUpStep(2);
      return;
    }

    setError(payload.error || t.oauthErrPopup);
  };

  const loadOAuthProviders = async (): Promise<{ google: boolean; github: boolean }> => {
    const res = await apiRequest<{ google: boolean; github: boolean }>('/api/auth/oauth/providers');
    return res.ok && res.data ? res.data : { google: false, github: false };
  };

  useEffect(() => {
    let active = true;
    loadOAuthProviders().then((data) => {
      if (active) setOauthProviders(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      let apiOrigin = window.location.origin;
      try {
        apiOrigin = new URL(resolveApiUrl('/api/health'), window.location.origin).origin;
      } catch {
        // fallback to window.location.origin
      }
      const originMatches =
        event.origin === window.location.origin ||
        event.origin === apiOrigin ||
        ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(event.origin));
      if (!originMatches) return;
      const data = event.data as { source?: string; payload?: OAuthCallbackPayload } | null;
      if (!data || data.source !== 'planerjo-oauth' || !data.payload) return;
      applyOAuthResult(data.payload);
    };

    window.addEventListener('message', onMessage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('planerjo-oauth');
        bc.onmessage = (ev: MessageEvent) => {
          const data = ev.data as { source?: string; payload?: OAuthCallbackPayload } | null;
          if (!data || data.source !== 'planerjo-oauth' || !data.payload) return;
          applyOAuthResult(data.payload);
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener('message', onMessage);
      bc?.close();
      clearOAuthPopupTimer();
    };
  }, []);

  useEffect(() => {
    let active = true;

    const consumeTicket = (ticket: string) => {
      if (!ticket) return;
      setOauthLoadingProvider((prev) => prev || 'google');

      let req = oauthTicketRequests.get(ticket);
      if (!req) {
        req = apiRequest<OAuthCallbackPayload>('/api/auth/oauth/ticket', {
          method: 'POST',
          body: JSON.stringify({ ticket }),
        });
        oauthTicketRequests.set(ticket, req);
      }

      req.then((res) => {
        if (!active) return;

        const cleanParams = new URLSearchParams(window.location.search);
        if (cleanParams.has('oauth_ticket')) {
          cleanParams.delete('oauth_ticket');
          const cleanQuery = cleanParams.toString();
          const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
        }

        if (!res.ok || !res.data) {
          setOauthLoadingProvider(null);
          setError(res.error || t.oauthErrPopup);
          return;
        }
        applyOAuthResult(res.data);
      });
    };

    const win = window as Window & {
      __planerjoPendingOAuthTicket?: string;
      __planerjoReceiveOAuthTicket?: (ticket: string) => void;
    };

    win.__planerjoReceiveOAuthTicket = (incomingTicket: string) => {
      win.__planerjoPendingOAuthTicket = undefined;
      consumeTicket(incomingTicket);
    };

    const params = new URLSearchParams(window.location.search);
    const ticket = params.get('oauth_ticket') || win.__planerjoPendingOAuthTicket;
    if (ticket) {
      win.__planerjoPendingOAuthTicket = undefined;
      consumeTicket(ticket);
    }

    return () => {
      active = false;
      delete win.__planerjoReceiveOAuthTicket;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 561px)');
    const onChange = (e: MediaQueryListEvent) => setIsWide(e.matches);
    setIsWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Close modal dialog on Escape key
  useEffect(() => {
    if (!activeDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDialog(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeDialog]);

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

  const runLanguageFlip = (mutate: () => void, nextIsFa: boolean) => {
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

    const animate = typeof shell.animate === 'function' && !switchMotion;
    const panels = animate
      ? Array.from(card.querySelectorAll<HTMLElement>(wide ? '.pj-rail, .pj-form-area, .pj-hero' : '.pj-hero'))
      : [];
    const start = panels.map((el) => el.getBoundingClientRect());
    stopLayoutAnimations();

    if (!animate) {
      mutate();
      return;
    }

    // FLIP language animation: measure before -> flushSync mutate -> measure after -> animate!
    mutate();
    const end = panels.map((el) => el.getBoundingClientRect());
    card.classList.add('is-language-moving');
    const animations = panels.map((el, i) => {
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

    layoutAnimationsRef.current = animations;
    Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      if (layoutAnimationsRef.current !== animations) return;
      layoutAnimationsRef.current = [];
      card.classList.remove('is-language-moving');
    });
  };

  const handleLanguageChange = (nextLocale: AppLocale) => {
    if (nextLocale === locale) return;
    runLanguageFlip(
      () => {
        flushSync(() => {
          setLocale(nextLocale);
          setError(null);
        });
      },
      nextLocale === 'fa',
    );
  };

  const handleThemeToggle = () => {
    runThemeViewTransition(theme !== 'dark', onToggleTheme);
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

    const cleanIdentifier = identifier.includes('@')
      ? identifier.trim()
      : normalizeDigits(identifier).trim();

    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_ID_KEY, cleanIdentifier);
      } else {
        window.localStorage.removeItem(REMEMBER_ID_KEY);
      }
    } catch {}

    setIsSubmitting(true);
    const res = await signIn(cleanIdentifier, loginPassword);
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

  const handleOAuthStart = async (provider: OAuthProvider) => {
    setError(null);
    let providersState = oauthProviders;
    if (!providersState || !providersState[provider]) {
      providersState = await loadOAuthProviders();
      setOauthProviders(providersState);
    }

    if (!providersState[provider]) {
      setOauthSetupProvider(provider);
      setActiveDialog('oauth-setup');
      return;
    }

    setOauthLoadingProvider(provider);
    clearOAuthPopupTimer();

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.update())
        .catch(() => {});
    }

    const isNativeAndroid =
      Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    const returnOrigin = isNativeAndroid
      ? 'ir.nonnoqteh.planerjo://oauth'
      : window.location.origin;

    const startRes = await apiRequest<{ url: string }>(
      `/api/auth/oauth/${provider}/start?format=json&returnOrigin=${encodeURIComponent(returnOrigin)}`,
    );

    if (!startRes.ok || !startRes.data?.url) {
      setOauthLoadingProvider(null);
      setError(startRes.error || t.oauthErrPopup);
      return;
    }

    if (isNativeAndroid) {
      const bridge = (
        window as Window & { PlanerjoNative?: { openExternal?: (url: string) => void } }
      ).PlanerjoNative;
      if (bridge?.openExternal) {
        setOauthLoadingProvider(null);
        bridge.openExternal(startRes.data.url);
        return;
      }
    }

    window.location.assign(startRes.data.url);
  };

  const cancelOAuthOnboarding = () => {
    setOauthPending(null);
    setError(null);
    setSignUpStep(1);
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (oauthPending) {
      if (!firstName.trim() || !lastName.trim()) {
        setError(t.errNameRequired);
        return;
      }
      const cleanEmail = (oauthPending.email || email).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError(t.errInvalidEmail);
        return;
      }
      const cleanPhone = normalizeDigits(phone).trim();
      if (!/^09\d{9}$/.test(cleanPhone)) {
        setError(t.errInvalidPhone);
        return;
      }
      if (!university.trim() || !major.trim()) {
        setError(t.errUniRequired);
        return;
      }

      setIsSubmitting(true);
      const res = await completeOAuthSignUp({
        pendingToken: oauthPending.pendingToken,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        university: university.trim(),
        major: major.trim(),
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
      return;
    }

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

  const renderOAuthButtons = (extraClass = 'mt-2') => {
    const items: Array<{ id: OAuthProvider; label: string; icon: React.ReactNode }> = [
      { id: 'google', label: t.oauthGoogle, icon: <GoogleIcon className="h-3.5 w-3.5 shrink-0" /> },
      { id: 'github', label: t.oauthGitHub, icon: <GitHubIcon className="h-3.5 w-3.5 shrink-0" /> },
    ];
    return (
      <div className={`grid grid-cols-2 gap-2 ${extraClass}`} aria-label={t.oauthQuickLabel}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={oauthLoadingProvider !== null}
            onClick={() => handleOAuthStart(item.id)}
            className="flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#0B0B0B] transition hover:border-[#6B6B6B] disabled:opacity-60 dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]"
          >
            {item.icon}
            <span>{oauthLoadingProvider === item.id ? t.oauthConnecting : item.label}</span>
          </button>
        ))}
      </div>
    );
  };

  const renderGenderToggle = () => (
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
  );

  const renderAcademicFields = () => (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-xs font-semibold">{t.university}</label>
          <div className="pj-input-box">
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder={t.universityPlaceholder}
            />
            <Building2 className="mx-2 h-4 w-4 shrink-0" />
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
            <BookOpen className="mx-2 h-4 w-4 shrink-0" />
          </div>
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
            <select value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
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
              aria-label={isFa ? color.label : COLOR_EN[color.id] || color.id}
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
    </>
  );

  return (
    <div className="pj-auth-root">
      {/* Header matching SignIn-SignUp-web top bar using shared LanguagePill & ThemeRocker */}
      <header className="pj-theme-bar">
        <LanguagePill
          locale={locale}
          onChange={handleLanguageChange}
          ariaLabel={t.langGroupLabel}
        />

        <ThemeRocker
          theme={theme}
          onToggle={handleThemeToggle}
          ariaLabel={theme === 'dark' ? t.nightLabel : t.dayLabel}
        />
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
                <PlanerjoLogo
                  variant="wordmark"
                  className="mx-auto mb-2.5 h-12 w-auto text-white/95"
                />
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
                <PlanerjoLogo
                  variant="wordmark"
                  className="mx-auto mb-2.5 h-12 w-auto text-white/95"
                />
                <h1>
                  {oauthPending
                    ? t.oauthCompleteTitle
                    : signUpStep === 1
                      ? t.join
                      : t.step2Hero}
                </h1>
                <p>
                  {oauthPending
                    ? t.oauthCompleteHero
                    : signUpStep === 1
                      ? t.joinText
                      : t.step2HeroText}
                </p>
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

                  <button type="submit" disabled={isSubmitting} className="pj-submit mt-3">
                    {isSubmitting ? t.signingInBtn : t.signInBtn}
                  </button>
                </form>

                {renderOAuthButtons('mt-2')}

                <button
                  type="button"
                  onClick={signInAsGuest}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF]/80 py-2 text-xs font-semibold text-[#333333] transition hover:border-[#6B6B6B] dark:border-[#333333] dark:bg-[#1A1A1A]/80 dark:text-[#D9D9D9]"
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

                {oauthPending ? (
                  <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF]/80 px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]/80">
                    <div className="flex min-w-0 items-center gap-2">
                      {oauthPending.provider === 'google' ? (
                        <GoogleIcon className="h-4 w-4 shrink-0" />
                      ) : (
                        <GitHubIcon className="h-4 w-4 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-[#0B0B0B] dark:text-[#FFFFFF]">
                          {t.oauthVerifiedVia}{' '}
                          {oauthPending.provider === 'google' ? t.oauthGoogle : t.oauthGitHub}
                        </div>
                        <div className="truncate text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                          {oauthPending.email || t.oauthEmailFallback}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={cancelOAuthOnboarding}
                      className="shrink-0 rounded-lg border border-[#D9D9D9] px-2 py-1 text-[11px] font-semibold text-[#333333] hover:border-[#6B6B6B] dark:border-[#333333] dark:text-[#D9D9D9]"
                    >
                      {t.oauthCancel}
                    </button>
                  </div>
                ) : (
                  <div className="mb-2.5 grid grid-cols-2 gap-2">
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
                )}

                <form onSubmit={handleSignUpSubmit} className="space-y-2">
                  {oauthPending ? (
                    <>
                      {renderGenderToggle()}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">{t.emailLabel}</label>
                          <div className="pj-input-box">
                            <input
                              type="email"
                              dir="ltr"
                              autoComplete="email"
                              value={email}
                              readOnly={Boolean(oauthPending.email)}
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

                      {renderAcademicFields()}

                      <button type="submit" disabled={isSubmitting} className="pj-submit mt-1">
                        {isSubmitting ? t.creatingBtn : t.oauthCompleteBtn}
                      </button>
                    </>
                  ) : signUpStep === 1 ? (
                    <>
                      {renderOAuthButtons('mt-0')}
                      {renderGenderToggle()}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                      {renderAcademicFields()}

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
                {activeDialog === 'terms'
                  ? t.termsTitle
                  : activeDialog === 'oauth-setup'
                    ? t.oauthSetupTitle
                    : t.forgotTitle}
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
            {activeDialog === 'oauth-setup' ? (
              <div className="mb-4 space-y-2.5 text-xs leading-relaxed text-[#525252] dark:text-[#D9D9D9]">
                <p className="text-sm">{t.oauthSetupBody}</p>
                <div>
                  <div className="mb-1 font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
                    {t.oauthSetupEnvLabel}
                  </div>
                  <pre
                    dir="ltr"
                    className="whitespace-pre-wrap break-all select-all rounded-lg border border-[#D9D9D9] bg-[#F5F5F5] p-2.5 text-[11px] leading-relaxed text-[#0B0B0B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]"
                  >
                    {oauthSetupProvider === 'google'
                      ? 'GOOGLE_CLIENT_ID=...\nGOOGLE_CLIENT_SECRET=...'
                      : 'GITHUB_CLIENT_ID=...\nGITHUB_CLIENT_SECRET=...'}
                  </pre>
                </div>
                <div>
                  <div className="mb-1 font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
                    {t.oauthSetupCallbackLabel}
                  </div>
                  <pre
                    dir="ltr"
                    className="whitespace-pre-wrap break-all select-all rounded-lg border border-[#D9D9D9] bg-[#F5F5F5] p-2.5 text-[11px] leading-relaxed text-[#0B0B0B] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#FFFFFF]"
                  >
                    {typeof window !== 'undefined'
                      ? `${window.location.hostname === 'localhost' && window.location.port === '5173' ? 'http://localhost:3000' : window.location.origin}/api/auth/oauth/${oauthSetupProvider}/callback`
                      : `/api/auth/oauth/${oauthSetupProvider}/callback`}
                  </pre>
                </div>
              </div>
            ) : (
              <p className="mb-4 text-sm leading-relaxed text-[#525252] dark:text-[#D9D9D9]">
                {activeDialog === 'terms' ? t.termsNote : t.forgotNote}
              </p>
            )}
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
