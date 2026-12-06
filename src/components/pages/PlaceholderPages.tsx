import React from 'react';
import type { TabId } from '../../types/navigation';
import { DashboardPage } from './DashboardPage';
import { ProfilePage } from './ProfilePage';
import { TimetablePage } from './TimetablePage';
import { TasksPage } from './TasksPage';
import { FocusPage } from './FocusPage';
import { UniversityPage } from './UniversityPage';

interface PlaceholderPagesProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
}

export const PlaceholderPages: React.FC<PlaceholderPagesProps> = ({
  activeTab,
  onNavigate,
}) => {
  if (activeTab === 'profile') return <ProfilePage />;
  if (activeTab === 'timetable') return <TimetablePage />;
  if (activeTab === 'tasks') return <TasksPage />;
  if (activeTab === 'focus') return <FocusPage />;
  if (activeTab === 'university') {
    return <UniversityPage onBack={() => onNavigate('dashboard')} />;
  }

  return <DashboardPage onNavigate={onNavigate} />;
};
