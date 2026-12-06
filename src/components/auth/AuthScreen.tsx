import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Phone,
  Building2,
  BookOpen,
  Hash,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import type { Theme } from '../../hooks/useTheme';
import type { DegreeLevel, StudentGender } from '../../types/auth';
import { AVATAR_COLORS, DEGREE_OPTIONS } from '../../constants/student';
import { PlanerjoLogo } from '../common/PlanerjoLogo';

interface AuthScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  hasPendingShare?: boolean;
}

type AuthMode = 'signin' | 'signup';

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

const INPUT_BASE =
  'w-full rounded-xl border border-[#D9D9D9]/90 bg-[#FFFFFF] py-2.5 text-base font-medium text-[#0B0B0B] placeholder:font-normal placeholder:text-[#6B6B6B] outline-none shadow-[inset_0_1px_2px_rgba(11,11,11,0.04)] transition-all duration-200 focus:border-[#0B0B0B] focus:ring-3 focus:ring-[#0B0B0B]/12 sm:text-sm dark:border-white/[0.08] dark:bg-[#262626]/75 dark:text-white dark:placeholder:text-[#6B6B6B] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)] dark:focus:border-white dark:focus:bg-[#262626] dark:focus:ring-3 dark:focus:ring-white/15';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  theme,
  onToggleTheme,
  hasPendingShare,
}) => {
  const { signIn, signUp, signInAsGuest } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setSignUpStep(1);
    setError(null);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !loginPassword) {
      setError('لطفاً ایمیل یا شماره موبایل و رمز عبور را وارد کنید.');
      return;
    }

    setIsSubmitting(true);
    const res = await signIn(identifier, loginPassword);
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'خطا در ورود به حساب کاربری.');
    }
  };

  const validateStep1 = (): boolean => {
    if (!firstName.trim() || !lastName.trim()) {
      setError('نام و نام خانوادگی الزامی است.');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('لطفاً یک ایمیل معتبر وارد کنید.');
      return false;
    }
    const cleanPhone = normalizeDigits(phone).trim();
    if (!/^09\d{9}$/.test(cleanPhone)) {
      setError('شماره موبایل باید ۱۱ رقم و با 09 شروع شود.');
      return false;
    }
    if (password.length < 6) {
      setError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('رمز عبور و تکرار آن یکسان نیستند.');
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
      setError('نام دانشگاه و رشته تحصیلی الزامی است.');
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
      setError(res.error ?? 'خطا در ثبت‌نام.');
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#f4f4f4] dark:bg-[#0B0B0B] flex justify-center md:items-center md:p-6">
      <div className="relative flex min-h-dvh w-full max-w-md flex-col justify-between bg-[#f4f4f4] px-5 py-6 shadow-[0_0_40px_-12px_rgba(11,11,11,0.12)] dark:bg-[#0B0B0B] sm:border-x sm:border-[#D9D9D9] dark:sm:border-white/[0.07] md:min-h-0 md:max-w-4xl md:grid md:grid-cols-2 md:gap-8 md:rounded-3xl md:border md:border-[#D9D9D9] md:bg-white/95 md:p-8 md:shadow-[0_24px_60px_-15px_rgba(11,11,11,0.12)] md:backdrop-blur-xl dark:md:border-white/[0.07] dark:md:bg-[#1A1A1A]/95 dark:md:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)]">
        {/* Desktop/Tablet Brand Showcase Column */}
        <div className="relative hidden overflow-hidden md:flex md:flex-col md:justify-between md:rounded-2xl md:border md:border-white/15 md:bg-gradient-to-l md:from-[#0B0B0B] md:via-[#1A1A1A] md:to-[#333333] md:p-7 md:text-white md:shadow-lg md:shadow-black/20 dark:shadow-black/40">
          <div className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-white/12 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 right-0 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <PlanerjoLogo className="h-12 w-12 rounded-2xl shadow-md ring-1 ring-white/25" />
              <div>
                <h2 className="text-xl font-bold tracking-tight">پلنرجو | planerjo</h2>
                <p className="mt-0.5 text-xs text-[#D9D9D9]">دستیار هوشمند برنامه‌ریزی دانشجویی</p>
              </div>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-white/95">
              تایم‌تیبل هفتگی، کارها، شمارنده غیبت، محاسبه معدل و تایمر تمرکز — همه در یک محیط پرانرژی، منظم و فارسی.
            </p>
          </div>

          <ul className="relative space-y-3 text-xs text-white/95">
            <li className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/25">
                <Check className="h-3 w-3" />
              </span>
              <span>تایم‌تیبل شنبه تا جمعه (۸ تا ۲۴) + تقویم شمسی</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/25">
                <Check className="h-3 w-3" />
              </span>
              <span>ثبت سریع هوشمند و اتصال مستقیم کار به ساعت کلاس</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/25">
                <Check className="h-3 w-3" />
              </span>
              <span>اشتراک‌گذاری یک‌کلیکی برنامه با هم‌کلاسی‌ها</span>
            </li>
          </ul>
        </div>

        {/* Form Column */}
        <div className="flex flex-1 flex-col justify-between">
        {/* Top bar */}
        <div className="flex items-center justify-between md:justify-end">
          <div className="flex items-center gap-2.5 md:hidden">
            <PlanerjoLogo className="h-10 w-10 rounded-2xl shadow-sm ring-1 ring-[#D9D9D9] dark:ring-white/10" />
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-bold text-[#0B0B0B] dark:text-white">
                  پلنرجو
                </h1>
                <span className="rounded-md border border-[#0B0B0B]/15 bg-[#0B0B0B]/[0.07] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                  planerjo
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
                برنامه‌ریز هوشمند تحصیلی
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'تغییر به دی مود' : 'تغییر به نایت مود'}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-xs font-bold text-[#333333] shadow-2xs transition-all duration-200 hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.08] dark:bg-[#262626] dark:text-[#FFFFFF] dark:hover:bg-white/[0.1]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" />
                <span className="text-[11px]">روز</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[#1A1A1A]" />
                <span className="text-[11px]">شب</span>
              </>
            )}
          </button>
        </div>

        {/* Main Auth Card */}
        <div className="my-auto py-6">
          {/* Pending Shared Schedule Notice */}
          {hasPendingShare && (
            <div className="mb-4 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-xs font-semibold text-[#0B0B0B] dark:border-[#D9D9D9]/40 dark:bg-white/[0.1] dark:text-[#D9D9D9]">
              برنامه درسی هم‌کلاسی آماده است! پس از ورود یا ثبت‌نام، با یک کلیک به تایم‌تیبل شما اضافه می‌شود.
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-2xl border border-[#D9D9D9] bg-[#ebebeb] p-1 dark:border-white/[0.07] dark:bg-[#262626]/75">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all duration-200 ${
                mode === 'signin'
                  ? 'bg-[#FFFFFF] text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-white dark:ring-white/10'
                  : 'text-[#6B6B6B] hover:text-[#1A1A1A] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
              }`}
            >
              ورود
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all duration-200 ${
                mode === 'signup'
                  ? 'bg-[#FFFFFF] text-[#0B0B0B] shadow-xs ring-1 ring-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-white dark:ring-white/10'
                  : 'text-[#6B6B6B] hover:text-[#1A1A1A] dark:text-[#6B6B6B] dark:hover:text-[#FFFFFF]'
              }`}
            >
              ثبت‌نام دانشجو
            </button>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#0B0B0B]/70 bg-[#f4f4f4] px-3.5 py-3 text-xs font-medium leading-relaxed text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/12 dark:text-[#FFFFFF]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#0B0B0B] dark:text-white">
                  خوش آمدید 👋
                </h2>
                <p className="mt-1 text-xs text-[#6B6B6B] dark:text-[#6B6B6B]">
                  برای دسترسی به تایم‌تیبل و کارها وارد حسابتان شوید.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                    ایمیل یا شماره موبایل
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                    <input
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="student@uni.ac.ir یا 0912..."
                      className={`${INPUT_BASE} pr-10 pl-3.5`}
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                    رمز عبور
                  </span>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`${INPUT_BASE} pr-10 pl-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="absolute top-1/2 left-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B6B6B] transition-colors hover:bg-[#ebebeb] hover:text-[#6B6B6B] dark:text-[#6B6B6B] dark:hover:bg-white/[0.06] dark:hover:text-[#FFFFFF]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-sm font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all duration-200 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99] disabled:opacity-60"
              >
                {isSubmitting ? 'در حال ورود...' : 'ورود به حساب'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUpSubmit} className="space-y-5">
              {/* Clickable Named Steps (UI Design Tips #53) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSignUpStep(1);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    signUpStep === 1
                      ? 'border-[#333333]/50 bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:border-[#D9D9D9]/50 dark:bg-white/[0.12] dark:text-[#FFFFFF]'
                      : 'border-[#D9D9D9] bg-white/70 text-[#6B6B6B] hover:border-[#6B6B6B] dark:border-white/[0.08] dark:bg-[#262626]/50 dark:text-[#D9D9D9]'
                  }`}
                >
                  <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#0B0B0B] text-[10px] text-white dark:bg-white dark:text-[#0B0B0B]">
                    {signUpStep > 1 ? <Check className="h-2.5 w-2.5" /> : '۱'}
                  </span>
                  <span>اطلاعات حساب</span>
                </button>
                <div
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    signUpStep === 2
                      ? 'border-[#333333]/50 bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:border-[#D9D9D9]/50 dark:bg-white/[0.12] dark:text-[#FFFFFF]'
                      : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] dark:border-white/[0.06] dark:bg-[#262626]/35 dark:text-[#6B6B6B]'
                  }`}
                >
                  <span
                    className={`flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] ${
                      signUpStep === 2
                        ? 'bg-[#0B0B0B] text-white dark:bg-white dark:text-[#0B0B0B]'
                        : 'bg-[#D9D9D9] text-[#6B6B6B] dark:bg-white/10 dark:text-[#6B6B6B]'
                    }`}
                  >
                    ۲
                  </span>
                  <span>اطلاعات تحصیلی</span>
                </div>
              </div>

              {signUpStep === 1 ? (
                <div className="space-y-4">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      جنسیت (برای آواتار اختصاصی)
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'male' as const, label: 'آقا (پروفایل پسرانه)' },
                        { id: 'female' as const, label: 'خانم (پروفایل دخترانه)' },
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGender(g.id)}
                          className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                            gender === g.id
                              ? g.id === 'female'
                                ? 'border-[#0B0B0B] bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 text-[#1A1A1A] dark:border-[#333333] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]'
                                : 'border-[#0B0B0B] bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:border-white dark:bg-white/[0.12] dark:text-[#FFFFFF]'
                              : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#6B6B6B] dark:border-white/[0.08] dark:bg-[#262626]/70 dark:text-[#D9D9D9]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                        نام
                      </span>
                      <div className="relative">
                        <User className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                        <input
                          type="text"
                          autoComplete="given-name"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="نوید"
                          className={`${INPUT_BASE} pr-9 pl-3`}
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                        نام خانوادگی
                      </span>
                      <input
                        type="text"
                        autoComplete="family-name"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="محمدی"
                        className={`${INPUT_BASE} px-3.5`}
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      ایمیل
                    </span>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                      <input
                        type="email"
                        dir="ltr"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        className={`${INPUT_BASE} pr-10 pl-3.5`}
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      شماره موبایل
                    </span>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                      <input
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(normalizeDigits(e.target.value))}
                        placeholder="09123456789"
                        className={`${INPUT_BASE} pr-10 pl-3.5`}
                      />
                    </div>
                  </label>

                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                          رمز عبور
                        </span>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            dir="ltr"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="حداقل ۶ کاراکتر"
                            className={`${INPUT_BASE} pr-3.5 pl-11`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                            className="absolute top-1/2 left-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B6B6B] transition-colors hover:bg-[#ebebeb] hover:text-[#6B6B6B] dark:text-[#6B6B6B] dark:hover:bg-white/[0.06] dark:hover:text-[#FFFFFF]"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                          تکرار رمز عبور
                        </span>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="تکرار رمز"
                          className={`${INPUT_BASE} px-3.5`}
                        />
                      </label>
                    </div>

                    {/* Live Password Guidelines (UI Design Tips #33 & #56) */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          password.length >= 6
                            ? 'text-[#1A1A1A] dark:text-[#FFFFFF]'
                            : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        حداقل ۶ کاراکتر
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          confirmPassword.length > 0 && password === confirmPassword
                            ? 'text-[#1A1A1A] dark:text-[#FFFFFF]'
                            : 'text-[#6B6B6B] dark:text-[#6B6B6B]'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        تطابق تکرار رمز
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-sm font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all duration-200 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
                  >
                    <span>ادامه: اطلاعات تحصیلی</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      نام دانشگاه / موسسه
                    </span>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                      <input
                        type="text"
                        value={university}
                        onChange={(e) => setUniversity(e.target.value)}
                        placeholder="مثلاً دانشگاه تهران"
                        className={`${INPUT_BASE} pr-10 pl-3.5`}
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      رشته تحصیلی
                    </span>
                    <div className="relative">
                      <BookOpen className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                      <input
                        type="text"
                        value={major}
                        onChange={(e) => setMajor(e.target.value)}
                        placeholder="مثلاً مهندسی کامپیوتر"
                        className={`${INPUT_BASE} pr-10 pl-3.5`}
                      />
                    </div>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                        مقطع تحصیلی
                      </span>
                      <select
                        value={degree}
                        onChange={(e) => setDegree(e.target.value as DegreeLevel)}
                        className={`${INPUT_BASE} px-3`}
                      >
                        {DEGREE_OPTIONS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                        ترم جاری
                      </span>
                      <select
                        value={semester}
                        onChange={(e) => setSemester(Number(e.target.value))}
                        className={`${INPUT_BASE} px-3`}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                          <option key={num} value={num}>
                            ترم {num}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      شماره دانشجویی (اختیاری)
                    </span>
                    <div className="relative">
                      <Hash className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B] dark:text-[#6B6B6B]" />
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={studentId}
                        onChange={(e) => setStudentId(normalizeDigits(e.target.value))}
                        placeholder="401123456"
                        className={`${INPUT_BASE} pr-10 pl-3.5`}
                      />
                    </div>
                  </label>

                  {/* Avatar Color Picker */}
                  <div>
                    <span className="mb-2 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                      رنگ پروفایل
                    </span>
                    <div className="flex items-center gap-2.5">
                      {AVATAR_COLORS.map((color) => (
                        <button
                          key={color.id}
                          type="button"
                          onClick={() => setAvatarColor(color.id)}
                          aria-label={color.label}
                          className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br ${color.className} text-white transition-all duration-200 ${
                            avatarColor === color.id
                              ? 'ring-2 ring-[#0B0B0B] ring-offset-2 dark:ring-white dark:ring-offset-[#1A1A1A] scale-105'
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
                      className="flex items-center justify-center gap-1 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-4 py-3 text-sm font-bold text-[#333333] transition-all duration-200 hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.08] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:bg-white/[0.1]"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>قبلی</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-sm font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition-all duration-200 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99] disabled:opacity-60"
                    >
                      {isSubmitting ? 'در حال ثبت‌نام...' : 'ساخت حساب و ورود'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer & Guest Demo Entry (Clear Secondary Hierarchy) */}
        <div className="space-y-3">
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#D9D9D9] dark:border-white/[0.07]" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
              یا بدون ثبت‌نام امتحان کنید
            </span>
            <div className="flex-grow border-t border-[#D9D9D9] dark:border-white/[0.07]" />
          </div>

          <button
            type="button"
            onClick={signInAsGuest}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D9D9D9]/90 bg-white/80 py-3 text-xs font-bold text-[#333333] shadow-2xs transition-all duration-200 hover:border-[#6B6B6B] hover:bg-[#f4f4f4] active:scale-[0.99] dark:border-white/10 dark:bg-[#262626]/60 dark:text-[#D9D9D9] dark:hover:border-[#6B6B6B] dark:hover:bg-[#262626]"
          >
            <Sparkles className="h-4 w-4 text-[#6B6B6B] dark:text-[#FFFFFF]" />
            <span>ورود سریع به عنوان مهمان (تست دمو)</span>
          </button>

          <p className="text-center text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
            همگام‌سازی امن با سرور و ذخیره آفلاین روی دستگاه
          </p>
        </div>
        </div>
      </div>
    </div>
  );
};
