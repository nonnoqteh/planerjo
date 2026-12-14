import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Trash2,
  KeyRound,
  Download,
  LogOut,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  Edit3,
  Plus,
  Power,
  X,
  Crown,
  User,
  Lock,
  EyeOff,
  Sparkles,
  LayoutDashboard,
  Users,
  Megaphone,
  UserCog,
  ScrollText,
  Sun,
  Moon,
  Activity,
  Upload,
  HardDriveDownload,
  Smartphone,
  Command,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  Timer,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AdminCommandPalette } from './AdminCommandPalette';
import {
  fetchLatestAndroidRelease,
  formatApkSizeMb,
  type AndroidReleaseMeta,
} from '../../utils/androidUpdate';
import { buildCsvContent } from '../../utils/csv';
import { PlanerjoLogo } from '../common/PlanerjoLogo';
import { DonutChart } from '../common/DonutChart';
import { useTheme } from '../../hooks/useTheme';
import { getAvatarGradient, getInitials } from '../../constants/student';
import { resolveApiUrl } from '../../utils/api';
import type { StudentUser } from '../../types/auth';

const ADMIN_TOKEN_KEY = 'planerjo-admin-token';

type AdminPermission =
  | 'view_stats'
  | 'view_users'
  | 'manage_users'
  | 'delete_users'
  | 'manage_announcements'
  | 'view_logs';

const PERMISSION_META: { id: AdminPermission; label: string }[] = [
  { id: 'view_stats', label: 'مشاهده آمار سامانه' },
  { id: 'view_users', label: 'مشاهده و خروجی کاربران' },
  { id: 'manage_users', label: 'ویرایش کاربر و تغییر رمز' },
  { id: 'delete_users', label: 'حذف حساب کاربران' },
  { id: 'manage_announcements', label: 'ارسال و مدیریت اطلاعیه‌ها' },
  { id: 'view_logs', label: 'مشاهده گزارش فعالیت‌ها' },
];

interface AdminIdentity {
  id: string;
  name: string;
  username: string;
  role: 'super_admin' | 'admin';
  permissions: AdminPermission[];
}

interface SubAdminRow {
  id: string;
  name: string;
  username: string;
  role: string;
  permissions: AdminPermission[];
  isActive: boolean;
  createdAt: string;
}

interface AdminUserRow extends StudentUser {
  coursesCount: number;
  blocksCount: number;
  tasksCount: number;
  examsCount: number;
}

interface AdminOverview {
  stats: {
    usersCount: number;
    coursesCount: number;
    blocksCount: number;
    tasksTotal: number;
    tasksCompleted: number;
    examsCount: number;
    sessionsCount: number;
  };
  topUniversities: { name: string; count: number }[];
  topMajors: { name: string; count: number }[];
}

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  isActive: boolean;
  createdBy?: string;
  createdAt: string;
}

interface AuditLogItem {
  id: string;
  adminName: string;
  action: string;
  target?: string;
  createdAt: string;
}

interface UserDetailsPayload {
  user: StudentUser;
  courses: {
    id: string;
    name: string;
    professor?: string;
    units?: number;
    absences?: number;
    max_absences?: number;
    target_grade?: number;
  }[];
  tasks: {
    id: string;
    title: string;
    priority: string;
    due_date: string;
    completed: number;
  }[];
  exams: {
    id: string;
    title: string;
    exam_date: string;
    exam_time?: string;
    location?: string;
  }[];
}

type AdminTab = 'overview' | 'users' | 'announcements' | 'admins' | 'logs' | 'backup';

function getPersianToday(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
  } catch {
    return 'امروز';
  }
}

