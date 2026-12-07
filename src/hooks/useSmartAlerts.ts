import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { useTimetable } from './useTimetable';
import { useFocus } from './useFocus';
import { useTasks } from './useTasks';
import { formatMinutesToTime, getTodayDayOfWeek } from '../constants/timetable';
import { getTodayDateInput } from '../constants/tasks';
import { syncNativeAndroidAlerts } from '../utils/nativeNotifications';

export interface SmartAlertBanner {
  id: string;
  source: 'exam' | 'timetable';
  title: string;
  subtitle: string;
  urgency: '1day' | '1hour' | '15min';
}

function readFiredSet(key: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveFiredSet(key: string, set: Set<string>) {
  try {
    const arr = Array.from(set).slice(-200);
    window.localStorage.setItem(key, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

async function sendAlertNotification(title: string, body: string, tag?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag,
          dir: 'rtl',
          lang: 'fa',
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icon.svg', tag, dir: 'rtl', lang: 'fa' });
  } catch {
    // Ignore browser restrictions
  }
}

export function useSmartAlerts() {
  const { user } = useAuth();
  const { getBlocksForDay } = useTimetable();
  const { exams } = useFocus();
  const { tasks } = useTasks();
  const [alerts, setAlerts] = useState<SmartAlertBanner[]>([]);

  const firedKey = `planerjo-smart-alerts-${user?.id ?? 'guest'}`;
  const prevFiredKeyRef = useRef(firedKey);

  useEffect(() => {
    if (prevFiredKeyRef.current !== firedKey) {
      prevFiredKeyRef.current = firedKey;
      setAlerts([]);
    }

    const check = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const todayStr = getTodayDateInput();
      const todayDay = getTodayDayOfWeek();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      const fired = readFiredSet(firedKey);
      let changed = false;
      const newlyTriggered: SmartAlertBanner[] = [];

      // 1. Check Exams: 1 day before (24h), 1 hour before (60m), 15 min before (15m)
      exams.forEach((exam) => {
        if (!exam.examDate) return;
        const [y, m, d] = exam.examDate.split('-').map(Number);
        const [hh, mm] = (exam.examTime || '09:00').split(':').map(Number);
        const nowObj = new Date(nowMs);
        const examDateObj = new Date(
          y,
          (m || 1) - 1,
          d || 1,
          Number.isFinite(hh) ? hh : 9,
          Number.isFinite(mm) ? mm : 0,
          0
        );
        const examMs = examDateObj.getTime();
        const diffMinutes = (examMs - nowMs) / 60_000;

        if (!Number.isFinite(diffMinutes) || diffMinutes < -10) return;

        const isSameDay =
          nowObj.getFullYear() === examDateObj.getFullYear() &&
          nowObj.getMonth() === examDateObj.getMonth() &&
          nowObj.getDate() === examDateObj.getDate();
        const dayWord = isSameDay ? 'امروز' : 'فردا';

        const stages: {
          key: '1day' | '1hour' | '15min';
          minBefore: number;
          maxBefore: number;
          text: string;
        }[] = [
          {
            key: '1day',
            minBefore: 60,
            maxBefore: 24 * 60,
            text: `${dayWord} امتحان «${exam.title}» ساعت ${exam.examTime || '09:00'} داری! مرور یادت نره 📚`,
          },
          {
            key: '1hour',
            minBefore: 15,
            maxBefore: 60,
            text: `۱ ساعت تا شروع امتحان «${exam.title}» باقی مانده ⏰`,
          },
          {
            key: '15min',
            minBefore: 0,
            maxBefore: 15,
            text: `فقط ۱۵ دقیقه تا امتحان «${exam.title}» مونده! آماده شو 🚨`,
          },
        ];

        for (const st of stages) {
          const alertId = `exam_${exam.id}_${exam.examDate}_${exam.examTime || '09:00'}_${st.key}`;
          if (diffMinutes <= st.maxBefore && diffMinutes > st.minBefore && !fired.has(alertId)) {
            fired.add(alertId);
            changed = true;
            newlyTriggered.push({
              id: alertId,
              source: 'exam',
              title: exam.title,
              subtitle: st.text,
              urgency: st.key,
            });
            void sendAlertNotification('هشدار امتحان پلنرجو', st.text, alertId);
          }
        }
      });

      // 2. Check Weekly Timetable Blocks for today: 1 hour before & 15 min before
      const todayBlocks = getBlocksForDay(todayDay);
      todayBlocks.forEach((blk) => {
        if (blk.reminderEnabled === false) return;
        const diffMinutes = blk.startMinutes - currentMinutes;
        if (diffMinutes < 0) return;

        const stages: {
          key: '1hour' | '15min';
          minBefore: number;
          maxBefore: number;
          text: string;
        }[] = [
          {
            key: '1hour',
            minBefore: 15,
            maxBefore: 60,
            text: `۱ ساعت تا «${blk.title}» (ساعت ${formatMinutesToTime(blk.startMinutes)}) باقی مانده ⏰`,
          },
          {
            key: '15min',
            minBefore: 0,
            maxBefore: 15,
            text: `فقط ۱۵ دقیقه تا «${blk.title}» مونده! یادت نره 🚨`,
          },
        ];

        for (const st of stages) {
          const alertId = `blk_${blk.id}_${todayStr}_${blk.startMinutes}_${st.key}`;
          if (diffMinutes <= st.maxBefore && diffMinutes > st.minBefore && !fired.has(alertId)) {
            fired.add(alertId);
            changed = true;
            newlyTriggered.push({
              id: alertId,
              source: 'timetable',
              title: blk.title,
              subtitle: st.text,
              urgency: st.key,
            });
            void sendAlertNotification('هشدار برنامه هفتگی پلنرجو', st.text, alertId);
          }
        }
      });

      if (changed) {
        saveFiredSet(firedKey, fired);
        setAlerts((prev) => [...newlyTriggered, ...prev]);
      }
    };

    check();
    const timer = window.setInterval(check, 20_000);
    return () => window.clearInterval(timer);
  }, [exams, firedKey, getBlocksForDay]);

  useEffect(() => {
    void syncNativeAndroidAlerts(exams, tasks);
  }, [exams, tasks]);

  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return { smartAlerts: alerts, dismissSmartAlert: dismissAlert };
}
