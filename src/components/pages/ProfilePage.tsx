import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  BookOpen,
  Mail,
  Phone,
  Hash,
  GraduationCap,
  Edit3,
  KeyRound,
  LogOut,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  BellRing,
  BellOff,
  Send,
  Download,
  Upload,
  HardDriveDownload,
  Smartphone,
  LifeBuoy,
  RefreshCw,
  Info,
  Heart,
} from 'lucide-react';
import {
  fetchLatestAndroidRelease,
  formatApkSizeMb,
  getInstalledAndroidInfo,
  isAndroidNativeApp,
  resolveAndroidDownloadUrl,
  triggerNativeApkInstall,
  type AndroidReleaseMeta,
  type ApkUpdateProgressDetail,
} from '../../utils/androidUpdate';
import { useAuth } from '../../hooks/useAuth';
import { useTimetable } from '../../hooks/useTimetable';
import { useTasks } from '../../hooks/useTasks';
import { useFocus } from '../../hooks/useFocus';
import { useWebPush } from '../../hooks/useWebPush';
import { syncResourceToServer } from '../../utils/api';
import { toEnglishDigits } from '../../utils/quickAddParser';
import releaseInfo from '../../config/releaseInfo.json';
import type { DegreeLevel, StudentGender } from '../../types/auth';
import {
  AVATAR_COLORS,
  DEGREE_OPTIONS,
  getAvatarGradient,
  resolveStudentGender,
} from '../../constants/student';
import { StudentAvatar } from '../common/StudentAvatar';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, upgradeGuestAccount, changePassword, signOut } = useAuth();
  const { courses, blocks } = useTimetable();
  const { tasks } = useTasks();
  const { exams, sessions } = useFocus();
  const webPush = useWebPush();
  const [backupStatus, setBackupStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);

  const isNativeAndroid = isAndroidNativeApp();
  const installedAndroid = getInstalledAndroidInfo();
  const [androidRelease, setAndroidRelease] = useState<AndroidReleaseMeta | null>(null);
  const [loadingRelease, setLoadingRelease] = useState(true);
  const [apkUpdateState, setApkUpdateState] = useState<ApkUpdateProgressDetail>({
    state: 'idle',
    progress: 0,
    message: '',
  });

  const refreshAndroidRelease = () => {
    setLoadingRelease(true);
    void fetchLatestAndroidRelease()
      .then((meta) => setAndroidRelease(meta))
      .finally(() => setLoadingRelease(false));
  };

  useEffect(() => {
    refreshAndroidRelease();
  }, []);

  useEffect(() => {
    const onApkEvent = (e: Event) => {
      const detail = (e as CustomEvent<ApkUpdateProgressDetail>).detail;
      if (detail) {
        setApkUpdateState(detail);
      }
    };
    window.addEventListener('planerjo-apk-update', onApkEvent);
    return () => window.removeEventListener('planerjo-apk-update', onApkEvent);
  }, []);

  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const editFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (isEditing) {
      editFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isEditing]);

  // Guest upgrade form fields
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [upgradePhone, setUpgradePhone] = useState('');
  const [upgradePassword, setUpgradePassword] = useState('');
  const [upgradeFirstName, setUpgradeFirstName] = useState('');
  const [upgradeLastName, setUpgradeLastName] = useState('');
  const [upgradeUniversity, setUpgradeUniversity] = useState(user?.university ?? '');
  const [upgradeMajor, setUpgradeMajor] = useState(user?.major ?? '');
  const [upgradeGender, setUpgradeGender] = useState<StudentGender>(user?.gender ?? 'male');

  useEffect(() => {
    setUpgradeUniversity(user?.university ?? '');
    setUpgradeMajor(user?.major ?? '');
    if (user?.gender) setUpgradeGender(user.gender);
  }, [user?.university, user?.major, user?.gender]);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Edit profile fields
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [university, setUniversity] = useState(user?.university ?? '');
  const [major, setMajor] = useState(user?.major ?? '');
  const [degree, setDegree] = useState<DegreeLevel>(user?.degree ?? 'کارشناسی');
  const [semester, setSemester] = useState<number>(user?.semester ?? 1);
  const [studentId, setStudentId] = useState(user?.studentId ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? 'indigo');
  const [gender, setGender] = useState<StudentGender | undefined>(user?.gender);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  if (!user) return null;

  const startEditing = () => {
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setPhone(user.phone);
    setUniversity(user.university);
    setMajor(user.major);
    setDegree(user.degree);
    setSemester(user.semester);
    setStudentId(user.studentId ?? '');
    setBio(user.bio ?? '');
    setAvatarColor(user.avatarColor);
    setGender(user.gender);
    setFeedback(null);
    setIsChangingPassword(false);
    setIsEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const normalizedPhone = toEnglishDigits(phone).trim();
    if (!firstName.trim() || !lastName.trim() || !university.trim() || !major.trim()) {
      setFeedback({ type: 'error', message: 'نام، نام خانوادگی، دانشگاه و رشته الزامی هستند.' });
      return;
    }
    if ((!user.isGuest || normalizedPhone) && !/^09\d{9}$/.test(normalizedPhone)) {
      setFeedback({ type: 'error', message: 'شماره موبایل باید ۱۱ رقم و با 09 شروع شود.' });
      return;
    }

    const res = await updateProfile({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: normalizedPhone,
      university: university.trim(),
      major: major.trim(),
      degree,
      semester,
      studentId: toEnglishDigits(studentId).trim(),
      avatarColor,
      gender,
      bio: bio.trim(),
    });

    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error ?? 'خطا در بروزرسانی پروفایل.' });
      return;
    }

    setIsEditing(false);
    setFeedback({ type: 'success', message: 'اطلاعات پروفایل با موفقیت ذخیره شد.' });
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 6) {
      setFeedback({ type: 'error', message: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFeedback({ type: 'error', message: 'رمز عبور جدید و تکرار آن یکسان نیستند.' });
      return;
    }

    const res = await changePassword(currentPassword, newPassword);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error ?? 'خطا در تغییر رمز عبور.' });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setIsChangingPassword(false);
    setFeedback({ type: 'success', message: 'رمز عبور با موفقیت تغییر یافت.' });
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const normalizedUpgradePhone = toEnglishDigits(upgradePhone).trim();
    if (!upgradeFirstName.trim() || !upgradeLastName.trim()) {
      setFeedback({ type: 'error', message: 'نام و نام خانوادگی الزامی است.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(upgradeEmail.trim())) {
      setFeedback({ type: 'error', message: 'لطفاً یک ایمیل معتبر وارد کنید.' });
      return;
    }
    if (!/^09\d{9}$/.test(normalizedUpgradePhone)) {
      setFeedback({ type: 'error', message: 'شماره موبایل باید ۱۱ رقم و با 09 شروع شود.' });
      return;
    }
    if (upgradePassword.length < 6) {
      setFeedback({ type: 'error', message: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    if (!upgradeUniversity.trim() || !upgradeMajor.trim()) {
      setFeedback({ type: 'error', message: 'نام دانشگاه و رشته تحصیلی الزامی است.' });
      return;
    }

    const res = await upgradeGuestAccount({
      firstName: upgradeFirstName.trim(),
      lastName: upgradeLastName.trim(),
      email: upgradeEmail.trim(),
      phone: normalizedUpgradePhone,
      password: upgradePassword,
      university: upgradeUniversity.trim(),
      major: upgradeMajor.trim(),
      degree: user.degree,
      semester: user.semester,
      avatarColor: user.avatarColor,
      gender: upgradeGender,
    });

    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error ?? 'خطا در ثبت حساب.' });
      return;
    }
    setFeedback({
      type: 'success',
      message: 'حساب دائمی شما ساخته شد و تمام داده‌های تست حفظ شدند!',
    });
  };

  return (
    <div className="space-y-5">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-[#D9D9D9] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.10] dark:text-[#D9D9D9]'
              : 'border-[#333333]/50 bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 2-Column Desktop Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Right Column (RTL): Unified Sticky Profile Card + Sign Out */}
        <section className="relative overflow-hidden rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none lg:sticky lg:top-20 lg:col-span-4">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -top-12 -left-12 h-44 w-44 rounded-full bg-gradient-to-br ${getAvatarGradient(
              isEditing ? avatarColor : user.avatarColor
            )} opacity-20 blur-2xl dark:opacity-25`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-gradient-to-tr ${getAvatarGradient(
              isEditing ? avatarColor : user.avatarColor
            )} opacity-15 blur-2xl dark:opacity-20`}
          />
          <div className="relative flex flex-col items-center text-center">
            <StudentAvatar
              firstName={isEditing ? firstName || user.firstName : user.firstName}
              lastName={isEditing ? lastName || user.lastName : user.lastName}
              gender={isEditing ? gender : user.gender}
              avatarColor={isEditing ? avatarColor : user.avatarColor}
              size="lg"
              className="ring-4 ring-white dark:ring-[#262626]"
            />
            <h2 className="mt-3 truncate text-lg font-extrabold text-[#0B0B0B] dark:text-white">
              {user.firstName} {user.lastName}
            </h2>
            <p className="mt-0.5 truncate text-xs font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
              {user.major} • {user.university}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
                <GraduationCap className="h-3 w-3" />
                {user.degree}
              </span>
              <span className="inline-flex items-center rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                ترم {user.semester}
              </span>
              {(() => {
                const g = resolveStudentGender(
                  isEditing ? firstName || user.firstName : user.firstName,
                  isEditing ? gender : user.gender
                );
                if (g === 'neutral') return null;
                return (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      g === 'female'
                        ? 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300'
                        : 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300'
                    }`}
                  >
                    {g === 'female' ? 'پروفایل دخترانه' : 'پروفایل پسرانه'}
                  </span>
                );
              })()}
            </div>
          </div>

          {user.bio && !isEditing && (
            <p className="relative mt-4 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-center text-xs leading-relaxed text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:text-[#D9D9D9]">
              {user.bio}
            </p>
          )}

          {!isEditing && (
            <div className="relative mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={startEditing}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] px-4 py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
              >
                <Edit3 className="h-4 w-4" />
                <span>ویرایش اطلاعات و آواتار</span>
              </button>
              {!user.isGuest && !user.oauthProvider && (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setIsChangingPassword((v) => !v);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-white px-4 py-2.5 text-xs font-bold text-[#333333] transition hover:border-[#D9D9D9] hover:bg-[#f4f4f4] active:scale-95 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#D9D9D9] dark:hover:bg-[#333333]"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>تغییر رمز عبور</span>
                </button>
              )}
            </div>
          )}

          {/* Integrated Sign Out inside Profile Card */}
          <div className="relative mt-4 border-t border-[#D9D9D9] pt-3.5 dark:border-white/[0.07]">
            {!confirmSignOut ? (
              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] py-2.5 text-xs font-bold text-[#1A1A1A] transition hover:bg-[#D9D9D9] active:scale-95 dark:border-[#333333] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#D9D9D9] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15"
              >
                <LogOut className="h-4 w-4" />
                <span>خروج از حساب کاربری</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] p-3 dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10">
                <span className="text-[11px] font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
                  خروج از حساب؟
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmSignOut(false)}
                    className="rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-[#333333] shadow-2xs dark:bg-[#262626] dark:text-[#D9D9D9]"
                  >
                    خیر
                  </button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:bg-[#1A1A1A] dark:hover:bg-[#D9D9D9]"
                  >
                    بله
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Left Column (RTL): Guest Upgrade / Forms + Account Details + Web Push & Backup */}
        <div className="space-y-4 lg:col-span-8">
          {/* Guest Upgrade Card */}
          {user.isGuest && (
            <form
              onSubmit={handleUpgradeSubmit}
              className="space-y-3.5 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:shadow-none"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B0B0B]/10 to-[#333333]/10 text-[#1A1A1A] dark:from-white/15 dark:to-[#D9D9D9]/10 dark:text-[#FFFFFF]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0B0B0B] dark:text-white">
                    تکمیل ثبت‌نام و ذخیره دائمی
                  </h3>
                  <p className="text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                    با ساخت حساب، تمام کلاس‌ها و کارهایی که تست کردید حفظ می‌شوند.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={upgradeFirstName}
                  onChange={(e) => setUpgradeFirstName(e.target.value)}
                  placeholder="نام"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
                <input
                  type="text"
                  value={upgradeLastName}
                  onChange={(e) => setUpgradeLastName(e.target.value)}
                  placeholder="نام خانوادگی"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="email"
                  dir="ltr"
                  value={upgradeEmail}
                  onChange={(e) => setUpgradeEmail(e.target.value)}
                  placeholder="ایمیل"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={upgradePhone}
                  onChange={(e) => setUpgradePhone(e.target.value)}
                  placeholder="09123456789"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="دانشگاه"
                  value={upgradeUniversity}
                  onChange={(e) => setUpgradeUniversity(e.target.value)}
                  placeholder="دانشگاه"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
                <input
                  type="text"
                  aria-label="رشته تحصیلی"
                  value={upgradeMajor}
                  onChange={(e) => setUpgradeMajor(e.target.value)}
                  placeholder="رشته تحصیلی"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
                />
              </div>

              <input
                type="password"
                dir="ltr"
                aria-label="رمز عبور جدید"
                value={upgradePassword}
                onChange={(e) => setUpgradePassword(e.target.value)}
                placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-xs"
              />

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'male' as const, label: 'آقا (پروفایل پسرانه)' },
                  { id: 'female' as const, label: 'خانم (پروفایل دخترانه)' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setUpgradeGender(g.id)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      upgradeGender === g.id
                        ? 'border-[#0B0B0B] bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:border-white dark:bg-white/[0.12] dark:text-[#FFFFFF]'
                        : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:text-[#D9D9D9]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-3 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
              >
                ثبت حساب دائمی و انتقال داده‌ها
              </button>
            </form>
          )}

      {/* Edit Profile Form */}
      {isEditing && (
        <form
          ref={editFormRef}
          onSubmit={handleSaveProfile}
          className="space-y-3.5 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B0B0B] dark:text-white">
              ویرایش اطلاعات دانشجویی
            </h3>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              aria-label="بستن فرم ویرایش"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#6B6B6B] dark:hover:bg-[#262626] dark:hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                نام
              </span>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                نام خانوادگی
              </span>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              شماره موبایل
            </span>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              دانشگاه
            </span>
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              رشته تحصیلی
            </span>
            <input
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                مقطع
              </span>
              <select
                value={degree}
                onChange={(e) => setDegree(e.target.value as DegreeLevel)}
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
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
                className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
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
              شماره دانشجویی
            </span>
            <input
              type="text"
              dir="ltr"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              هدف این ترم / یادداشت کوتاه
            </span>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="مثلاً: معدل بالای ۱۸ و اتمام پروژه پایانی"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
            />
          </label>

          <div>
            <span className="mb-2 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              رنگ آواتار
            </span>
            <div className="flex gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setAvatarColor(c.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${c.className} text-white transition hover:scale-105 ${
                    avatarColor === c.id ? 'ring-2 ring-[#0B0B0B] ring-offset-2 dark:ring-white dark:ring-offset-[#1A1A1A]' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {avatarColor === c.id && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
              آواتار دانشجویی (دخترانه / پسرانه)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'auto', label: 'تشخیص خودکار' },
                { id: 'male', label: 'پروفایل پسرانه' },
                { id: 'female', label: 'پروفایل دخترانه' },
              ].map((opt) => {
                const active =
                  (opt.id === 'auto' && !gender) || gender === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setGender(
                        opt.id === 'auto' ? undefined : (opt.id as StudentGender)
                      )
                    }
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      active
                        ? 'border-[#0B0B0B] bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:border-white dark:bg-white/[0.12] dark:text-[#FFFFFF]'
                        : 'border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] dark:border-white/[0.07] dark:bg-[#262626]/70 dark:text-[#D9D9D9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="flex-1 rounded-2xl border border-[#D9D9D9] py-2.5 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-white/[0.07] dark:text-[#D9D9D9] dark:hover:bg-[#262626]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
            >
              ذخیره تغییرات
            </button>
          </div>
        </form>
      )}

      {/* Change Password Form */}
      {!user.isGuest && isChangingPassword && (
        <form
          onSubmit={handlePasswordSubmit}
          className="space-y-3.5 rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B0B0B] dark:text-white">
              تغییر رمز عبور
            </h3>
            <button
              type="button"
              onClick={() => setIsChangingPassword(false)}
              aria-label="بستن فرم رمز عبور"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#6B6B6B] dark:hover:bg-[#262626] dark:hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            type="password"
            dir="ltr"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="رمز عبور فعلی"
            className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
          />
          <input
            type="password"
            dir="ltr"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="رمز عبور جدید (حداقل ۶ کاراکتر)"
            className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
          />
          <input
            type="password"
            dir="ltr"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="تکرار رمز عبور جدید"
            className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition focus:border-[#333333] focus:ring-2 focus:ring-[#0B0B0B]/12 dark:border-white/[0.07] dark:bg-[#262626]/80 dark:text-white dark:focus:border-[#D9D9D9] sm:text-sm"
          />

          <button
            type="submit"
            className="w-full rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] py-2.5 text-xs font-bold text-white dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-[0.99]"
          >
            ثبت رمز جدید
          </button>
        </form>
      )}

      {/* Account Details List */}
      <section className="divide-y divide-[#D9D9D9]/70 overflow-hidden rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:divide-white/[0.07] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/40">
          <span className="flex items-center gap-2.5 font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-[#262626] dark:text-[#FFFFFF]">
              <Mail className="h-3.5 w-3.5" />
            </span>
            ایمیل
          </span>
          <span dir="ltr" className="truncate font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
            {user.email}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/40">
          <span className="flex items-center gap-2.5 font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-[#262626] dark:text-[#FFFFFF]">
              <Phone className="h-3.5 w-3.5" />
            </span>
            شماره موبایل
          </span>
          <span dir="ltr" className="font-semibold tabular-nums text-[#0B0B0B] dark:text-[#FFFFFF]">
            {user.phone}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/40">
          <span className="flex items-center gap-2.5 font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-[#262626] dark:text-[#FFFFFF]">
              <Building2 className="h-3.5 w-3.5" />
            </span>
            دانشگاه
          </span>
          <span className="truncate font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
            {user.university}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/40">
          <span className="flex items-center gap-2.5 font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-[#262626] dark:text-[#FFFFFF]">
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            رشته تحصیلی
          </span>
          <span className="truncate font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
            {user.major}
          </span>
        </div>

        {user.studentId && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition hover:bg-[#f4f4f4] dark:hover:bg-[#262626]/40">
            <span className="flex items-center gap-2.5 font-medium text-[#6B6B6B] dark:text-[#6B6B6B]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-[#262626] dark:text-[#FFFFFF]">
                <Hash className="h-3.5 w-3.5" />
              </span>
              شماره دانشجویی
            </span>
            <span dir="ltr" className="font-semibold tabular-nums text-[#0B0B0B] dark:text-[#FFFFFF]">
              {user.studentId}
            </span>
          </div>
        )}
      </section>

      {/* Web Push Background Notifications */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              {webPush.isSubscribed ? (
                <BellRing className="h-5 w-5" />
              ) : (
                <BellOff className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                اعلان پس‌زمینه مرورگر (Web Push)
              </h3>
              <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                دریافت هشدار ۱ روز، ۱ ساعت و ۱۵ دقیقه قبل از امتحانات و برنامه‌ها حتی وقتی تب بسته است
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {webPush.isSubscribed && (
              <button
                type="button"
                disabled={webPush.loading}
                onClick={webPush.sendTest}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-xs font-bold text-[#1A1A1A] transition hover:bg-[#e5e5e5] disabled:opacity-50 dark:border-white/[0.07] dark:bg-[#262626] dark:text-[#FFFFFF]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>تست</span>
              </button>
            )}
            <button
              type="button"
              disabled={webPush.loading || !webPush.supported || webPush.isGuest}
              onClick={webPush.isSubscribed ? webPush.unsubscribe : webPush.subscribe}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50 ${
                webPush.isSubscribed
                  ? 'bg-[#333333] text-white hover:bg-[#1A1A1A] dark:bg-[#333333] dark:text-white dark:hover:bg-[#6B6B6B]'
                  : 'bg-gradient-to-l from-[#0B0B0B] to-[#333333] text-white dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] shadow-sm shadow-black/20 dark:shadow-black/40 hover:from-[#1A1A1A] hover:to-[#333333] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF]'
              }`}
            >
              {webPush.loading
                ? 'در حال انجام...'
                : webPush.isSubscribed
                ? 'غیرفعال‌سازی'
                : 'فعال‌سازی اعلان'}
            </button>
          </div>
        </div>

        {webPush.isGuest && (
          <p className="mt-2.5 text-[11px] font-medium text-[#333333] dark:text-[#D9D9D9]">
            برای دریافت اعلان پس‌زمینه وقتی تب بسته است، ابتدا حساب مهمان خود را در بخش بالا ثبت کنید.
          </p>
        )}
        {!webPush.supported && (
          <p className="mt-2.5 text-[11px] font-medium text-[#1A1A1A] dark:text-[#D9D9D9]">
            مرورگر فعلی شما از Push Notification پشتیبانی نمی‌کند.
          </p>
        )}
        {webPush.message && (
          <p className="mt-2.5 rounded-xl bg-[#f4f4f4] px-3 py-2 text-xs font-medium text-[#333333] dark:bg-[#262626]/70 dark:text-[#D9D9D9]">
            {webPush.message}
          </p>
        )}
      </section>

      {/* Personal Backup & Restore */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#333333]/10 text-[#333333] dark:bg-white/[0.12] dark:text-[#FFFFFF]">
              <HardDriveDownload className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                پشتیبان‌گیری و بازیابی اطلاعات شخصی
              </h3>
              <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                دانلود فایل بکاپ از درس‌ها، تایم‌تیبل، کارها، امتحانات و جلسات مطالعه یا بازیابی آن
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                try {
                  const uid = user?.id ?? 'guest';
                  let researchMilestones = [];
                  try {
                    const rawRes = window.localStorage.getItem(`planerjo-research-${uid}`);
                    if (rawRes) researchMilestones = JSON.parse(rawRes);
                  } catch {
                    researchMilestones = [];
                  }
                  const payload = {
                    version: 1,
                    app: 'planerjo-user',
                    exportedAt: new Date().toISOString(),
                    data: {
                      courses,
                      blocks,
                      tasks,
                      exams,
                      sessions,
                      researchMilestones,
                    },
                  };
                  const blob = new Blob([JSON.stringify(payload, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `planerjo-my-backup-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setBackupStatus({ type: 'ok', text: 'فایل بکاپ شخصی با موفقیت دانلود شد.' });
                } catch {
                  setBackupStatus({ type: 'err', text: 'خطا در ساخت فایل بکاپ.' });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-black/20 transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] dark:hover:from-[#D9D9D9] dark:hover:to-[#FFFFFF] active:scale-95"
            >
              <Download className="h-3.5 w-3.5" />
              <span>دانلود بکاپ</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-2 text-xs font-bold text-[#333333] transition hover:bg-[#ebebeb] active:scale-95 dark:border-white/[0.08] dark:bg-[#262626] dark:text-[#D9D9D9]">
              <Upload className="h-3.5 w-3.5" />
              <span>{restoringBackup ? 'در حال بازیابی...' : 'بارگذاری بکاپ'}</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                disabled={restoringBackup}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setRestoringBackup(true);
                  setBackupStatus(null);
                  try {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    if (
                      !parsed ||
                      parsed.version !== 1 ||
                      parsed.app !== 'planerjo-user' ||
                      !parsed.data
                    ) {
                      setBackupStatus({ type: 'err', text: 'فرمت فایل بکاپ معتبر نیست.' });
                      return;
                    }
                    const uid = user?.id ?? 'guest';
                    const nextCourses = Array.isArray(parsed.data.courses) ? parsed.data.courses : [];
                    const nextBlocks = Array.isArray(parsed.data.blocks) ? parsed.data.blocks : [];
                    const nextTasks = Array.isArray(parsed.data.tasks) ? parsed.data.tasks : [];
                    const nextExams = Array.isArray(parsed.data.exams) ? parsed.data.exams : [];
                    const nextSessions = Array.isArray(parsed.data.sessions) ? parsed.data.sessions : [];
                    const nextResearch = Array.isArray(parsed.data.researchMilestones)
                      ? parsed.data.researchMilestones
                      : [];

                    window.localStorage.setItem(
                      `student-planner-courses-${uid}`,
                      JSON.stringify(nextCourses)
                    );
                    window.localStorage.setItem(
                      `student-planner-blocks-${uid}`,
                      JSON.stringify(nextBlocks)
                    );
                    window.localStorage.setItem(
                      `student-planner-tasks-${uid}`,
                      JSON.stringify(nextTasks)
                    );
                    window.localStorage.setItem(
                      `student-planner-exams-${uid}`,
                      JSON.stringify(nextExams)
                    );
                    window.localStorage.setItem(
                      `student-planner-sessions-${uid}`,
                      JSON.stringify(nextSessions)
                    );
                    window.localStorage.setItem(
                      `planerjo-research-${uid}`,
                      JSON.stringify(nextResearch)
                    );

                    if (user && !user.isGuest) {
                      const syncResults = await Promise.all([
                        syncResourceToServer('courses', nextCourses),
                        syncResourceToServer('blocks', nextBlocks),
                        syncResourceToServer('tasks', nextTasks),
                        syncResourceToServer('exams', nextExams),
                        syncResourceToServer('sessions', nextSessions),
                      ]);
                      const failedSync = syncResults.find((r) => !r.ok);
                      if (failedSync) {
                        setBackupStatus({
                          type: 'err',
                          text:
                            failedSync.error ||
                            'ذخیره محلی انجام شد اما همگام‌سازی بکاپ با سرور ناموفق بود. دوباره تلاش کنید.',
                        });
                        return;
                      }
                    }

                    setBackupStatus({
                      type: 'ok',
                      text: 'بکاپ با موفقیت بازیابی شد! صفحه در حال تازه‌سازی است...',
                    });
                    window.setTimeout(() => window.location.reload(), 900);
                  } catch {
                    setBackupStatus({ type: 'err', text: 'خطا در خواندن یا بازیابی فایل بکاپ.' });
                  } finally {
                    setRestoringBackup(false);
                  }
                }}
              />
            </label>
          </div>
        </div>

        {backupStatus && (
          <p
            className={`mt-3 rounded-xl px-3 py-2 text-xs font-semibold ${
              backupStatus.type === 'ok'
                ? 'bg-[#f4f4f4] text-[#0B0B0B] dark:bg-white/[0.15] dark:text-[#D9D9D9]'
                : 'bg-[#f4f4f4] text-[#0B0B0B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF]'
            }`}
          >
            {backupStatus.text}
          </p>
        )}
      </section>

      {/* About App, Version, Direct Android Download & Credits */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <Info className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  در مورد برنامه
                </h3>
                <span className="rounded-full bg-[#0B0B0B]/[0.07] px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-[#333333] dark:bg-white/[0.1] dark:text-[#D9D9D9]">
                  نسخه {installedAndroid ? installedAndroid.versionName : releaseInfo.versionName}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#6B6B6B] dark:text-[#D9D9D9]">
                معرفی پلنرجو، اطلاعات سازنده، قدردانی و دریافت آخرین نسخه اندروید
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refreshAndroidRelease}
            disabled={loadingRelease}
            aria-label="بررسی نسخه جدید اندروید"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0B] shadow-2xs transition hover:bg-[#f4f4f4] disabled:opacity-60 dark:border-white/[0.12] dark:bg-[#262626] dark:text-[#FFFFFF] dark:hover:bg-[#333333]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRelease ? 'animate-spin' : ''}`} />
            <span>بررسی نسخه</span>
          </button>
        </div>

        {/* Project Description, Author & Special Thanks */}
        <div className="mt-4 space-y-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-4 dark:border-white/[0.07] dark:bg-[#262626]/60">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9D9D9] bg-[#141414] p-3 dark:border-white/[0.08]">
            <img
              src="/planerjo-logo-fa.svg"
              alt="لوگوی رسمی فارسی پلنرجو"
              className="h-14 w-auto rounded-xl object-contain sm:h-16"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="/planerjo-logo-fa.svg"
                download="planerjo-logo-fa.svg"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/20"
              >
                <Download className="h-3 w-3" />
                <span>SVG</span>
              </a>
              <a
                href="/planerjo-logo-fa.png"
                download="planerjo-logo-fa.png"
                className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[10px] font-bold text-[#0B0B0B] transition hover:bg-[#D9D9D9]"
              >
                <Download className="h-3 w-3" />
                <span>PNG</span>
              </a>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#1A1A1A] dark:text-[#D9D9D9]">
            <strong className="font-bold text-[#0B0B0B] dark:text-white">پلنرجو (PlanerJo)</strong>{' '}
            یک دستیار و برنامه‌ریز هوشمند ویژه دانشجویان است که مدیریت تایم‌تیبل هفتگی و تقویم شمسی، اتصال مستقیم کارها به کلاس‌ها، تایمر تمرکز پومودورو، شمارنده غیبت، شبیه‌ساز معدل، اشتراک‌گذاری یک‌کلیکی برنامه با هم‌کلاسی‌ها و ورود سریع با گوگل و گیت‌هاب را با همگام‌سازی ابری بین وب، PWA و اپلیکیشن اندروید فراهم می‌کند.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#D9D9D9] bg-white/85 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-[#1A1A1A]/80">
              <p className="text-[11px] font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                طراحی و توسعه
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0B0B0B] dark:text-white">
                <span>نوید</span>
                <span className="text-[#6B6B6B]">•</span>
                <a
                  href="https://portfolio.nonnoqteh.workers.dev/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-[#6B6B6B]/60 underline-offset-4 transition hover:opacity-80"
                >
                  ن.نُقطه
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[#D9D9D9] bg-white/85 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-[#1A1A1A]/80">
              <p className="flex items-center gap-1 text-[11px] font-semibold text-[#6B6B6B] dark:text-[#D9D9D9]">
                <Heart className="h-3 w-3 text-[#0B0B0B] dark:text-white" />
                <span>با تشکر ویژه</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#1A1A1A] dark:text-[#D9D9D9]">
                از <strong className="font-bold text-[#0B0B0B] dark:text-white">آقای ژیوار محمد زاده</strong>{' '}
                بابت همکاری ارزشمند در پیدا کردن باگ‌ها و ارائه ایده‌های کاربردی.
              </p>
            </div>
          </div>
        </div>

        {/* Version & Latest APK Download */}
        <div className="mt-3.5">
          <div className="mb-2 flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#1A1A1A] dark:text-[#D9D9D9]" />
            <span className="text-xs font-bold text-[#0B0B0B] dark:text-white">
              نسخه فعلی و دانلود آخرین نسخه اندروید
            </span>
          </div>

          {loadingRelease ? (
            <p className="text-xs text-[#6B6B6B] dark:text-[#D9D9D9]">در حال بررسی آخرین نسخه...</p>
          ) : androidRelease?.available ? (
            <div className="space-y-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 dark:border-white/[0.07] dark:bg-[#262626]/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-[#0B0B0B] dark:text-white">
                      آخرین نسخه منتشرشده: {androidRelease.versionName}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
                      {formatApkSizeMb(androidRelease.fileSize)}
                    </span>
                    {installedAndroid &&
                      androidRelease.versionCode &&
                      androidRelease.versionCode > installedAndroid.versionCode && (
                        <span className="rounded-full bg-[#0B0B0B] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0B0B0B]">
                          آپدیت جدید موجود است
                        </span>
                      )}
                    {installedAndroid &&
                      androidRelease.versionCode &&
                      androidRelease.versionCode <= installedAndroid.versionCode && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          شما به‌روز هستید
                        </span>
                      )}
                  </div>
                  {androidRelease.updatedAt && (
                    <p className="text-[10px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                      انتشار: {new Date(androidRelease.updatedAt).toLocaleDateString('fa-IR')}
                    </p>
                  )}
                </div>

                {isNativeAndroid ? (
                  <button
                    type="button"
                    disabled={apkUpdateState.state === 'downloading'}
                    onClick={() => {
                      setApkUpdateState({ state: 'downloading', progress: 0, message: '' });
                      const started = triggerNativeApkInstall(androidRelease.downloadPath);
                      if (!started) {
                        window.open(
                          resolveAndroidDownloadUrl(androidRelease.downloadPath),
                          '_blank',
                          'noopener,noreferrer'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] disabled:opacity-60 dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {apkUpdateState.state === 'downloading'
                        ? `در حال دانلود (${apkUpdateState.progress}%)`
                        : 'دانلود و نصب مستقیم'}
                    </span>
                  </button>
                ) : (
                  <a
                    href={resolveAndroidDownloadUrl(androidRelease.downloadPath)}
                    download={androidRelease.fileName || 'planerjo.apk'}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:from-[#1A1A1A] hover:to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>دانلود آخرین نسخه (.apk)</span>
                  </a>
                )}
              </div>

              {androidRelease.releaseNotes && (
                <p className="rounded-xl bg-white/80 px-3 py-2 text-[11px] leading-relaxed text-[#333333] dark:bg-[#1A1A1A]/70 dark:text-[#D9D9D9]">
                  {androidRelease.releaseNotes}
                </p>
              )}

              {apkUpdateState.state === 'downloading' && (
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#D9D9D9] dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#0B0B0B] transition-all duration-200 dark:bg-white"
                      style={{ width: `${Math.max(5, apkUpdateState.progress)}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-medium text-[#333333] dark:text-[#D9D9D9]">
                    در حال دریافت فایل نصبی از سرور... ({apkUpdateState.progress}%)
                  </p>
                </div>
              )}

              {apkUpdateState.state === 'installing' && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  فایل آماده شد؛ پنجرهٔ نصب اندروید در حال باز شدن است.
                </p>
              )}

              {apkUpdateState.state === 'permission_required' && (
                <p className="text-[11px] font-semibold text-[#0B0B0B] dark:text-[#FFFFFF]">
                  لطفاً در صفحهٔ بازشده اجازهٔ «نصب از منابع نامشخص / Install unknown apps» را برای پلنرجو فعال کنید و دوباره دکمهٔ «دانلود و نصب مستقیم» را بزنید.
                </p>
              )}

              {apkUpdateState.state === 'error' && apkUpdateState.message && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {apkUpdateState.message}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#D9D9D9] px-3.5 py-3 text-xs text-[#6B6B6B] dark:border-white/[0.08] dark:text-[#D9D9D9]">
              نسخه فعلی برنامه: <strong>{installedAndroid ? installedAndroid.versionName : releaseInfo.versionName}</strong> — هنوز فایل نصبی جدیدی روی سرور منتشر نشده است؛ به محض انتشار از پنل مدیریت، لینک دانلود و نصب مستقیم همین‌جا ظاهر می‌شود.
            </div>
          )}
        </div>

        {/* Version History & Changelog */}
        <details className="group mt-3.5 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#262626]/60">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-[#0B0B0B] dark:text-white">
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#333333] dark:text-[#D9D9D9]" />
              <span>تاریخچه نسخه‌ها و شرح تغییرات</span>
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#6B6B6B] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
              {releaseInfo.history.length} نسخه
            </span>
          </summary>

          <div className="mt-3 space-y-2.5 border-t border-[#D9D9D9] pt-3 dark:border-white/[0.08]">
            {releaseInfo.history.map((entry) => (
              <div
                key={`${entry.versionCode}-${entry.versionName}`}
                className="rounded-xl border border-[#D9D9D9]/80 bg-white/90 p-3 dark:border-white/[0.07] dark:bg-[#1A1A1A]/85"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#0B0B0B] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white dark:bg-white dark:text-[#0B0B0B]">
                      نسخه {entry.versionName}
                    </span>
                    <span className="text-[11px] font-bold text-[#0B0B0B] dark:text-white">
                      {entry.summary}
                    </span>
                  </div>
                  <span className="text-[10px] tabular-nums text-[#6B6B6B] dark:text-[#D9D9D9]">
                    {entry.date}
                  </span>
                </div>
                {Array.isArray(entry.changes) && entry.changes.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pr-4 text-[11px] leading-relaxed text-[#333333] dark:text-[#D9D9D9]">
                    {entry.changes.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </details>
      </section>

      {/* Support Section (Reserved Placeholder - Untouched) */}
      <section className="rounded-3xl border border-[#D9D9D9] bg-white/95 p-5 shadow-[0_2px_10px_-3px_rgba(11,11,11,0.06)] dark:border-white/[0.07] dark:bg-[#1A1A1A] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0B]/[0.07] text-[#0B0B0B] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
              <LifeBuoy className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  پشتیبانی سایت
                </h3>
                <span className="rounded-full bg-[#0B0B0B]/[0.07] px-2.5 py-0.5 text-[10px] font-bold text-[#333333] dark:bg-white/[0.1] dark:text-[#D9D9D9]">
                  به‌زودی
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#6B6B6B] dark:text-[#D9D9D9]">
                بخش پشتیبانی، ارسال پیام و پیگیری درخواست‌های کاربران در این قسمت قرار خواهد گرفت.
              </p>
            </div>
          </div>
        </div>
      </section>

        </div>
      </div>
    </div>
  );
};
