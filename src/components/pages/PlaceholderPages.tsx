import React, { Suspense, lazy } from 'react';
import type { TabId } from '../../types/navigation';

const DashboardPage = lazy(() =>
  import('./DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProfilePage = lazy(() =>
  import('./ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const TimetablePage = lazy(() =>
  import('./TimetablePage').then((m) => ({ default: m.TimetablePage }))
);
const TasksPage = lazy(() =>
  import('./TasksPage').then((m) => ({ default: m.TasksPage }))
);
const FocusPage = lazy(() =>
  import('./FocusPage').then((m) => ({ default: m.FocusPage }))
);
const UniversityPage = lazy(() =>
  import('./UniversityPage').then((m) => ({ default: m.UniversityPage }))
);

interface PlaceholderPagesProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  openShareRequested?: boolean;
  onOpenShareTemplates?: () => void;
  onOpenShareHandled?: () => void;
}

export const PlaceholderPages: React.FC<PlaceholderPagesProps> = ({
  activeTab,
  onNavigate,
  openShareRequested = false,
  onOpenShareTemplates,
  onOpenShareHandled,
}) => {
  let page: React.ReactNode;
  if (activeTab === 'profile') {
    page = <ProfilePage />;
  } else if (activeTab === 'timetable') {
    page = (
      <TimetablePage
        autoOpenShare={openShareRequested}
        onAutoOpenShareHandled={onOpenShareHandled}
      />
    );
  } else if (activeTab === 'tasks') {
    page = <TasksPage />;
  } else if (activeTab === 'focus') {
    page = <FocusPage />;
  } else if (activeTab === 'university') {
    page = <UniversityPage onBack={() => onNavigate('dashboard')} />;
  } else {
    page = (
      <DashboardPage
        onNavigate={onNavigate}
        onOpenShareTemplates={onOpenShareTemplates}
      />
    );
  }

  return <Suspense fallback={<div className="min-h-[40vh]" />}>{page}</Suspense>;
};
