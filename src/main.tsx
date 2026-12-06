import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import './index.css';
import App from './App.tsx';
import { AuthProvider } from './hooks/useAuth.tsx';
import { TimetableProvider } from './hooks/useTimetable.tsx';
import { TasksProvider } from './hooks/useTasks.tsx';
import { FocusProvider } from './hooks/useFocus.tsx';

if (Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => void r.unregister()))
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <TimetableProvider>
        <TasksProvider>
          <FocusProvider>
            <App />
          </FocusProvider>
        </TasksProvider>
      </TimetableProvider>
    </AuthProvider>
  </StrictMode>
);
