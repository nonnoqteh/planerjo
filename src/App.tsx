import { Suspense, lazy, useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { PlaceholderPages } from './components/pages/PlaceholderPages';
import { useTheme } from './hooks/useTheme';
import { useAuth } from './hooks/useAuth';
import type { TabId } from './types/navigation';

const AuthScreen = lazy(() =>
  import('./components/auth/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);
const ShareScheduleModal = lazy(() =>
  import('./components/timetable/ShareScheduleModal').then((m) => ({
    default: m.ShareScheduleModal,
  }))
);
const AdminPanel = lazy(() =>
  import('./components/admin/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);

const PENDING_SHARE_KEY = 'student-planner-pending-share';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const isAdminRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [openShareRequested, setOpenShareRequested] = useState(false);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setActiveTab('dashboard');
      setOpenShareRequested(false);
    }
  }, [isAuthenticated]);

  const [pendingShareCode, setPendingShareCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlShare = params.get('share');
      if (urlShare) {
        window.sessionStorage.setItem(PENDING_SHARE_KEY, urlShare);
        params.delete('share');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
        return urlShare;
      }
      return window.sessionStorage.getItem(PENDING_SHARE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!pendingShareCode && typeof window !== 'undefined') {
      try {
        const saved = window.sessionStorage.getItem(PENDING_SHARE_KEY);
        if (saved) setPendingShareCode(saved);
      } catch {
        // Ignore storage restrictions
      }
    }
  }, [isAuthenticated, pendingShareCode]);

  const handleCloseShareModal = () => {
    setPendingShareCode(null);
    try {
      window.sessionStorage.removeItem(PENDING_SHARE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    setActiveTab('timetable');
  };

  useEffect(() => {
    const win = window as Window & { __planerjoHandleBack?: () => boolean };
    win.__planerjoHandleBack = () => {
      const openDialog = document.querySelector('[role="dialog"]');
      if (openDialog) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
      }
      if (pendingShareCode) {
        handleCloseShareModal();
        return true;
      }
      if (isAuthenticated && !isAdminRoute && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    };
    return () => {
      delete win.__planerjoHandleBack;
    };
  }, [activeTab, isAdminRoute, isAuthenticated, pendingShareCode]);

  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-neutral-950" />}>
        <AdminPanel />
      </Suspense>
    );
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-neutral-950" />}>
        <AuthScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          hasPendingShare={Boolean(pendingShareCode)}
        />
      </Suspense>
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={toggleTheme}
      >
        <PlaceholderPages
          activeTab={activeTab}
          onNavigate={setActiveTab}
          openShareRequested={openShareRequested}
          onOpenShareTemplates={() => {
            setOpenShareRequested(true);
            setActiveTab('timetable');
          }}
          onOpenShareHandled={() => setOpenShareRequested(false)}
        />
      </AppShell>

      {pendingShareCode ? (
        <Suspense fallback={null}>
          <ShareScheduleModal
            isOpen={Boolean(pendingShareCode)}
            onClose={handleCloseShareModal}
            initialImportCode={pendingShareCode}
          />
        </Suspense>
      ) : null}
    </>
  );
}

export default App;
