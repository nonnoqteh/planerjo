import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  OAuthCompletePayload,
  ProfileUpdatePayload,
  SignUpPayload,
  StudentUser,
} from '../types/auth';
import { migrateGuestData, seedGuestDemoData } from '../utils/guestDemo';
import { syncNativeAndroidAlerts } from '../utils/nativeNotifications';
import {
  apiRequest,
  getAuthToken,
  setAuthToken,
  syncResourceToServer,
} from '../utils/api';

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: StudentUser | null;
  isAuthenticated: boolean;
  signUp: (payload: SignUpPayload) => Promise<AuthResult>;
  signIn: (identifier: string, password: string) => Promise<AuthResult>;
  completeOAuthLogin: (token: string, nextUser: StudentUser) => void;
  completeOAuthSignUp: (payload: OAuthCompletePayload) => Promise<AuthResult>;
  signInAsGuest: () => void;
  upgradeGuestAccount: (payload: SignUpPayload) => Promise<AuthResult>;
  updateProfile: (updates: ProfileUpdatePayload) => Promise<AuthResult> | AuthResult;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  signOut: () => void;
}

const SESSION_KEY = 'student-planner-session-v1';
const CACHED_USER_KEY = 'planerjo-cached-user-v1';
const GUEST_PROFILE_KEY = 'planerjo-guest-profile-v1';
const GUEST_USER_ID = 'guest_demo';

const AuthContext = createContext<AuthContextValue | null>(null);

function createGuestUser(): StudentUser {
  return {
    id: GUEST_USER_ID,
    firstName: 'دانشجوی',
    lastName: 'مهمان',
    email: 'guest@student-planner.local',
    phone: '',
    university: 'دانشگاه نمونه',
    major: 'مهندسی کامپیوتر',
    degree: 'کارشناسی',
    semester: 3,
    avatarColor: 'sky',
    isGuest: true,
    createdAt: new Date().toISOString(),
  };
}

function readInitialUser(): StudentUser | null {
  try {
    const sessionId = window.localStorage.getItem(SESSION_KEY);
    if (!sessionId) return null;
    if (sessionId === GUEST_USER_ID) {
      seedGuestDemoData(GUEST_USER_ID);
      const savedGuest = window.localStorage.getItem(GUEST_PROFILE_KEY);
      if (savedGuest) {
        const parsed = JSON.parse(savedGuest) as StudentUser;
        if (parsed && parsed.id === GUEST_USER_ID) return parsed;
      }
      return createGuestUser();
    }
    const cached = window.localStorage.getItem(CACHED_USER_KEY);
    if (cached && getAuthToken()) {
      return JSON.parse(cached) as StudentUser;
    }
    return null;
  } catch {
    return null;
  }
}

