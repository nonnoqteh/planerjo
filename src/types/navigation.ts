export type TabId = 'dashboard' | 'timetable' | 'tasks' | 'focus' | 'university' | 'profile';

export interface NavItem {
  id: TabId;
  label: string;
}