export const AdminPanel: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [token, setToken] = useState<string | null>(() =>
    window.sessionStorage.getItem(ADMIN_TOKEN_KEY)
  );
  const [adminInfo, setAdminInfo] = useState<AdminIdentity | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [subAdmins, setSubAdmins] = useState<SubAdminRow[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);

  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'with_courses' | 'with_tasks' | 'inactive'>('all');
  const [userSort, setUserSort] = useState<'newest' | 'most_active' | 'name'>('newest');
  const [userPage, setUserPage] = useState(1);
  const [logSearch, setLogSearch] = useState('');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('planerjo-admin-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [density, setDensity] = useState<'comfortable' | 'compact'>(() => {
    try {
      return window.localStorage.getItem('planerjo-admin-density') === 'compact'
        ? 'compact'
        : 'comfortable';
    } catch {
      return 'comfortable';
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [backupFileJson, setBackupFileJson] = useState<{
    exportedAt?: string;
    tables?: Record<string, unknown[]>;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [androidRelease, setAndroidRelease] = useState<AndroidReleaseMeta | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // User modals
  const [detailsTarget, setDetailsTarget] = useState<UserDetailsPayload | null>(null);
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [newUserPassword, setNewUserPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annType, setAnnType] = useState<'info' | 'warning' | 'success'>('info');

  // Sub-admin create/edit form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminPerms, setNewAdminPerms] = useState<AdminPermission[]>([
    'view_stats',
    'view_users',
  ]);
  const [editingSubAdmin, setEditingSubAdmin] = useState<SubAdminRow | null>(null);

  const hasPerm = (perm: AdminPermission) =>
    adminInfo?.role === 'super_admin' || Boolean(adminInfo?.permissions?.includes(perm));

  const hasOpenModal = Boolean(
    detailsTarget || editTarget || resetTarget || deleteTarget || editingSubAdmin,
  );

  useEffect(() => {
    setModalError(null);
  }, [editTarget?.id, resetTarget?.id, deleteTarget?.id, editingSubAdmin?.id]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (token) setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [token]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('planerjo-admin-sidebar-collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleDensity = () => {
    setDensity((prev) => {
      const next = prev === 'compact' ? 'comfortable' : 'compact';
      try {
        window.localStorage.setItem('planerjo-admin-density', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!hasOpenModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget) setDeleteTarget(null);
      else if (resetTarget) setResetTarget(null);
      else if (editingSubAdmin) setEditingSubAdmin(null);
      else if (editTarget) setEditTarget(null);
      else if (detailsTarget) setDetailsTarget(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [hasOpenModal, detailsTarget, editTarget, resetTarget, deleteTarget, editingSubAdmin]);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const fetchAllData = useCallback(async (activeToken: string) => {
    setIsLoading(true);
    try {
      const headers = { Authorization: `Bearer ${activeToken}` };
      const meRes = await fetch(resolveApiUrl('/api/admin/me'), { headers });
      if (meRes.status === 401 || meRes.status === 403) {
        window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken(null);
        setAdminInfo(null);
        return;
      }
      if (!meRes.ok) {
        setFeedback({ type: 'error', message: 'خطا در احراز هویت مدیر.' });
        return;
      }
      const meData = (await meRes.json()) as { admin?: AdminIdentity };
      const currentAdmin = meData.admin;
      if (!currentAdmin) {
        setFeedback({ type: 'error', message: 'اطلاعات مدیر نامعتبر است.' });
        return;
      }
      setAdminInfo(currentAdmin);

      const can = (p: AdminPermission) =>
        currentAdmin.role === 'super_admin' || currentAdmin.permissions.includes(p);

      if (activeTabRef.current === 'overview' && !can('view_stats')) {
        if (can('view_users')) setActiveTab('users');
        else if (can('manage_announcements')) setActiveTab('announcements');
        else if (can('view_logs')) setActiveTab('logs');
      }

      const fetchJsonIfOk = async <T,>(url: string, onSuccess: (data: T) => void) => {
        try {
          const res = await fetch(resolveApiUrl(url), { headers });
          if (!res.ok) return;
          const data = (await res.json()) as T;
          onSuccess(data);
        } catch {
          // Ignore individual non-critical widget fetch errors
        }
      };

      const requests: Promise<void>[] = [];

      if (can('view_stats')) {
        requests.push(
          fetchJsonIfOk<AdminOverview>('/api/admin/overview', (d) => {
            if (d?.stats) setOverview(d);
          })
        );
      }
      if (can('view_users')) {
        requests.push(
          fetchJsonIfOk<{ users?: AdminUserRow[] }>('/api/admin/users', (d) =>
            setUsers(d.users || [])
          )
        );
      }
      if (can('manage_announcements')) {
        requests.push(
          fetchJsonIfOk<{ announcements?: AnnouncementItem[] }>(
            '/api/admin/announcements',
            (d) => setAnnouncements(d.announcements || [])
          )
        );
      }
      if (currentAdmin.role === 'super_admin') {
        requests.push(
          fetchJsonIfOk<{ admins?: SubAdminRow[] }>('/api/admin/admins', (d) =>
            setSubAdmins(d.admins || [])
          )
        );
      }
      if (can('view_logs')) {
        requests.push(
          fetchJsonIfOk<{ logs?: AuditLogItem[] }>('/api/admin/logs', (d) =>
            setLogs(d.logs || [])
          )
        );
      }

      requests.push(
        fetchLatestAndroidRelease()
          .then((meta) => setAndroidRelease(meta))
          .catch(() => {})
      );

      await Promise.all(requests);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در دریافت اطلاعات از سرور.' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void fetchAllData(token);
    }
  }, [token, fetchAllData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.token) {
        setLoginError(json.error || 'نام کاربری یا رمز عبور نامعتبر است.');
        return;
      }
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, json.token);
      setToken(json.token);
      setPassword('');
    } catch {
      setLoginError('امکان ارتباط با سرور وجود ندارد.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken(null);
    setAdminInfo(null);
    setOverview(null);
    setUsers([]);
  };

  const handleViewDetails = async (userId: string) => {
    if (!token) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${userId}/details`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: json.error || 'خطا در دریافت جزئیات کاربر.' });
        return;
      }
      const data = (await res.json()) as UserDetailsPayload;
      setDetailsTarget(data);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editTarget) return;
    setModalError(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${editTarget.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editTarget),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const msg = json.error || 'خطا در ویرایش اطلاعات کاربر.';
        setModalError(msg);
        setFeedback({ type: 'error', message: msg });
        return;
      }
      setFeedback({ type: 'success', message: 'اطلاعات کاربر بروزرسانی شد.' });
      setEditTarget(null);
      await fetchAllData(token);
    } catch {
      const msg = 'خطا در ارتباط با سرور.';
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
    }
  };

  const handleDeleteUser = async (user: AdminUserRow) => {
    if (!token) return;
    setFeedback(null);
    setModalError(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${user.id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const msg = json.error || 'خطا در حذف کاربر.';
        setModalError(msg);
        setFeedback({ type: 'error', message: msg });
        return;
      }
      setDeleteTarget(null);
      setFeedback({
        type: 'success',
        message: `حساب ${user.firstName} ${user.lastName} حذف شد.`,
      });
      await fetchAllData(token);
    } catch {
      const msg = 'خطا در ارتباط با سرور.';
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !resetTarget) return;
    setFeedback(null);
    setModalError(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${resetTarget.id}/reset-password`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword: newUserPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = json.error || 'خطا در تغییر رمز.';
        setModalError(msg);
        setFeedback({ type: 'error', message: msg });
        return;
      }
      setFeedback({
        type: 'success',
        message: `رمز عبور ${resetTarget.firstName} ${resetTarget.lastName} بازنشانی شد.`,
      });
      setResetTarget(null);
      setNewUserPassword('');
    } catch {
      const msg = 'خطا در ارتباط با سرور.';
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFeedback(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/announcements'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: annTitle, message: annMessage, type: annType }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'خطا در ثبت اطلاعیه.' });
        return;
      }
      setAnnTitle('');
      setAnnMessage('');
      setFeedback({ type: 'success', message: 'اطلاعیه برای تمام دانشجویان منتشر شد.' });
      await fetchAllData(token);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleToggleAnnouncement = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/announcements/${id}`), {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: json.error || 'خطا در تغییر وضعیت اطلاعیه.' });
        return;
      }
      await fetchAllData(token);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/announcements/${id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: json.error || 'خطا در حذف اطلاعیه.' });
        return;
      }
      await fetchAllData(token);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleCreateSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFeedback(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/admins'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newAdminName,
          username: newAdminUsername,
          password: newAdminPassword,
          permissions: newAdminPerms,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'خطا در ایجاد ادمین.' });
        return;
      }
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminPassword('');
      setFeedback({ type: 'success', message: 'ادمین جدید با موفقیت منصوب شد.' });
      await fetchAllData(token);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleUpdateSubAdmin = async (
    adm: SubAdminRow,
    patch: { permissions?: AdminPermission[]; isActive?: boolean; newPassword?: string }
  ) => {
    if (!token) return;
    setModalError(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/admins/${adm.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const msg = json.error || 'خطا در بروزرسانی ادمین.';
        setModalError(msg);
        setFeedback({ type: 'error', message: msg });
        return;
      }
      setFeedback({ type: 'success', message: `وضعیت/دسترسی ${adm.name} بروزرسانی شد.` });
      setEditingSubAdmin(null);
      await fetchAllData(token);
    } catch {
      const msg = 'خطا در ارتباط با سرور.';
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
    }
  };

  const handleDismissSubAdmin = async (adm: SubAdminRow) => {
    if (!token) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/admins/${adm.id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ type: 'error', message: json.error || 'خطا در برکناری ادمین.' });
        return;
      }
      setFeedback({ type: 'success', message: `${adm.name} برکنار و حذف شد.` });
      await fetchAllData(token);
    } catch {
      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'نام',
      'نام خانوادگی',
      'ایمیل',
      'موبایل',
      'دانشگاه',
      'رشته',
      'مقطع',
      'ترم',
      'تعداد درس',
      'تعداد کار',
      'تاریخ عضویت',
    ];
    const rows = users.map((u) => [
      u.firstName,
      u.lastName,
      u.email,
      u.phone,
      u.university,
      u.major,
      u.degree,
      String(u.semester),
      String(u.coursesCount),
      String(u.tasksCount),
      u.createdAt,
    ]);
    const csvContent = buildCsvContent(headers, rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planerjo-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = users.filter((u) => {
      if (userFilter === 'active' && u.coursesCount + u.blocksCount + u.tasksCount === 0) {
        return false;
      }
      if (userFilter === 'with_courses' && u.coursesCount === 0) return false;
      if (userFilter === 'with_tasks' && u.tasksCount === 0) return false;
      if (userFilter === 'inactive' && u.coursesCount + u.blocksCount + u.tasksCount > 0) {
        return false;
      }
      if (!q) return true;
      return [u.firstName, u.lastName, u.email, u.phone, u.university, u.major]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (userSort === 'most_active') {
      list = [...list].sort(
        (a, b) =>
          b.coursesCount +
          b.blocksCount +
          b.tasksCount +
          b.examsCount -
          (a.coursesCount + a.blocksCount + a.tasksCount + a.examsCount)
      );
    } else if (userSort === 'name') {
      list = [...list].sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'fa')
      );
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return list;
  }, [users, search, userFilter, userSort]);

  const USERS_PER_PAGE = 25;
  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const safeUserPage = Math.min(userPage, totalUserPages);
  const paginatedUsers = useMemo(
    () =>
      filteredUsers.slice(
        (safeUserPage - 1) * USERS_PER_PAGE,
        safeUserPage * USERS_PER_PAGE
      ),
    [filteredUsers, safeUserPage]
  );

  useEffect(() => {
    setUserPage(1);
  }, [search, userFilter, userSort]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      [l.adminName, l.action, l.target || ''].join(' ').toLowerCase().includes(q)
    );
  }, [logs, logSearch]);

  const navItems: {
    id: AdminTab;
    label: string;
    emoji: string;
    icon: React.ElementType;
    badge?: number;
    visible: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'نمای کلی',
      emoji: '📊',
      icon: LayoutDashboard,
      visible: hasPerm('view_stats'),
    },
    {
      id: 'users',
      label: 'کاربران',
      emoji: '🎓',
      icon: Users,
      badge: users.length,
      visible: hasPerm('view_users'),
    },
    {
      id: 'announcements',
      label: 'اطلاعیه‌ها',
      emoji: '📢',
      icon: Megaphone,
      badge: announcements.filter((a) => a.isActive).length,
      visible: hasPerm('manage_announcements'),
    },
    {
      id: 'admins',
      label: 'مدیریت ادمین‌ها',
      emoji: '👑',
      icon: UserCog,
      badge: subAdmins.length,
      visible: adminInfo?.role === 'super_admin',
    },
    {
      id: 'logs',
      label: 'گزارش‌ها',
      emoji: '📜',
      icon: ScrollText,
      visible: hasPerm('view_logs'),
    },
    {
      id: 'backup',
      label: 'بکاپ و بازیابی',
      emoji: '💾',
      icon: HardDriveDownload,
      visible: adminInfo?.role === 'super_admin',
    },
  ];

  // ================= LOGIN SCREEN =================
  if (!token) {
    return (
      <div className="relative min-h-dvh w-full overflow-hidden bg-[#f4f4f4] dark:bg-[#0B0B0B] flex items-center justify-center p-4">
        <div className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#333333]/10 blur-3xl animate-pulse dark:bg-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-[#6B6B6B]/10 blur-3xl animate-pulse dark:bg-white/[0.06]" />

        <div className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-7 shadow-[0_24px_60px_-15px_rgba(11,11,11,0.16)] backdrop-blur-xl dark:border-[#333333] dark:bg-[#1A1A1A] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)]">
          <div className="pointer-events-none h-1.5 -mx-7 -mt-7 mb-5 rounded-t-3xl bg-gradient-to-l from-[#0B0B0B] via-[#333333] to-[#6B6B6B] dark:from-[#FFFFFF] dark:via-[#D9D9D9] dark:to-[#6B6B6B]" />

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D9D9D9]/70 pb-4 dark:border-[#333333]/80">
            <div className="flex items-center gap-3">
              <PlanerjoLogo className="animate-float h-11 w-11 rounded-2xl shadow-md shadow-[#1A1A1A]/20" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-base font-bold text-[#0B0B0B] dark:text-white">
                    پنل مدیریت پلنرجو 🛡️
                  </h1>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0B0B0B]/[0.07] px-2 py-0.5 text-[10px] font-bold text-[#1A1A1A] dark:bg-white/[0.1] dark:text-[#FFFFFF]">
                    <Sparkles className="h-2.5 w-2.5" />
                    Admin
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                  خوش آمدی مدیر! مرکز کنترل کاربران 👋
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="تغییر تم"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:border-[#333333] dark:bg-[#333333]/80 dark:text-[#FFFFFF]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-1.5 text-xs font-semibold text-[#6B6B6B] transition hover:bg-[#ebebeb] active:scale-95 dark:border-[#333333] dark:bg-[#333333]/80 dark:text-[#D9D9D9]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>بازگشت</span>
              </a>
            </div>
          </div>

          {loginError && (
            <div className="animate-fade-up mt-4 flex items-center gap-2 rounded-2xl border border-[#333333]/50 bg-[#f4f4f4] px-3.5 py-2.5 text-xs font-medium text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[#333333] dark:text-[#D9D9D9]">
                نام کاربری
              </span>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B]" />
                <input
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="user"
                  className="w-full rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] py-3 pr-10 pl-3.5 text-base text-[#0B0B0B] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition duration-200 focus:border-[#1A1A1A] focus:bg-white focus:ring-4 focus:ring-[#1A1A1A]/15 dark:border-[#333333] dark:bg-[#1A1A1A]/80 dark:text-white dark:focus:border-white dark:focus:bg-[#242424] dark:focus:ring-white/15 dark:[&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#242424] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff] sm:text-sm"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#333333] dark:text-[#D9D9D9]">
                <ShieldCheck className="h-4 w-4 text-[#1A1A1A] dark:text-[#FFFFFF]" />
                رمز عبور
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6B6B]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="password"
                  className="w-full rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] py-3 pr-10 pl-11 text-base text-[#0B0B0B] shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none transition duration-200 focus:border-[#1A1A1A] focus:bg-white focus:ring-4 focus:ring-[#1A1A1A]/15 dark:border-[#333333] dark:bg-[#1A1A1A]/80 dark:text-white dark:focus:border-white dark:focus:bg-[#242424] dark:focus:ring-white/15 dark:[&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#242424] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff] sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                  className="absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#D9D9D9]/60 hover:text-[#6B6B6B] dark:hover:bg-white/10 dark:hover:text-[#FFFFFF]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-2xl bg-gradient-to-l from-[#0B0B0B] to-[#333333] dark:from-[#FFFFFF] dark:to-[#D9D9D9] dark:text-[#0B0B0B] py-3.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {isLoggingIn ? '⏳ در حال احراز هویت...' : '🚀 ورود به پنل مدیریت'}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
            دسترسی فقط برای مدیران تاییدشده سیستم
          </p>
        </div>
      </div>
    );
  }

  // ================= MAIN ADMIN WORKSPACE =================
  const maxUniCount = Math.max(1, ...(overview?.topUniversities?.map((u) => u.count) ?? [1]));
  const maxMajorCount = Math.max(1, ...(overview?.topMajors?.map((m) => m.count) ?? [1]));
  const taskCompletionPct =
    overview?.stats && overview.stats.tasksTotal > 0
      ? Math.round((overview.stats.tasksCompleted / overview.stats.tasksTotal) * 100)
      : 0;

  return (
    <div className="min-h-dvh w-full bg-[#f1f3f6] text-[#0B0B0B] dark:bg-[#070a10] dark:text-[#FFFFFF] md:flex">
      {/* Desktop/Tablet RTL Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col justify-between border-l border-[#D9D9D9] bg-white transition-all duration-200 dark:border-[#262626] dark:bg-[#0B0B0B] ${
          sidebarCollapsed ? 'md:w-[74px] p-2.5' : 'md:w-64 lg:w-68 p-4'
        }`}
      >
        <div className="space-y-5">
          {/* Brand + Collapse */}
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} px-1`}>
            <div className="flex items-center gap-2.5">
              <PlanerjoLogo className="h-9 w-9 shrink-0 rounded-xl shadow-xs" />
              {!sidebarCollapsed && (
                <div>
                  <h1 className="text-sm font-bold tracking-tight text-[#0B0B0B] dark:text-white">
                    پلنرجو <span className="font-mono text-[10px] font-normal text-[#6B6B6B]">ADMIN</span>
                  </h1>
                  <p className="text-[11px] text-[#6B6B6B]">
                    {getPersianToday()}
                  </p>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                title="جمع کردن منو"
                aria-label="جمع کردن منو"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:hover:bg-[#1E1E1E]"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title="باز کردن منو"
              aria-label="باز کردن منو"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:hover:bg-[#1E1E1E]"
            >
              <PanelRightOpen className="h-4 w-4" />
            </button>
          )}

          {/* Admin Identity Card */}
          {adminInfo && !sidebarCollapsed && (
            <div className="rounded-2xl border border-[#D9D9D9] bg-[#f8f8f8] p-3 dark:border-[#262626] dark:bg-[#141414]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B0B0B] dark:text-white">
                  {adminInfo.role === 'super_admin' ? (
                    <Crown className="h-3.5 w-3.5 text-[#6B6B6B]" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#333333] dark:text-white" />
                  )}
                  {adminInfo.name}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D9D9D9] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0B0B0B] dark:border-[#333333] dark:bg-[#1E1E1E] dark:text-[#D9D9D9]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  آنلاین
                </span>
              </div>
              <p dir="ltr" className="mt-1 text-right font-mono text-[10px] text-[#6B6B6B]">
                @{adminInfo.username}
              </p>
            </div>
          )}

          {/* Sidebar Nav */}
          <nav className="space-y-1">
            {navItems
              .filter((n) => n.visible)
              .map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center ${
                      sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } rounded-xl py-2.5 text-xs font-semibold transition duration-150 ${
                      active
                        ? 'bg-[#0B0B0B] text-white dark:bg-white dark:text-[#0B0B0B]'
                        : 'text-[#6B6B6B] hover:bg-[#f0f0f0] hover:text-[#0B0B0B] dark:text-[#A3A3A3] dark:hover:bg-[#1A1A1A] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && typeof item.badge === 'number' && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white dark:bg-[#0B0B0B]/15 dark:text-[#0B0B0B]'
                            : 'bg-[#ebebeb] text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>
        </div>

        {/* Bottom Controls */}
        <div className="space-y-1.5 border-t border-[#D9D9D9]/70 pt-3 dark:border-[#262626]">
          <button
            type="button"
            title={theme === 'dark' ? 'حالت روز' : 'حالت شب'}
            onClick={toggleTheme}
            className={`flex w-full items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
            } rounded-xl border border-[#D9D9D9] bg-[#f8f8f8] py-2 text-xs font-semibold text-[#333333] transition hover:bg-[#ebebeb] dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9] dark:hover:bg-[#1E1E1E]`}
          >
            {!sidebarCollapsed && <span>{theme === 'dark' ? 'حالت شب' : 'حالت روز'}</span>}
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#D9D9D9]" />
            ) : (
              <Moon className="h-4 w-4 text-[#1A1A1A]" />
            )}
          </button>

          <a
            href="/"
            title="مشاهده نمای دانشجو"
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D9D9D9] py-2 text-xs font-semibold text-[#333333] transition hover:bg-[#f4f4f4] dark:border-[#262626] dark:text-[#D9D9D9] dark:hover:bg-[#1A1A1A]`}
          >
            <GraduationCap className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>نمای دانشجو</span>}
          </a>

          <button
            type="button"
            title="خروج از پنل"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#f4f4f4] py-2 text-xs font-semibold text-[#1A1A1A] transition hover:bg-[#D9D9D9] dark:bg-[#1A1A1A] dark:text-white dark:hover:bg-[#262626]"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>خروج از پنل</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="pt-safe sticky top-0 z-20 border-b border-[#D9D9D9] bg-white/85 px-4 pb-3 pt-3 backdrop-blur-xl dark:border-[#262626] dark:bg-[#0B0B0B]/85 md:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <PlanerjoLogo className="h-9 w-9 shrink-0 rounded-xl md:hidden" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="hidden text-[#6B6B6B] sm:inline">پنل مدیریت</span>
                  <span className="hidden text-[#6B6B6B] sm:inline">/</span>
                  <h2 className="truncate text-sm font-bold text-[#0B0B0B] dark:text-white">
                    {navItems.find((n) => n.id === activeTab)?.label}
                  </h2>
                </div>
                <p className="truncate text-[11px] text-[#6B6B6B] md:hidden">
                  {adminInfo?.name}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                title="جستجوی سریع (Ctrl+K)"
                className="flex items-center gap-2 rounded-xl border border-[#D9D9D9] bg-[#f8f8f8] px-2.5 py-1.5 text-xs font-medium text-[#6B6B6B] transition hover:border-[#1A1A1A]/40 hover:text-[#0B0B0B] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:border-[#444444] dark:hover:text-white"
              >
                <Command className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">جستجوی سریع</span>
                <kbd dir="ltr" className="hidden rounded border border-[#D9D9D9] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6B6B6B] dark:border-[#333333] dark:bg-[#0B0B0B] sm:inline">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={toggleDensity}
                title={density === 'compact' ? 'تراکم: فشرده' : 'تراکم: راحت'}
                aria-label="تغییر تراکم نمایش"
                className={`hidden sm:flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  density === 'compact'
                    ? 'border-[#0B0B0B] bg-[#0B0B0B] text-white dark:border-white dark:bg-white dark:text-[#0B0B0B]'
                    : 'border-[#D9D9D9] bg-white text-[#333333] hover:bg-[#f4f4f4] dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{density === 'compact' ? 'فشرده' : 'راحت'}</span>
              </button>

              <button
                type="button"
                onClick={() => void fetchAllData(token)}
                disabled={isLoading}
                className="flex items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#333333] transition hover:bg-[#f4f4f4] active:scale-95 dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9] sm:px-3"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden min-[380px]:inline">بروزرسانی</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D9D9D9] bg-white text-[#6B6B6B] dark:border-[#333333] dark:bg-[#333333] dark:text-[#FFFFFF] md:hidden"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl bg-[#f4f4f4] px-2.5 py-1.5 text-xs font-bold text-[#1A1A1A] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#FFFFFF] md:hidden"
              >
                خروج
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Nav Pills */}
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
            {navItems
              .filter((n) => n.visible)
              .map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] text-white'
                        : 'bg-[#ebebeb] text-[#6B6B6B] dark:bg-[#333333] dark:text-[#D9D9D9]'
                    }`}
                  >
                    <span>{item.emoji}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 md:p-6">
          {feedback && (
            <div
              className={`animate-fade-up flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'border-[#D9D9D9] bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#333333] dark:bg-white/[0.10] dark:text-[#D9D9D9]'
                  : 'border-[#333333]/50 bg-[#f4f4f4] text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#FFFFFF]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && overview?.stats && (
            <div key="tab-overview" className="animate-fade-up space-y-5">
              {/* Hero Welcome Banner */}
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#1A1A1A] via-[#1A1A1A] to-[#333333] p-5 text-white shadow-lg shadow-[#1A1A1A]/20">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-xs">
                      <Activity className="h-3.5 w-3.5 text-[#D9D9D9]" />
                      وضعیت سرور: آنلاین • دیتابیس SQLite فعال
                    </span>
                    <h2 className="mt-3 text-xl font-bold">
                      سلام {adminInfo?.name}! خوش آمدی 👋
                    </h2>
                    <p className="mt-1 text-xs text-[#D9D9D9]">
                      امروز {overview.stats.usersCount} دانشجو در پلنرجو عضو هستند و{' '}
                      {overview.stats.tasksTotal} کار ثبت کرده‌اند.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {hasPerm('manage_announcements') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('announcements')}
                        className="rounded-2xl bg-white px-4 py-2 text-xs font-bold text-[#1A1A1A] shadow-sm transition active:scale-95"
                      >
                        📢 ارسال اطلاعیه
                      </button>
                    )}
                    {hasPerm('view_users') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('users')}
                        className="rounded-2xl bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/25 active:scale-95"
                      >
                        🎓 لیست دانشجویان
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* 6 KPI Stat Cards */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  {
                    label: 'کل دانشجویان',
                    value: overview.stats.usersCount,
                    sub: 'ثبت‌نام‌شده',
                    icon: Users,
                  },
                  {
                    label: 'درس‌های ثبت‌شده',
                    value: overview.stats.coursesCount,
                    sub: overview.stats.usersCount > 0
                      ? `میانگین ${(overview.stats.coursesCount / overview.stats.usersCount).toFixed(1)}/کاربر`
                      : '—',
                    icon: BookOpen,
                  },
                  {
                    label: 'بلاک‌های تایم‌تیبل',
                    value: overview.stats.blocksCount,
                    sub: 'برنامه هفتگی',
                    icon: Calendar,
                  },
                  {
                    label: 'کل کارها',
                    value: overview.stats.tasksTotal,
                    sub: `${taskCompletionPct}% تکمیل‌شده`,
                    icon: CheckSquare,
                  },
                  {
                    label: 'امتحانات',
                    value: overview.stats.examsCount,
                    sub: 'ثبت‌شده',
                    icon: FileText,
                  },
                  {
                    label: 'جلسات پومودورو',
                    value: overview.stats.sessionsCount,
                    sub: 'جلسه مطالعه',
                    icon: Timer,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-[#D9D9D9] bg-white p-4 transition duration-150 hover:border-[#1A1A1A]/40 dark:border-[#262626] dark:bg-[#121212] dark:hover:border-[#444444]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#6B6B6B]">
                          {item.label}
                        </span>
                        <Icon className="h-4 w-4 text-[#6B6B6B]" />
                      </div>
                      <p className="mt-2.5 font-mono text-2xl font-bold tabular-nums text-[#0B0B0B] dark:text-white">
                        {item.value.toLocaleString('fa-IR')}
                      </p>
                      <p className="mt-1 text-[10px] text-[#6B6B6B]">
                        {item.sub}
                      </p>
                    </div>
                  );
                })}
              </section>

              {/* Charts & Rankings Grid */}
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Task Completion Donut */}
                <DonutChart
                  title="✅ وضعیت انجام کارهای دانشجویان"
                  centerValue={`${taskCompletionPct}%`}
                  centerLabel="تکمیل‌شده"
                  segments={[
                    {
                      label: 'انجام‌شده',
                      value: overview.stats.tasksCompleted,
                      color: '#333333',
                      dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]',
                    },
                    {
                      label: 'در انتظار انجام',
                      value: Math.max(
                        0,
                        overview.stats.tasksTotal - overview.stats.tasksCompleted
                      ),
                      color: '#1A1A1A',
                      dotClass: 'bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]',
                    },
                  ]}
                  emptyText="هنوز کاری ثبت نشده است"
                />

                {/* Top Universities with Progress Bars */}
                <div className="rounded-3xl border border-[#D9D9D9] bg-white p-4 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]">
                  <h3 className="mb-3 text-sm font-bold text-[#0B0B0B] dark:text-white">
                    🏛️ دانشگاه‌های برتر
                  </h3>
                  {(overview.topUniversities ?? []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6B6B6B]">داده‌ای نیست</p>
                  ) : (
                    <div className="space-y-3">
                      {(overview.topUniversities ?? []).map((u) => (
                        <div key={u.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[#333333] dark:text-[#D9D9D9]">
                              {u.name}
                            </span>
                            <span className="font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
                              {u.count} نفر
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#ebebeb] dark:bg-[#333333]">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-[#0B0B0B] to-[#6B6B6B] dark:from-white dark:to-[#D9D9D9] transition-all duration-500"
                              style={{ width: `${Math.round((u.count / maxUniCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Top Majors with Progress Bars */}
                <div className="rounded-3xl border border-[#D9D9D9] bg-white p-4 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]">
                  <h3 className="mb-3 text-sm font-bold text-[#0B0B0B] dark:text-white">
                    🎯 رشته‌های پرتکرار
                  </h3>
                  {(overview.topMajors ?? []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6B6B6B]">داده‌ای نیست</p>
                  ) : (
                    <div className="space-y-3">
                      {(overview.topMajors ?? []).map((m) => (
                        <div key={m.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[#333333] dark:text-[#D9D9D9]">
                              {m.name}
                            </span>
                            <span className="font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
                              {m.count} نفر
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#ebebeb] dark:bg-[#333333]">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-[#0B0B0B] to-[#6B6B6B] dark:from-[#FFFFFF] dark:to-[#D9D9D9] transition-all duration-500"
                              style={{ width: `${Math.round((m.count / maxMajorCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: USERS */}
          {activeTab === 'users' && (
            <section
              key="tab-users"
              className="animate-fade-up rounded-3xl border border-[#D9D9D9] bg-white p-4 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]"
            >
              <div className="mb-4 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                      کاربران ثبت‌نام‌شده ({filteredUsers.length})
                    </h2>
                    <p className="text-[11px] text-[#6B6B6B]">
                      مشاهده پرونده، ویرایش اطلاعات، بازنشانی رمز و خروجی CSV
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-64">
                      <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#6B6B6B]" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="جستجوی نام، ایمیل، دانشگاه..."
                        className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-2 pr-9 pl-3 text-base outline-none focus:border-[#1A1A1A] dark:border-[#262626] dark:bg-[#141414] dark:text-white dark:focus:border-[#555555] sm:text-xs"
                      />
                    </div>

                    <select
                      value={userSort}
                      onChange={(e) => setUserSort(e.target.value as 'newest' | 'most_active' | 'name')}
                      aria-label="مرتب‌سازی کاربران"
                      className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-2.5 py-2 text-xs font-semibold text-[#333333] outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9]"
                    >
                      <option value="newest">جدیدترین</option>
                      <option value="most_active">بیشترین فعالیت</option>
                      <option value="name">نام (الفبا)</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={users.length === 0}
                      className="flex items-center gap-1.5 rounded-xl bg-[#0B0B0B] px-3 py-2 text-xs font-bold text-white transition active:scale-95 disabled:opacity-40 dark:bg-white dark:text-[#0B0B0B]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>خروجی CSV</span>
                    </button>
                  </div>
                </div>

                {/* Quick Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'همه' },
                      { id: 'active', label: 'دارای فعالیت' },
                      { id: 'with_courses', label: 'دارای درس' },
                      { id: 'with_tasks', label: 'دارای کار' },
                      { id: 'inactive', label: 'بدون فعالیت' },
                    ] as const
                  ).map((pill) => {
                    const active = userFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setUserFilter(pill.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-[#0B0B0B] bg-[#0B0B0B] text-white dark:border-white dark:bg-white dark:text-[#0B0B0B]'
                            : 'border-[#D9D9D9] bg-[#f8f8f8] text-[#6B6B6B] hover:text-[#0B0B0B] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:text-white'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="py-12 text-center">
                  <span className="text-3xl">📭</span>
                  <p className="mt-2 text-xs font-semibold text-[#6B6B6B] dark:text-[#6B6B6B]">
                    کاربری یافت نشد.
                  </p>
                  {search.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="mt-3 rounded-xl bg-[#0B0B0B]/[0.07] px-3 py-1.5 text-[11px] font-bold text-[#0B0B0B] transition hover:bg-[#0B0B0B]/[0.1] dark:bg-white/[0.12] dark:text-[#FFFFFF]"
                    >
                      پاک کردن جستجو
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="max-h-[65vh] overflow-auto rounded-2xl border border-[#D9D9D9]/80 dark:border-[#262626]">
                    <table className="w-full min-w-[760px] text-right text-xs">
                      <thead className="sticky top-0 z-10 bg-[#f8f8f8] dark:bg-[#161616]">
                        <tr className="border-b border-[#D9D9D9]/80 text-[11px] text-[#6B6B6B] dark:border-[#262626]">
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} pr-3 font-semibold`}>دانشجو</th>
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} font-semibold`}>ایمیل / موبایل</th>
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} font-semibold`}>دانشگاه و رشته</th>
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} font-semibold`}>فعالیت</th>
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} font-semibold`}>عضویت</th>
                          <th className={`${density === 'compact' ? 'py-2' : 'py-2.5'} pl-3 text-left font-semibold`}>عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D9D9D9]/60 dark:divide-[#262626]">
                        {paginatedUsers.map((u) => (
                          <tr
                            key={u.id}
                            className="transition hover:bg-[#f4f4f4] dark:hover:bg-[#1A1A1A]/60"
                          >
                            <td className={`${density === 'compact' ? 'py-2' : 'py-3'} pr-3`}>
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`flex ${density === 'compact' ? 'h-7 w-7 text-[10px]' : 'h-9 w-9 text-[11px]'} shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${getAvatarGradient(
                                    u.avatarColor
                                  )} font-bold text-white shadow-2xs`}
                                >
                                  {getInitials(u.firstName, u.lastName)}
                                </div>
                                <div>
                                  <p className="font-bold text-[#0B0B0B] dark:text-white">
                                    {u.firstName} {u.lastName}
                                  </p>
                                  <span className="text-[10px] text-[#6B6B6B] tabular-nums">
                                    {u.degree} • ترم {u.semester}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className={density === 'compact' ? 'py-2' : 'py-3'}>
                              <span dir="ltr" className="block font-medium text-[#333333] dark:text-[#D9D9D9]">
                                {u.email}
                              </span>
                              <span dir="ltr" className="font-mono text-[11px] text-[#6B6B6B]">
                                {u.phone}
                              </span>
                            </td>
                            <td className={density === 'compact' ? 'py-2' : 'py-3'}>
                              <span className="block font-semibold text-[#1A1A1A] dark:text-[#D9D9D9]">
                                {u.university}
                              </span>
                              <span className="text-[11px] text-[#6B6B6B]">{u.major}</span>
                            </td>
                            <td className={density === 'compact' ? 'py-2' : 'py-3'}>
                              <div className="flex flex-wrap gap-1 font-mono text-[10px] font-semibold tabular-nums">
                                <span className="rounded-md bg-[#ebebeb] px-1.5 py-0.5 dark:bg-[#262626]" title="درس‌ها">
                                  درس {u.coursesCount}
                                </span>
                                <span className="rounded-md bg-[#ebebeb] px-1.5 py-0.5 dark:bg-[#262626]" title="بلاک‌ها">
                                  بلاک {u.blocksCount}
                                </span>
                                <span className="rounded-md bg-[#ebebeb] px-1.5 py-0.5 dark:bg-[#262626]" title="کارها">
                                  کار {u.tasksCount}
                                </span>
                              </div>
                            </td>
                            <td className={`${density === 'compact' ? 'py-2' : 'py-3'} text-[11px] tabular-nums text-[#6B6B6B]`}>
                              {new Date(u.createdAt).toLocaleDateString('fa-IR')}
                            </td>
                            <td className={`${density === 'compact' ? 'py-2' : 'py-3'} pl-3 text-left`}>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleViewDetails(u.id)}
                                title="جزئیات دانشجو"
                                aria-label="جزئیات دانشجو"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9D9D9] bg-white text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:border-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {hasPerm('manage_users') && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditTarget(u)}
                                    title="ویرایش کاربر"
                                    aria-label="ویرایش کاربر"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9D9D9] bg-white text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:border-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setResetTarget(u);
                                      setNewUserPassword('');
                                    }}
                                    title="بازنشانی رمز عبور"
                                    aria-label="بازنشانی رمز عبور"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9D9D9] bg-white text-[#6B6B6B] transition hover:bg-[#ebebeb] dark:border-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]"
                                  >
                                    <KeyRound className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {hasPerm('delete_users') && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(u)}
                                  title="حذف کاربر"
                                  aria-label="حذف کاربر"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#333333]/50 bg-[#f4f4f4] text-[#1A1A1A] transition hover:bg-[#D9D9D9] dark:border-[#6B6B6B] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10 dark:text-[#D9D9D9]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalUserPages > 1 && (
                  <div className="flex items-center justify-between border-t border-[#D9D9D9]/70 pt-3 text-xs dark:border-[#262626]">
                    <span className="font-mono text-[11px] tabular-nums text-[#6B6B6B]">
                      صفحه {safeUserPage} از {totalUserPages} • مجموع {filteredUsers.length} کاربر
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeUserPage <= 1}
                        onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D9D9D9] bg-white px-2.5 py-1 text-xs font-semibold text-[#333333] transition hover:bg-[#f4f4f4] disabled:opacity-40 dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9]"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        <span>قبلی</span>
                      </button>
                      <button
                        type="button"
                        disabled={safeUserPage >= totalUserPages}
                        onClick={() => setUserPage((p) => Math.min(totalUserPages, p + 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D9D9D9] bg-white px-2.5 py-1 text-xs font-semibold text-[#333333] transition hover:bg-[#f4f4f4] disabled:opacity-40 dark:border-[#262626] dark:bg-[#141414] dark:text-[#D9D9D9]"
                      >
                        <span>بعدی</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              )}
            </section>
          )}

          {/* TAB 3: ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <div
              key="tab-announcements"
              className="animate-fade-up grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start"
            >
              <form
                onSubmit={handleCreateAnnouncement}
                className="space-y-3 rounded-3xl border border-[#D9D9D9] bg-white p-5 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  📢 ارسال اطلاعیه سراسری برای دانشجویان
                </h2>
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="عنوان اطلاعیه (مثلاً بروزرسانی جدید پلنرجو)"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:focus:bg-[#242424] sm:text-xs"
                />
                <textarea
                  rows={3}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="متن پیام که در بالای اپلیکیشن به دانشجویان نمایش داده می‌شود..."
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:focus:bg-[#242424] sm:text-xs"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={annType}
                    onChange={(e) => setAnnType(e.target.value as 'info' | 'warning' | 'success')}
                    className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base font-semibold outline-none dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
                  >
                    <option value="info">اطلاع‌رسانی (آبی)</option>
                    <option value="success">خبر خوب (سبز)</option>
                    <option value="warning">هشدار مهم (نارنجی)</option>
                  </select>
                  <button
                    type="submit"
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                    <span>انتشار اطلاعیه</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5 rounded-3xl border border-[#D9D9D9] bg-white p-5 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]">
                <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  اطلاعیه‌های ثبت‌شده ({announcements.length})
                </h2>
                {announcements.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B6B6B]">
                    اطلاعیه‌ای ثبت نشده است.
                  </p>
                ) : (
                  announcements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0B0B0B] dark:text-white">
                          {a.title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleAnnouncement(a.id)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              a.isActive
                                ? 'bg-[#ebebeb] text-[#0B0B0B] dark:bg-white/[0.20] dark:text-[#D9D9D9]'
                                : 'bg-[#D9D9D9] text-[#6B6B6B] dark:bg-[#333333] dark:text-[#6B6B6B]'
                            }`}
                          >
                            {a.isActive ? 'فعال' : 'غیرفعال'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAnnouncement(a.id)}
                            aria-label="حذف اطلاعیه"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#333333] transition hover:bg-[#f4f4f4] dark:hover:bg-[#0B0B0B] dark:bg-[#FFFFFF]/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-[#6B6B6B] dark:text-[#D9D9D9]">{a.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SUB-ADMINS MANAGEMENT (SUPER ADMIN ONLY) */}
          {activeTab === 'admins' && adminInfo?.role === 'super_admin' && (
            <div
              key="tab-admins"
              className="animate-fade-up grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start"
            >
              <form
                onSubmit={handleCreateSubAdmin}
                className="space-y-3 rounded-3xl border border-[#D9D9D9] bg-white p-5 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]"
              >
                <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  👑 انتصاب ادمین جدید
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="نام مدیر (مثلاً علی رضایی)"
                    className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:focus:bg-[#242424] sm:text-xs"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={newAdminUsername}
                    onChange={(e) => setNewAdminUsername(e.target.value)}
                    placeholder="username"
                    className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:focus:bg-[#242424] sm:text-xs"
                  />
                </div>
                <input
                  type="password"
                  dir="ltr"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                  className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:focus:bg-[#242424] sm:text-xs"
                />

                <div>
                  <p className="mb-2 text-xs font-bold text-[#333333] dark:text-[#D9D9D9]">
                    سطح دسترسی‌ها:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {PERMISSION_META.map((p) => {
                      const checked = newAdminPerms.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]/40"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setNewAdminPerms((prev) =>
                                checked ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                            className="h-4 w-4 accent-[#1A1A1A]"
                          />
                          <span>{p.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>افزودن ادمین</span>
                </button>
              </form>

              <div className="space-y-2.5 rounded-3xl border border-[#D9D9D9] bg-white p-5 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]">
                <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  ادمین‌های منصوب‌شده ({subAdmins.length})
                </h2>
                {subAdmins.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B6B6B]">
                    هنوز ادمین فرعی اضافه نکرده‌اید.
                  </p>
                ) : (
                  subAdmins.map((adm) => (
                    <div
                      key={adm.id}
                      className="space-y-2 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-3.5 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#0B0B0B] dark:text-white">
                            {adm.name}
                          </span>
                          <span dir="ltr" className="mr-2 text-[11px] text-[#6B6B6B]">
                            @{adm.username}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateSubAdmin(adm, { isActive: !adm.isActive })
                            }
                            title={adm.isActive ? 'تعلیق ادمین' : 'فعال‌سازی ادمین'}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                              adm.isActive
                                ? 'bg-[#ebebeb] text-[#0B0B0B] dark:bg-white/[0.20] dark:text-[#D9D9D9]'
                                : 'bg-[#D9D9D9]/65 text-[#333333] dark:bg-[#333333]/15 dark:text-[#FFFFFF]'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {adm.isActive ? 'فعال' : 'معلق'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubAdmin(adm)}
                            title="ویرایش دسترسی‌ها"
                            className="rounded-lg border border-[#D9D9D9] bg-white p-1.5 text-[#6B6B6B] dark:border-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDismissSubAdmin(adm)}
                            title="برکناری و حذف ادمین"
                            className="rounded-lg bg-[#f4f4f4] p-1.5 text-[#1A1A1A] hover:bg-[#D9D9D9] dark:bg-[#0B0B0B] dark:bg-[#FFFFFF]/15 dark:text-[#D9D9D9]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {adm.permissions.map((p) => (
                          <span
                            key={p}
                            className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-[#6B6B6B] ring-1 ring-[#D9D9D9] dark:bg-[#333333] dark:text-[#D9D9D9] dark:ring-[#6B6B6B]/50"
                          >
                            {PERMISSION_META.find((m) => m.id === p)?.label ?? p}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: AUDIT LOGS */}
          {activeTab === 'logs' && (
            <section
              key="tab-logs"
              className="animate-fade-up rounded-3xl border border-[#D9D9D9] bg-white p-4 shadow-2xs dark:border-[#262626] dark:bg-[#121212]"
            >
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                  گزارش فعالیت مدیران ({filteredLogs.length})
                </h2>
                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6B6B]" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="جستجو در گزارش‌ها..."
                    className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] py-1.5 pr-8 pl-3 text-xs outline-none focus:border-[#1A1A1A] dark:border-[#262626] dark:bg-[#1A1A1A] dark:text-white"
                  />
                </div>
              </div>
              {filteredLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B6B6B]">
                  موردی یافت نشد.
                </p>
              ) : (
                <div className="divide-y divide-[#D9D9D9]/70 text-xs dark:divide-[#262626]">
                  {filteredLogs.map((l) => (
                    <div
                      key={l.id}
                      className={`flex items-center justify-between gap-2 ${
                        density === 'compact' ? 'py-1.5' : 'py-2.5'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
                          {l.adminName}
                        </span>{' '}
                        <span className="text-[#333333] dark:text-[#D9D9D9]">{l.action}</span>
                        {l.target && (
                          <span className="mr-1 font-semibold text-[#0B0B0B] dark:text-white">
                            ({l.target})
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#6B6B6B]">
                        {new Date(l.createdAt).toLocaleString('fa-IR')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ================= TAB: BACKUP & RESTORE ================= */}
          {activeTab === 'backup' && adminInfo?.role === 'super_admin' && (
            <section className="space-y-4 rounded-3xl border border-[#D9D9D9] bg-white p-5 shadow-2xs dark:border-[#333333] dark:bg-[#1A1A1A]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D9D9]/70 pb-4 dark:border-[#333333]">
                <div>
                  <h2 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                    پشتیبان‌گیری و بازیابی کل دیتابیس سرور
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6B6B] dark:text-[#6B6B6B]">
                    خروجی کامل تمام کاربران، درس‌ها، برنامه‌ها، کارها، امتحانات و تنظیمات در یک فایل JSON
                  </p>
                </div>

                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={async () => {
                    if (!token) return;
                    setBackupBusy(true);
                    try {
                      const res = await fetch(resolveApiUrl('/api/admin/backup'), {
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setFeedback({ type: 'error', message: data?.error || 'خطا در تهیه بکاپ.' });
                        return;
                      }
                      const blob = new Blob([JSON.stringify(data, null, 2)], {
                        type: 'application/json',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `planerjo-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setFeedback({
                        type: 'success',
                        message: `بکاپ کامل (${data?.tables?.users?.length ?? 0} کاربر) با موفقیت دانلود شد.`,
                      });
                    } catch {
                      setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور برای دانلود بکاپ.' });
                    } finally {
                      setBackupBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#153a52] disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>{backupBusy ? 'در حال تهیه...' : 'دانلود بکاپ کامل سرور'}</span>
                </button>
              </div>

              <div className="space-y-3 rounded-2xl border border-dashed border-[#6B6B6B]/50 bg-[#f4f4f4] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1A1A1A] dark:text-[#FFFFFF]">
                      بارگذاری و بازیابی فایل بکاپ
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#6B6B6B]">
                      فایل JSON بکاپ قبلی را انتخاب کنید تا محتوای آن را ببینید و بازیابی کنید.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9D9D9] bg-white px-3.5 py-2 text-xs font-bold text-[#333333] shadow-2xs transition hover:bg-[#f4f4f4] dark:border-[#333333] dark:bg-[#333333] dark:text-[#D9D9D9]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>انتخاب فایل بکاپ (.json)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const parsed = JSON.parse(await file.text());
                          if (!parsed || parsed.version !== 1 || !parsed.tables) {
                            setFeedback({ type: 'error', message: 'فایل انتخاب‌شده معتبر نیست.' });
                            return;
                          }
                          setBackupFileJson(parsed);
                        } catch {
                          setFeedback({ type: 'error', message: 'خطا در خواندن فایل JSON.' });
                        }
                      }}
                    />
                  </label>
                </div>

                {backupFileJson?.tables && (
                  <div className="space-y-3 rounded-2xl border border-[#D9D9D9] bg-white p-3.5 dark:border-[#333333] dark:bg-[#1A1A1A]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1A1A1A] dark:text-white">
                        پیش‌نمایش فایل بکاپ
                      </span>
                      {backupFileJson.exportedAt && (
                        <span className="text-[11px] text-[#6B6B6B]">
                          تاریخ بکاپ: {new Date(backupFileJson.exportedAt).toLocaleString('fa-IR')}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
                      <div className="rounded-xl bg-[#f4f4f4] p-2 dark:bg-[#1A1A1A]">
                        <p className="font-bold text-[#0B0B0B] dark:text-white">
                          {backupFileJson.tables.users?.length ?? 0}
                        </p>
                        <p className="text-[10px] text-[#6B6B6B]">کاربر</p>
                      </div>
                      <div className="rounded-xl bg-[#f4f4f4] p-2 dark:bg-[#1A1A1A]">
                        <p className="font-bold text-[#0B0B0B] dark:text-white">
                          {backupFileJson.tables.courses?.length ?? 0}
                        </p>
                        <p className="text-[10px] text-[#6B6B6B]">درس</p>
                      </div>
                      <div className="rounded-xl bg-[#f4f4f4] p-2 dark:bg-[#1A1A1A]">
                        <p className="font-bold text-[#0B0B0B] dark:text-white">
                          {backupFileJson.tables.tasks?.length ?? 0}
                        </p>
                        <p className="text-[10px] text-[#6B6B6B]">کار</p>
                      </div>
                      <div className="rounded-xl bg-[#f4f4f4] p-2 dark:bg-[#1A1A1A]">
                        <p className="font-bold text-[#0B0B0B] dark:text-white">
                          {backupFileJson.tables.timetable_blocks?.length ?? 0}
                        </p>
                        <p className="text-[10px] text-[#6B6B6B]">بلوک تایم‌تیبل</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={async () => {
                          if (!token || !backupFileJson) return;
                          setBackupBusy(true);
                          try {
                            const res = await fetch(resolveApiUrl('/api/admin/restore'), {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ backup: backupFileJson, mode: 'merge' }),
                            });
                            const data = await res.json();
                            if (!res.ok) {
                              setFeedback({ type: 'error', message: data?.error || 'خطا در ادغام بکاپ.' });
                              return;
                            }
                            setFeedback({
                              type: 'success',
                              message: `بکاپ با موفقیت ادغام شد (${data?.restored?.users ?? 0} کاربر جدید بازیابی شد).`,
                            });
                            setBackupFileJson(null);
                            await fetchAllData(token);
                          } catch {
                            setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
                          } finally {
                            setBackupBusy(false);
                          }
                        }}
                        className="flex-1 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1A1A1A] dark:hover:bg-[#D9D9D9] disabled:opacity-50"
                      >
                        ادغام با دیتابیس فعلی (امن، بدون حذف داده‌ها)
                      </button>
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={async () => {
                          if (!token || !backupFileJson) return;
                          if (!window.confirm('تمام داده‌های فعلی دیتابیس با این فایل جایگزین می‌شوند. مطمئن هستید؟')) {
                            return;
                          }
                          setBackupBusy(true);
                          try {
                            const res = await fetch(resolveApiUrl('/api/admin/restore'), {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${token}`,
                              },
                              body: JSON.stringify({ backup: backupFileJson, mode: 'replace' }),
                            });
                            const data = await res.json();
                            if (!res.ok) {
                              setFeedback({ type: 'error', message: data?.error || 'خطا در جایگزینی بکاپ.' });
                              return;
                            }
                            setFeedback({
                              type: 'success',
                              message: `کل دیتابیس با موفقیت از بکاپ بازیابی شد (${data?.restored?.users ?? 0} کاربر).`,
                            });
                            setBackupFileJson(null);
                            await fetchAllData(token);
                          } catch {
                            setFeedback({ type: 'error', message: 'خطا در ارتباط با سرور.' });
                          } finally {
                            setBackupBusy(false);
                          }
                        }}
                        className="rounded-xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2 text-xs font-bold text-[#0B0B0B] transition hover:bg-[#D9D9D9] disabled:opacity-50 dark:border-[#6B6B6B] dark:bg-white/10 dark:text-[#FFFFFF]"
                      >
                        جایگزینی کامل
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Android APK Release Status (GitHub Releases) */}
              <div className="space-y-3 rounded-2xl border border-[#D9D9D9] bg-[#f4f4f4] p-4 dark:border-[#333333] dark:bg-[#1A1A1A]/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4.5 w-4.5 text-[#0B0B0B] dark:text-white" />
                    <div>
                      <p className="text-xs font-bold text-[#0B0B0B] dark:text-white">
                        انتشار نسخه جدید اپلیکیشن اندروید (GitHub Releases)
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B6B6B] dark:text-[#D9D9D9]">
                        اپلیکیشن اندروید آخرین نسخه و فایل APK را به‌طور خودکار از GitHub Releases دریافت می‌کند.
                      </p>
                    </div>
                  </div>
                  {androidRelease?.available ? (
                    <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B0B0B] dark:bg-[#262626] dark:text-white">
                      آخرین نسخه: v{androidRelease.versionName} (کد {androidRelease.versionCode}) •{' '}
                      {formatApkSizeMb(androidRelease.fileSize)}
                    </span>
                  ) : (
                    <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B6B6B] dark:bg-[#262626] dark:text-[#D9D9D9]">
                      هنوز ریلیزی در GitHub منتشر نشده است
                    </span>
                  )}
                </div>

                {androidRelease?.releaseNotes && (
                  <p className="rounded-xl border border-[#D9D9D9] bg-white px-3 py-2 text-[11px] leading-6 text-[#333333] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-[#D9D9D9]">
                    {androidRelease.releaseNotes}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://github.com/nonnoqteh/planerjo/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0B0B0B] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#1A1A1A] dark:bg-[#FFFFFF] dark:text-[#0B0B0B]"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>مدیریت انتشارها در GitHub Releases</span>
                  </a>
                  {androidRelease?.available && androidRelease.downloadPath && (
                    <a
                      href={androidRelease.downloadPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-[#D9D9D9] bg-white px-4 py-2.5 text-xs font-bold text-[#0B0B0B] transition hover:bg-[#ebebeb] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white dark:hover:bg-[#262626]"
                    >
                      <Download className="h-4 w-4" />
                      <span>دانلود APK فعلی</span>
                    </a>
                  )}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* USER DETAILS MODAL */}
      {detailsTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`پرونده ${detailsTarget.user.firstName} ${detailsTarget.user.lastName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailsTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="animate-modal-pop max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#D9D9D9]/70 pb-3 dark:border-[#333333]">
              <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
                🎓 پرونده {detailsTarget.user.firstName} {detailsTarget.user.lastName}
              </h3>
              <button
                type="button"
                onClick={() => setDetailsTarget(null)}
                aria-label="بستن"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6B6B] transition hover:bg-[#ebebeb] hover:text-[#333333] dark:hover:bg-[#333333] dark:hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-xs">
              <p className="text-[#6B6B6B] dark:text-[#D9D9D9]">
                {detailsTarget.user.university} • {detailsTarget.user.major} • ترم{' '}
                {detailsTarget.user.semester}
              </p>

              <div>
                <p className="mb-1 font-bold">درس‌ها ({detailsTarget.courses.length}):</p>
                <div className="flex flex-wrap gap-1.5">
                  {detailsTarget.courses.map((c) => (
                    <span
                      key={c.id}
                      className="rounded-lg bg-[#ebebeb] px-2 py-1 text-[11px] dark:bg-[#333333]"
                    >
                      {c.name} (غیبت: {c.absences ?? 0}/{c.max_absences ?? 3})
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1 font-bold">آخرین کارها ({detailsTarget.tasks.length}):</p>
                <ul className="space-y-1">
                  {detailsTarget.tasks.slice(0, 8).map((t) => (
                    <li
                      key={t.id}
                      className="flex justify-between rounded-lg bg-[#f4f4f4] px-2.5 py-1.5 dark:bg-[#1A1A1A]/40"
                    >
                      <span className={t.completed ? 'line-through text-[#6B6B6B]' : ''}>
                        {t.title}
                      </span>
                      <span className="text-[#6B6B6B]">{t.due_date}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ویرایش اطلاعات ${editTarget.firstName} ${editTarget.lastName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleSaveUserEdit}
            className="animate-modal-pop w-full max-w-md space-y-3 rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl"
          >
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              ✏️ ویرایش اطلاعات {editTarget.firstName} {editTarget.lastName}
            </h3>
            {modalError && (
              <p className="rounded-xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-white/[0.1] dark:text-white">
                {modalError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editTarget.firstName}
                onChange={(e) => setEditTarget({ ...editTarget, firstName: e.target.value })}
                placeholder="نام"
                className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
              />
              <input
                type="text"
                value={editTarget.lastName}
                onChange={(e) => setEditTarget({ ...editTarget, lastName: e.target.value })}
                placeholder="نام خانوادگی"
                className="rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
              />
            </div>
            <input
              type="text"
              value={editTarget.university}
              onChange={(e) => setEditTarget({ ...editTarget, university: e.target.value })}
              placeholder="دانشگاه"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
            />
            <input
              type="text"
              value={editTarget.major}
              onChange={(e) => setEditTarget({ ...editTarget, major: e.target.value })}
              placeholder="رشته"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
            />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="flex-1 rounded-xl border border-[#D9D9D9] py-2.5 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-[#333333] dark:text-[#D9D9D9]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                ذخیره تغییرات
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT SUB-ADMIN PERMISSIONS MODAL */}
      {editingSubAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`دسترسی‌های ${editingSubAdmin.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingSubAdmin(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="animate-modal-pop w-full max-w-sm space-y-3 rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              🔑 دسترسی‌های {editingSubAdmin.name}
            </h3>
            {modalError && (
              <p className="rounded-xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-white/[0.1] dark:text-white">
                {modalError}
              </p>
            )}
            <div className="space-y-1.5">
              {PERMISSION_META.map((p) => {
                const checked = editingSubAdmin.permissions.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2 text-xs dark:border-[#333333] dark:bg-[#1A1A1A]/40"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setEditingSubAdmin({
                          ...editingSubAdmin,
                          permissions: checked
                            ? editingSubAdmin.permissions.filter((x) => x !== p.id)
                            : [...editingSubAdmin.permissions, p.id],
                        })
                      }
                      className="h-4 w-4 accent-[#1A1A1A]"
                    />
                    <span>{p.label}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingSubAdmin(null)}
                className="flex-1 rounded-xl border border-[#D9D9D9] py-2.5 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-[#333333] dark:text-[#D9D9D9]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateSubAdmin(editingSubAdmin, {
                    permissions: editingSubAdmin.permissions,
                  })
                }
                className="flex-1 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                ذخیره دسترسی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`بازنشانی رمز عبور ${resetTarget.firstName} ${resetTarget.lastName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleResetPassword}
            className="animate-modal-pop w-full max-w-sm space-y-3 rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl"
          >
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              🔐 بازنشانی رمز عبور {resetTarget.firstName} {resetTarget.lastName}
            </h3>
            {modalError && (
              <p className="rounded-xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-white/[0.1] dark:text-white">
                {modalError}
              </p>
            )}
            <input
              type="password"
              dir="ltr"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="رمز عبور جدید (حداقل ۶ کاراکتر)"
              className="w-full rounded-xl border border-[#D9D9D9] bg-[#f4f4f4] px-3 py-2.5 text-base shadow-[inset_0_1px_2px_rgba(11,11,11,0.03)] outline-none focus:border-[#1A1A1A] dark:border-[#333333] dark:bg-[#1A1A1A] dark:text-white sm:text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="flex-1 rounded-xl border border-[#D9D9D9] py-2.5 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-[#333333] dark:text-[#D9D9D9]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                ثبت رمز جدید
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE USER CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="حذف حساب کاربری"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0B0B]/70 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="animate-modal-pop w-full max-w-sm space-y-4 rounded-t-3xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 shadow-2xl dark:border-white/[0.07] dark:bg-[#1A1A1A] sm:rounded-3xl">
            <h3 className="text-sm font-bold text-[#0B0B0B] dark:text-white">
              ⚠️ حذف حساب کاربری
            </h3>
            {modalError && (
              <p className="rounded-xl border border-[#333333]/50 bg-[#f4f4f4] px-3 py-2 text-xs font-semibold text-[#0B0B0B] dark:border-[#6B6B6B] dark:bg-white/[0.1] dark:text-white">
                {modalError}
              </p>
            )}
            <p className="text-xs leading-relaxed text-[#6B6B6B] dark:text-[#D9D9D9]">
              آیا از حذف حساب <strong>{deleteTarget.firstName} {deleteTarget.lastName}</strong> و تمام داده‌هایش مطمئن هستید؟
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 rounded-xl border border-[#D9D9D9] py-2.5 text-xs font-bold text-[#6B6B6B] transition hover:bg-[#f4f4f4] dark:border-[#333333] dark:text-[#D9D9D9]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteUser(deleteTarget)}
                className="flex-1 rounded-xl bg-[#0B0B0B] dark:bg-[#FFFFFF] dark:text-[#0B0B0B] py-2.5 text-xs font-bold text-white transition hover:bg-[#1A1A1A] dark:hover:bg-[#D9D9D9]"
              >
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminCommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navCommands={navItems
          .filter((n) => n.visible)
          .map((n) => ({
            id: n.id,
            label: n.label,
            icon: n.icon,
            onSelect: () => setActiveTab(n.id),
          }))}
        users={users}
        density={density}
        onToggleDensity={toggleDensity}
        onToggleTheme={toggleTheme}
        onRefresh={() => void fetchAllData(token)}
        onExportCsv={hasPerm('view_users') && users.length > 0 ? handleExportCsv : undefined}
        onSelectUser={(userId) => {
          setActiveTab('users');
          void handleViewDetails(userId);
        }}
      />
    </div>
  );
};