function readLocalList(key: string): unknown[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StudentUser | null>(readInitialUser);

  // Verify token on mount if logged in as real user
  useEffect(() => {
    const token = getAuthToken();
    if (!token || user?.isGuest) return;

    void apiRequest<{ user: StudentUser }>('/api/auth/me').then((res) => {
      if (res.ok && res.data?.user) {
        setUser(res.data.user);
        try {
          window.localStorage.setItem(CACHED_USER_KEY, JSON.stringify(res.data.user));
        } catch {
          // Ignore storage errors
        }
      } else if (res.status === 401 || res.status === 404) {
        setAuthToken(null);
        try {
          window.localStorage.removeItem(CACHED_USER_KEY);
        } catch {
          // Ignore storage errors
        }
        setUser(null);
      }
    });
  }, []);

  useEffect(() => {
    try {
      if (user) {
        window.localStorage.setItem(SESSION_KEY, user.id);
        if (user.isGuest) {
          window.localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(user));
        } else {
          window.localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
        }
      } else {
        window.localStorage.removeItem(SESSION_KEY);
        window.localStorage.removeItem(CACHED_USER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  const signUp = async (payload: SignUpPayload): Promise<AuthResult> => {
    const res = await apiRequest<{ token: string; user: StudentUser }>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? 'خطا در ثبت‌نام.' };
    }
    setAuthToken(res.data.token);
    setUser(res.data.user);
    return { ok: true };
  };

  const signIn = async (identifier: string, password: string): Promise<AuthResult> => {
    const res = await apiRequest<{ token: string; user: StudentUser }>(
      '/api/auth/signin',
      {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? 'خطا در ورود به حساب کاربری.' };
    }
    setAuthToken(res.data.token);
    setUser(res.data.user);
    return { ok: true };
  };

  const completeOAuthLogin = (token: string, nextUser: StudentUser) => {
    setAuthToken(token);
    setUser(nextUser);
  };

  const completeOAuthSignUp = async (payload: OAuthCompletePayload): Promise<AuthResult> => {
    const res = await apiRequest<{ token: string; user: StudentUser }>(
      '/api/auth/oauth/complete',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? 'خطا در تکمیل ثبت‌نام.' };
    }
    setAuthToken(res.data.token);
    setUser(res.data.user);
    return { ok: true };
  };

  const updateProfile = async (updates: ProfileUpdatePayload): Promise<AuthResult> => {
    if (!user) return { ok: false, error: 'کاربر وارد نشده است.' };
    if (user.isGuest) {
      setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      return { ok: true };
    }

    const res = await apiRequest<{ user: StudentUser }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? 'خطا در بروزرسانی پروفایل.' };
    }
    setUser(res.data.user);
    return { ok: true };
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<AuthResult> => {
    if (!user) return { ok: false, error: 'کاربر وارد نشده است.' };
    if (user.isGuest) {
      return { ok: false, error: 'کاربر مهمان امکان تغییر رمز عبور ندارد.' };
    }
    const res = await apiRequest<{ ok: boolean }>('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      return { ok: false, error: res.error ?? 'خطا در تغییر رمز عبور.' };
    }
    return { ok: true };
  };

  const signInAsGuest = () => {
    setAuthToken(null);
    seedGuestDemoData(GUEST_USER_ID);
    try {
      const savedGuest = window.localStorage.getItem(GUEST_PROFILE_KEY);
      if (savedGuest) {
        const parsed = JSON.parse(savedGuest) as StudentUser;
        if (parsed && parsed.id === GUEST_USER_ID) {
          setUser(parsed);
          return;
        }
      }
    } catch {
      // Fall back to fresh guest profile
    }
    setUser(createGuestUser());
  };

  const upgradeGuestAccount = async (payload: SignUpPayload): Promise<AuthResult> => {
    const res = await apiRequest<{ token: string; user: StudentUser }>(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error ?? 'خطا در ثبت‌نام.' };
    }

    const newUser = res.data.user;
    setAuthToken(res.data.token);

    const coursesData = readLocalList(`student-planner-courses-${GUEST_USER_ID}`);
    const blocksData = readLocalList(`student-planner-blocks-${GUEST_USER_ID}`);
    const tasksData = readLocalList(`student-planner-tasks-${GUEST_USER_ID}`);
    const examsData = readLocalList(`student-planner-exams-${GUEST_USER_ID}`);
    const sessionsData = readLocalList(`student-planner-sessions-${GUEST_USER_ID}`);

    migrateGuestData(GUEST_USER_ID, newUser.id);

    // Ensure local copies remain populated even if partial server sync fails
    const syncResults = await Promise.all([
      syncResourceToServer('courses', coursesData),
      syncResourceToServer('blocks', blocksData),
      syncResourceToServer('tasks', tasksData),
      syncResourceToServer('exams', examsData),
      syncResourceToServer('sessions', sessionsData),
    ]);

    const failedSync = syncResults.find((r) => !r.ok);
    if (failedSync) {
      // Retry once sequentially in case of transient proxy hiccup
      const retryResults = await Promise.all([
        syncResourceToServer('courses', coursesData),
        syncResourceToServer('blocks', blocksData),
        syncResourceToServer('tasks', tasksData),
        syncResourceToServer('exams', examsData),
        syncResourceToServer('sessions', sessionsData),
      ]);
      const retryFailed = retryResults.find((r) => !r.ok);
      setUser(newUser);
      if (retryFailed) {
        return {
          ok: false,
          error:
            retryFailed.error ??
            'حساب کاربری ساخته شد اما همگام‌سازی برخی داده‌ها با خطا مواجه شد.',
        };
      }
      return { ok: true };
    }

    setUser(newUser);
    return { ok: true };
  };

  const signOut = () => {
    void syncNativeAndroidAlerts([], []);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && getAuthToken()) {
      void navigator.serviceWorker.ready
        .then(async (reg) => {
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await apiRequest('/api/push/unsubscribe', {
              method: 'DELETE',
              body: JSON.stringify({ endpoint: sub.endpoint }),
            });
            await sub.unsubscribe().catch(() => {});
          }
        })
        .catch(() => {});
    }
    setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        signUp,
        signIn,
        completeOAuthLogin,
        completeOAuthSignUp,
        signInAsGuest,
        upgradeGuestAccount,
        updateProfile,
        changePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
