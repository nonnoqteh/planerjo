import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { ExamItem } from '../types/focus';
import type { StudentTask } from '../types/tasks';

function hashToNotificationId(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2_000_000_000) + 1;
}

function parseLocalDateTime(dateStr: string, timeStr = '09:00'): Date | null {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || y < 2000) {
    return null;
  }
  const [hhRaw, mmRaw] = (timeStr || '09:00').split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? hhRaw : 9;
  const mm = Number.isFinite(mmRaw) ? mmRaw : 0;
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

const LEAD_STAGES = [
  { key: '1day', offsetMs: 24 * 60 * 60 * 1000, label: '۱ روز مانده' },
  { key: '1hour', offsetMs: 60 * 60 * 1000, label: '۱ ساعت مانده' },
  { key: '15min', offsetMs: 15 * 60 * 1000, label: '۱۵ دقیقه مانده' },
];

const ALERT_CHANNEL_ID = 'planerjo_alerts';
const POMODORO_NOTIFICATION_ID = 900_001;
const APK_UPDATE_NOTIFICATION_ID = 900_002;
const NOTIFIED_APK_VERSION_KEY = 'planerjo-notified-apk-version';
let channelCreated = false;

async function ensureAlertChannel(): Promise<void> {
  if (channelCreated || !Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: ALERT_CHANNEL_ID,
      name: 'یادآورهای پلنرجو',
      description: 'یادآور امتحانات، کارها و تایمر تمرکز',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    channelCreated = true;
  } catch {
    // Ignore on platforms that do not support channels
  }
}

export async function scheduleNativePomodoroNotification(
  fireAtMs: number,
  isFocusMode: boolean
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    await ensureAlertChannel();
    await LocalNotifications.cancel({
      notifications: [{ id: POMODORO_NOTIFICATION_ID }],
    });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: POMODORO_NOTIFICATION_ID,
          channelId: ALERT_CHANNEL_ID,
          title: isFocusMode ? 'جلسه تمرکز تمام شد! 🎯' : 'وقت استراحت تمام شد! ⏰',
          body: isFocusMode
            ? 'آفرین! یک جلسه تمرکز کامل ثبت شد؛ الان کمی استراحت کن.'
            : 'استراحت تمام شد، آماده‌ای بریم سراغ جلسه بعدی؟',
          schedule: { at: new Date(fireAtMs), allowWhileIdle: true },
        },
      ],
    });
  } catch {
    // Ignore native scheduling errors
  }
}

export async function cancelNativePomodoroNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: POMODORO_NOTIFICATION_ID }],
    });
  } catch {
    // Ignore native cancellation errors
  }
}

export async function notifyNewAndroidUpdateAvailable(
  versionCode: number,
  versionName: string
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const prev = window.localStorage.getItem(NOTIFIED_APK_VERSION_KEY);
    if (prev === String(versionCode)) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await ensureAlertChannel();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: APK_UPDATE_NOTIFICATION_ID,
          channelId: ALERT_CHANNEL_ID,
          title: `نسخه جدید ${versionName} پلنرجو منتشر شد`,
          body: 'وارد برنامه شوید تا آپدیت جدید را مستقیم دانلود و نصب کنید.',
          schedule: { at: new Date(Date.now() + 800) },
        },
      ],
    });
    window.localStorage.setItem(NOTIFIED_APK_VERSION_KEY, String(versionCode));
  } catch {
    // Ignore native notification errors
  }
}

let syncChain: Promise<void> = Promise.resolve();

export function syncNativeAndroidAlerts(
  exams: ExamItem[],
  tasks: StudentTask[]
): Promise<void> {
  syncChain = syncChain
    .then(() => runNativeAndroidSync(exams, tasks))
    .catch(() => {
      // Keep queue alive on unexpected errors
    });
  return syncChain;
}

async function runNativeAndroidSync(
  exams: ExamItem[],
  tasks: StudentTask[]
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return;
    }

    await ensureAlertChannel();

    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications.filter(
      (n) => n.id !== POMODORO_NOTIFICATION_ID
    );
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }

    const nowMs = Date.now();
    const notifications: {
      id: number;
      channelId: string;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: boolean };
    }[] = [];

    for (const exam of exams) {
      const target = parseLocalDateTime(exam.examDate, exam.examTime || '09:00');
      if (!target) continue;
      for (const st of LEAD_STAGES) {
        const fireAtMs = target.getTime() - st.offsetMs;
        if (fireAtMs <= nowMs + 5000) continue;
        notifications.push({
          id: hashToNotificationId(`exam:${exam.id}:${st.key}`),
          channelId: ALERT_CHANNEL_ID,
          title: `یادآور امتحان (${st.label}) 🎓`,
          body: `${exam.title}${exam.location ? ` • ${exam.location}` : ''}`,
          schedule: { at: new Date(fireAtMs), allowWhileIdle: true },
        });
      }
    }

    for (const task of tasks) {
      if (task.completed || !task.reminderEnabled) continue;
      const target = parseLocalDateTime(task.dueDate, task.dueTime || '09:00');
      if (!target) continue;

      if (task.reminderMinutesBefore === -1) {
        for (const st of LEAD_STAGES) {
          const fireAtMs = target.getTime() - st.offsetMs;
          if (fireAtMs <= nowMs + 5000) continue;
          notifications.push({
            id: hashToNotificationId(`task:${task.id}:${st.key}`),
            channelId: ALERT_CHANNEL_ID,
            title: `یادآور کار (${st.label}) 📝`,
            body: task.title,
            schedule: { at: new Date(fireAtMs), allowWhileIdle: true },
          });
        }
      } else {
        const rawLead = task.reminderMinutesBefore;
        const leadMinutes = typeof rawLead === 'number' && Number.isFinite(rawLead) ? Math.max(0, rawLead) : 15;
        const leadMs = leadMinutes * 60 * 1000;
        const fireAtMs = target.getTime() - leadMs;
        if (fireAtMs > nowMs + 5000) {
          notifications.push({
            id: hashToNotificationId(`task:${task.id}:single`),
            channelId: ALERT_CHANNEL_ID,
            title: 'یادآور انجام کار ⏰',
            body: task.title,
            schedule: { at: new Date(fireAtMs), allowWhileIdle: true },
          });
        }
      }
    }

    if (notifications.length > 0) {
      notifications.sort(
        (a, b) => a.schedule.at.getTime() - b.schedule.at.getTime()
      );
      await LocalNotifications.schedule({
        notifications: notifications.slice(0, 60),
      });
    }
  } catch {
    // Ignore native scheduling errors
  }
}
