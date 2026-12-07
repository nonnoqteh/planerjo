import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { db } from './db.mjs';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

const VAPID_FILE = path.resolve('data', 'vapid.json');
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:support@planerjo.nonnoqteh.ir';

function loadOrCreateVapidKeys() {
  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv };
  }

  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
      if (parsed?.publicKey && parsed?.privateKey) {
        return parsed;
      }
    }
  } catch {
    // Regenerate below if corrupted
  }

  const generated = webpush.generateVAPIDKeys();
  fs.mkdirSync(path.dirname(VAPID_FILE), { recursive: true });
  fs.writeFileSync(VAPID_FILE, JSON.stringify(generated, null, 2), 'utf8');
  return generated;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(VAPID_SUBJECT, vapidKeys.publicKey, vapidKeys.privateKey);

export function getVapidPublicKey() {
  return vapidKeys.publicKey;
}

export function saveSubscription(userId, subscription, userAgent = '') {
  const endpoint = subscription?.endpoint;
  const p256dh = subscription?.keys?.p256dh;
  const auth = subscription?.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    throw new Error('اطلاعات اشتراک نوتیفیکیشن نامعتبر است.');
  }

  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT id FROM push_subscriptions WHERE endpoint = ?')
    .get(endpoint);

  if (existing) {
    db.prepare(
      'UPDATE push_subscriptions SET user_id = ?, p256dh = ?, auth = ?, user_agent = ? WHERE id = ?'
    ).run(userId, p256dh, auth, userAgent, existing.id);
    return existing.id;
  }

  const id = `psh_${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, endpoint, p256dh, auth, userAgent, now);
  return id;
}

export function removeSubscription(userId, endpoint) {
  if (endpoint) {
    db.prepare(
      'DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?'
    ).run(userId, endpoint);
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(userId);
  }
}

export function hasUserSubscription(userId) {
  const row = db
    .prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE user_id = ?')
    .get(userId);
  return (row?.c || 0) > 0;
}

async function sendPayloadToUser(userId, payload) {
  const subs = db
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?')
    .all(userId);

  if (subs.length === 0) return 0;

  const body = JSON.stringify(payload);
  let sentCount = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        body
      );
      sentCount += 1;
    } catch (err) {
      const status = err?.statusCode;
      if (status === 404 || status === 410) {
        db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
      }
    }
  }
  return sentCount;
}

export async function sendTestPush(userId) {
  return sendPayloadToUser(userId, {
    title: 'اعلان آزمایشی پلنرجو ✅',
    body: 'نوتیفیکیشن پس‌زمینه مرورگر فعال است؛ حتی وقتی تب بسته باشد یادآورها را دریافت می‌کنید.',
    tag: 'planerjo-test-push',
    url: '/',
  });
}

// Compute current date/time components in Asia/Tehran (UTC+03:30)
function getTehranNowParts() {
  const tehranMs = Date.now() + 3.5 * 60 * 60 * 1000;
  const d = new Date(tehranMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;
  const minutesOfDay = d.getUTCHours() * 60 + d.getUTCMinutes();
  // JS getUTCDay: 0=Sun..6=Sat -> map to saturday=0..friday=6
  const jsDay = d.getUTCDay();
  const weekdayIndex = (jsDay + 1) % 7;
  const WEEKDAYS = [
    'saturday',
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ];
  return {
    tehranMs,
    dateStr,
    minutesOfDay,
    weekday: WEEKDAYS[weekdayIndex],
  };
}

function parseTehranDateTimeMs(dateStr, timeStr = '09:00') {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }
  const [hhRaw, mmRaw] = String(timeStr || '09:00').split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? hhRaw : 9;
  const mm = Number.isFinite(mmRaw) ? mmRaw : 0;
  // Return UTC-shifted Tehran ms matching tehranMs
  return Date.UTC(y, m - 1, d, hh, mm, 0, 0);
}

const STAGES = [
  { key: '1day', leadMinutes: 24 * 60, windowMinutes: 30, label: '۱ روز دیگر' },
  { key: '1hour', leadMinutes: 60, windowMinutes: 15, label: '۱ ساعت دیگر' },
  { key: '15min', leadMinutes: 15, windowMinutes: 5, label: '۱۵ دقیقه دیگر' },
];

function alreadySent(userId, alertKey) {
  const row = db
    .prepare('SELECT 1 FROM push_sent_log WHERE user_id = ? AND alert_key = ?')
    .get(userId, alertKey);
  return Boolean(row);
}

function markSent(userId, alertKey) {
  db.prepare(
    'INSERT OR IGNORE INTO push_sent_log (user_id, alert_key, sent_at) VALUES (?, ?, ?)'
  ).run(userId, alertKey, new Date().toISOString());
}

async function runScheduledPushCheck() {
  const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('DELETE FROM push_sent_log WHERE sent_at < ?').run(cutoffIso);

  const userRows = db
    .prepare('SELECT DISTINCT user_id FROM push_subscriptions')
    .all();
  if (userRows.length === 0) return;

  const { tehranMs, dateStr, minutesOfDay, weekday } = getTehranNowParts();

  for (const { user_id: userId } of userRows) {
    // 1. Exams (1 day, 1 hour, 15 min before)
    const exams = db
      .prepare('SELECT id, title, exam_date, exam_time, location FROM exams WHERE user_id = ?')
      .all(userId);

    for (const exam of exams) {
      const targetMs = parseTehranDateTimeMs(exam.exam_date, exam.exam_time || '09:00');
      if (!targetMs) continue;
      const diffMinutes = (targetMs - tehranMs) / 60_000;
      if (diffMinutes < 0) continue;

      for (const st of STAGES) {
        if (
          diffMinutes <= st.leadMinutes &&
          diffMinutes >= st.leadMinutes - st.windowMinutes
        ) {
          const key = `exam:${exam.id}:${exam.exam_date}:${exam.exam_time || ''}:${st.key}`;
          if (alreadySent(userId, key)) continue;
          const sent = await sendPayloadToUser(userId, {
            title: `یادآور امتحان (${st.label}) 🎓`,
            body: `${exam.title}${exam.location ? ` • مکان: ${exam.location}` : ''}`,
            tag: key,
            url: '/',
          });
          if (sent > 0) markSent(userId, key);
        }
      }
    }

    // 2. Tasks with reminder_enabled = 1
    const tasks = db
      .prepare(
        `SELECT id, title, due_date, due_time, reminder_minutes_before
         FROM tasks
         WHERE user_id = ? AND completed = 0 AND reminder_enabled = 1`
      )
      .all(userId);

    for (const task of tasks) {
      const targetMs = parseTehranDateTimeMs(task.due_date, task.due_time || '09:00');
      if (!targetMs) continue;
      const diffMinutes = (targetMs - tehranMs) / 60_000;
      if (diffMinutes < 0) continue;

      if (task.reminder_minutes_before === -1) {
        for (const st of STAGES) {
          if (
            diffMinutes <= st.leadMinutes &&
            diffMinutes >= st.leadMinutes - st.windowMinutes
          ) {
            const key = `task:${task.id}:${task.due_date}:${task.due_time || ''}:${st.key}`;
            if (alreadySent(userId, key)) continue;
            const sent = await sendPayloadToUser(userId, {
              title: `یادآور کار (${st.label}) 📝`,
              body: task.title,
              tag: key,
              url: '/',
            });
            if (sent > 0) markSent(userId, key);
          }
        }
      } else {
        const rawLead = Number(task.reminder_minutes_before);
        const lead = Number.isFinite(rawLead) ? Math.max(0, rawLead) : 15;
        if (diffMinutes <= lead && diffMinutes >= Math.max(-1, lead - 5)) {
          const key = `task:${task.id}:${task.due_date}:${task.due_time || ''}:${lead}m`;
          if (alreadySent(userId, key)) continue;
          const sent = await sendPayloadToUser(userId, {
            title: 'یادآور انجام کار ⏰',
            body: task.title,
            tag: key,
            url: '/',
          });
          if (sent > 0) markSent(userId, key);
        }
      }
    }

    // 3. Timetable blocks with reminder_enabled = 1 for today
    const blocks = db
      .prepare(
        `SELECT id, title, start_minutes, location
         FROM timetable_blocks
         WHERE user_id = ? AND day = ? AND reminder_enabled = 1`
      )
      .all(userId, weekday);

    for (const blk of blocks) {
      const diffMinutes = blk.start_minutes - minutesOfDay;
      if (diffMinutes < 0) continue;

      for (const st of STAGES.slice(1)) {
        if (
          diffMinutes <= st.leadMinutes &&
          diffMinutes >= st.leadMinutes - st.windowMinutes
        ) {
          const key = `block:${blk.id}:${dateStr}:${st.key}`;
          if (alreadySent(userId, key)) continue;
          const sent = await sendPayloadToUser(userId, {
            title: `شروع برنامه (${st.label}) 📅`,
            body: `${blk.title}${blk.location ? ` • ${blk.location}` : ''}`,
            tag: key,
            url: '/',
          });
          if (sent > 0) markSent(userId, key);
        }
      }
    }
  }
}

export function startPushScheduler() {
  const safeRun = () => {
    void runScheduledPushCheck().catch((err) => {
      console.error('Push scheduler error:', err);
    });
  };
  setTimeout(safeRun, 10_000);
  return setInterval(safeRun, 60_000);
}
